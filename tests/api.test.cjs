const assert=require('node:assert/strict'),test=require('node:test')
const {api,rows,assets}=require('./mock.cjs')
async function run(body,id){
 const out={setHeader(){},status(n){this.code=n;return this},json(result){this.result=result}}
 await api({headers:{'x-policy':'xletter-v2','x-letter-id':id,'content-type':'application/json'},method:body?'POST':'GET',query:{id},body},out)
 return out
}
const meta={text:'=1+1 메리 크리스마스',w:640,h:880,theme:0,font:'gowun',size:28,ink:'#38261e',bg:1,snow:true,adjust:[100,50,50],strokes:[],image:''}
test('text-only and handwritten round trips through Apps Script',async t=>{
 t.after(()=>{rows.length=0;assets.clear()})
 const a=await run(meta)
 assert.equal(a.code,201);assert.deepEqual((await run(null,a.result.id)).result,meta)
 assert.equal(assets.size,0)
 const written={...meta,strokes:[{anchor:'page',tool:'pen',size:3,sl:.2,color:'#112233',points:[[1,2],[4,5]]}]}
 const b=await run(written)
 assert.deepEqual((await run(null,b.result.id)).result,written)
 assert.equal(assets.size,1);assert(!rows[1][2].includes('points'))
 assert(!rows[0][2].startsWith('='));assert.notEqual(rows[0][0],a.result.id)
})
test('invalid letters, unknown links and absent configuration',async t=>{
 const secret=process.env.APPS_SCRIPT_SECRET
 t.after(()=>{process.env.APPS_SCRIPT_SECRET=secret})
 assert.equal((await run({...meta,font:'bad'})).code,400)
 assert.equal((await run(null,'x'.repeat(32))).code,404)
 delete process.env.APPS_SCRIPT_SECRET
 assert.equal((await run(meta)).code,503)
})
test('only the registered Xletter tab can be accessed',t=>{
 const {ctx,sheet}=require('./mock.cjs')
 const open=ctx.SpreadsheetApp.openById
 t.after(()=>{ctx.SpreadsheetApp.openById=open})
 let opens=0,tab=sheet
 ctx.SpreadsheetApp.openById=id=>{
  opens++
  assert.equal(id,'test')
  return {getSheetByName:name=>{assert.equal(name,'Xletter');return tab}}
 }
 const post=extra=>ctx.doPost({postData:{contents:JSON.stringify({
  action:'get',secret:'test',id:'a'.repeat(64),...extra
 })}})
 for(const extra of [{bookId:'other'},{sheet:'private'},{action:'list'},{secret:'wrong'}])
  assert.equal(post(extra).ok,false)
 assert.equal(opens,0)
 assert.equal(post({}).ok,true)
 tab={...sheet,getSheetId:()=>42}
 assert.equal(post({}).ok,false)
 assert.equal(post({action:'put',record:{meta}}).ok,false)
 tab=null
 assert.equal(post({}).ok,false)
})
test('Apps Script rejects duplicates and never returns the next row after a concurrent delete',t=>{
 const {ctx,sheet}=require('./mock.cjs')
 const original=sheet.getRange
 t.after(()=>{sheet.getRange=original;rows.length=0})
 const id='c'.repeat(64),record={meta,letterId:id}
 const post=data=>ctx.doPost({postData:{contents:JSON.stringify({secret:'test',id,...data})}})
 assert.equal(post({action:'put',record}).ok,true)
 assert.equal(post({action:'put',record}).ok,false)
 assert.equal(rows.length,1)
 rows.push(['d'.repeat(64),new Date(),JSON.stringify({meta:{text:'other'}})])
 sheet.getRange=(...args)=>{
  if(args[0]===2)rows.shift()
  return original(...args)
 }
 assert.equal(post({action:'get'}).record,null)
})
test('reject browser requests from a different site or sibling origin',async()=>{
 for(const site of ['cross-site','same-site']){
  const res={setHeader(){},status(n){this.code=n;return this},json(){}}
  await api({method:'POST',headers:{'sec-fetch-site':site},body:meta,query:{}},res)
  assert.equal(res.code,403)
 }
})
