// Termux helper. Read only explicitly selected files and the two Xletter key files.
const fs=require('node:fs')
const path=require('node:path')
const {parseEnv}=require('node:util')
const {createPrivateKey,randomUUID}=require('node:crypto')
const {GoogleAuth}=require('google-auth-library')
const {tables}=require('./archive.cjs')
function sheetId(value){
 const match=value.trim().match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)(?:[/?#]|$)/)
 const id=match?match[1]:value.trim()
 if(!/^[\w-]{12,}$/.test(id))throw Error('SHEET')
 return id
}
function pins(sheets){
 return Object.fromEntries(tables.map((title,i)=>{
  const entry=sheets.find(s=>s.properties.title===title)
  if(!entry)throw Error('SHEET')
  const id=entry.properties.sheetId??0
  if(!Number.isSafeInteger(id)||id<0)throw Error('SHEET')
  return [['XLETTER_SHEET_ID','REPORTS_ID','RANDOMLETTERS_ID'][i],String(id)]
 }))
}
function account(raw){
 const {type,project_id,client_email,private_key}=JSON.parse(raw)
 if(type!=='service_account'||!/^xletter-backup-reader@[\w-]+\.iam\.gserviceaccount\.com$/.test(client_email)||
    !/^[a-z][a-z0-9-]+$/.test(project_id)||createPrivateKey(private_key).asymmetricKeyType!=='rsa')throw Error('ACCOUNT')
 return {type,project_id,client_email,private_key}
}
function serialize(values){
 return Object.entries(values).map(([k,v])=>{
  if(typeof v!=='string'||!v||!/^[A-Za-z0-9_./+=~-]+$/.test(v))throw Error('VALUE')
  return k+'='+v+'\n'
 }).join('')
}
async function prepare(home,env,lookup=async (credentials,id)=>{
 const auth=new GoogleAuth({credentials,scopes:['https://www.googleapis.com/auth/spreadsheets.readonly']})
 const params=new URLSearchParams({fields:'sheets(properties(sheetId,title))'})
 for(const title of tables)params.append('ranges',title+'!A1')
 const response=await auth.request({url:'https://sheets.googleapis.com/v4/spreadsheets/'+id+'?'+params,timeout:20000})
 return response.data.sheets
}){
 const privateHome=path.join(home,'xletter-private')
 const file=path.join(privateHome,'backup-'+randomUUID().slice(0,8)+'.env')
 const read=f=>fs.readFileSync(f,'utf8')
 let stage='기존 Termux 백업 키와 Drive A 연결 파일을 확인하세요.'
 try{
  const {BACKUP_KEY}=parseEnv(read(path.join(privateHome,'worker.credentials')))
  const {DRIVE_A_FOLDER,DRIVE_A_TOKEN}=parseEnv(read(path.join(home,'xletter-a.credentials')))
  if(!BACKUP_KEY||Buffer.from(BACKUP_KEY,'base64').length!==32||!DRIVE_A_FOLDER||!DRIVE_A_TOKEN)throw Error()
  stage='백업 읽기 전용 계정 xletter-backup-reader의 JSON 파일을 선택하세요.'
  const credentials=account(read(env.READER_FILE))
  stage='Drive 연결에 사용했던 백업 OAuth 클라이언트 정보를 확인하세요.'
  let {DRIVE_CLIENT_ID,DRIVE_CLIENT_SECRET}=env
  if(env.OAUTH_FILE){
   const web=JSON.parse(read(env.OAUTH_FILE)).web
   DRIVE_CLIENT_ID=web.client_id
   DRIVE_CLIENT_SECRET=web.client_secret
  }
  if(!DRIVE_CLIENT_ID?.endsWith('.apps.googleusercontent.com')||!DRIVE_CLIENT_SECRET)throw Error()
  stage='시트 주소, 세 탭 이름, 읽기 계정 뷰어 권한과 Sheets API 사용 설정을 확인하세요.'
  const BOOK_ID=sheetId(env.BOOK_ID)
  const ids=pins(await lookup(credentials,BOOK_ID))
  stage='입력값이나 Termux 비공개 폴더 권한을 확인하세요.'
  const content=serialize({DRIVE_CLIENT_ID,DRIVE_CLIENT_SECRET,DRIVE_A_FOLDER,DRIVE_A_TOKEN,BACKUP_KEY,
   SOURCE_ACCOUNT_BASE64:Buffer.from(JSON.stringify(credentials)).toString('base64'),
   ASSET_PROJECT:credentials.project_id,BOOK_ID,...ids,...(env.APPROVE_POLICY==='yes'?{BACKUP_POLICY_APPROVED:'yes'}:{})})
  fs.writeFileSync(file,content,{flag:'wx',mode:0o600})
  return file
 }catch{throw Error(stage)}
}
if(require.main===module)prepare(require('node:os').homedir(),process.env).then(file=>{
 console.log('완료 · Termux → xletter-private → '+path.basename(file))
 console.log('Vercel Production에만 가져오세요. 이 파일에는 비밀 키가 포함돼요.')
}).catch(e=>{console.error(e.message);process.exitCode=1})
module.exports={prepare,sheetId,pins,serialize}
