const test=require('node:test')
const assert=require('node:assert/strict')
const {TOTP,Secret}=require('otpauth')
const {handler}=require('../api/admin')
const {defaults}=require('../server/control')
function database(){
 const values=new Map()
 function doc(path){
  return {path,get:async()=>({data:()=>values.get(path)}),delete:async()=>values.delete(path),
   create:async v=>{assert(!values.has(path));if(v.expires instanceof Date)v.expires.toMillis=()=>v.expires.getTime();values.set(path,v)}}
 }
 const tx={get:r=>r.get(),set:(r,v)=>values.set(r.path,v),create:(r,v)=>{if(v.expires instanceof Date)v.expires.toMillis=()=>v.expires.getTime();values.set(r.path,v)},
  update:(r,v)=>values.set(r.path,{...values.get(r.path),...v}),delete:r=>values.delete(r.path)}
 return {...doc('root'),values,firestore:{runTransaction:f=>f(tx)},collection:name=>({
  doc:id=>doc(name+'/'+id),orderBy:()=>({limit:()=>({get:async()=>({docs:[]})})})
 })}
}
test('admin sign-in, second factor, session rotation, replay block and queue controls',async t=>{
 const root=database(),env={ADMIN_GOOGLE_ID:'test',ADMIN_GOOGLE_SECRET:'test',ADMIN_EMAIL:'operator@example.org',ADMIN_SUB:'123',ADMIN_TOTP:new Secret().base32,CONTROL_SERVICE_ACCOUNT_JSON:'test'}
 const prev={...process.env}
 Object.assign(process.env,env)
 t.after(()=>{for(const k of Object.keys(env))if(prev[k]===undefined)delete process.env[k];else process.env[k]=prev[k]})
 let payload={email:env.ADMIN_EMAIL,email_verified:true,sub:env.ADMIN_SUB}
 class Identity{
  generateAuthUrl(v){assert.equal(v.code_challenge_method,'S256');return v.state}
  async getToken(v){assert.equal(v.codeVerifier.length,43);return {tokens:{id_token:'mock'}}}
  async verifyIdToken(){return {getPayload:()=>payload}}
 }
 const api=handler(()=>root,()=>Identity)
 const jar={}
 async function call(action,body,query={},cookies=jar){
  const req={method:body?'POST':'GET',headers:{host:'xletter.kro.kr',origin:'https://xletter.kro.kr','content-type':'application/json','x-admin':'1'},
   query:{action,...query},cookies,body:body?{...body,action}:null}
  const res={status(n){this.code=n;return this},json(v){this.value=v},redirect(n,v){this.code=n;this.value=v},
   setHeader(k,v){if(k==='Set-Cookie')for(const c of [v].flat()){
    assert.match(c,/Secure; HttpOnly; SameSite=(Lax|Strict)/)
    if(c.includes('Max-Age=1800'))assert.match(c,/SameSite=Strict/)
    const [name,val]=c.split(';')[0].split('=')
    jar[name]=val
   }}}
  await api(req,res)
  return res
 }
 assert.equal((await call()).value.error,'LOGIN')
 assert.equal((await call('unknown')).code,403)
 assert.equal((await call('status')).code,401)
 const callback=async()=>call('callback',null,{state:(await call('login')).value,code:'test'})
 payload.email_verified=false
 assert.equal((await callback()).code,403)
 payload.email_verified=true
 assert.equal((await callback()).code,303)
 assert.equal((await call('status')).value.error,'OTP')
 assert.equal((await call('snapshot',{})).code,403)
 const old={...jar},code=new TOTP({secret:env.ADMIN_TOTP}).generate()
 assert.equal((await call('otp',{code})).code,200)
 assert.equal((await call('status',null,{},old)).code,401)
 assert.equal((await call('otp',{code})).code,403)
 assert.equal((await call('settings',{value:{...defaults,mirror:true}})).value.error,'VERIFY')
 root.values.set('root',{internalOnly:'hidden'})
 assert.equal((await call('status')).value.internalOnly,undefined)
 delete process.env.BACKUP_KEY
 assert.equal((await call('snapshot',{})).value.error,'BACKUP_SETUP')
 assert.equal((await call('status')).value.job,null)
 root.values.set('root',{job:{type:'check',attempt:0,time:123,owner:'private'}})
 assert.equal((await call('snapshot',{})).value.error,'BUSY')
 const {job}= (await call('status')).value
 assert.equal(job.owner,undefined)
 assert.equal((await call('cancelJob',{time:job.time})).code,200)
 assert.equal((await call('status')).value.job,null)
 const session=[...root.values.entries()].find(([name])=>name.startsWith('sessions/'))[1]
 session.verified-=301000
 assert.equal((await call('snapshot',{})).value.error,'OTP')
 assert.equal((await call('logout',{})).code,200)
 assert.equal((await call()).value.error,'LOGIN')
 assert.equal((await call('unknown')).code,403)
 assert.equal((await call('status')).code,401)
})
