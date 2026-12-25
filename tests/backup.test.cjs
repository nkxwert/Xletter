const test=require('node:test'),assert=require('node:assert/strict')
const {execute,load,safeToTrash}=require('../backup/engine.cjs')
const {recover,digest,capture,open,seal}=require('../backup/archive.cjs')
const {slot,defaults,settings}=require('../server/control')
const {randomBytes,randomUUID}=require('node:crypto')
const id='a'.repeat(64),second='b'.repeat(64),asset=Buffer.from('photo'),key=randomBytes(32)
const row=(x,props={})=>[x,100,JSON.stringify({letterId:x,meta:{text:'secret'},...props})]
function setup(){
 const list=[],drives={A:new Map(),B:new Map()}
 const live={Xletter:[row(id,{checksum:digest(asset)}),row(second)],Reports:[],RandomLetters:[]}
 let reads=0
 const source=()=>({rows:async()=>live,asset:async()=>{reads++;return asset}})
 const getDrive=async n=>({get:async id=>drives[n].get(id),put:async(id,b)=>drives[n].set(id,Buffer.from(b)),trash:async id=>drives[n].delete(id)})
 const run=(type,target='',now=1000,scheduled=false,s={})=>execute({job:{id:randomUUID(),type,target,scheduled},s:{...defaults,...s},list,getDrive,source,key,progress:async()=>{},save:async()=>{},now})
 return {list,live,run,getDrive,reads:()=>reads,drives}
}
test('full, incremental, mirrored copy, dependency protection, tamper detection',async()=>{
 const {list,live,run,getDrive,reads,drives}=setup()
 assert.equal(await run('snapshot'),2)
 assert.equal(drives.A.get(list[0].id).includes('secret'),false)
 live.Xletter.pop()
 live.Xletter[0]=row(id,{hidden:true,checksum:digest(asset)})
 assert.equal(await run('snapshot','',2000,true),1)
 assert.equal(reads(),1)
 assert.equal(list[1].parent,list[0].id)
 assert.equal(safeToTrash(list,list[0]),false)
 await run('copy',list[1].id)
 const data=await load(list,list[1],await getDrive('B'),key)
 assert.equal(data.Xletter.length,1)
 assert.equal(JSON.parse(data.Xletter[0][2]).hidden,true)
 assert.equal(drives.A.size,2)
 drives.B.get(list[0].id)[15]^=1
 await assert.rejects(load(list,list[1],await getDrive('B'),key),/HASH/)
 assert.equal(await run('drill',list[0].id),1)
})
test('restore retains current restrictions and never republishes absent, approved or expired records',async()=>{
 const {list,live,run,getDrive}=setup()
 await run('snapshot')
 const data=await load(list,list[0],await getDrive('A'),key)
 const liveRow=extra=>row(id,{checksum:digest(asset),...extra})
 live.Xletter=[liveRow({hidden:true,deleteAt:4000}),row(second,{expires:1000})]
 const result=recover(data,live,id,2000)
 assert.equal(result.Xletter.length,1)
 const restored=JSON.parse(result.Xletter[0][2])
 assert.equal(restored.hidden,true)
 assert.equal(restored.deleteAt,4000)
 assert.equal(recover(data,live,null,5000).Xletter.length,0)
 live.Xletter=[liveRow({})]
 live.Reports=[['d'.repeat(64),100,'removal','',id,'',9e9,'approved']]
 assert.equal(recover(data,live,null,1e9).Xletter.length,0)
 assert.throws(()=>recover(data,null))
 assert.throws(()=>recover(data,live,second))
})
test('trash requires verified newer base, rejects protection and dependent files',async()=>{
 const {list,run,drives}=setup()
 await run('snapshot')
 await assert.rejects(run('trash',list[0].id),/PROTECTED/)
 await run('snapshot','',2000)
 list[0].protected=true
 await assert.rejects(run('trash',list[0].id),/PROTECTED/)
 list[0].protected=false
 await run('trash',list[0].id)
 assert.equal(drives.A.size,1)
 assert.equal(list[0].trashed,true)
})
test('bad attachment, bad key, wrong associated data or incomplete scans fail closed',async()=>{
 const {live}=setup()
 await assert.rejects(capture({rows:async()=>live,asset:async()=>Buffer.from('broken')},null,defaults),/ASSET/)
 let i=0
 await assert.rejects(capture({rows:async()=>i++?{}:live,asset:async()=>asset},null,defaults),/CHANGED/)
 const bytes=seal(live,key,id)
 assert.throws(()=>open(bytes,key,second))
 assert.throws(()=>open(bytes,randomBytes(32),id))
})
test('KST schedule, settings validation, auto delete disabled by default',()=>{
 assert.equal(defaults.autoTrash,false)
 assert.throws(()=>settings({...defaults,autoTrash:true}))
 assert.throws(()=>settings({...defaults,hour:27}))
 assert.throws(()=>settings({...defaults,extra:true}))
 const time=Date.parse('2026-12-31T15:00Z')
 assert.equal(slot(defaults,time),time+7200000)
 assert.equal(slot({...defaults,period:'monthly'},time),time+7200000)
 assert.equal(slot({...defaults,hour:20,period:'6'},time),time+7200000)
})
test('offline restore drill verifies the complete encrypted chain without cloud credentials',async()=>{
 const {run,drives,list}=setup()
 await run('snapshot')
 await run('snapshot','',2000,true)
 const {offline}=require('../backup/offline.cjs')
 assert.equal(offline(id=>drives.A.get(id),key,list[1].id).Xletter.length,2)
 drives.A.delete(list[0].id)
 assert.throws(()=>offline(id=>drives.A.get(id),key,list[1].id))
})
test('letter date crosses the Korean midnight boundary',()=>{
 const day=require('../lib/letterDay.cjs')
 assert.equal(day(Date.parse('2026-12-24T14:59:59Z')),'2026-12-24')
 assert.equal(day(Date.parse('2026-12-24T15:00:00Z')),'2026-12-25')
})
test('restore follows the chosen Drive, verification checks all mirrored copies',async()=>{
 const {run,drives,list}=setup()
 await run('snapshot','',1000,false,{...defaults,mirror:true})
 drives.A.get(list[0].id)[20]^=1
 const primary={...defaults,primary:'B'}
 assert.equal(await run('drill',list[0].id,2000,false,primary),2)
 await assert.rejects(run('verify',list[0].id,2000,false,primary),/HASH/)
})
