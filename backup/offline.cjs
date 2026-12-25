// Offline integrity drill. Only print a count. Restoring requires a current reference.
const fs=require('node:fs')
const {open,apply}=require('./archive.cjs')
function offline(read,key,id){
 const path=[],seen=new Set()
 while(id){
  if(!/^[a-f0-9-]{36}$/.test(id)||seen.has(id)||seen.size>=30)throw Error('CHAIN')
  seen.add(id)
  const patch=open(read(id),key,id)
  path.unshift(patch)
  id=patch.parent
 }
 if(!path.length)throw Error('MISSING')
 return path.reduce(apply,null)
}
if(require.main===module){
 try{
  const [folder,id]=process.argv.slice(2)
  const result=offline(n=>fs.readFileSync(folder+'/'+n+'.xlb'),Buffer.from(process.env.BACKUP_KEY,'base64'),id)
  console.log('복호화 및 첨부물 확인 완료 · 편지 '+result.Xletter.length+'건')
 }catch{console.error('검증 실패');process.exitCode=1}
}
module.exports={offline}
