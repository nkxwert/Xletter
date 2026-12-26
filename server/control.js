const {randomUUID}=require('node:crypto')
const defaults={primary:'A',mirror:false,automatic:false,period:'daily',hour:2,minute:0,weekday:1,mode:'mixed',subscription:'',maintenance:false,days:0,autoTrash:false}
function settings(v){
 if(!v||Object.keys(v).length!==Object.keys(defaults).length||
 !['A','B'].includes(v.primary)||!['6','12','daily','weekly','monthly'].includes(v.period)||
 !['mixed','full','delta'].includes(v.mode)||['automatic','maintenance','mirror','autoTrash'].some(k=>typeof v[k]!=='boolean')||
 [['hour',23],['minute',59],['weekday',6],['days',3650]].some(([k,n])=>!Number.isInteger(v[k])||v[k]<0||v[k]>n)||
 typeof v.subscription!=='string'||(v.subscription&&(!/^\d{4}-\d\d-\d\d$/.test(v.subscription)||!Number.isFinite(Date.parse(v.subscription))))||
 (v.autoTrash&&v.days<1))throw Error('INVALID')
 return v
}
function slot(s,now){
 const d=new Date(now+32400000)
 d.setUTCHours(['6','12'].includes(s.period)?s.hour%Number(s.period):s.hour,s.minute,0,0)
 if(s.period==='monthly')d.setUTCDate(1)
 if(s.period==='weekly')d.setUTCDate(d.getUTCDate()+(s.weekday-d.getUTCDay()+7)%7)
 while(d.getTime()-32400000<=now){
  if(s.period==='monthly')d.setUTCMonth(d.getUTCMonth()+1)
  else d.setUTCHours(d.getUTCHours()+({weekly:168,daily:24}[s.period]||Number(s.period)))
 }
 return d.getTime()-32400000
}
function control(){
 const {getApps,initializeApp,cert}=require('firebase-admin/app')
 const {getFirestore}=require('firebase-admin/firestore')
 const app=getApps().find(a=>a.name==='control')||initializeApp({credential:cert(JSON.parse(process.env.CONTROL_SERVICE_ACCOUNT_JSON))},'control')
 return getFirestore(app).doc('xletterAdmin/state')
}
const rows=async(root,name)=> (await root.collection(name).orderBy('time','desc').limit(100).get()).docs.map(d=>({id:d.id,...d.data()}))
async function update(root,b,manual=false){
 const now=Date.now(),id=randomUUID()
 return root.firestore.runTransaction(async tx=>{
  const state=(await tx.get(root)).data()||{},s=state.settings||defaults
  const audit={time:now,action:b.action}
  if(b.action==='cancelJob'){
   if(!state.job||state.job.attempt!==0&&state.job.lease>now||state.job.time!==b.time)throw Error('BUSY')
   audit.target=state.job.id
   tx.update(root,{job:null})
  }else if(b.action==='settings'){
   const value=settings(b.value)
   if(manual&&(value.automatic||value.autoTrash))throw Error('INVALID')
   if(state.job)throw Error('BUSY')
   const ready=n=>{
    const q=state.capacity?.[n]
    return q?.verified&&Number.isFinite(q.time)&&q.time>now-86400000&&q.used<q.limit
   }
   if((value.primary!==s.primary||value.automatic&&!s.automatic)&&!ready(value.primary))throw Error('VERIFY')
   if(value.mirror&&!s.mirror&&(!ready('A')||!ready('B')))throw Error('VERIFY')
   tx.set(root,{settings:value,next:value.automatic?slot(value,now):0},{merge:true})
   audit.value=value
  }else{
   const single=['protect','verify','copy','drill','trash'].includes(b.action)
   if(!single&&!['snapshot','copyAll','check'].includes(b.action))throw Error('INVALID')
   if(state.job)throw Error('BUSY')
   if(single){
    if(typeof b.id!=='string'||!/^\w[-\w]{35}$/.test(b.id))throw Error('INVALID')
    const ref=root.collection('archives').doc(b.id),a=(await tx.get(ref)).data()
    if(!a||a.trashed)throw Error('INVALID')
    audit.target=b.id
    if(b.action==='protect'){
     tx.update(ref,{protected:!a.protected})
     tx.create(root.collection('audit').doc(id),audit)
     return
    }
   }
   if(manual&&require('../backup/manual.cjs').missing(s,process.env,b.action).length)throw Error('BACKUP_SETUP')
   const job={id,type:b.action,target:single?b.id:'',time:now,progress:0,attempt:0,lease:0}
   if(manual){
    job.manual=true
    job.lease=now+310000
    job.attempt=1
    job.progress=1
    job.owner=id
    tx.set(root,{job,next:0,settings:{...s,automatic:false,autoTrash:false}},{merge:true})
    tx.create(root.collection('audit').doc(id),audit)
    return job
   }
   tx.set(root,{job},{merge:true})
  }
  tx.create(root.collection('audit').doc(id),audit)
 })
}
module.exports={control,settings,slot,defaults,rows,update}
