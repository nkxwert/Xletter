// Keep a single draft per browser. Compare revisions inside the write transaction
// so a stale tab cannot silently replace a newer letter.
let connection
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
let revision
async function transact(value){
 const db=await open()
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('drafts','readwrite')
  const table=tx.objectStore('drafts')
  const req=table.get('current')
  let next,conflict=false
  req.onsuccess=()=>{
   const prior=req.result
   if(value===undefined){
    next=prior
    if(prior&&Date.now()-prior.saved>7*86400000){
     table.delete('current')
     next=undefined
    }
    return
   }
   if(prior?.revision!==revision){conflict=true;tx.abort();return}
   if(value===null)table.delete('current')
   else{
    next={revision:crypto.randomUUID(),saved:Date.now(),data:value}
    table.put(next,'current')
   }
  }
  tx.oncomplete=()=>{revision=next?.revision;resolve(next)}
  tx.onabort=()=>reject(conflict?Error('conflict'):tx.error)
 })
}
let queue=Promise.resolve()
export function draft(value){
 const result=queue.then(()=>transact(value))
 queue=result.catch(()=>{})
 return result
}
