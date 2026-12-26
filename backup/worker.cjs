const {randomUUID}=require('node:crypto')
const {control,slot,defaults}=require('../server/control')
const {execute,load}=require('./engine.cjs')
const {source,drive}=require('./cloud.cjs')
const driveStatus=require('../lib/driveStatus.cjs')
const {recover}=require('./archive.cjs')
const env=process.env
const day=86400000
async function notify(message){
 if(!env.BACKUP_DISCORD)return
 if(!/^https:\/\/discord\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(env.BACKUP_DISCORD))throw Error('ALERT')
 const response=await fetch(env.BACKUP_DISCORD,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({content:'Xletter · '+message,allowed_mentions:{parse:[]}}),redirect:'error',signal:AbortSignal.timeout(8000)})
 if(!response.ok)throw Error('ALERT')
}
async function main({manual,control:connect=control,source:readSource=source,drive:openDrive=drive,env:config=env,send=notify,args=process.argv.slice(2)}={}){
 const root=connect(),archives=root.collection('archives')
 const env=config,source=readSource,drive=openDrive
 const key=Buffer.from(env.BACKUP_KEY||'','base64')
 if(manual?.type!=='check'&&(key.length!==32||env.BACKUP_POLICY_APPROVED!=='yes'))throw Error('CONFIG')
 let activeDrive
 const drives={},getDrive=async n=>{
  activeDrive=n
  return drives[n]??=await drive(n)
 }
 const list=async()=> (await archives.get()).docs.map(d=>({id:d.id,...d.data()}))
 const [cmd,id,path,selected]=args
 if(cmd){
  if(!['export','restore'].includes(cmd)||!id||!path)throw Error('COMMAND')
  const fs=require('node:fs'),all=await list(),a=all.find(x=>x.id===id&&!x.trashed)
  if(!a)throw Error('MISSING')
  const dir=require('./setup.cjs').privateDir(path)
  fs.mkdirSync(dir,{mode:0o700})
  const write=(name,bytes)=>fs.writeFileSync(dir+'/'+name,bytes,{flag:'wx',mode:0o600})
  await root.collection('audit').add({time:Date.now(),action:cmd,target:id})
  const primary=(await root.get()).data()?.settings?.primary
  const location=env.READ_DRIVE||(a.locations.includes(primary)?primary:a.locations[0])
  if(!a.locations.includes(location))throw Error('MISSING')
  const data=await load(all,a,await getDrive(location),key,cmd==='export'?{
   put:async(id,b)=>write(id+'.xlb',b),get:async id=>fs.readFileSync(dir+'/'+id+'.xlb')
  }:null)
  if(cmd==='restore')write('quarantine.json',JSON.stringify(recover(data,await source().rows(),selected)))
  return
 }
 const now=Date.now(),owner=manual?.owner||randomUUID(),leaseMs=manual?310000:1800000
 const claimed=await root.firestore.runTransaction(async tx=>{
  const state=(await tx.get(root)).data()||{},s=state.settings||defaults
  if(manual){
   const current=state.job
   if(!current?.manual||current.id!==manual.id||current.owner!==owner||current.type!==manual.type||current.lease<=now)throw Error('LEASE')
   return {job:current,s:{...s,automatic:false,autoTrash:false},state,today:Math.floor((now+32400000)/day)}
  }
  if(state.job?.manual)return
  if(!state.heartbeat||now-state.heartbeat>=300000)tx.set(root,{heartbeat:now,notifications:!!env.BACKUP_DISCORD},{merge:true})
  let job=state.job
  if(job?.lease>now)return
  const today=Math.floor((now+32400000)/day)
  if(!job&&s.automatic&&state.next&&now>=state.next){
   job={id:randomUUID(),time:now,type:'snapshot',scheduled:true,attempt:0}
   tx.update(root,{next:slot(s,now)})
  }
  if(!job&&state.checked!==today)job={id:randomUUID(),time:now,type:'check',attempt:0}
  if(!job)return
  job={...job,owner,lease:now+1800000,attempt:job.attempt+1,progress:1}
  tx.set(root,{job},{merge:true})
  return {job,s,state,today}
 })
 if(!claimed)return
 const {job,s,state,today}=claimed
 const locked=fn=>root.firestore.runTransaction(async tx=>{
  const current=(await tx.get(root)).data()?.job
  if(current?.owner!==owner||current.lease<=Date.now())throw Error('LEASE')
  fn(tx)
 })
 const progress=n=>locked(tx=>tx.update(root,{'job.progress':n,'job.lease':Date.now()+leaseMs}))
 const save=a=>locked(tx=>tx.set(archives.doc(a.id),a))
 const result={time:Date.now(),action:job.type,scheduled:!!job.scheduled}
 const alerts=[]
 const warn=message=>alerts.push(message)
 let capacity={}
 try{
  if(job.attempt>3)throw Error('TIMEOUT')
  const count=job.type==='check'?undefined:await execute({job,s,list:await list(),getDrive,source,key,progress,save,guard:()=>locked(tx=>tx.update(root,{'job.lease':Date.now()+leaseMs}))})
  if(Number.isInteger(count))result.count=count
  for(const n of [s.primary,s.primary==='A'?'B':'A']){
   if(!env['DRIVE_'+n+'_TOKEN']&&n!==s.primary)continue
   let q
   try{q=await (await getDrive(n)).capacity()}
   catch(e){
    if(n===s.primary||s.mirror||job.type==='check')throw e
    continue
   }
   capacity[n]={...q,verified:true}
   const threshold=[95,85,70].find(t=>100*q.used/q.limit>=t)
   if(threshold&&state.checked!==today)warn(n+' 저장소 '+threshold+'% 이상 사용 중')
  }
  const left=Date.parse(s.subscription)/day-today
  if(state.checked!==today&&[30,14,7,1].includes(left))warn('Google One 만료 '+left+'일 전')
  if(state.checked!==today&&s.automatic&&state.lastSuccess&&now-state.lastSuccess>({weekly:8,monthly:32}[s.period]||2)*day)warn('백업 성공 시각을 확인하세요.')
  result.ok=true
 }catch(e){
  result.ok=false
  if(Object.hasOwn(driveStatus,e.message)){
   result.error=e.message
   if(['A','B'].includes(activeDrive))result.drive=activeDrive
  }else result.error=['LEASE','FULL','HASH','ASSET','CHAIN','SHEET','PRIVATE','ROWS','MISSING','CHANGED','PROTECTED','QUOTA','FORMULA','ALERT','TIMEOUT'].includes(e.message)?e.message:'CONNECTION'
 }
 const retry=!manual&&!result.ok&&job.type!=='trash'&&job.attempt<3&&!['FULL','PROTECTED','PRIVATE'].includes(result.error)
 await locked(tx=>{
  const changes={job:retry?{...job,lease:Date.now()+60000,owner:''}:null,last:result}
  if(result.ok){
   changes.checked=today
   changes.capacity=capacity
   if(job.type==='snapshot'){changes.lastSuccess=Date.now();changes.lastDrive=s.primary}
  }else if(job.type==='check'){
   changes.capacity=capacity
   if(!retry)changes.checked=today
  }
  tx.update(root,changes)
  tx.create(root.collection('audit').doc(),result)
 })
 if(!result.ok||job.type!=='check')warn(job.type+' '+(result.ok?'성공':'실패 '+result.error)+(result.count!=null?' · '+result.count+'건':''))
 // Notification failure must never repeat a completed backup or trash operation.
 for(const message of alerts){
  try{await send(message)}
  catch{
   await root.collection('audit').add({time:Date.now(),action:'notify',ok:false,error:'ALERT'})
   return manual?result:false
  }
 }
 return manual?result:result.ok
}
module.exports={main}
if(require.main===module&&!['export','restore'].includes(process.argv[2])){console.error('관리실에서 수동으로 실행하세요.');process.exitCode=1}
else if(require.main===module)main().then(ok=>{if(ok===false)process.exitCode=1}).catch(()=>{console.error('백업 실행 환경, 인증 및 작업 이력을 확인해 주세요.');process.exitCode=1})
