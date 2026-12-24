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
 await endpoint({method:'POST',query:{action},headers:{'content-type':'application/json','x-policy':consent?'xletter-v1':'','x-private-key':secret,'x-vercel-forwarded-for':secret},body},out)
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
 const owner=token(),id=hash(token())
 const data={text:'hello',image:'photo',strokes:[]}
 await db.save(id,data,{owner:hash(owner),expires:Date.now()+30000})
 assert.ok((await db.remove(id,hash(token()))).denied)
 assert.equal((await db.read(id)).image,'photo')
 assert.ok((await db.remove(id,hash(owner))).deleted)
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
