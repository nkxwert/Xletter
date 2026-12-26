const {activeRetention}=require('./retention')
const {gzipSync,gunzipSync}=require('node:zlib')
const {createHash}=require('node:crypto')
const digest=data=>createHash('sha256').update(data).digest('hex')
const {firebaseConfig}=require('./firebaseConfig')
class StorageError extends Error {}
function assets(){
 const {getApps,initializeApp,cert}=require('firebase-admin/app')
 const {initializeFirestore}=require('firebase-admin/firestore')
 try{
  const app=getApps().find(a=>a.name==='xletter-assets')||
   initializeApp({credential:cert(firebaseConfig(process.env))},'xletter-assets')
  return initializeFirestore(app,{preferRest:true}).collection('xletterAssets')
 }catch{throw new StorageError('ASSETS_CONFIG')}
}
function assetError(error){
 if(error instanceof StorageError)return error
 const code={4:'TIMEOUT',5:'ASSETS_DB',7:'ASSETS_ACCESS',8:'ASSETS_LIMIT',14:'ASSETS_NETWORK',16:'ASSETS_AUTH'}[error?.code]
 return new StorageError(code||'ASSETS')
}
// Apps Script returns the JSON via a temporary, read-only ContentService URL.
// Never forward the POST body (including the shared secret) to a redirect.
async function sheet(action,id,record,timeout=20000,projection){
 const endpoint=new URL(process.env.APPS_SCRIPT_URL.trim())
 if(endpoint.origin!=='https://script.google.com'||endpoint.username||endpoint.password||
    !endpoint.pathname.endsWith('/exec'))throw new StorageError('SETUP')
 // Older Apps Script deployments ignore this hint. Always filter the result on the server too.
 if(action==='get'&&projection==='expiry')endpoint.searchParams.set('projection','expiry')
 const signal=AbortSignal.timeout(timeout)
 const options={method:'POST',redirect:'manual',signal,headers:{'Content-Type':'application/json'},
  body:JSON.stringify({secret:process.env.APPS_SCRIPT_SECRET,action,id,record})}
 let response
 try{
  response=await fetch(endpoint,options)
  if([301,302,303].includes(response.status)){
   const next=new URL(response.headers.get('location'),endpoint)
   if(next.origin!=='https://script.googleusercontent.com'||next.username||next.password)
    throw new StorageError('SHEETS_ACCESS')
   response=await fetch(next,{method:'GET',redirect:'error',signal})
  }
  if(response.status===429)throw new StorageError('SHEETS_LIMIT')
  if([401,403,404].includes(response.status))throw new StorageError('SHEETS_ACCESS')
  if(!response.ok)throw new StorageError('SHEETS_HTTP')
  const result=await response.json()
  if(result?.ok!==true)throw new StorageError(action==='put'?'SHEETS_WRITE':'SHEETS')
  return result.record
 }catch(error){
  if(error instanceof StorageError)throw error
  if(signal.aborted||error.name==='TimeoutError')throw new StorageError('TIMEOUT')
  if(error instanceof SyntaxError)throw new StorageError('SHEETS_FORMAT')
  const beforeConnect=['ENOTFOUND','EAI_AGAIN','ECONNREFUSED','UND_ERR_CONNECT_TIMEOUT'].includes(error.cause?.code)
  throw new StorageError(!response&&beforeConnect?'SHEETS_CONNECT':'SHEETS_NETWORK')
 }
}
function store(sheetRequest=sheet,collection=assets){
 return {
  operation:sheetRequest,
  async sweep(){
   const {due}=await sheetRequest('sweep','0'.repeat(64),{})
   for(const id of due){
    await collection().doc(id).delete()
    await sheetRequest('erase',id,{})
   }
   return {ok:true}
  },
  async save(id,{strokes,image,...meta},lifecycle){
   const record={meta,...lifecycle,letterId:id}
   if(strokes.length||image){
    const bytes=gzipSync(JSON.stringify({strokes,image}))
    if(bytes.length>950000)throw new RangeError('assets')
    try{await collection().doc(id).create({bytes,createdAt:new Date()})}
    catch(error){throw assetError(error)}
    record.checksum=digest(bytes)
   }
   const deadline=Date.now()+38500
   for(let attempt=0;attempt<2;attempt++){
    try{await sheetRequest('put',id,record,Math.min(20000,deadline-Date.now()));return}
    catch(error){
     const failure=error instanceof StorageError?error:
      new StorageError(error.name==='TimeoutError'?'TIMEOUT':'SHEETS')
     // A failed reply does not imply a failed write. Check the original row
     // before retrying, including the exact ID, owner and attachment digest.
     let row
     for(let check=0;check<2&&deadline-Date.now()>1000;check++){
      try{
       row=await sheetRequest('get',id,undefined,Math.min(8500,deadline-Date.now()))
       break
      }catch{ /* read-only recovery is safe to repeat */ }
     }
     if(record.owner&&row?.letterId===id&&row.owner===record.owner&&row.expires===record.expires&&
        row.unlimited===record.unlimited&&row.checksum===record.checksum&&row.meta&&!row.deleted&&!row.hidden)return
     if(attempt||row!==null||deadline-Date.now()<6000||
        !['SHEETS_CONNECT','SHEETS_LIMIT'].includes(failure.message))throw failure
     await new Promise(resolve=>setTimeout(resolve,1100))
    }
   }
  },
  async read(id,onDate){
   const row=await sheetRequest('get',id)
   if(row?.letterId&&row.letterId!==id)throw new StorageError('SHEETS_ROW')
   if(!row||row.hidden||row.deleteAt||row.deleted||!activeRetention(row))return null
   if(Number.isSafeInteger(row.createdAt)&&row.createdAt>0)onDate?.(row.createdAt)
   if(!row.checksum)return {...row.meta,strokes:[],image:''}
   const data=(await collection().doc(id).get()).data()
   if(!data||digest(data.bytes)!==row.checksum)throw Error('Incomplete letter')
   return {...row.meta,...JSON.parse(gunzipSync(data.bytes,{maxOutputLength:3500000}))}
  }
 }
}
module.exports={store,StorageError}
