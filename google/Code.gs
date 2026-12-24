// Run setup once from the Apps Script editor of a private spreadsheet.
function setup(){
 const props=PropertiesService.getScriptProperties()
 const book=SpreadsheetApp.getActiveSpreadsheet()
 const sheet=book.getSheetByName('Xletter')||book.insertSheet('Xletter')
 if(!sheet.getLastRow())sheet.appendRow(['ID','Created at','Letter JSON'])
 props.setProperty('BOOK_ID',book.getId())
 if(!props.getProperty('APPS_SCRIPT_SECRET'))
  props.setProperty('APPS_SCRIPT_SECRET',Utilities.getUuid()+Utilities.getUuid())
}
function doPost(e){
 function send(obj){return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)}
 try{
  const props=PropertiesService.getScriptProperties()
  const {secret,id,action,record}=JSON.parse(e.postData.contents)
  if(!secret||secret!==props.getProperty('APPS_SCRIPT_SECRET')||!/^[a-f0-9]{64}$/.test(id))return send({ok:false})
  const sheet=SpreadsheetApp.openById(props.getProperty('BOOK_ID')).getSheetByName('Xletter')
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
