const {activeRetention}=require('./retention')

// Keep missing, inaccessible, scheduled and deleted records indistinguishable.
function expiryInfo(row,id,now=Date.now()){
 if(!row||row.hidden||row.deleteAt||row.deleted||row.letterId&&row.letterId!==id||
    !(row.meta||row.hasMeta===true)||!activeRetention(row,0))return null
 if(row.expires===undefined)return {state:row.unlimited===true?'unlimited':'legacy'}
 if(row.expires>8640000000000000)return null
 const expires=row.expires
 return {state:expires>now?'active':'expired',expires,now}
}
module.exports={expiryInfo}
