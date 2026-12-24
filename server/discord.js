const categories={report:'편지 신고',privacy:'개인정보 문의',removal:'삭제 요청',help:'일반 문의·이의 제기'}
async function notifyContact(kind){
 const endpoint=process.env.DISCORD_WEBHOOK_URL?.trim()
 if(!endpoint||!Object.hasOwn(categories,kind))return
 try{
  if(!/^https:\/\/discord\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(endpoint))throw Error()
  const res=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(2500),
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({content:'Xletter · '+categories[kind]+' 접수',allowed_mentions:{parse:[]}})})
  if(!res.ok)throw Error()
 }catch{console.warn('Discord notification failed')}
}
module.exports={notifyContact}
