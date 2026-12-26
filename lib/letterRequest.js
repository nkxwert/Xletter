// Keep sending available in WebViews without AbortSignal.timeout.
export async function letterRequest(url,options,timeout,onHeaders){
 const controller=new AbortController()
 const cancel=()=>controller.abort()
 if(options.signal?.aborted)cancel()
 else options.signal?.addEventListener('abort',cancel,{once:true})
 const timer=setTimeout(()=>controller.abort(),timeout)
 try{
  const response=await fetch(url,{...options,signal:controller.signal,cache:'no-store',redirect:'error',mode:'same-origin'})
  let result
  try{result=await response.json()}catch{
   if(controller.signal.aborted)throw Error('TIMEOUT')
  }
  if(!response.ok){
   const code={403:'DENIED',408:'TIMEOUT',413:'SIZE',429:'RATE',502:'STORAGE',503:'BUSY',504:'TIMEOUT'}[response.status]
   throw Error(result?.error||code||'SERVER')
  }
  if(!result||typeof result!=='object')throw Error('RESPONSE')
  onHeaders?.(response.headers)
  return result
 }catch(e){
  if(controller.signal.aborted)throw Error('TIMEOUT')
  if(e instanceof TypeError)throw Error('NETWORK')
  throw e
 }finally{clearTimeout(timer);options.signal?.removeEventListener('abort',cancel)}
}
