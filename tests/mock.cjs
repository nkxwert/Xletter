// In-memory provider doubles. Only used by the local regression tests.
const vm=require('node:vm'),fs=require('node:fs')
const {handler}=require('../api/letters')
const {store}=require('../server/storage')
const rows=[],assets=new Map()
const sheet={getSheetId:()=>0,appendRow:r=>rows.push(r),getRange:(i,col)=>({
 createTextFinder:id=>({matchEntireCell:()=>({findNext:()=>{
  const n=rows.findIndex(r=>r[0]===id)
  return n<0?null:{getRow:()=>n+1}
 }})}),getValue:()=>rows[i-1][col-1]
})}
const ctx={
 PropertiesService:{getScriptProperties:()=>({getProperty:key=>key==='XLETTER_SHEET_ID'?'0':'test'})},
 SpreadsheetApp:{openById:()=>({getSheetByName:()=>sheet}),flush(){}},
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 ContentService:{MimeType:{JSON:'json'},createTextOutput:value=>({setMimeType:()=>JSON.parse(value)})}
}
vm.runInNewContext(fs.readFileSync('google/Code.gs','utf8'),ctx)
const db=store(async(action,id,record)=>{
 const result=ctx.doPost({postData:{contents:JSON.stringify({action,id,record,secret:'test'})}})
 if(!result.ok)throw Error('Sheets failed')
 return result.record
},()=>({doc:id=>({create:async v=>assets.set(id,v),get:async()=>({data:()=>assets.get(id)})})}))
for(const name of ['APPS_SCRIPT_URL','APPS_SCRIPT_SECRET','FIREBASE_PROJECT_ID','FIREBASE_CLIENT_EMAIL','FIREBASE_PRIVATE_KEY'])process.env[name]='test'
module.exports={ctx,sheet,api:handler(db),rows,assets}
