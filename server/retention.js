// Older records may legitimately omit expires. New records must explicitly
// opt into indefinite retention. An incomplete timed record stays private.
function activeRetention(row,now=Date.now()){
 if(row.notice==='expiry-v2'){
  if(row.unlimited===true)return row.expires===undefined
  if(row.unlimited!==false||!Number.isSafeInteger(row.expires))return false
 }
 return row.expires===undefined||(Number.isSafeInteger(row.expires)&&row.expires>now)
}
module.exports={activeRetention}
