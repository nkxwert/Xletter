const {control}=require('./control')

// Only the public menu hint is coalesced. Every exchange checks current state.
async function enabled(){
 if(!process.env.CONTROL_SERVICE_ACCOUNT_JSON)return false
 try{return (await control().get()).get('randomMailbox')===true}
 catch{return false}
}
async function changeMailbox(root,value){
 if(typeof value!=='boolean')throw Error('INVALID')
 const batch=root.firestore.batch()
 batch.set(root,{randomMailbox:value},{merge:true})
 batch.create(root.collection('audit').doc(),{action:'mailbox',time:Date.now(),ok:true,decision:value?'켜기':'끄기'})
 await batch.commit()
}
module.exports={enabled,changeMailbox}
