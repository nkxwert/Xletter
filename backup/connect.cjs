// Run on a trusted local machine. Secrets go to a new owner-only file, never stdout.
const {OAuth2Client}=require('google-auth-library')
const {randomBytes}=require('node:crypto')
const fs=require('node:fs'),path=require('node:path')
const [name,out]=process.argv.slice(2)
if(!['A','B','admin'].includes(name)||!out||path.resolve(out).startsWith(process.cwd()+'/')||fs.existsSync(out))throw Error('Choose A, B or admin and a new file outside this directory')
const url='http://127.0.0.1:49577/oauth'
const client=new OAuth2Client(process.env.DRIVE_CLIENT_ID,process.env.DRIVE_CLIENT_SECRET,url)
const state=randomBytes(32).toString('base64url')
const server=require('node:http').createServer(async(req,res)=>{
 const q=new URL(req.url,url)
 if(req.headers.host!=='127.0.0.1:49577'||q.pathname!=='/oauth'||q.searchParams.get('state')!==state||!q.searchParams.get('code')){
  res.writeHead(403);res.end();return
 }
 server.close()
 try{
  const {tokens}=await client.getToken(q.searchParams.get('code'))
  client.setCredentials(tokens)
  let value
  if(name==='admin'){
   const info=(await client.verifyIdToken({idToken:tokens.id_token,audience:process.env.DRIVE_CLIENT_ID})).getPayload()
   if(!info.email_verified)throw Error('EMAIL')
   value='ADMIN_EMAIL='+info.email+'\nADMIN_SUB='+info.sub+'\n'
  }else{
   if(!tokens.refresh_token)throw Error('TOKEN')
   const {data}=await client.request({url:'https://www.googleapis.com/drive/v3/files',method:'POST',data:{name:'Xletter backups '+name,mimeType:'application/vnd.google-apps.folder'}})
   value='DRIVE_'+name+'_FOLDER='+data.id+'\nDRIVE_'+name+'_TOKEN='+tokens.refresh_token+'\n'
  }
  fs.writeFileSync(out,value,{mode:0o600,flag:'wx'})
  res.end('Saved locally. Close this window.')
 }catch{res.writeHead(500);res.end('Setup failed.');process.exitCode=1}
})
server.listen(49577,'127.0.0.1',()=>console.log(client.generateAuthUrl({state,prompt:'consent select_account',access_type:name==='admin'?'online':'offline',scope:name==='admin'?['openid','email']:['https://www.googleapis.com/auth/drive.file']})))
setTimeout(()=>server.close(),300000).unref()
