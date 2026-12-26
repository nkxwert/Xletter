const test=require('node:test'),assert=require('node:assert/strict')
const {handler}=require('../api/letters')
const {store}=require('../server/storage')
const {hash,token}=require('../server/community')
const {expiryInfo}=require('../server/expiry')
const {ctx,rows}=require('./mock.cjs')
const key=token(),id=hash(key)
async function request(api,address,overrides={}){
 const res={headers:{},setHeader(k,v){this.headers[k]=v},status(code){this.code=code;return this},json(b){this.body=b}}
 await api({method:'GET',headers:{'x-letter-id':key,'x-vercel-forwarded-for':address},query:{action:'expiry'},...overrides},res)
 return res
}
test('expiry is metadata only, including fallback to older Apps Script',async t=>{
 const expires=Date.now()+60000
 const row={letterId:id,meta:{text:'private'},checksum:'secret',owner:'private-owner',notice:'expiry-v2',unlimited:false,expires}
 rows.push([id,new Date(),JSON.stringify(row)])
 t.after(()=>{rows.pop()})
 for(const projected of [true,false]){
  const api=handler(store(async(action,lookup,record,timeout,projection)=>{
   assert.equal(action,'get');assert.equal(lookup,id)
   const result=ctx.doPost({parameter:projected?{projection}:{},postData:{contents:JSON.stringify({action,id,secret:'test'})}})
   assert.equal(result.ok,true)
   assert.equal(!!result.record.meta,!projected)
   if(projected)assert(!JSON.stringify(result.record).includes('private'))
   return result.record
  },()=>assert.fail('no Firebase read')))
  const res=await request(api,token())
  assert.equal(res.code,200)
  assert.equal(res.headers['Cache-Control'],'private, no-store')
  assert.deepEqual(res.body,{state:'active',expires,now:res.body.now})
 }
})
test('expiry uses server clock, hides restricted records and rejects inconsistent retention',()=>{
 const row={meta:{},expires:2000,unlimited:false,notice:'expiry-v2'}
 assert.equal(expiryInfo(row,id,1999).state,'active')
 assert.equal(expiryInfo(row,id,2000).state,'expired')
 for(const patch of [{hidden:true},{deleteAt:2500},{deleted:true},{letterId:'other'},{expires:undefined},{unlimited:true},{expires:'bad'}])
  assert.equal(expiryInfo({...row,...patch},id,1000),null)
 assert.equal(expiryInfo({meta:{}},id).state,'legacy')
 assert.deepEqual(expiryInfo({...row,expires:undefined,unlimited:true},id),{state:'unlimited'})
})
test('lookup is GET-only, rejects cross-site, malformed and excess requests before the store',async()=>{
 let calls=0
 const api=handler({operation:async()=>{calls++;return null}}),addr=token()
 for(const [options,code] of [[{headers:{'sec-fetch-site':'cross-site'}},403],[{method:'POST'},400],[{headers:{'x-letter-id':'z'.repeat(22)}},400],[{query:{action:'expiry',id:key}},400]]){
  assert.equal((await request(api,token(),options)).code,code)
 }
 assert.equal(calls,0)
 for(let i=0;i<15;i++)assert.deepEqual((await request(api,addr)).body,{error:'MISSING'})
 assert.equal((await request(api,addr)).code,429)
 assert.equal(calls,15)
})
