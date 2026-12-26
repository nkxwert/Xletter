const {community,actions,protectedActions,hash,token:newToken,policy}=require('../server/community')
const turnstile=require('../server/turnstile')
const {randomBytes,createHash}=require('node:crypto')
const {store,StorageError}=require('../server/storage')
const {expiryInfo}=require('../server/expiry')
const valid=require('../lib/validate.cjs')
function encrypted(v){
 const box=(s,max)=>typeof s==='string'&&s.length>=40&&s.length<=max&&/^[-_A-Za-z0-9]+$/.test(s)
 return !!v&&Object.keys(v).length===3&&box(v.sealed,44000)&&Array.isArray(v.strokes)&&!v.strokes.length&&
  (v.image===''||box(v.image,1266667))
}
function limited(req,scope,buckets){
 const addr=req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress
 const now=Date.now()
 // Fixed windows are inserted in expiry order.
 for(const [key,b] of buckets){
  if(b.until>now)break
  buckets.delete(key)
 }
 const key=scope+':'+addr
 if(!buckets.has(key)&&buckets.size>=10000)return true
 if(!buckets.has(key))buckets.set(key,{count:0,until:now+60000})
 return ++buckets.get(key).count>(scope==='expiry'?15:req.method==='POST'?10:90)
}
function handler(db=store(),{randomMailbox}={}){
 const settings=randomMailbox===undefined?require('../server/mailbox').publicSettings:
  async()=>({randomMailbox:typeof randomMailbox==='function'?await randomMailbox()===true:randomMailbox===true,design:'christmas'})
 const buckets=new Map()
 let pending
 return async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store')
  const fail=(status,error)=>res.status(status).json({error})
  if(!['GET','POST'].includes(req.method))return fail(405,'METHOD')
  if(['cross-site','same-site'].includes(req.headers['sec-fetch-site']))return fail(403,'DENIED')
  if(req.method==='GET'&&req.query.config==='turnstile'&&req.query.action===undefined){
   const settings=turnstile.config()
   return res.status(settings.error?503:200).json(settings)
  }
  const action=req.query?.action
  const expiry=action==='expiry'&&req.method==='GET'
  if(expiry&&Object.keys(req.query).length!==1)return fail(400,'INVALID')
  if(!expiry&&action!==undefined&&(!actions.includes(action)||req.method!=='POST'))return fail(400,'INVALID')
  const menu=req.method==='GET'&&req.query.config==='mailbox'&&action===undefined
  const exchange=!expiry&&action&&!['contact','ticket','delete','manage','cancelDelete'].includes(action)
  if(limited(req,expiry?'expiry':menu?'menu':exchange?'exchange':req.method,buckets))return fail(429,'RATE')
  if(menu){
   pending??=settings().finally(()=>{pending=null})
   return res.status(200).json(await pending)
  }
  if(exchange&&!(await settings()).randomMailbox)return fail(404,'DISABLED')
  const write=req.method==='POST'
  const minutes=req.headers['x-letter-minutes']??'129600'
  if(write&&!action&&minutes!=='never'&&
    (typeof minutes!=='string'||!/^[1-9][0-9]{0,7}$/.test(minutes)||Number(minutes)>52560000))
   return fail(400,'INVALID')
  const sealedId=req.headers['x-sealed-id']
  const token=write?(sealedId??randomBytes(24).toString('base64url')):req.headers['x-letter-id']
  if(typeof token!=='string'||!/^[-_A-Za-z0-9]{32}$/.test(token))return fail(400,'INVALID')
  if(write){
   if(req.headers['content-type']?.split(';')[0]!=='application/json')return fail(415,'TYPE')
   if((!action||protectedActions.includes(action))&&req.headers['x-policy']!==policy)return fail(400,'CONSENT')
   if(action&&(!req.body||typeof req.body!=='object'||JSON.stringify(req.body).length>5000))return fail(400,'INVALID')
   if(!action&&!(sealedId?encrypted(req.body):valid(req.body)))return fail(400,'INVALID')
   if(Buffer.byteLength(JSON.stringify(req.body))>3400000)return fail(413,'SIZE')
  }
  const env=process.env
  if(!env.APPS_SCRIPT_URL||!env.APPS_SCRIPT_SECRET)return fail(503,'SETUP')
  if(write&&!action&&(req.body.image||req.body.strokes.length)&&!env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()&&!(env.FIREBASE_PROJECT_ID&&env.FIREBASE_CLIENT_EMAIL&&env.FIREBASE_PRIVATE_KEY))return fail(503,'FIREBASE')
  if(write&&(!action||protectedActions.includes(action))){
   const settings=turnstile.config()
   if(settings.error)return fail(503,settings.error)
   if(settings.enabled){
    try{
     if(!await turnstile.verify(req.headers['x-turnstile-token'],action||'create_letter'))return fail(403,'CAPTCHA')
    }catch{return fail(502,'CAPTCHA_LOAD')}
   }
  }
  const id=createHash('sha256').update(token).digest('hex')
  try{
   if(expiry){
    const row=await db.operation('get',id,undefined,20000,'expiry')
    const info=expiryInfo(row,id)
    return info?res.status(200).json(info):fail(404,'MISSING')
   }
   if(action){
    const result=await community(db,action,req)
    if(result.invalid)return fail(400,'INVALID')
    if(result.blocked)return fail(400,'BLOCKED')
    if(result.limit)return fail(429,'LIMIT')
    if(result.denied||result.missing)return fail(404,'MISSING')
    return res.status(200).json(result)
   }
   if(write){
    if(env.CONTROL_SERVICE_ACCOUNT_JSON&&(await require('../server/control').control().get()).data()?.settings?.maintenance)
     return fail(503,'MAINTENANCE')
    const manage=newToken(),createdAt=Date.now(),expires=minutes==='never'?undefined:createdAt+Number(minutes)*60000
    await db.save(id,req.body,{owner:hash(manage),createdAt,expires,unlimited:minutes==='never',policy,notice:"expiry-v2"})
    return res.status(201).json({id:token,manage,createdAt,expires:expires??null})
   }
   const letter=await db.read(id,created=>res.setHeader('X-Letter-Created',String(created)))
   if(!letter)return fail(404,'MISSING')
   if(!valid(letter)&&!encrypted(letter))throw Error('Invalid stored letter')
   res.status(200).json(letter)
  }catch(e){
   if(e instanceof RangeError)return fail(413,'SIZE')
   const code=e instanceof StorageError?e.message:'STORAGE'
   console.error('Xletter storage error',req.method,action||'letter',code)
   return fail(502,code)
  }
 }
}
module.exports=handler()
module.exports.handler=handler
