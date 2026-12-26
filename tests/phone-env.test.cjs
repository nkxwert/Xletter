const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {generateKeyPairSync,randomBytes}=require('node:crypto')
const {parseEnv}=require('node:util')
const {prepare,sheetId,serialize}=require('../backup/phone-env.cjs')
const {missing}=require('../backup/manual.cjs')
test('phone import assembles a private file and only enables backup with approval',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xl-mobile-'))
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 fs.mkdirSync(dir+'/xletter-private')
 const key=randomBytes(32).toString('base64')
 fs.writeFileSync(dir+'/xletter-private/worker.credentials','BACKUP_KEY='+key)
 fs.writeFileSync(dir+'/xletter-a.credentials','DRIVE_A_TOKEN=1//mock\nDRIVE_A_FOLDER=test')
 const credentials={type:'service_account',client_email:'xletter-backup-reader@test.iam.gserviceaccount.com',project_id:'test',private_key:generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({format:'pem',type:'pkcs8'})}
 fs.writeFileSync(dir+'/account.json',JSON.stringify(credentials))
 fs.writeFileSync(dir+'/client.json',JSON.stringify({web:{client_id:'test.apps.googleusercontent.com',client_secret:'test'}}))
 const env={READER_FILE:dir+'/account.json',OAUTH_FILE:dir+'/client.json',BOOK_ID:'https://docs.google.com/spreadsheets/d/examplebook1/edit#gid=3'}
 const lookup=async(c,id)=>{
  assert.equal(id,'examplebook1')
  return ['Reports','RandomLetters','Xletter'].map((title,sheetId)=>({properties:{title,sheetId}}))
 }
 for(const approve of ['','yes']){
  const file=await prepare(dir,{...env,APPROVE_POLICY:approve},lookup)
  const data=parseEnv(fs.readFileSync(file,'utf8'))
  assert.equal(fs.statSync(file).mode&0o777,0o600)
  assert.deepEqual(JSON.parse(Buffer.from(data.SOURCE_ACCOUNT_BASE64,'base64').toString()),credentials)
  assert.equal(data.BACKUP_KEY,key)
  assert.equal(data.REPORTS_ID,'0')
  assert.deepEqual(missing({primary:'A'},data),approve?[]:['BACKUP_POLICY_APPROVED'])
 }
 assert.throws(()=>sheetId('https://example.org/'))
 assert.throws(()=>serialize({KEY:'test\nOTHER=unsafe'}))
 await assert.rejects(prepare(dir,env,async()=>{throw Error('private')}),e=>!e.message.includes('private'))
})
test('mobile sheet links and sanitized Sheets diagnostics',()=>{
 const {diagnostic}=require('../backup/phone-env.cjs')
 for(const url of ['https://docs.google.com/spreadsheets/u/1/d/examplebook1/edit','https://docs.google.com/spreadsheets/d/u/0/examplebook1/edit','https://drive.google.com/open?id=examplebook1','BOOK_ID=examplebook1']){
  assert.equal(sheetId(url),'examplebook1')
 }
 for(const [status,reason,code] of [[403,'SERVICE_DISABLED','API_OFF'],[403,'forbidden','ACCESS'],[404,'','NOT_FOUND'],[429,'','LIMIT'],[401,'','AUTH'],[500,'','GOOGLE']]){
  const msg=diagnostic({response:{status,data:{error:{message:'private',details:[{reason}]}}}},'test-project')
  assert(msg.startsWith(code))
  assert(!msg.includes('private'))
 }
})
