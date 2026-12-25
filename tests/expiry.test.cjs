const test=require('node:test'),assert=require('node:assert/strict')
const {api,rows,assets,ctx,db}=require('./mock.cjs')
const {hash,token}=require('../server/community')
const body={text:'겨울',w:640,h:880,theme:0,font:'gowun',size:28,ink:'#38261e',bg:1,snow:true,adjust:[100,50,50],strokes:[{tool:'pen',anchor:'page',size:3,sl:.5,color:'#112233',points:[[15,20],[24,44]]}],image:''}
async function send(minutes){
 const res={setHeader(){},status(n){this.code=n;return this},json(data){this.data=data}}
 await api({method:'POST',headers:{'x-policy':'xletter-v2','x-letter-minutes':minutes,'x-vercel-forwarded-for':token(),'content-type':'application/json'},body,query:{}},res)
 return res
}
test('expiry input, compatibility, asset cleanup and unlimited owner controls',async t=>{
 const now=Date.now,clock=now()
 let time=clock
 Date.now=()=>time
 ctx.Date=Date
 t.after(()=>{Date.now=now;delete ctx.Date;rows.length=0;assets.clear()})
 for(const invalid of ['0','-1','1.5','forever','52560001',''])assert.equal((await send(invalid)).code,400)
 assert.equal(rows.length,0)
 const standard=(await send()).data,short=(await send('1')).data,forever=(await send('never')).data
 assert.equal(standard.expires,clock+90*86400000)
 assert.equal(short.expires,clock+60000)
 assert.equal(forever.expires,null)
 const id=hash(forever.id),owner=hash(forever.manage)
 const read=letter=>db.read(hash(letter.id))
 time+=59999
 assert.ok(await read(short))
 time++
 assert.equal(await read(short),null)
 await db.sweep()
 assert.equal(assets.size,2)
 time+=365*86400000
 await db.sweep()
 assert.equal(rows.length,1)
 assert.deepEqual(await read(forever),body)
 assert.ok((await db.operation('schedule',id,{owner:hash(token())})).denied)
 assert.equal((await db.operation('schedule',id,{owner})).deleteAt,time+10*86400000)
 assert.equal(await read(forever),null)
 await db.operation('cancelDelete',id,{owner})
 assert.ok(await read(forever))
 await db.operation('schedule',id,{owner})
 time+=10*86400000
 await db.sweep()
 assert.equal(rows.length,0)
 assert.equal(assets.size,0)
})
test('explicit unlimited retention, legacy compatibility and incomplete timed records',async t=>{
 t.after(()=>{rows.length=0;assets.clear()})
 const {activeRetention}=require('../server/retention')
 assert.ok(activeRetention({notice:'expiry-v1'}))
 assert.ok(activeRetention({}))
 assert.ok(!activeRetention({notice:'expiry-v2'}))
 assert.ok(!activeRetention({notice:'expiry-v2',unlimited:true,expires:Date.now()-1}))
 const timed=(await send('525601')).data
 const id=hash(timed.id)
 const record=JSON.parse(rows[0][2])
 assert.equal(record.unlimited,false)
 delete record.expires
 rows[0][2]=JSON.stringify(record)
 assert.equal(await db.read(id),null)
 const {community}=require('../server/community')
 assert.ok((await community(db,'manage',{body:{id:timed.id},headers:{'x-private-key':timed.manage}})).missing)
})
test('report hides unlimited letter even after owner cancels deletion',async t=>{
 const {community}=require('../server/community')
 const {reports}=require('./mock.cjs')
 t.after(()=>{rows.length=0;assets.clear();reports.length=0})
 const {id,manage}= (await send('never')).data
 assert.ok(JSON.parse(rows[0][2]).unlimited)
 const call=(op,key)=>community(db,op,{body:{id},headers:{'x-private-key':key}})
 for(const op of ['manage','delete','cancelDelete']){
  const result=await call(op,id)
  assert.ok(result.denied||result.missing)
 }
 assert.ok(await db.read(hash(id)))
 const reply=await community(db,'contact',{body:{kind:'report',message:'review',target:id},headers:{}})
 assert.ok(reply.sent)
 assert.equal(await db.read(hash(id)),null)
 assert.ok((await call('delete',manage)).deleteAt)
 assert.equal((await call('cancelDelete',manage)).deleteAt,null)
 assert.equal(await db.read(hash(id)),null)
})
test('unlimited sends require captcha and obey payload limits and rate limits',async t=>{
 const env=['TURNSTILE_SITE_KEY','TURNSTILE_SECRET_KEY']
 const old=env.map(k=>process.env[k])
 t.after(()=>{env.forEach((k,i)=>{if(old[i]===undefined)delete process.env[k];else process.env[k]=old[i]})})
 for(const name of env)process.env[name]='test'
 const addr=token()
 async function submit(data){
  const res={setHeader(){},status(n){this.code=n;return this},json(v){this.data=v}}
  await api({method:'POST',query:{},body:data,headers:{'x-policy':'xletter-v2','content-type':'application/json','x-letter-minutes':'never','x-vercel-forwarded-for':addr}},res)
  return res.code
 }
 assert.equal(await submit({...body,text:'a'.repeat(6001)}),400)
 assert.equal(await submit({...body,strokes:Array(5001).fill(body.strokes[0])}),400)
 for(let i=0;i<8;i++)assert.equal(await submit(body),403)
 assert.equal(await submit(body),429)
 assert.equal(rows.length,0)
 assert.equal(assets.size,0)
})
