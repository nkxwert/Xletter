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
  const ops=['adminHealth','adminList','adminReview','schedule','manage','cancelDelete','erase','sweep','contact','ticket','submit','inbox','flag','react','withdraw']
  const keys=action!=='get'?['secret','id','action','record']:['secret','id','action']
  if(!['get','put',...ops].includes(action)||typeof id!=='string'||
     Object.keys(body).some(key=>!keys.includes(key)))return send({ok:false})
  if(!secret||secret!==props.getProperty('APPS_SCRIPT_SECRET')||!/^[a-f0-9]{64}$/.test(id))return send({ok:false})
  const bookId=props.getProperty('BOOK_ID')
  const tabId=props.getProperty('XLETTER_SHEET_ID')
  if(!bookId||!tabId)return send({ok:false})
  const book=SpreadsheetApp.openById(bookId)
  const sheet=book.getSheetByName('Xletter')
  if(!sheet||String(sheet.getSheetId())!==tabId)return send({ok:false})
  if(ops.includes(action)){
   const lock=LockService.getScriptLock()
   lock.waitLock(8000)
   try{
    const result=community_(book,props,sheet,action,id,record||{})
    SpreadsheetApp.flush()
    return send({ok:true,record:result})
   }finally{lock.releaseLock()}
  }
  if(action==='put'){
   const json=JSON.stringify(record)
   if(!record.meta||json.length>48000)return send({ok:false})
   const lock=LockService.getScriptLock()
   lock.waitLock(8000)
   try{
    // Reject duplicate IDs under the same lock used for deletion and cleanup.
    if(record.letterId&&record.letterId!==id)return send({ok:false})
    if(row_(sheet,id))return send({ok:false})
    sheet.appendRow([id,new Date(),json])
    SpreadsheetApp.flush()
   }finally{lock.releaseLock()}
   return send({ok:true})
  }
  if(action==='get'){
   // Read the ID and payload together. A concurrent row deletion can shift
   // the index between finding a match and reading the payload.
   for(let attempt=0;attempt<2;attempt++){
    const n=row_(sheet,id)
    if(!n)return send({ok:true,record:null})
    const [storedId,created,json]=sheet.getRange(n,1,1,3).getValues()[0]
    if(storedId===id){
     const value=JSON.parse(json)
     if(e.parameter&&e.parameter.projection==='expiry'){
      const {letterId,notice,unlimited,expires,hidden,deleteAt,deleted}=value
      return send({ok:true,record:{letterId,notice,unlimited,expires,hidden,deleteAt,deleted,hasMeta:!!value.meta}})
     }
     if(!value.createdAt&&created instanceof Date)value.createdAt=created.getTime()
     return send({ok:true,record:value})
    }
   }
   return send({ok:false})
  }
 }catch(err){}
 return send({ok:false})
}

