import {letterRequest} from './letterRequest'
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
 status.textContent='보안 인증 중...'
 const config=await letterRequest('/api/letters?config=turnstile',{},12000)
 closed()
 if(config.enabled===false)return ''
 if(!config.siteKey)throw Error('CAPTCHA_SETUP')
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
  if(id!==undefined){try{widget.remove(id)}catch{container.replaceChildren()}}
  container.hidden=true
 }
}
