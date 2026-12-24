const test=require('node:test'),assert=require('node:assert/strict')
const {firebaseConfig}=require('../server/firebaseConfig')
const {store}=require('../server/storage')
const {generateKeyPairSync}=require('node:crypto')
const {cert}=require('firebase-admin/app')
test('admin SDK accepts normalized service account keys without contacting Firebase',()=>{
 const privateKey=generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({format:'pem',type:'pkcs8'})
 const projectId='qa-only',clientEmail='qa@example.org'
 const expected={projectId,clientEmail,privateKey}
 for(const key of [privateKey.split('\n').slice(1,-2).join(''),privateKey,JSON.stringify(privateKey),privateKey.replaceAll('\n',' '),privateKey.replaceAll('\n','\\\\n')]){
  const config=firebaseConfig({FIREBASE_PRIVATE_KEY:key,FIREBASE_PROJECT_ID:projectId,FIREBASE_CLIENT_EMAIL:clientEmail})
  assert.deepEqual(config,expected)
  assert.doesNotThrow(()=>cert(config))
 }
 const json=JSON.stringify({type:'service_account',project_id:projectId,client_email:clientEmail,private_key:privateKey,token_uri:'ignored'})
 assert.deepEqual(firebaseConfig({FIREBASE_SERVICE_ACCOUNT_JSON:json,FIREBASE_PRIVATE_KEY:'old'}),expected)
 assert.throws(()=>firebaseConfig({FIREBASE_SERVICE_ACCOUNT_JSON:'{}'}),/Incomplete/)
})
test('asset errors return only safe codes and do not write Sheets',async()=>{
 for(const [code,name] of [[7,'ASSETS_ACCESS'],[8,'ASSETS_LIMIT'],[16,'ASSETS_AUTH']]){
  const db=store(()=>assert.fail(),()=>({doc:()=>({create:async()=>{throw Object.assign(Error('secret'),{code})}})}))
  await assert.rejects(db.save('a',{strokes:[],image:'data'},{}),e=>e.message===name)
 }
})
