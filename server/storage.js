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
async function sheet(action,id,record){
 const response=await fetch(process.env.APPS_SCRIPT_URL,{
  method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({secret:process.env.APPS_SCRIPT_SECRET,action,id,record}),
  signal:AbortSignal.timeout(20000)
 })
 if(!response.ok)throw Error('Sheets unavailable')
 const result=await response.json()
 if(result.ok!==true)throw Error('Sheets error')
 return result.record
}
function store(sheetRequest=sheet,collection=assets){
 return {
  async save(id,{strokes,image,...meta}){
   if(!strokes.length&&!image)return sheetRequest('put',id,{meta})
   const bytes=gzipSync(JSON.stringify({strokes,image}))
   if(bytes.length>950000)throw new RangeError('assets')
   const ref=collection().doc(id)
   await ref.create({bytes,createdAt:new Date()})
   // A timeout can occur after Sheets has committed. Keep assets on ambiguous failures.
   await sheetRequest('put',id,{meta,checksum:digest(bytes)})
  },
  async read(id){
   const row=await sheetRequest('get',id)
   if(!row)return null
   if(!row.checksum)return {...row.meta,strokes:[],image:''}
   const data=(await collection().doc(id).get()).data()
   if(!data||digest(data.bytes)!==row.checksum)throw Error('Incomplete letter')
   return {...row.meta,...JSON.parse(gunzipSync(data.bytes,{maxOutputLength:3500000}))}
  }
 }
}
module.exports={store}
