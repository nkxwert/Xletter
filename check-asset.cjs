const {randomBytes}=require('node:crypto')
const fs=require('node:fs')
const report={stage:'not-run'}
function classify(e){
 const msg=String(e.message)
 for(const [key,pattern] of Object.entries({
   disabled:/SERVICE_DISABLED|API has not been used|api.*disabled/i,
   database:/database .*does not exist|database .*not found/i,
   pem:/private key|PEM|DECODER|ASN1/i,signature:/invalid_grant|signature|invalid_client/i,
   permission:/permission denied|permissions|not authorized/i,
   missingModule:/Cannot find module/i,auth:/unauthenticated|credentials/i,
   quota:/quota|resource.exhausted/i,network:/unavailable|timeout|deadline|fetch failed/i
 }))if(pattern.test(msg))return key
 return Number.isInteger(e.code)?e.code:'unknown'
}
async function main(){
 if(process.env.VERCEL_ENV!=='production'||process.env.VERCEL_GIT_COMMIT_REF!=='main'||!process.env.VERCEL_GIT_COMMIT_MESSAGE?.startsWith('Validate service account input formatting'))return
 report.stage='init'
 const {cert,initializeApp}=require('firebase-admin/app')
 const {initializeFirestore}=require('firebase-admin/firestore')
 const config=require('./server/firebaseConfig').firebaseConfig(process.env)
 report.normalized=config.projectId!==process.env.FIREBASE_PROJECT_ID||config.clientEmail!==process.env.FIREBASE_CLIENT_EMAIL||config.privateKey.trim()!==process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g,'\n').trim()
 if(!config.privateKey.includes('-----BEGIN ')||!config.privateKey.includes('-----END ')){
  report.stage='incomplete-input'
  return
 }
 const credential=cert(config)
 report.stage='authentication'
 await credential.getAccessToken()
 report.stage='connect'
 const db=initializeFirestore(initializeApp({credential}),{preferRest:true})
 const ref=db.collection('xletterAssets').doc(randomBytes(32).toString('hex'))
 const bytes=randomBytes(16)
 let created
 try{
  report.stage='create'
  created=await ref.create({bytes,createdAt:new Date()})
  report.stage='read'
  const doc=await ref.get()
  report.verified=doc.exists&&bytes.equals(doc.data().bytes)
 }finally{
  if(created){
   await ref.delete({lastUpdateTime:created.writeTime})
   report.removed=true
   report.absent=!(await ref.get()).exists
  }
 }
 report.stage='done'
}
main().catch(e=>{report.failure=classify(e)}).finally(()=>{
 fs.writeFileSync('web/asset-check.json',JSON.stringify(report))
 process.exit(0)
})
