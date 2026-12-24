const test=require('node:test')
const assert=require('node:assert/strict')
const {api,rows}=require('./mock.cjs')
const letter={text:'겨울',w:640,h:880,theme:0,font:'gowun',size:28,ink:'#38261e',bg:1,snow:true,adjust:[100,50,50],strokes:[],image:''}
async function call(token,query){
 const out={setHeader(){},status(n){this.code=n;return this},json(r){this.data=r}}
 await api({method:query?'GET':'POST',query,body:letter,headers:{'x-vercel-forwarded-for':token?'192.0.2.1':'192.0.2.2','x-policy':'xletter-v2','x-letter-id':query?.id,'content-type':'application/json','x-turnstile-token':token}},out)
 return out
}
test('Turnstile protects writes, never shares secrets and leaves reads available',async t=>{
 process.env.TURNSTILE_SITE_KEY='public'
 assert.equal((await call()).code,503)
 process.env.TURNSTILE_SECRET_KEY='private'
 process.env.TURNSTILE_HOSTNAME='xletter-irl.vercel.app'
 assert.deepEqual((await call(null,{config:'turnstile'})).data,{enabled:true,siteKey:'public'})
 assert.equal((await call()).code,403)
 let result={success:true,action:'create_letter',hostname:'xletter-irl.vercel.app'}
 const original=fetch
 t.after(()=>global.fetch=original)
 global.fetch=async(url,options)=>{
  assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify')
  assert.equal(options.body.get('secret'),'private')
  assert.equal(options.body.get('response'),'widget')
  return {ok:true,json:async()=>result}
 }
 for(const override of [{success:false},{hostname:'example.org'},{hostname:'xletter.kro.kr.example.org'},{hostname:'kro.kr'},{hostname:undefined},{action:'other'}]){
  const prev=result;result={...prev,...override}
  assert.equal((await call('widget')).code,403)
  result=prev
 }
 assert.equal(rows.length,0)
 const saved=await call('widget')
 assert.equal(saved.code,201)
 result.hostname='xletter.kro.kr'
 assert.equal((await call('widget')).code,201)
 global.fetch=async()=>{throw Error('offline')}
 assert.equal((await call('widget')).code,502)
 assert.equal((await call(null,{id:saved.data.id})).code,200)
 assert.equal(rows.length,2)
})
test('missing production configuration blocks creation',async()=>{
 process.env.VERCEL_ENV='production'
 delete process.env.TURNSTILE_SITE_KEY
 delete process.env.TURNSTILE_SECRET_KEY
 assert.equal((await call()).code,503)
})
test('preview deployments also require Turnstile configuration',t=>{
 const previous=process.env.VERCEL_ENV
 t.after(()=>{if(previous)process.env.VERCEL_ENV=previous;else delete process.env.VERCEL_ENV})
 process.env.VERCEL_ENV='preview'
 assert.equal(require('../server/turnstile').config().error,'CAPTCHA_SETUP')
})
