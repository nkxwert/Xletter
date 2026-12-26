const {control}=require('./control')
const themes=require('../themes.json')
const valid=value=>typeof value==='string'&&Object.hasOwn(themes,value)
const design=value=>valid(value)?value:'christmas'
async function publicSettings(){
 if(process.env.CONTROL_SERVICE_ACCOUNT_JSON){
  try{
   const doc=await control().get()
   return {randomMailbox:doc.get('randomMailbox')===true,design:design(doc.get('design'))}
  }catch{}
 }
 return {randomMailbox:false,design:'christmas'}
}
async function changeSetting(root,action,value){
 const mailbox=action==='mailbox'
 if(mailbox?typeof value!=='boolean':action!=='design'||!valid(value))throw Error('INVALID')
 const batch=root.firestore.batch()
 batch.set(root,mailbox?{randomMailbox:value}:{design:value},{merge:true})
 const decision=mailbox?(value?'켜기':'끄기'):themes[value].name
 batch.create(root.collection('audit').doc(),{action,time:Date.now(),ok:true,decision})
 await batch.commit()
}
module.exports={publicSettings,changeSetting,design}
