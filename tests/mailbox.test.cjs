const test=require('node:test'),assert=require('node:assert/strict')
const {handler}=require('../api/letters')
const admin=require('../api/admin').handler
test('mailbox menu is public status only and a stale page cannot use closed exchange',async()=>{
 let open=true
 const api=handler({}, {randomMailbox:async()=>open})
 const res={setHeader(){},status(n){this.n=n;return this},json(v){return v}}
 const menu=()=>api({method:'GET',headers:{},query:{config:'mailbox'}},res)
 assert.deepEqual(await menu(),{randomMailbox:true})
 open=false
 assert.deepEqual(await menu(),{randomMailbox:false})
 for(const action of ['submit','inbox','withdraw','flag','react']){
  assert.deepEqual(await api({method:'POST',headers:{},query:{action}},res),{error:'DISABLED'})
 }
})
test('admin switch requires recent OTP, strict boolean and atomic audit entry',async t=>{
 for(const k of ['ADMIN_GOOGLE_ID','ADMIN_GOOGLE_SECRET','ADMIN_EMAIL','ADMIN_SUB','ADMIN_TOTP','CONTROL_SERVICE_ACCOUNT_JSON']){
  const prev=process.env[k]
  t.after(()=>{if(prev===undefined)delete process.env[k];else process.env[k]=prev})
  process.env[k]='a'.repeat(32)
 }
 const writes=[]
 let verified=Date.now()-310000
 const root={collection:name=>({doc:()=>name==='audit'?'audit':{get:async()=>({data:()=>({sub:process.env.ADMIN_SUB,verified,expires:{toMillis:()=>Date.now()+60000}})})}}),
 firestore:{batch:()=>({set:(ref,v,opt)=>{assert.equal(ref,root);assert.ok(opt.merge);writes.push(v)},create:(ref,v)=>{assert.equal(ref,'audit');writes.push(v.decision)},commit:async()=>writes.push('commit')})}}
 const api=admin(()=>root)
 const res={setHeader(){},status(n){this.n=n;return this},json(v){return v}}
 const run=enabled=>api({method:'POST',headers:{host:'xletter.kro.kr',origin:'https://xletter.kro.kr','content-type':'application/json','x-admin':'1'},cookies:{'__Host-xadmin':'a'.repeat(43)},body:{action:'mailbox',enabled}},res)
 assert.equal((await run(true)).error,'OTP')
 verified=Date.now()
 assert.equal((await run('false')).error,'INVALID')
 assert.equal(writes.length,0)
 for(const v of [true,false])assert.equal((await run(v)).ok,true)
 assert.deepEqual(writes,[{randomMailbox:true},'켜기','commit',{randomMailbox:false},'끄기','commit'])
})
