const {control,defaults,rows,update}=require('../server/control')
const {randomBytes,createHash}=require('node:crypto')
const {store}=require('../server/storage')
const origin='https://xletter.kro.kr',callback=origin+'/api/admin?action=callback'
const nonce=()=>randomBytes(32).toString('base64url')
const hash=v=>createHash('sha256').update(v).digest('hex')
const cookie=(v,age,name='xadmin',sameSite='Lax')=>'__Host-'+name+'='+v+'; Path=/; Secure; HttpOnly; SameSite='+sameSite+'; Max-Age='+age
function handler(getRoot=control,oauth=()=>require('google-auth-library').OAuth2Client){
 return async function(req,res){
 res.setHeader('Cache-Control','private,no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 const send=(n,data)=>res.status(n).json(data)
 const deny=(error='DENIED')=>send(403,{error})
 const env=process.env
 if(!['ADMIN_GOOGLE_ID','ADMIN_GOOGLE_SECRET','ADMIN_EMAIL','ADMIN_SUB','ADMIN_TOTP','CONTROL_SERVICE_ACCOUNT_JSON'].every(k=>env[k])||
 env.ADMIN_TOTP.length<32)return send(503,{error:'SETUP'})
 if(req.headers.host!=='xletter.kro.kr')return deny()
 const post=req.method==='POST',b=req.body||{},action=post?b.action:(req.query.action??'status')
 if(action!=='callback'&&['cross-site','same-site'].includes(req.headers['sec-fetch-site']))return deny()
 if(post?(req.headers.origin!==origin||req.headers['x-admin']!=='1'||req.headers['content-type']!=='application/json'||JSON.stringify(b).length>10000):
 (req.method!=='GET'||!['login','callback','status'].includes(action)))return deny()
 try{
  const root=getRoot(),now=Date.now()
  if(!post&&['login','callback'].includes(action)){
   const OAuth2Client=oauth()
   const client=new OAuth2Client(env.ADMIN_GOOGLE_ID,env.ADMIN_GOOGLE_SECRET,callback)
   if(action==='login'){
    const state=nonce(),verifier=nonce()
    res.setHeader('Set-Cookie',cookie(state+'.'+verifier,300,'xlogin'))
    return res.redirect(302,client.generateAuthUrl({scope:['openid','email'],state,prompt:'select_account',
     code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')}))
   }
   const [state,codeVerifier]=(req.cookies?.['__Host-xlogin']||'').split('.')
   res.setHeader('Set-Cookie',cookie('',0,'xlogin'))
   if(!state||state!==req.query.state||!codeVerifier||typeof req.query.code!=='string')return deny()
   const {tokens}=await client.getToken({code:req.query.code,codeVerifier})
   const info=(await client.verifyIdToken({idToken:tokens.id_token,audience:env.ADMIN_GOOGLE_ID})).getPayload()
   if(info.email_verified!==true||info.email!==env.ADMIN_EMAIL||info.sub!==env.ADMIN_SUB)return deny()
   const sid=nonce()
   await root.collection('sessions').doc(hash(sid)).create({expires:new Date(now+300000),sub:info.sub,verified:0})
   res.setHeader('Set-Cookie',[cookie('',0,'xlogin'),cookie(sid,300)])
   return res.redirect(303,'/admin')
  }
  const sid=req.cookies?.['__Host-xadmin']
  if(!sid||!/^[-_a-zA-Z0-9]{43}$/.test(sid))return send(401,{error:'LOGIN'})
  const ref=root.collection('sessions').doc(hash(sid)),session=(await ref.get()).data()
  if(!session||session.sub!==env.ADMIN_SUB||session.expires.toMillis()<=now)return send(401,{error:'LOGIN'})
  if(action==='logout'){
   await ref.delete()
   res.setHeader('Set-Cookie',cookie('',0))
   return send(200,{ok:true})
  }
  if(action==='otp'){
   const otp=new (require('otpauth').TOTP)({secret:env.ADMIN_TOTP})
   const delta=typeof b.code==='string'&&/^\d{6}$/.test(b.code)?otp.validate({token:b.code,window:1,timestamp:now}):null
   const counter=Math.floor(now/30000)+delta,newId=nonce()
   const ok=await root.firestore.runTransaction(async tx=>{
    const guard=root.collection('auth').doc('limit'),last=(await tx.get(guard)).data()||{}
    const current=(await tx.get(ref)).data()
    if(!current||current.sub!==env.ADMIN_SUB||current.expires.toMillis()<=Date.now()||last.until>now&&last.count>=5)return false
    const pass=delta!==null&&counter>(last.counter||0)
    tx.set(guard,{counter:pass?counter:last.counter||0,count:pass?0:last.until>now?last.count+1:1,until:last.until>now?last.until:now+300000})
    tx.create(root.collection('audit').doc(),{action:pass?'login':'denied',time:now})
    if(pass){
     tx.delete(ref)
     tx.create(root.collection('sessions').doc(hash(newId)),{sub:session.sub,expires:new Date(now+1800000),verified:now})
    }
    return pass
   })
   if(!ok)return deny('OTP')
   res.setHeader('Set-Cookie',cookie(newId,1800,'xadmin','Strict'))
   return send(200,{ok:true})
  }
  if(!session.verified||post&&now-session.verified>300000)return deny('OTP')
  if(!post){
   const [state,archives,audit]=await Promise.all([root.get(),rows(root,'archives'),rows(root,'audit')])
   const data=state.data()||{}
   const {job,settings=defaults,lastSuccess,lastDrive,next,heartbeat,notifications,last,capacity}=data
   const pending=job?{cancelable:job.attempt===0||job.lease<=now,type:job.type,time:job.time,progress:job.progress,attempt:job.attempt}:null
   return send(200,{randomMailbox:data.randomMailbox===true,design:require('../server/mailbox').design(data.design),settings:{...settings,automatic:false,autoTrash:false},lastSuccess,lastDrive,notifications:!!env.BACKUP_DISCORD,last,capacity,job:pending,
    missing:require('../backup/manual.cjs').missing(settings),
    archives:archives.map(({id,time,locations,protected:locked,parent,counts,size,trashed})=>({id,time,locations,protected:locked,parent:!!parent,counts:{Xletter:counts?.Xletter},size,trashed})),
    audit:audit.map(({action,time,ok,error,target,count,decision})=>({action,time,ok,error,target:target?.slice(0,8),count,decision})),scriptConfigured:!!(env.ADMIN_SCRIPT_SECRET&&env.APPS_SCRIPT_SECRET&&env.APPS_SCRIPT_URL),expires:session.expires.toMillis()})
  }
  if(action==='mailbox'||action==='design'){
   await require('../server/mailbox').changeSetting(root,action,action==='mailbox'?b.enabled:b.design)
   return send(200,{ok:true})
  }
  if(['inbox','review'].includes(action)){
   if(!env.ADMIN_SCRIPT_SECRET)return send(503,{error:'SCRIPT'})
   const id=action==='review'?b.id:'0'.repeat(64)
   if(typeof id!=='string'||!/^[a-f0-9]{64}$/.test(id))return deny()
   if(action==='review'&&!['approve','revoke','reply','dismiss','hide'].includes(b.decision))return deny()
   await root.collection('audit').add({time:now,action,target:id,decision:action==='review'?b.decision:''})
   const value=await store().operation(action==='review'?'adminReview':'adminList',id,{admin:env.ADMIN_SCRIPT_SECRET,decision:b.decision,reply:b.reply})
   return send(200,value)
  }
  const job=await update(root,b,true)
  if(job){
   const result=await require('../backup/worker.cjs').main({manual:job,control:()=>root,args:[]})
   return send(200,{ok:result.ok,result})
  }
  return send(200,{ok:true})
 }catch(e){return send(400,{error:['BUSY','VERIFY','INVALID','BACKUP_SETUP'].includes(e.message)?e.message:'FAILED'})}
}
}
module.exports=handler()
module.exports.handler=handler
