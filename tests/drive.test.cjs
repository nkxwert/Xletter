const test=require('node:test')
const assert=require('node:assert/strict')
const {OAuth2Client}=require('google-auth-library')
const {drive,driveFailure}=require('../backup/cloud.cjs')
const env={DRIVE_A_FOLDER:'  "private_folder"\n',DRIVE_CLIENT_ID:' mock.apps.googleusercontent.com ',DRIVE_CLIENT_SECRET:' secret ',DRIVE_A_TOKEN:' refresh '}
test('Drive checks only OAuth, private folder metadata and space',async()=>{
 const calls=[]
 class Fake extends OAuth2Client{
  constructor(options){
   super(options)
   this.transporter.request=async req=>{
    const url=new URL(req.url)
    calls.push(url.pathname)
    if(url.hostname==='oauth2.googleapis.com'){
     assert.equal(req.data.get('refresh_token'),'refresh')
     assert.equal(req.data.get('client_secret'),'secret')
     return {data:{access_token:'mock',expires_in:3600}}
    }
    if(url.pathname.endsWith('private_folder'))return {data:{ownedByMe:true,shared:false,mimeType:'application/vnd.google-apps.folder'}}
    return {data:{storageQuota:{limit:'100',usage:'0'}}}
   }
  }
 }
 const client=await drive('A',env,Fake)
 assert.equal((await client.capacity()).used,0)
 assert.deepEqual(calls,['/token','/drive/v3/files/private_folder','/drive/v3/about'])
})
test('Drive failures expose only fixed labels',async()=>{
 for(const [status,error,label] of [[400,'invalid_grant','DRIVE_TOKEN'],[401,'invalid_client','DRIVE_CLIENT'],[403,{details:[{reason:'SERVICE_DISABLED'}]},'DRIVE_API'],[403,{},'DRIVE_ACCESS'],[404,{},'DRIVE_FOLDER'],[429,{},'DRIVE_LIMIT'],[503,{},'DRIVE_NETWORK']]){
  assert.equal(driveFailure({response:{status,data:{error}},message:'sensitive'},'DRIVE_FOLDER'),label)
 }
 class Fake{
  setCredentials(){}
  async getAccessToken(){throw {response:{data:{error:'invalid_grant'}},message:'sensitive'}}
 }
 await assert.rejects(drive('A',env,Fake),{message:'DRIVE_TOKEN'})
 await assert.rejects(drive('A',{...env,DRIVE_A_FOLDER:'!'},Fake),{message:'DRIVE_CONFIG'})
})
