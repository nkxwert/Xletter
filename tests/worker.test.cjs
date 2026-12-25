const test=require('node:test'),assert=require('node:assert/strict')
const {randomBytes}=require('node:crypto')
const {main}=require('../backup/worker.cjs')
const {defaults,update}=require('../server/control')
function fixture(){
 const state={settings:{...defaults}},archives=new Map(),audit=[],files=new Map(),alerts=[]
 const root={get:async()=>({data:()=>structuredClone(state)}),collection:n=>({
  doc:id=>({id}),add:async v=>audit.push(v),
  get:async()=>({docs:[...archives].map(([id,v])=>({id,data:()=>structuredClone(v)}))})
 })}
 root.firestore={runTransaction:fn=>fn({
  get:r=>r.get(),create:(r,v)=>audit.push(v),
  set:(r,v)=>r===root?Object.assign(state,structuredClone(v)):archives.set(r.id,structuredClone(v)),
  update:(r,v)=>{for(const [field,x] of Object.entries(v)){
   if(field.startsWith('job.'))state.job[field.slice(4)]=x
   else state[field]=structuredClone(x)
  }}
 })}
 const env={BACKUP_KEY:randomBytes(32).toString('base64'),BACKUP_POLICY_APPROVED:'yes'}
 const rows={Xletter:[['a'.repeat(64),1,JSON.stringify({meta:{text:'private-letter'}})]],Reports:[],RandomLetters:[]}
 const config={args:[],env,control:()=>root,source:()=>({rows:async()=>rows}),send:async m=>alerts.push(m),
  drive:async()=>({capacity:async()=>({limit:100000,used:80000,time:Date.now()}),put:async(id,b)=>files.set(id,b),get:async id=>files.get(id)})}
 return {state,root,config,files,audit,alerts}
}
test('worker respects approval, executes queued backup once and schedules verified incremental run',async()=>{
 const {state,root,config,files,alerts}=fixture()
 await assert.rejects(main({...config,env:{...config.env,BACKUP_POLICY_APPROVED:''}}),/CONFIG/)
 assert.equal(files.size,0)
 await update(root,{action:'snapshot'})
 assert.equal(await main(config),true)
 assert.equal(state.last.count,1)
 assert.equal(state.job,null)
 assert(state.heartbeat&&state.capacity.A.verified)
 assert.equal(files.size,1)
 assert(!JSON.stringify(alerts).includes('private-letter'))
 await update(root,{action:'settings',value:{...defaults,automatic:true}})
 state.next=Date.now()-1
 assert.equal(await main(config),true)
 assert(state.next>Date.now())
 await main(config)
 assert.equal(files.size,2)
})
test('notification failure records delivery error without repeating completed work',async()=>{
 const {state,root,config,files,audit}=fixture()
 await update(root,{action:'snapshot'})
 assert.equal(await main({...config,send:async()=>{throw Error('alert')}}),false)
 assert.equal(audit.at(-1).error,'ALERT')
 assert.equal(state.last.ok,true)
 await main(config)
 assert.equal(files.size,1)
})
test('active job lease excludes a second worker',async()=>{
 const {state,root,config,files}=fixture()
 await update(root,{action:'snapshot'})
 state.job.lease=Date.now()+100000
 await main(config)
 assert.equal(files.size,0)
})
