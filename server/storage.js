const {gzipSync,gunzipSync}=require('node:zlib')
const {createHash}=require('node:crypto')
const digest=data=>createHash('sha256').update(data).digest('hex')
function assets(){
 const {getApps,initializeApp,cert}=require('firebase-admin/app')
 const {getFirestore}=require('firebase-admin/firestore')
 const env=process.env
 const app=getApps()[0]||initializeApp({credential:cert({
  projectId:env.FIREBASE_PROJECT_ID,clientEmail:env.FIREBASE_CLIENT_EMAIL,
  privateKey:env.FIREBASE_PRIVATE_KEY.replace(/\\n/g,'\n')
 })})
 return getFirestore(app).collection('xletterAssets')
}
class StorageError extends Error {}
async function sheet(action,id,record,timeout=20000){
 const response=await fetch(process.env.APPS_SCRIPT_URL,{
  method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({secret:process.env.APPS_SCRIPT_SECRET,action,id,record}),
  signal:AbortSignal.timeout(timeout)
 })
 if(!response.ok)throw Error('Sheets unavailable')
 const result=await response.json()
 if(result.ok!==true)throw new StorageError(action==='put'?'SHEETS_WRITE':'SHEETS')
 return result.record
}
function store(sheetRequest=sheet,collection=assets){
 return {
  operation:sheetRequest,
  async remove(id,owner){
   const result=await sheetRequest('mark',id,{owner})
   if(result.denied||result.missing)return result
   if(result.asset)await collection().doc(id).delete()
   return sheetRequest('erase',id,{owner})
  },
  async sweep(){
   const {due}=await sheetRequest('sweep','0'.repeat(64),{})
   for(const id of due){
    await collection().doc(id).delete()
    await sheetRequest('erase',id,{})
   }
   return {ok:true}
  },
  async save(id,{strokes,image,...meta},lifecycle){
   const record={meta,...lifecycle}
   if(strokes.length||image){
    const bytes=gzipSync(JSON.stringify({strokes,image}))
    if(bytes.length>950000)throw new RangeError('assets')
    try{await collection().doc(id).create({bytes,createdAt:new Date()})}
    catch{throw new StorageError('ASSETS')}
    record.checksum=digest(bytes)
   }
   try{await sheetRequest('put',id,record)}
   catch(error){
    // Apps Script can append the row and then lose the HTTP response.
    // Read back this exact ID once. Never blindly repeat appendRow.
    let row
    try{row=await sheetRequest('get',id,undefined,10000)}catch{}
    if(record.owner&&row?.owner===record.owner&&row.expires===record.expires&&
       row.checksum===record.checksum&&row.meta&&!row.deleted&&!row.hidden)return
    if(error instanceof StorageError)throw error
    throw new StorageError(error.name==='TimeoutError'?'TIMEOUT':'SHEETS')
   }
  },
  async read(id){
   const row=await sheetRequest('get',id)
   if(!row||row.hidden||row.deleted||row.expires<=Date.now())return null
   if(!row.checksum)return {...row.meta,strokes:[],image:''}
   const data=(await collection().doc(id).get()).data()
   if(!data||digest(data.bytes)!==row.checksum)throw Error('Incomplete letter')
   return {...row.meta,...JSON.parse(gunzipSync(data.bytes,{maxOutputLength:3500000}))}
  }
 }
}
module.exports={store,StorageError}
