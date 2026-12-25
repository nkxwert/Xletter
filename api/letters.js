const {community,actions,protectedActions,hash,token:newToken,policy}=require('../server/community')
const turnstile=require('../server/turnstile')
const {randomBytes,createHash}=require('node:crypto')
const {store,StorageError}=require('../server/storage')
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
const color=c=>typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c)
function valid(v){
 if(!v||typeof v!=='object')return false
 const {text,w,h,theme,font,size,ink,bg,snow,strokes,image,adjust}=v
 if(Object.keys(v).length!==12||typeof text!=='string'||text.length>6000||
 !integer(w,320,1600)||!integer(h,320,1600)||!integer(theme,0,3)||
 !['gowun','pen','sans-serif'].includes(font)||![20,24,28,32,36,42].includes(size)||
 !color(ink)||!(integer(bg,0,3)||color(bg)||bg==='photo')||typeof snow!=='boolean'||
 !Array.isArray(adjust)||adjust.length!==3||!adjust.every((n,i)=>i?integer(n,0,100):integer(n,100,300))||
 typeof image!=='string'||(bg==='photo'?!/^data:image\/jpeg;base64,\/9j\/[a-z0-9+/]+=*$/i.test(image):image!=='')||
 !Array.isArray(strokes)||strokes.length>5000||(!text.trim()&&!strokes.length))return false
 let count=0
 return strokes.every(s=>s&&Object.keys(s).length===6&&s.anchor==='page'&&
 ['pen','hl'].includes(s.tool)&&integer(s.size,1,40)&&[.2,.5].includes(s.sl)&&color(s.color)&&
 Array.isArray(s.points)&&s.points.length>0&&(count+=s.points.length)<=120000&&
 s.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<100000)))
}
const buckets=new Map()
function limited(req){
 const addr=req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress
 const now=Date.now()
 for(const [key,b] of buckets)if(b.until<now)buckets.delete(key)
 const key=req.method+addr
 if(!buckets.has(key)&&buckets.size>=10000)return true
 if(!buckets.has(key))buckets.set(key,{count:0,until:now+60000})
 return ++buckets.get(key).count>(req.method==='POST'?10:90)
}
function handler(db=store(),{randomMailbox}=require('../features.json')){
 return async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store')
  const fail=(status,error)=>res.status(status).json({error})
  if(!['GET','POST'].includes(req.method))return fail(405,'METHOD')
  if(['cross-site','same-site'].includes(req.headers['sec-fetch-site']))return fail(403,'DENIED')
  if(req.method==='GET'&&req.query.config==='turnstile'){
   const settings=turnstile.config()
   return res.status(settings.error?503:200).json(settings)
  }
  const action=req.query?.action
  if(action!==undefined&&(!actions.includes(action)||req.method!=='POST'))return fail(400,'INVALID')
  if(action&&!randomMailbox&&!['contact','ticket','delete','manage','cancelDelete'].includes(action))return fail(404,'DISABLED')
  if(limited(req))return fail(429,'RATE')
  const write=req.method==='POST'
  const minutes=req.headers['x-letter-minutes']??'129600'
  if(write&&!action&&minutes!=='never'&&
    (typeof minutes!=='string'||!/^[1-9][0-9]{0,7}$/.test(minutes)||Number(minutes)>52560000))
   return fail(400,'INVALID')
  const token=write?randomBytes(24).toString('base64url'):req.headers['x-letter-id']
  if(typeof token!=='string'||!/^[-_A-Za-z0-9]{32}$/.test(token))return fail(400,'INVALID')
  if(write){
   if(req.headers['content-type']?.split(';')[0]!=='application/json')return fail(415,'TYPE')
   if((!action||protectedActions.includes(action))&&req.headers['x-policy']!==policy)return fail(400,'CONSENT')
   if(action&&(!req.body||typeof req.body!=='object'||JSON.stringify(req.body).length>5000))return fail(400,'INVALID')
   if(!action&&!valid(req.body))return fail(400,'INVALID')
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
   if(action){
    const result=await community(db,action,req)
    if(result.invalid)return fail(400,'INVALID')
    if(result.blocked)return fail(400,'BLOCKED')
    if(result.limit)return fail(429,'LIMIT')
    if(result.denied||result.missing)return fail(404,'MISSING')
    return res.status(200).json(result)
   }
   if(write){
    const manage=newToken(),expires=minutes==='never'?undefined:Date.now()+Number(minutes)*60000
    await db.save(id,req.body,{owner:hash(manage),expires,unlimited:minutes==='never',policy,notice:"expiry-v2"})
    return res.status(201).json({id:token,manage,expires:expires??null})
   }
   const letter=await db.read(id)
   if(!letter)return fail(404,'MISSING')
   if(!valid(letter))throw Error('Invalid stored letter')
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
