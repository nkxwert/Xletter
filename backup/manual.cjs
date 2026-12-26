function missing(s,env=process.env,action='snapshot'){
 const targets=new Set([s.primary])
 if(s.mirror||['copy','copyAll'].includes(action))targets.add(s.primary==='A'?'B':'A')
 const names=['DRIVE_CLIENT_ID','DRIVE_CLIENT_SECRET']
 for(const drive of targets)names.push('DRIVE_'+drive+'_FOLDER','DRIVE_'+drive+'_TOKEN')
 if(action!=='check'){
  names.push('BACKUP_KEY','BACKUP_POLICY_APPROVED')
  if(['snapshot','drill'].includes(action))names.push('SOURCE_ACCOUNT_JSON','ASSET_PROJECT','BOOK_ID','XLETTER_SHEET_ID','REPORTS_ID','RANDOMLETTERS_ID')
 }
 return names.filter(k=>{
  if(k==='BACKUP_POLICY_APPROVED')return env[k]!=='yes'
  if(k==='SOURCE_ACCOUNT_JSON'&&env.SOURCE_ACCOUNT_BASE64?.trim())return false
  if(k==='BACKUP_KEY')return Buffer.from(env[k]||'','base64').length!==32
  const value=env[k]||env[{REPORTS_ID:'Reports_ID',RANDOMLETTERS_ID:'RandomLetters_ID'}[k]]
  return !value?.trim()
 })
}
module.exports={missing}
