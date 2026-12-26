const test=require('node:test'),assert=require('node:assert/strict')
const explain=require('../backup/connect-error.cjs')
test('local OAuth errors identify the stage without exposing private fields',()=>{
 for(const [stage,code,expected] of [['TOKEN','invalid_client','CLIENT'],['TOKEN','invalid_grant','GRANT'],['TOKEN','redirect_uri_mismatch','REDIRECT'],['VERIFY','private','VERIFY'],['SAVE','private','SAVE'],['TOKEN','private','TOKEN']]){
  const text=explain(stage,{message:'private',response:{data:{error:code,error_description:'private'}}})
  assert(text.startsWith(expected+' ·'))
  assert(!text.includes('private'))
 }
})
