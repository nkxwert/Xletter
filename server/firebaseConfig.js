// Only read the three required values. Never forward a supplied token URL or
// any other properties from a service account file to the auth library.
function clean(value){
 const text=typeof value==='string'?value.trim():''
 return text.replace(/^(['"])([\s\S]*)\1$/, '$2').trim()
}
function normalizePem(value){
 const text=clean(value).replace(/(?:\\+r)?\\+n|\r\n?/g,'\n')
 const pem=text.match(/-----BEGIN (PRIVATE KEY|RSA PRIVATE KEY)-----([\s\S]+?)-----END \1-----/)
 if(!pem)return text
 const base64=pem[2].replace(/[\s\u200b\ufeff]/g,'')
 if(!/^[a-zA-Z0-9+/]+={0,2}$/.test(base64))return text
 return ['-----BEGIN '+pem[1]+'-----',...base64.match(/.{1,64}/g),'-----END '+pem[1]+'-----',''].join('\n')
}
function firebaseConfig(env){
 let data
 const value=env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()||env.FIREBASE_PRIVATE_KEY?.trim()||''
 if(env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()||value.startsWith('{')){
  try{data=JSON.parse(value)}catch{throw Error('Invalid service account JSON')}
  if(data?.type!=='service_account'||!data.private_key||!data.client_email||!data.project_id)
   throw Error('Incomplete service account JSON')
 }
 return {
  projectId:clean(data?.project_id??env.FIREBASE_PROJECT_ID),
  clientEmail:clean(data?.client_email??env.FIREBASE_CLIENT_EMAIL),
  privateKey:normalizePem(data?.private_key??value)
 }
}
module.exports={firebaseConfig}
