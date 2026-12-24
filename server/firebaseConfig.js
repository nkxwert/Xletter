function clean(value){
 const text=(value||'').trim()
 return text.replace(/^(['"])([\s\S]*)\1$/, '$2').trim()
}
function firebaseConfig(env){
 const projectId=clean(env.FIREBASE_PROJECT_ID)
 const clientEmail=clean(env.FIREBASE_CLIENT_EMAIL)
 const privateKey=clean(env.FIREBASE_PRIVATE_KEY).replace(/(?:\\+r)?\\+n|\r\n?/g,'\n').trim()+'\n'
 return {projectId,clientEmail,privateKey}
}
module.exports={firebaseConfig}
