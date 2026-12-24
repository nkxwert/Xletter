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
 const old=global.fetch
 t.after(()=>{global.fetch=old})
 global.fetch=async()=>({ok:true,json:async()=>({ok:false})})
 await assert.rejects(store().save(id,body,meta),/SHEETS_WRITE/)
 const db=store(()=>assert.fail(),()=>{throw Error('private provider error')})
 await assert.rejects(db.save(id,{...body,image:'photo'},meta),/ASSETS/)
})
