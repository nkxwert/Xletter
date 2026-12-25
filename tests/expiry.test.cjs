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
