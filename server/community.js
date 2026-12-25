const {activeRetention}=require('./retention')
const {notifyContact}=require('./discord')
const {createHash,randomBytes}=require('node:crypto')
const token=()=>randomBytes(24).toString('base64url')
const hash=t=>createHash('sha256').update(t).digest('hex')
const key=t=>typeof t==='string'&&/^[-_A-Za-z0-9]{32}$/.test(t)
const policy='xletter-v2'
const actions=['inbox','submit','flag','react','withdraw','contact','ticket','delete','manage','cancelDelete']
const protectedActions=['submit','flag','contact']
function screen(text){
 const normalized=text.normalize('NFKC').toLowerCase().replace(/[\s\u200b-\u200f]/gu,'')
 return /[0-9@＠]|https?|www\.|[a-z]+\.[a-z]{2,}|카톡|카카오|인스타|디엠|디스코드|텔레그램|오픈채팅|전화번호|연락처|만나자|죽어|자살|시발|씨발|병신|섹스|야동|자지|보지사진|누드/i.test(normalized)
}
async function community(db,action,req){
 const b=req.body||{},secret=req.headers['x-private-key']
 if(action==='contact'){
  const linked=['report','removal'].includes(b.kind)
  if(!linked||typeof b.message!=='string'||!b.message.trim()||b.message.length>500||
    !key(b.target))return {invalid:true}
  const ticket=token()
  const result=await db.operation(action,hash(ticket),{kind:b.kind,message:b.message,policy,target:hash(b.target)})
  if(result.sent)await notifyContact(b.kind)
  return {...result,ticket}
 }
 if(!key(secret))return {invalid:true}
 const user=hash(secret)
 if(['delete','manage','cancelDelete'].includes(action)){
  if(!key(b.id))return {invalid:true}
  if(action==='manage'){
   const id=hash(b.id)
   const row=await db.operation('get',id)
   if(!row||row.owner!==user||row.deleted||!activeRetention(row)||(row.letterId&&row.letterId!==id))return {missing:true}
   return {deleteAt:row.deleteAt??null,expires:row.expires??null}
  }
  return db.operation(action==='delete'?'schedule':action,hash(b.id),{owner:user})
 }
 if(action==='ticket'||action==='inbox')return db.operation(action,user,{})
 if(action==='submit'){
  if(typeof b.text!=='string'||b.text.trim().length<30||b.text.length>1000||
   !['gowun','pen','sans-serif'].includes(b.font)||!['cream','ice','rose'].includes(b.theme)||
   !['#38261e','#174537','#902030'].includes(b.ink))return {invalid:true}
  if(screen(b.text))return {blocked:true}
  return db.operation(action,user,{key:hash(token()),letter:{text:b.text.trim(),font:b.font,theme:b.theme,ink:b.ink,policy}})
 }
 if(typeof b.key!=='string'||!/^[a-f0-9]{64}$/.test(b.key))return {invalid:true}
 if(action==='react'&&!['따뜻해요','고마워요','감동이에요'].includes(b.reaction))return {invalid:true}
 if(action==='flag'&&(typeof b.message!=='string'||!b.message.trim()||b.message.length>500))return {invalid:true}
 return db.operation(action,user,{key:b.key,reaction:action==='react'?b.reaction:undefined,
  message:action==='flag'?b.message:undefined,ticket:hash(token())})
}
module.exports={community,actions,protectedActions,hash,token,policy}
