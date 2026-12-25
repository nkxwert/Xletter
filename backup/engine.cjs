const {open,seal,digest,capture,apply,recover}=require('./archive.cjs')
const other=name=>name==='A'?'B':'A'
function chain(list,a){
 const path=[]
 while(a){
  if(path.includes(a)||a.trashed)throw Error('CHAIN')
  path.unshift(a)
  if(!a.parent)return path
  a=list.find(b=>b.id===a.parent)
 }
 throw Error('CHAIN')
}
async function load(list,a,drive,key,dest){
 let data
 for(const item of chain(list,a)){
  const bytes=await drive.get(item.id)
  if(digest(bytes)!==item.digest)throw Error('HASH')
  const patch=open(bytes,key,item.id)
  if(patch.parent!==item.parent)throw Error('CHAIN')
  data=apply(data,patch)
  if(dest){
   await dest.put(item.id,bytes)
   if(digest(await dest.get(item.id))!==item.digest)throw Error('HASH')
  }
 }
 return data
}
function safeToTrash(list,a){
 return !a.protected&&!a.trashed&&!list.some(x=>!x.trashed&&x.parent===a.id)&&
 a.locations.every(name=>list.some(x=>x.locations.includes(name)&&!x.parent&&!x.trashed&&x.time>a.time))
}
async function execute({job,s,list,getDrive,source,key,save,progress,guard=async()=>{},now=Date.now()}){
 const primary=s.primary,secondary=other(primary)
 const active=list.filter(a=>!a.trashed).sort((a,b)=>b.time-a.time)
 const target=active.find(a=>a.id===job.target)
 const latest=active.find(a=>a.locations.includes(primary))
 const home=['check','snapshot','copyAll'].includes(job.type)?await getDrive(primary):null
 async function copy(a){
  const from=a.locations.includes(primary)?primary:secondary,to=other(from)
  await load(list,a,await getDrive(from),key,await getDrive(to))
  for(const item of chain(list,a)){
   if(!item.locations.includes(to)){
    item.locations.push(to)
    await save(item)
   }
  }
 }
 async function trash(a){
  if(!safeToTrash(list,a))throw Error('PROTECTED')
  for(const name of a.locations){
   const drive=await getDrive(name)
   const replacement=list.find(x=>!x.trashed&&x.time>a.time&&!x.parent&&x.locations.includes(name))
   await load(list,replacement,drive,key)
   await guard()
   await drive.trash(a.id)
  }
  a.trashed=true
  await save(a)
 }
 await progress(10)
 if(job.type==='check'){await home.capacity();return}
 if(job.type==='copyAll'){
  const items=active.filter(a=>a.locations.includes(primary)&&!a.locations.includes(secondary))
  for(const [i,a] of items.entries()){
   await copy(a)
   await progress(10+Math.floor(85*(i+1)/items.length))
  }
  return
 }
 if(job.type==='snapshot'){
  let a=active.find(x=>x.id===job.id)
  if(!a){
   const path=latest?chain(list,latest):[]
   const full=!latest||!job.scheduled||s.mode==='full'||path.length>=30||s.mode==='mixed'&&now-path[0].time>=604800000
   const base=full?null:await load(list,latest,home,key)
   await progress(25)
   const patch=await capture(source(),base,s,now)
   patch.parent=full?'':latest.id
   apply(base,patch)
   const bytes=seal(patch,key,job.id)
   await progress(55)
   await home.put(job.id,bytes)
   const actual=await home.get(job.id)
   // A retry may find a completed upload whose acknowledgement was lost.
   const saved=open(actual,key,job.id)
   if(saved.parent!==patch.parent)throw Error('CHAIN')
   apply(base,saved)
   a={id:job.id,time:saved.time,parent:saved.parent,counts:saved.counts,digest:digest(actual),size:actual.length,locations:[primary],protected:false}
   list.push(a)
   await save(a)
  }
  await progress(80)
  if(s.mirror)await copy(a)
  if(s.autoTrash&&s.days>0&&job.scheduled){
   for(const item of active)if(item.time<now-s.days*86400000&&safeToTrash(list,item))await trash(item)
  }
  return a.counts.Xletter
 }
 if(!target)throw Error('MISSING')
 if(job.type==='copy')return copy(target)
 if(job.type==='trash')return trash(target)
 if(!['drill','verify'].includes(job.type))throw Error('INVALID')
 const preferred=target.locations.includes(primary)?primary:target.locations[0]
 const data=await load(list,target,await getDrive(preferred),key)
 if(job.type==='verify'){
  for(const location of target.locations)if(location!==preferred)await load(list,target,await getDrive(location),key)
 }
 await progress(80)
 if(job.type==='drill')return recover(data,await source().rows()).Xletter.length
 return data.Xletter.length
}
module.exports={execute,chain,load,safeToTrash}
