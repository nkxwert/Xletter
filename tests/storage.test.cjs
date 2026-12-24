const test=require('node:test')
const assert=require('node:assert/strict')
const {store}=require('../server/storage')
const body={text:'겨울',strokes:[],image:''}
const id='1'.repeat(64),meta={owner:'2'.repeat(64),expires:Date.now()+10000}
test('missing Apps Script reply recovers the original text letter without a second write',async()=>{
 const requests=[]
 let row
 const db=store(async(op,key,value)=>{
  assert.equal(key,id)
  requests.push(op)
  if(op==='put'){row=value;throw new Error('connection lost')}
  return row
 },()=>assert.fail('text should not contact Firebase'))
 await db.save(id,body,meta)
 assert.deepEqual(requests,['put','get'])
 assert.deepEqual(await db.read(id),body)
})
test('unconfirmed or mismatched writes never report success',async()=>{
 for(const row of [null,{...meta,meta:body,owner:'other'},{...meta,meta:body,deleted:true}]){
  const db=store(async op=>{
   if(op==='put')throw new DOMException('timeout','TimeoutError')
   return row
  })
  await assert.rejects(db.save(id,body,meta),/TIMEOUT/)
 }
})
test('Sheets rejection and Firebase errors are distinguished',async t=>{
 const endpoint=process.env.APPS_SCRIPT_URL
 process.env.APPS_SCRIPT_URL='https://script.google.com/macros/s/test/exec'
 t.after(()=>{if(endpoint===undefined)delete process.env.APPS_SCRIPT_URL;else process.env.APPS_SCRIPT_URL=endpoint})
 const old=global.fetch
 t.after(()=>{global.fetch=old})
 global.fetch=async()=>({ok:true,json:async()=>({ok:false})})
 await assert.rejects(store().save(id,body,meta),/SHEETS_WRITE/)
 const db=store(()=>assert.fail(),()=>{throw Error('private provider error')})
 await assert.rejects(db.save(id,{...body,image:'photo'},meta),/ASSETS/)
})
test('Google redirects carry no secret, blocked destinations receive nothing',async t=>{
 const old=global.fetch,endpoint=process.env.APPS_SCRIPT_URL
 process.env.APPS_SCRIPT_URL='https://script.google.com/macros/s/test/exec'
 t.after(()=>{global.fetch=old;if(endpoint===undefined)delete process.env.APPS_SCRIPT_URL;else process.env.APPS_SCRIPT_URL=endpoint})
 let destination='https://script.googleusercontent.com/macros/echo?test',posts=0,gets=0
 global.fetch=async(url,options)=>{
  if(options.method==='POST'){
   posts++
   assert.equal(options.redirect,'manual')
   return new Response(null,{status:302,headers:{location:destination}})
  }
  gets++
  assert.equal(url.origin,'https://script.googleusercontent.com')
  assert.equal(options.body,undefined)
  assert.equal(options.headers,undefined)
  return Response.json({ok:true,record:null})
 }
 assert.equal(await store().read(id),null)
 destination='https://example.org/'
 await assert.rejects(store().read(id),/SHEETS_ACCESS/)
 assert.equal(posts,2);assert.equal(gets,1)
})
test('only retry a throttled put after confirmation that no row exists',async()=>{
 const {StorageError}=require('../server/storage')
 let count=0
 const db=store(async(op,key,value)=>{
  assert.equal(key,id)
  if(op==='get')return null
  assert.equal(value.letterId,id)
  if(++count===1)throw new StorageError('SHEETS_LIMIT')
 })
 await db.save(id,body,meta)
 assert.equal(count,2)
})
test('readback recovers after transient failure, rejects a different letter',async()=>{
 let row,writes=0,reads=0
 const db=store(async(op,key,value)=>{
  if(op==='put'){writes++;row=value;throw Error('lost reply')}
  if(++reads===1)throw Error('temporary connection failure')
  return row
 })
 await db.save(id,body,meta)
 assert.equal(writes,1)
 assert.equal(reads,2)
 await assert.rejects(db.read('3'.repeat(64)),/SHEETS_ROW/)
})