// Extra tabs are created and pinned only from the bound spreadsheet editor.
function setupCommunity(){
 setup()
 const props=PropertiesService.getScriptProperties()
 const book=SpreadsheetApp.getActiveSpreadsheet()
 const tabs={
  RandomLetters:['ID','Created','Browser','Status','Letter JSON','Partner','Reaction','Expires'],
  Reports:['Ticket','Created','Category','Details JSON','Target','Reply','Expires']
 }
 for(const name of Object.keys(tabs)){
  const key=name+'_ID',pin=props.getProperty(key)
  let tab=book.getSheetByName(name)
  if(pin&&(!tab||String(tab.getSheetId())!==pin))throw Error('등록 탭 확인 필요 '+name)
  if(!tab)tab=book.insertSheet(name)
  const columns=tabs[name]
  if(!tab.getLastRow())tab.appendRow(columns)
  else if(tab.getRange(1,1,1,columns.length).getValues()[0].some((v,i)=>v!==columns[i]))throw Error('열 확인 필요 '+name)
  if(name==='Reports'){
   const header=tab.getRange(1,8)
   if(!header.isBlank()&&header.getValue()!=='Removal approval')throw Error('Reports H열 확인 필요')
   header.setValue('Removal approval')
  }
  props.setProperty(key,String(tab.getSheetId()))
 }
}
function extra_(book,props,name){
 const tab=book.getSheetByName(name)
 if(!tab||String(tab.getSheetId())!==props.getProperty(name+'_ID'))throw Error('setupCommunity')
 return tab
}
function row_(tab,id){
 const hit=tab.getRange('A:A').createTextFinder(id).matchEntireCell(true).findNext()
 return hit?hit.getRow():0
}
function rows_(tab,n){
 return tab.getLastRow()<2?[]:tab.getRange(2,1,tab.getLastRow()-1,n).getValues()
}
function community_(book,props,direct,action,id,r){
 const now=Date.now(),month=30*86400000
 const random=()=>extra_(book,props,'RandomLetters')
 const reports=()=>extra_(book,props,'Reports')
 const hold=10*86400000
 if(action==='adminHealth'||action==='adminList'||action==='adminReview'){
  if(!r.admin||r.admin!==props.getProperty('ADMIN_SCRIPT_SECRET'))throw Error('denied')
  const tab=reports()
  if(tab.getRange(1,8).getValue()!=='Removal approval')throw Error('setupCommunity')
  if(action==='adminHealth')return {ready:true}
  if(action==='adminList'){
   const open=rows_(tab,8).filter(a=>a[6]>now)
   return {total:direct.getLastRow()-1,count:open.length,items:open.reverse().map(a=>({
    id:a[0],time:Number(a[1]),kind:a[2],message:String(JSON.parse(a[3]).message||'').slice(0,500),
    reply:String(a[5]).slice(0,1500),approved:a[7]==='approved'
   }))}
  }
  const n=row_(tab,id)
  if(!n||tab.getRange(n,7).getValue()<=now)throw Error('missing')
  const kind=tab.getRange(n,3).getValue()
  if(r.decision==='reply'&&typeof r.reply==='string'&&r.reply.trim()&&r.reply.length<=1500&&!/^[\s]*[=+@-]/.test(r.reply)){
   tab.getRange(n,6).setValue(r.reply)
  }else if(kind==='removal'&&['approve','revoke'].includes(r.decision)){
   tab.getRange(n,8).setValue(r.decision==='approve'?'approved':'')
  }else if(kind==='report'&&['hide','dismiss'].includes(r.decision)){
   const target=tab.getRange(n,5).getValue(),index=row_(direct,target)
   if(!index)throw Error('missing')
   const cell=direct.getRange(index,3),data=JSON.parse(cell.getValue())
   if(data.deleted||data.letterId&&data.letterId!==target)throw Error('missing')
   data.hidden=r.decision==='hide'
   cell.setValue(JSON.stringify(data))
  }else throw Error('decision')
  return {ok:true}
 }
 if(['schedule','manage','cancelDelete','erase'].includes(action)){
  const n=row_(direct,id)
  if(!n)return {missing:true}
  const cell=direct.getRange(n,3),data=JSON.parse(cell.getValue())
  if(action==='erase'){
   if(!data.deleted||!(data.expires<=now))return {denied:true}
   direct.deleteRow(n)
   return {deleted:true}
  }
  if(!r.owner||r.owner!==data.owner||data.deleted||data.expires<=now)return {denied:true}
  if(action==='schedule'&&!data.deleteAt){
   data.deleteAt=Math.min(now+hold,data.expires||Infinity)
   cell.setValue(JSON.stringify(data))
  }
  if(action==='cancelDelete'){
   if(!data.deleteAt||data.deleteAt<=now)return {denied:true}
   delete data.deleteAt
   cell.setValue(JSON.stringify(data))
  }
  return {deleteAt:data.deleteAt||null}
 }
 if(action==='sweep'){
  const approved=new Set()
  const inbox=reports()
  const review=inbox.getRange(1,8).getValue()==='Removal approval'
  for(const [tab,cols] of [[random(),8],[inbox,7]]){
   const entries=rows_(tab,tab===inbox&&review?8:cols)
   for(let i=entries.length-1;i>=0;i--){
    const row=entries[i]
    if(tab===inbox&&review&&row[2]==='removal'&&row[7]==='approved'&&
       Number(row[1])>0&&Number(row[1])+hold<=now&&/^[a-f0-9]{64}$/.test(row[4]))approved.add(row[4])
    if(row[cols-1]&&Number(row[cols-1])<=now)tab.deleteRow(i+2)
   }
  }
  const due=[]
  const entries=rows_(direct,3)
  for(let i=entries.length-1;i>=0;i--){
   let item
   try{item=JSON.parse(entries[i][2])}catch{continue}
   if(!item||(item.letterId&&item.letterId!==entries[i][0]))continue
   if(!(item.expires&&item.expires<=now)&&!(item.deleteAt&&item.deleteAt<=now)&&!approved.has(entries[i][0]))continue
   if(item.checksum){
    direct.getRange(i+2,3).setValue(JSON.stringify({deleted:true,expires:now,checksum:item.checksum}))
    due.push(entries[i][0])
   }else direct.deleteRow(i+2)
  }
  return {due}
 }
 if(action==='ticket'){
  const tab=reports(),n=row_(tab,id)
  if(!n||tab.getRange(n,7).getValue()<=now)return {missing:true}
  return {reply:String(tab.getRange(n,6).getValue()).slice(0,1500)}
 }
 if(action==='contact'){
  const tab=reports()
  if(r.target){
   const n=row_(direct,r.target)
   if(!n)return {missing:true}
   const cell=direct.getRange(n,3),data=JSON.parse(cell.getValue())
   if(data.deleted)return {missing:true}
   if(r.kind==='report'){data.hidden=true;cell.setValue(JSON.stringify(data))}
  }
  tab.appendRow([id,new Date(),r.kind,JSON.stringify({message:r.message,policy:r.policy}),r.target||'','',now+month])
  return {sent:true}
 }
 const tab=random(),all=rows_(tab,8)
 const own=all.filter(a=>a[2]===id&&a[7]>now)
 if(action==='submit'){
  const day=t=>Math.floor((Number(t)+32400000)/86400000)
  if(own.filter(a=>day(a[1])===day(now)).length>=3)return {limit:true}
  tab.appendRow([r.key,new Date(),id,'pending',JSON.stringify(r.letter),'','',now+month])
  return {sent:true}
 }
 const index=key=>all.findIndex(a=>a[0]===key)
 const set=(a,c,v)=>{tab.getRange(index(a[0])+2,c+1).setValue(v);a[c]=v}
 if(action==='inbox'){
  for(const a of own){
   if(a[3]!=='approved'||a[5])continue
   const pool=all.filter(b=>b[2]!==id&&b[3]==='approved'&&!b[5]&&b[7]>now)
   if(!pool.length)break
   const b=pool[Math.floor(Math.random()*pool.length)]
   set(a,5,b[0]);set(b,5,a[0])
  }
  return {items:own.map(a=>{
   const b=all[index(a[5])]
   const visible=a[3]==='approved'&&b&&b[5]===a[0]&&b[3]==='approved'&&b[7]>now
   return {key:a[0],status:a[3],reaction:a[6],created:Number(a[1]),
    letter:visible?JSON.parse(b[4]):null,reacted:visible?b[6]:'',paired:!!a[5]}
  })}
 }
 const a=own.find(item=>item[0]===r.key)
 if(!a)return {missing:true}
 if(action==='withdraw'){
  set(a,4,'{}');set(a,3,'withdrawn');set(a,6,'')
  return {sent:true}
 }
 const b=all[index(a[5])]
 if(!b||b[5]!==a[0]||b[3]!=='approved'||a[3]!=='approved'||b[7]<=now)return {missing:true}
 if(action==='react'){set(b,6,r.reaction);return {sent:true}}
 if(action==='flag'){
  const out=reports()
  set(b,3,'reported')
  out.appendRow([r.ticket,new Date(),'random',JSON.stringify({message:r.message}),b[0],'',now+month])
  return {sent:true}
 }
 throw Error('unsupported')
}
