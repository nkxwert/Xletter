// Temporary production integration test. No HTTP handler, no letter URL.
const fs=require('node:fs')
const {randomBytes}=require('node:crypto')
const {store}=require('./server/storage')
const result={status:'not-run',calls:[]}
const id=randomBytes(32).toString('hex'),owner=randomBytes(32).toString('hex')
const db=store()
const orig=global.fetch
global.fetch=async(url,options)=>{
 const call={action:JSON.parse(options.body).action}
 result.calls.push(call)
 const start=Date.now()
 try{
  const res=await orig(url,options)
  call.status=res.status;call.redirect=res.redirected
  const body=await res.clone().text()
  try{call.body=JSON.parse(body).ok===true?'ok':'rejected'}
  catch{call.body=/quota|too many times/i.test(body)?'quota':/sign in|로그인/i.test(body)?'login':/permission|권한/i.test(body)?'access':'non-json'}
  return res
 }catch(e){call.body=e.name==='TimeoutError'?'timeout':'transport';throw e}
 finally{call.ms=Date.now()-start}
}
async function run(){
 if(process.env.VERCEL_ENV!=='production'||process.env.VERCEL_GIT_COMMIT_REF!=='main'||!process.env.VERCEL_GIT_COMMIT_MESSAGE?.startsWith('Check one disposable Sheets record'))return
 const text='Xletter QA · temporary test'
 const body={text,w:640,h:880,theme:0,font:'gowun',size:28,ink:'#38261e',bg:0,snow:true,adjust:[100,50,50],strokes:[],image:''}
 result.status='started'
 try{
  await db.save(id,body,{owner,expires:Date.now()+300000,policy:'xletter-v1',notice:'send-button-v2'})
  result.status='write'
 }catch{result.status='unconfirmed'}
 const row=await db.operation('get',id)
 if(!row){result.read='absent';return}
 if(row.owner!==owner||row.meta?.text!==text||row.checksum)return
 result.read='verified'
 for(let i=0;i<2;i++){
  try{await db.remove(id,owner)}catch{}
  if(!await db.operation('get',id)){result.cleanup='verified';return}
 }
 result.cleanup='unconfirmed'
}
run().catch(()=>{result.failed=true}).finally(()=>fs.writeFileSync('web/qa-once.json',JSON.stringify(result)))
