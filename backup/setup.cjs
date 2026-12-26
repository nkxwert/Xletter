// Local-only bootstrap. Never print credentials or replace existing recovery material.
const fs=require('node:fs')
const path=require('node:path')
const {randomBytes,createPrivateKey}=require('node:crypto')
const {Secret}=require('otpauth')
function privateDir(folder){
 if(!folder)throw Error('FOLDER')
 const parent=fs.realpathSync(path.dirname(path.resolve(folder)))
 const dir=path.join(parent,path.basename(path.resolve(folder)))
 for(const root of [process.cwd(),path.resolve(__dirname,'..')]){
  const relative=path.relative(root,dir)
  if(relative!=='..'&&!relative.startsWith('..'+path.sep))throw Error('OUTSIDE')
 }
 return dir
}
function init(folder){
 const dir=privateDir(folder)
 fs.mkdirSync(dir,{mode:0o700})
 const write=(name,text)=>fs.writeFileSync(path.join(dir,name),text,{mode:0o600,flag:'wx'})
 write('admin.credentials','ADMIN_TOTP='+new Secret({size:20}).base32+'\nADMIN_SCRIPT_SECRET='+randomBytes(32).toString('base64url')+'\n')
 write('worker.credentials','BACKUP_KEY='+randomBytes(32).toString('base64')+'\n')
}
function validate(scope,e){
 e={...e,Reports_ID:e.REPORTS_ID||e.Reports_ID,RandomLetters_ID:e.RANDOMLETTERS_ID||e.RandomLetters_ID}
 const common=['CONTROL_SERVICE_ACCOUNT_JSON']
 const fields=scope==='admin'?['ADMIN_GOOGLE_ID','ADMIN_GOOGLE_SECRET','ADMIN_EMAIL','ADMIN_SUB','ADMIN_TOTP','ADMIN_SCRIPT_SECRET','APPS_SCRIPT_URL','APPS_SCRIPT_SECRET']:
 ['SOURCE_ACCOUNT_JSON','ASSET_PROJECT','BOOK_ID','XLETTER_SHEET_ID','Reports_ID','RandomLetters_ID','DRIVE_CLIENT_ID','DRIVE_CLIENT_SECRET','DRIVE_A_FOLDER','DRIVE_A_TOKEN','BACKUP_KEY']
 if(scope==='worker'&&(e.DRIVE_B_FOLDER||e.DRIVE_B_TOKEN))fields.push('DRIVE_B_FOLDER','DRIVE_B_TOKEN')
 const errors=new Set([...common,...fields].filter(k=>!e[k]?.trim()))
 const projects={}
 for(const name of [...common,...fields].filter(k=>k.endsWith('_JSON'))){
  try{
   const v=JSON.parse(e[name])
   if(v.type!=='service_account'||!v.project_id||!v.client_email.endsWith('.gserviceaccount.com')||createPrivateKey(v.private_key).asymmetricKeyType!=='rsa')throw Error()
   projects[name]=v.project_id
  }catch{errors.add(name)}
 }
 if(scope==='admin'){
  if(!/^[A-Z2-7]{32,}$/.test(e.ADMIN_TOTP||''))errors.add('ADMIN_TOTP')
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(e.APPS_SCRIPT_URL||''))errors.add('APPS_SCRIPT_URL')
  if(e.ADMIN_SCRIPT_SECRET?.length<32||e.ADMIN_SCRIPT_SECRET===e.APPS_SCRIPT_SECRET)errors.add('ADMIN_SCRIPT_SECRET')
  if(!/^\d+$/.test(e.ADMIN_SUB||''))errors.add('ADMIN_SUB')
 }else{
  if(!/^[a-zA-Z0-9+/]{43}=$/.test(e.BACKUP_KEY||''))errors.add('BACKUP_KEY')
  if(projects.CONTROL_SERVICE_ACCOUNT_JSON===e.ASSET_PROJECT)errors.add('ASSET_PROJECT')
  const pins=['XLETTER_SHEET_ID','RandomLetters_ID','Reports_ID']
  if(new Set(pins.map(k=>e[k])).size!==3||pins.some(k=>!/^\d+$/.test(e[k]||'')))errors.add('SHEET_IDS')
  if(e.DRIVE_B_FOLDER&&e.DRIVE_B_FOLDER===e.DRIVE_A_FOLDER)errors.add('DRIVE_B_FOLDER')
 }
 return [...errors]
}
async function check(scope,online){
 const errors=validate(scope,process.env)
 if(errors.length){console.error('설정 확인 필요 · '+errors.join(', '));process.exitCode=1;return}
 console.log('필수 설정 형식 확인 완료')
 if(!online)return
 await require('../server/control').control().get()
 console.log('관리 DB 읽기 확인')
 if(scope==='admin'){
  const result=await require('../server/storage').store().operation('adminHealth','0'.repeat(64),{admin:process.env.ADMIN_SCRIPT_SECRET})
  if(result?.ready!==true)throw Error()
  console.log('Apps Script 관리자 연결 확인')
 }else{
  const {source,drive}=require('./cloud.cjs')
  await source().check()
  console.log('시트 헤더와 첨부물 DB 접근 확인')
  for(const name of process.env.DRIVE_B_TOKEN?['A','B']:['A']){
   const q=await (await drive(name)).capacity()
   if(!(q.used<q.limit))throw Error()
   console.log('Drive '+name+' 비공개 폴더와 여유 공간 확인')
  }
 }
}
if(require.main===module){
 const [scope,arg]=process.argv.slice(2)
 Promise.resolve().then(()=>{
  if(scope==='init'){init(arg);console.log('새 비밀 파일 2개를 저장했어요. 기존 키를 교체하지 마세요.');return}
  if(!['admin','worker'].includes(scope)||arg&&arg!=='--online')throw Error()
  return check(scope,arg==='--online')
 }).catch(()=>{console.error('설정 확인 실패 · 인수, 저장 위치 또는 연결 권한을 확인하세요.');process.exitCode=1})
}
module.exports={init,validate,privateDir}
