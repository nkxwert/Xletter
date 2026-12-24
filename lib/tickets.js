// Separate database so an open draft in another tab cannot block an upgrade.
const validTicket=code=>typeof code==='string'&&/^[-_A-Za-z0-9]{32}$/.test(code)
export const tickets=(operation,code)=>links(false,operation,code)
export const owners=(operation,code)=>links(true,operation,code)
async function links(owner,operation='list',code){
 const valid=owner?value=>typeof value==='string'&&/^[-_A-Za-z0-9]{32}\/[-_A-Za-z0-9]{32}$/.test(value):validTicket
 if(operation!=='list'&&!valid(code))throw Error('invalid ticket')
 const db=await new Promise((resolve,reject)=>{
  const request=indexedDB.open(owner?'xletter-owners':'xletter-tickets',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('links',{keyPath:'code'})
  request.onsuccess=()=>resolve(request.result)
  request.onerror=()=>reject(request.error)
 })
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('links','readwrite')
   const store=tx.objectStore('links')
   const now=Date.now()
   if(operation==='save')store.put({code,saved:now})
   if(operation==='forget')store.delete(code)
   const request=store.getAll()
   const items=[]
   request.onsuccess=()=>{
    for(const item of request.result){
     if(!valid(item.code)||!Number.isFinite(item.saved)||now-item.saved>=(owner?90:30)*86400000)store.delete(item.code)
     else items.push(item)
    }
   }
   tx.oncomplete=()=>resolve(items.sort((a,b)=>b.saved-a.saved))
   tx.onabort=()=>reject(tx.error)
  })
 }finally{db.close()}
}
