const test=require('node:test'),assert=require('node:assert/strict')
const {db,api,random,reports,rows,assets}=require('./mock.cjs')
const {hash,token}=require('../server/community')
const one=token(),two=token()
const handler=require('../api/letters').handler
const enabled=handler(db,{randomMailbox:true})
const disabled=handler(db,{randomMailbox:false})
test('paused mailbox denies all exchange operations before storage',async()=>{
 for(const op of ['inbox','submit','flag','react','withdraw']){
  const res=await run(op,one,{},true,disabled)
  assert.equal(res.code,404)
  assert.equal(res.data.error,'DISABLED')
 }
 assert.equal(random.length,0)
})
async function run(action,secret,body={},consent=true,endpoint=enabled){
 const out={setHeader(){},status(code){this.code=code;return this},json(result){this.data=result}}
 await endpoint({method:'POST',query:{action},headers:{'content-type':'application/json','x-policy':consent?'xletter-v2':'','x-private-key':secret,'x-vercel-forwarded-for':secret},body},out)
 return out
}
const letter={text:'Hope your holiday is full of gentle winter sunshine!',font:'pen',theme:'cream',ink:'#38261e'}
test('consent, screening, moderation, one-to-one matching, reports, limits',async()=>{
 assert.equal((await run('submit',one,letter,false)).data.error,'CONSENT')
 assert.equal((await run('submit',one,{...letter,text:letter.text+' https://example.com'})).data.error,'BLOCKED')
 for(const user of [one,two])assert.ok((await run('submit',user,letter)).data.sent)
 assert.equal((await run('inbox',one)).data.items[0].letter,null)
 random[0][3]='approved'
 assert.equal((await run('inbox',one)).data.items[0].letter,null)
 random[1][3]='approved'
 const item=(await run('inbox',one)).data.items[0]
 assert.equal(item.letter.text,letter.text)
 assert.equal(assets.size,0)
 assert.ok((await run('react',one,{key:item.key,reaction:'고마워요'})).data.sent)
 assert.equal((await run('inbox',two)).data.items[0].reaction,'고마워요')
 assert.ok((await run('flag',one,{key:item.key,message:'please review'})).data.sent)
 assert.equal((await run('inbox',two)).data.items[0].status,'reported')
 assert.equal((await run('inbox',two)).data.items[0].letter,null)
 assert.equal(reports.length,1)
 for(let i=0;i<2;i++)await run('submit',two,letter)
 assert.equal((await run('submit',two,letter)).data.error,'LIMIT')
})
test('management, expiration and attachments',async()=>{
 const owner=token(),key=token(),id=hash(key)
 const data={text:'hello',image:'photo',strokes:[]}
 await db.save(id,data,{owner:hash(owner),expires:Date.now()+30*86400000})
 assert.equal((await run('delete',token(),{id:key})).code,404)
 assert.equal((await db.read(id)).image,'photo')
 const start=Date.now()
 const at=(await run('delete',owner,{id:key})).data.deleteAt
 assert.ok(at>=start+10*86400000)
 assert.equal((await run('delete',owner,{id:key})).data.deleteAt,at)
 assert.equal(await db.read(id),null)
 await db.sweep()
 assert.equal(assets.size,1)
 assert.equal((await run('cancelDelete',owner,{id:key})).data.deleteAt,null)
 assert.equal((await db.read(id)).image,'photo')
 await run('delete',owner,{id:key})
 rows[0][2]=JSON.stringify({...JSON.parse(rows[0][2]),deleteAt:Date.now()-1})
 assert.equal((await run('cancelDelete',owner,{id:key})).code,404)
 await db.sweep()
 assert.equal(assets.size,0);assert.equal(rows.length,0)
 await db.save(id,data,{expires:Date.now()-1})
 assert.equal(await db.read(id),null)
 random[0][7]=reports[0][6]=Date.now()-1
 await db.sweep()
 assert.equal(assets.size,0);assert.equal(rows.length,0);assert.equal(reports.length,0)
})
test('ticket and direct report',async t=>{
 t.after(()=>{rows.length=0;reports.length=0})
 const id=token()
 await db.save(hash(id),{strokes:[],image:'',text:'test'}, {expires:Date.now()+90000})
 const {ticket}=(await run('contact',token(),{kind:'report',message:'review',target:id})).data
 assert.equal(await db.read(hash(id)),null)
 reports.at(-1)[5]='done'
 assert.equal((await run('ticket',ticket)).data.reply,'done')
 assert.equal((await run('ticket',token())).code,404)
})
test('cleanup requires an authenticated cron GET',async t=>{
 const cleanup=require('../api/cleanup')
 const old=process.env.CRON_SECRET
 t.after(()=>{if(old===undefined)delete process.env.CRON_SECRET;else process.env.CRON_SECRET=old})
 delete process.env.CRON_SECRET
 const res={setHeader(){},status(code){this.code=code;return this},json(){}}
 for(const [method,authorization] of [['GET',undefined],['GET','Bearer invalid'],['POST','Bearer test']]){
  await cleanup({method,headers:{authorization}},res)
  assert.equal(res.code,403)
  process.env.CRON_SECRET='test'
  res.code=0
 }
})
test('contact minimization, Discord allowlist and reviewed removal hold',async t=>{
 const original=global.fetch,calls=[]
 t.after(()=>{global.fetch=original;delete process.env.DISCORD_WEBHOOK_URL;reports.length=0;rows.length=0;assets.clear()})
 global.fetch=async(url,opts)=>{calls.push(opts.body);return {ok:true}}
 process.env.DISCORD_WEBHOOK_URL='https://discord.com/api/webhooks/123/mock'
 const target=token(),id=hash(target)
 await db.save(id,{strokes:[],image:'photo',text:'hello'},{expires:Date.now()+90*86400000})
 const contact=kind=>run('contact',token(),{kind,target,message:'private'})
 for(const kind of ['help','privacy'])assert.equal((await contact(kind)).code,400)
 assert.equal(calls.length,0)
 assert.equal(reports.length,0)
 assert.ok((await contact('removal')).data.sent)
 assert.deepEqual(JSON.parse(calls[0]),{content:'Xletter · 삭제 요청 접수',allowed_mentions:{parse:[]}})
 process.env.DISCORD_WEBHOOK_URL='https://example.org/api/webhooks/123/mock'
 assert.ok((await contact('removal')).data.sent)
 assert.equal(calls.length,1)
 delete process.env.DISCORD_WEBHOOK_URL
 const request=reports.at(-1)
 request[7]='approved'
 await db.sweep()
 assert.equal((await db.read(id)).image,'photo')
 request[1]=new Date(Date.now()-10*86400000-1)
 request[7]=''
 await db.sweep()
 assert.ok(await db.read(id))
 request[7]='approved'
 await db.sweep()
 assert.equal(await db.read(id),null)
 assert.equal(assets.size,0)
})
