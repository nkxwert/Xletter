const {primary,legacy}=require('../domains.json')
function config(){
 const siteKey=process.env.TURNSTILE_SITE_KEY?.trim()
 const secret=process.env.TURNSTILE_SECRET_KEY?.trim()
 if(!siteKey&&!secret&&!process.env.VERCEL_ENV)return {enabled:false}
 if(!siteKey||!secret)return {error:'CAPTCHA_SETUP'}
 return {enabled:true,siteKey}
}
async function verify(token,action='create_letter'){
 if(typeof token!=='string'||!token.trim()||token.length>2048)return false
 const response=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(9000),
  body:new URLSearchParams({secret:process.env.TURNSTILE_SECRET_KEY.trim(),response:token})
 })
 if(!response.ok)throw Error('Turnstile unavailable')
 const result=await response.json()
 return result.success===true&&result.action===action&&
  [primary,legacy,process.env.TURNSTILE_HOSTNAME?.trim()].filter(Boolean).includes(result.hostname)
}
module.exports={config,verify}
