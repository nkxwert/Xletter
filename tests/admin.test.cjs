const test=require('node:test'),assert=require('node:assert/strict')
const api=require('../api/admin')
test('admin API denies unconfigured access and cross-origin posts',async()=>{
 const res={setHeader(){},status(n){this.n=n;return this},json(x){return x}}
 delete process.env.ADMIN_EMAIL
 await api({},res)
 assert.equal(res.n,503)
 for(const k of ['ADMIN_GOOGLE_ID','ADMIN_GOOGLE_SECRET','ADMIN_EMAIL','ADMIN_SUB','ADMIN_TOTP','CONTROL_SERVICE_ACCOUNT_JSON'])process.env[k]='a'.repeat(32)
 await api({method:'POST',headers:{host:'xletter.kro.kr',origin:'https://example.org','content-type':'application/json','x-admin':'1'},body:{action:'trash'}},res)
 assert.equal(res.n,403)
 delete process.env.CONTROL_SERVICE_ACCOUNT_JSON
})
test('moderation requires separate credential, omits letter body, prevents formulas and enforces removal delay',async()=>{
 const {db,rows,reports}=require('./mock.cjs')
 const id='a'.repeat(64),ticket='b'.repeat(64)
 await db.operation('put',id,{meta:{text:'unlisted'}})
 await db.operation('contact',ticket,{kind:'removal',target:id,message:'request'})
 await assert.rejects(db.operation('adminList',id,{}))
 const list=await db.operation('adminList',id,{admin:'test'})
 assert.equal(list.count,1)
 assert.equal(JSON.stringify(list).includes('unlisted'),false)
 const review=(decision,reply)=>db.operation('adminReview',ticket,{admin:'test',decision,reply})
 await assert.rejects(review('reply','=1+1'))
 await review('reply','ok')
 assert.equal((await db.operation('ticket',ticket,{})).reply,'ok')
 await review('approve')
 await db.sweep()
 assert.equal(rows.length,1)
 reports[0][1]=new Date(Date.now()-864000001)
 await db.sweep()
 assert.equal(rows.length,0)
 reports.length=0
})
