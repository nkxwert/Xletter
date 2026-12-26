// Run on a trusted local machine. Secrets go to a new owner-only file, never stdout.
const {OAuth2Client}=require('google-auth-library')
const {randomBytes,createHash}=require('node:crypto')
const fs=require('node:fs'),path=require('node:path')
const [name,out]=process.argv.slice(2)
if(!['A','B','admin'].includes(name)||!out||path.resolve(out).startsWith(process.cwd()+'/')||fs.existsSync(out))throw Error('Choose A, B or admin and a new file outside this directory')
const url='http://127.0.0.1:49577/oauth'
const admin=name==='admin'&&(process.env.ADMIN_GOOGLE_ID!==undefined||process.env.ADMIN_GOOGLE_SECRET!==undefined)
const clientId=(process.env[admin?'ADMIN_GOOGLE_ID':'DRIVE_CLIENT_ID']||'').trim()
const clientSecret=(process.env[admin?'ADMIN_GOOGLE_SECRET':'DRIVE_CLIENT_SECRET']||'').trim()
if(!/^[a-zA-Z0-9-]+\.apps\.googleusercontent\.com$/.test(clientId)||!clientSecret||/[\s"']/.test(clientSecret)||clientSecret.includes('…')||clientSecret.includes('••')){
 console.error('CONFIG · Client ID와 Client secret 원문을 따옴표 없이 입력하세요.')
 process.exit(1)
}
const client=new OAuth2Client({clientId,clientSecret,redirectUri:url})
const codeVerifier=randomBytes(32).toString('base64url')
const code_challenge=createHash('sha256').update(codeVerifier).digest('base64url')
let used=false
const state=randomBytes(32).toString('base64url')
const server=require('node:http').createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Type','text/plain; charset=utf-8')
 const q=new URL(req.url,url)
 if(used||req.method!=='GET'||req.headers.host!=='127.0.0.1:49577'||q.pathname!=='/oauth'||q.searchParams.get('state')!==state){
  res.writeHead(403);res.end();return
 }
 used=true
 server.close()
 let stage='AUTH'
 if(!q.searchParams.get('code')){
  res.end('AUTH · 승인이 취소됐어요. 새 링크로 다시 시도하세요.')
  process.exitCode=1
  return
 }
 try{
  stage='TOKEN'
  const {tokens}=await client.getToken({code:q.searchParams.get('code'),codeVerifier})
  client.setCredentials(tokens)
  let value
  if(name==='admin'){
   stage='VERIFY'
   const info=(await client.verifyIdToken({idToken:tokens.id_token,audience:clientId})).getPayload()
   if(info?.email_verified!==true||!info.email||!info.sub)throw Error('EMAIL')
   value='ADMIN_EMAIL='+info.email+'\nADMIN_SUB='+info.sub+'\n'
  }else{
   if(!tokens.refresh_token)throw Error('TOKEN')
   stage='DRIVE'
   const {data}=await client.request({url:'https://www.googleapis.com/drive/v3/files',method:'POST',data:{name:'Xletter backups '+name,mimeType:'application/vnd.google-apps.folder'}})
   value='DRIVE_'+name+'_FOLDER='+data.id+'\nDRIVE_'+name+'_TOKEN='+tokens.refresh_token+'\n'
  }
  stage='SAVE'
  fs.writeFileSync(out,value,{mode:0o600,flag:'wx'})
  console.log('저장 완료 · '+path.basename(out))
  res.end('저장 완료. 이 창을 닫아도 돼요.')
 }catch(e){
  const message=require('./connect-error.cjs')(stage,e)
  console.error(message)
  res.writeHead(500);res.end(message);process.exitCode=1
 }
})
server.on('error',()=>{console.error('PORT · 이전 연결 화면에서 Ctrl+C를 누르고 다시 실행하세요.');process.exitCode=1})
server.listen(49577,'127.0.0.1',()=>console.log(client.generateAuthUrl({state,code_challenge,code_challenge_method:'S256',prompt:'consent select_account',access_type:name==='admin'?'online':'offline',scope:name==='admin'?['openid','email']:['https://www.googleapis.com/auth/drive.file']})))
setTimeout(()=>server.close(),300000).unref()
