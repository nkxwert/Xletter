// Run setup in the bound spreadsheet editor before deploying this version.
function setup(){
 const props=PropertiesService.getScriptProperties()
 const book=SpreadsheetApp.getActiveSpreadsheet()
 const bookId=props.getProperty('BOOK_ID')
 const tabId=props.getProperty('XLETTER_SHEET_ID')
 if(!book||(bookId&&bookId!==book.getId())||(tabId&&!bookId))
  throw Error('등록된 스프레드시트에서 실행해 주세요.')
 let sheet=book.getSheetByName('Xletter')
 if(tabId&&(!sheet||String(sheet.getSheetId())!==tabId))
  throw Error('등록된 Xletter 탭을 확인해 주세요.')
 if(!sheet)sheet=book.insertSheet('Xletter')
 const header=['ID','Created at','Letter JSON']
 if(!sheet.getLastRow())sheet.appendRow(header)
 else if(sheet.getRange(1,1,1,3).getValues()[0].some((v,i)=>v!==header[i]))
  throw Error('기존 Xletter 탭의 첫 행이 편지 저장 형식과 다릅니다.')
 props.setProperties({BOOK_ID:book.getId(),XLETTER_SHEET_ID:String(sheet.getSheetId())})
 if(!props.getProperty('APPS_SCRIPT_SECRET'))
  props.setProperty('APPS_SCRIPT_SECRET',Utilities.getUuid()+Utilities.getUuid())
}
function doPost(e){
 function send(obj){return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)}
 try{
  const props=PropertiesService.getScriptProperties()
  const body=JSON.parse(e.postData.contents)
  const {secret,id,action,record}=body
  const keys=action==='put'?['secret','id','action','record']:['secret','id','action']
  if(!['get','put'].includes(action)||typeof id!=='string'||
     Object.keys(body).some(key=>!keys.includes(key)))return send({ok:false})
  if(!secret||secret!==props.getProperty('APPS_SCRIPT_SECRET')||!/^[a-f0-9]{64}$/.test(id))return send({ok:false})
  const bookId=props.getProperty('BOOK_ID')
  const tabId=props.getProperty('XLETTER_SHEET_ID')
  if(!bookId||!tabId)return send({ok:false})
  const sheet=SpreadsheetApp.openById(bookId).getSheetByName('Xletter')
  if(!sheet||String(sheet.getSheetId())!==tabId)return send({ok:false})
  if(action==='put'){
   const json=JSON.stringify(record)
   if(!record.meta||json.length>48000)return send({ok:false})
   const lock=LockService.getScriptLock()
   lock.waitLock(8000)
   try{sheet.appendRow([id,new Date(),json]);SpreadsheetApp.flush()}finally{lock.releaseLock()}
   return send({ok:true})
  }
  if(action==='get'){
   const match=sheet.getRange('A:A').createTextFinder(id).matchEntireCell(true).findNext()
   return send({ok:true,record:match?JSON.parse(sheet.getRange(match.getRow(),3).getValue()):null})
  }
 }catch(err){}
 return send({ok:false})
}
