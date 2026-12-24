let loading
function loadWidget(){
 if(window.turnstile)return Promise.resolve(window.turnstile)
 if(!loading)loading=new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
  const fail=()=>{clearTimeout(timer);script.remove();loading=null;reject(Error('CAPTCHA_LOAD'))}
  const timer=setTimeout(fail,15000)
  script.onerror=fail
  script.onload=()=>{clearTimeout(timer);window.turnstile?resolve(window.turnstile):fail()}
  document.head.append(script)
 })
 return loading
}
export async function challenge(dialog,container,status,action='create_letter'){
 const closed=()=>{if(!dialog.open)throw Error('CLOSED')}
 status.textContent='Cloudflare 보안 인증을 준비하고 있어요…'
 const res=await fetch('/api/letters?config=turnstile',{cache:'no-store',signal:AbortSignal.timeout(10000)})
 closed()
 if(!res.ok)throw Error(res.status===503?'CAPTCHA_SETUP':'CAPTCHA_LOAD')
 const config=await res.json()
 if(config.enabled===false)return ''
 if(!config.siteKey)throw Error('CAPTCHA_SETUP')
 status.textContent='Cloudflare 보안 인증 중… 완료되면 자동으로 진행돼요.'
 const widget=await loadWidget()
 closed()
 let id
 try{
  container.hidden=false
  return await new Promise((resolve,reject)=>{
   const fail=()=>reject(Error('CAPTCHA'))
   const cancel=()=>reject(Error('CLOSED'))
   dialog.addEventListener('close',cancel,{once:true})
   try{
    id=widget.render(container,{
     sitekey:config.siteKey,action,language:'ko',theme:'light',
     size:container.clientWidth<300?'compact':'flexible',
     callback:resolve,'expired-callback':fail,'timeout-callback':fail,
     'error-callback':()=>{fail();return true}
    })
   }catch{fail()}
   container.cleanup=()=>dialog.removeEventListener('close',cancel)
  })
 }finally{
  container.cleanup?.()
  if(id!==undefined)widget.remove(id)
  container.hidden=true
 }
}
