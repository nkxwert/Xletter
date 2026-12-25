// The permanent draft lives in IndexedDB. A page can close before its final
// transaction completes, so checkpoint only uncommitted work on page hide.
let connection, revision, recoveryKey
const prefix='xletter:pending:'
const pending=new Map()
function open(){
 if(!connection)connection=new Promise((resolve,reject)=>{
  const req=indexedDB.open('xletter',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('drafts')
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
  req.onblocked=()=>reject(Error('blocked'))
 }).catch(e=>{connection=null;throw e})
 return connection
}
export function checkpointDraft(){
 if(!pending.size)return
 const entries=[...pending.values()]
 const next=entries.pop()
 const key=prefix+next.revision
 if(recoveryKey===key)return
 try{
  localStorage.setItem(key,JSON.stringify({next,bases:[revision??null,...entries.map(r=>r.revision)]}))
  if(recoveryKey)localStorage.removeItem(recoveryKey)
  recoveryKey=key
 }catch{ /* IndexedDB still works when synchronous storage is unavailable. */ }
}
function checkpoints(){
 try{return Object.keys(localStorage).filter(k=>k.startsWith(prefix))}catch{return []}
}
function forget(keys){
 for(const key of keys)try{localStorage.removeItem(key)}catch{}
}
async function transact(value){
 const db=await open()
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('drafts','readwrite')
  const table=tx.objectStore('drafts')
  const req=table.get('current')
  let next,conflict=false,cleanup=[]
  req.onsuccess=()=>{
   const prior=req.result
   if(value===undefined){
    next=prior
    cleanup=checkpoints()
    for(const key of cleanup){
     try{
      const item=JSON.parse(localStorage.getItem(key))
      // Ignore stale tabs, including older snapshots from before a reset.
      if(item.bases.includes(prior?.revision??null)&&item.next.revision&&
        Array.isArray(item.next.data.strokes)&&Number.isFinite(item.next.saved)&&
        (!next||item.next.saved>=next.saved))next=item.next
     }catch{}
    }
    if(next&&Date.now()-next.saved>7*86400000){
     table.delete('current')
     next=undefined
    }else if(next!==prior)table.put(next,'current')
    return
   }
   if(prior?.revision!==revision){conflict=true;tx.abort();return}
   if(value===null){table.delete('current');cleanup=checkpoints()}
   else{
    next=value
    table.put(next,'current')
    cleanup=[prefix+next.revision]
   }
  }
  tx.oncomplete=()=>{revision=next?.revision;forget(cleanup);resolve(next)}
  tx.onabort=()=>reject(conflict?Error('conflict'):tx.error)
 })
}
let queue=Promise.resolve()
export function draft(value){
 const next=value?{revision:crypto.randomUUID(),saved:Date.now(),data:value}:value
 if(next)pending.set(next.revision,next)
 if(next===null)pending.clear()
 const result=queue.then(()=>transact(next)).finally(()=>{if(next)pending.delete(next.revision)})
 queue=result.catch(()=>{})
 return result
}
