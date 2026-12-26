// In-memory provider doubles. Only used by the local regression tests.
const vm=require('node:vm'),fs=require('node:fs')
const {handler}=require('../api/letters')
const {store}=require('../server/storage')
delete process.env.DISCORD_WEBHOOK_URL
delete process.env.CONTROL_SERVICE_ACCOUNT_JSON
delete process.env.TURNSTILE_SITE_KEY
delete process.env.TURNSTILE_SECRET_KEY
delete process.env.VERCEL_ENV
const rows=[],assets=new Map()
const random=[],reports=[]
function tab(data,id){
 return {getSheetId:()=>id,getLastRow:()=>data.length+1,deleteRow:n=>data.splice(n-2,1),
 appendRow:r=>data.push(r),getRange:(i,col,count=data.length)=>({
 createTextFinder:key=>({matchEntireCell:()=>({findNext:()=>{
  const n=data.findIndex(r=>r[0]===key)
  return n<0?null:{getRow:()=>n+2}
 }})}),getValue:()=>i===1&&col===8?'Removal approval':data[i-2][col-1],setValue:v=>data[i-2][col-1]=v,
 getValues:()=>data.slice(i-2,i-2+count).map(row=>[...row])
 })}
}
const sheet=tab(rows,0)
const book={Xletter:sheet,RandomLetters:tab(random,1),Reports:tab(reports,2)}
const ctx={
 PropertiesService:{getScriptProperties:()=>({getProperty:key=>({XLETTER_SHEET_ID:'0',RandomLetters_ID:'1',Reports_ID:'2'})[key]||'test'})},
 SpreadsheetApp:{openById:()=>({getSheetByName:name=>book[name]}),flush(){}},
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 ContentService:{MimeType:{JSON:'json'},createTextOutput:value=>({setMimeType:()=>JSON.parse(value)})}
}
vm.runInNewContext(fs.readFileSync('google/Code.gs','utf8'),ctx)
const db=store(async(action,id,record,timeout,projection)=>{
 const result=ctx.doPost({parameter:{projection},postData:{contents:JSON.stringify({action,id,record,secret:'test'})}})
 if(!result.ok)throw Error('Sheets failed')
 return result.record
},()=>({doc:id=>({delete:async()=>assets.delete(id),create:async v=>assets.set(id,v),get:async()=>({data:()=>assets.get(id)})})}))
for(const name of ['APPS_SCRIPT_URL','APPS_SCRIPT_SECRET','FIREBASE_PROJECT_ID','FIREBASE_CLIENT_EMAIL','FIREBASE_PRIVATE_KEY'])process.env[name]='test'
module.exports={db,random,reports,ctx,sheet,api:handler(db,{randomMailbox:process.env.TEST_MAILBOX==="1"}),rows,assets}
