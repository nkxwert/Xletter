const {createHash,randomBytes,createCipheriv,createDecipheriv}=require('node:crypto')
const {gzipSync,gunzipSync}=require('node:zlib')
const {activeRetention}=require('../server/retention')
const digest=v=>createHash('sha256').update(v).digest('hex')
const tables=['Xletter','Reports','RandomLetters']
const idOK=id=>typeof id==='string'&&/^[a-f0-9]{64}$/.test(id)
function seal(data,key,id){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv)
 cipher.setAAD(Buffer.from('Xletter/1/'+id))
 const bytes=gzipSync(JSON.stringify(data))
 return Buffer.concat([iv,cipher.update(bytes),cipher.final(),cipher.getAuthTag()])
}
function open(bytes,key,id){
 const d=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12))
 d.setAAD(Buffer.from('Xletter/1/'+id))
 d.setAuthTag(bytes.subarray(-16))
 return JSON.parse(gunzipSync(Buffer.concat([d.update(bytes.subarray(12,-16)),d.final()]),{maxOutputLength:256*1024**2}))
}
function index(rows){
 const result=new Map()
 for(const row of rows){
  if(!idOK(row[0])||result.has(row[0]))throw Error('ROWS')
  result.set(row[0],row)
 }
 return result
}
function letter(row){
 const v=JSON.parse(row[2])
 if(v.letterId&&v.letterId!==row[0]||!v.deleted&&!v.meta)throw Error('ROWS')
 return v
}
function retained(data,now){
 const removed=new Set(data.Reports.filter(r=>r[2]==='removal'&&r[7]==='approved'&&r[1]>0&&r[1]+864000000<=now).map(r=>r[4]))
 return {Xletter:data.Xletter.filter(r=>{
  const v=letter(r)
  return !removed.has(r[0])&&!v.deleted&&(!v.deleteAt||v.deleteAt>now)&&activeRetention(v,now)
 }),Reports:data.Reports.filter(r=>r[6]>now),RandomLetters:data.RandomLetters.filter(r=>r[7]>now&&r[3]!=='withdrawn')}
}
function validate(data){
 for(const t of tables)index(data[t])
 const expected=new Set()
 for(const row of data.Xletter){
  const {checksum}=letter(row)
  if(!checksum)continue
  expected.add(row[0])
  if(!data.assets[row[0]]||digest(Buffer.from(data.assets[row[0]],'base64'))!==checksum)throw Error('ASSET')
 }
 if(expected.size!==Object.keys(data.assets).length)throw Error('ASSET')
 return data
}
async function capture(source,base,settings,now=Date.now()){
 const raw=await source.rows(),current=retained(raw,now)
 const patch={time:now,settings,assets:{},changes:{},counts:{}}
 for(const t of tables){
  const old=index(base?.[t]||[]),changes=[]
  index(current[t])
  for(const row of current[t]){
   if(JSON.stringify(old.get(row[0]))!==JSON.stringify(row))changes.push(row)
   old.delete(row[0])
  }
  patch.changes[t]={changes,deleted:[...old.keys()]}
  patch.counts[t]=current[t].length
 }
 for(const [id,,json] of current.Xletter){
  const {checksum}=JSON.parse(json)
  if(!checksum||base?.assets[id]&&digest(Buffer.from(base.assets[id],'base64'))===checksum)continue
  const bytes=await source.asset(id)
  if(!bytes||digest(bytes)!==checksum)throw Error('ASSET')
  patch.assets[id]=bytes.toString('base64')
 }
 if(JSON.stringify(raw)!==JSON.stringify(await source.rows()))throw Error('CHANGED')
 return patch
}
function apply(base,patch){
 const data={settings:patch.settings,time:patch.time,assets:{...base?.assets,...patch.assets}}
 for(const t of tables){
  const map=index(base?.[t]||[])
  for(const id of patch.changes[t].deleted)map.delete(id)
  for(const row of patch.changes[t].changes)map.set(row[0],row)
  if(map.size!==patch.counts[t])throw Error('ROWS')
  data[t]=[...map.values()]
 }
 const ids=new Set(data.Xletter.filter(r=>letter(r).checksum).map(r=>r[0]))
 for(const id of Object.keys(data.assets))if(!ids.has(id))delete data.assets[id]
 return validate(data)
}
// Restore into quarantine only. Never replace the latest access and removal state.
function recover(snapshot,live,selected,now=Date.now()){
 if(!live||selected&&!idOK(selected))throw Error('REFERENCE')
 const current=retained(live,now),eligible=index(retained(snapshot,now).Xletter)
 const data={...current,assets:{},settings:snapshot.settings,Xletter:[]}
 // Restore message columns from the archive only for the same surviving IDs.
 for(const [tab,body] of [['Reports',3],['RandomLetters',4]]){
  const records=index(snapshot[tab])
  data[tab]=current[tab].filter(r=>!selected||tab==='Reports'&&r[4]===selected).map(row=>{
   const old=records.get(row[0]),copy=row.slice()
   if(old&&old[1]===row[1]&&old[2]===row[2])copy[body]=old[body]
   return copy
  })
 }
 for(const row of current.Xletter){
  const id=row[0],prior=eligible.get(id)
  if(!prior||selected&&id!==selected)continue
  const old=letter(prior),latest=letter(row)
  if(old.owner!==latest.owner||old.checksum!==latest.checksum||old.createdAt!==latest.createdAt)continue
  data.Xletter.push([id,row[1],JSON.stringify({...latest,meta:old.meta})])
  if(old.checksum)data.assets[id]=snapshot.assets[id]
 }
 if(selected&&!data.Xletter.length)throw Error('REFERENCE')
 return validate(data)
}
module.exports={open,seal,digest,capture,apply,recover,tables}
