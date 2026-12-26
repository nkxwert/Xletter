const {GoogleAuth,OAuth2Client}=require('google-auth-library')
const {tables}=require('./archive.cjs')
const env=process.env
function source(){
 const credentials=JSON.parse(env.SOURCE_ACCOUNT_BASE64?.trim()?Buffer.from(env.SOURCE_ACCOUNT_BASE64,'base64').toString('utf8'):env.SOURCE_ACCOUNT_JSON)
 const auth=new GoogleAuth({credentials,scopes:['https://www.googleapis.com/auth/spreadsheets.readonly']})
 const {initializeApp,cert,getApps}=require('firebase-admin/app')
 const app=getApps().find(a=>a.name==='source')||initializeApp({credential:cert(credentials),projectId:env.ASSET_PROJECT},'source')
 const assets=require('firebase-admin/firestore').getFirestore(app).collection('xletterAssets')
 const url='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(env.BOOK_ID)
 return {
  async asset(id){return (await assets.doc(id).get()).data()?.bytes},
  async check(){
   await this.rows(true)
   await assets.doc('xletter-connection-check').get()
  },
  async rows(headersOnly=false){
   const params=new URLSearchParams({fields:'sheets(properties(sheetId,title),data(rowData(values(effectiveValue,userEnteredValue))))'})
   for(const [i,name] of tables.entries())params.append('ranges',name+'!A1:'+(i?'H':'C')+(headersOnly?'1':''))
   const {data}=await auth.request({url:url+'?'+params})
   const result={}
   for(const [i,name] of tables.entries()){
    const sheet=data.sheets.find(s=>s.properties.title===name)
    if(!sheet||String(sheet.properties.sheetId??0)!==[env.XLETTER_SHEET_ID,env.REPORTS_ID||env.Reports_ID,env.RANDOMLETTERS_ID||env.RandomLetters_ID][i])throw Error('SHEET')
    const [header,...rows]=sheet.data[0].rowData
    const expected=[
     ['ID','Created at','Letter JSON'],
     ['Ticket','Created','Category','Details JSON','Target','Reply','Expires','Removal approval'],
     ['ID','Created','Browser','Status','Letter JSON','Partner','Reaction','Expires']
    ][i]
    if(expected.some((v,n)=>header.values[n]?.effectiveValue?.stringValue!==v))throw Error('SHEET')
    result[name]=rows.map(({values})=>Array.from({length:i?8:3},(_,n)=>{
     if(values?.[n]?.userEnteredValue?.formulaValue)throw Error('FORMULA')
     const v=values?.[n]?.effectiveValue
     const value=v?.numberValue??v?.stringValue??''
     if(n===1){
      if(typeof value!=='number')throw Error('SHEET')
      return Math.round((value-25569)*86400000)-Number(env.SHEET_OFFSET_MINUTES??540)*60000
     }
     return value
    }))
   }
   return result
  }
 }
}
async function drive(name){
 const folder=env['DRIVE_'+name+'_FOLDER']
 if(!/^[-\w]{10,}$/.test(folder||''))throw Error('DRIVE')
 const client=new OAuth2Client(env.DRIVE_CLIENT_ID,env.DRIVE_CLIENT_SECRET)
 client.setCredentials({refresh_token:env['DRIVE_'+name+'_TOKEN']})
 const request=async(path,options={})=>(await client.request({url:'https://www.googleapis.com/'+path,timeout:120000,...options})).data
 const api='drive/v3/files'
 const privateOnly=file=>{
  if(file.trashed||!file.ownedByMe||file.shared||file.permissions?.some(p=>p.role!=='owner'))throw Error('PRIVATE')
 }
 const fields='id,name,trashed,ownedByMe,shared,permissions(role),mimeType'
 const dir=await request(api+'/'+folder+'?fields='+fields)
 privateOnly(dir)
 if(dir.mimeType!=='application/vnd.google-apps.folder')throw Error('DRIVE')
 async function locate(id){
  if(!/^[a-f0-9-]{36}$/.test(id))throw Error('ID')
  const params=new URLSearchParams({q:"'"+folder+"' in parents and trashed=false and name='"+id+".xlb'",fields:'files('+fields+')'})
  const {files}=await request(api+'?'+params)
  if(files.length>1)throw Error('DUPLICATE')
  if(files.length)privateOnly(files[0])
  return files[0]?.id
 }
 async function capacity(){
  const {storageQuota:q}=await request('drive/v3/about?fields=storageQuota')
  if(!q.limit||!q.usage)throw Error('QUOTA')
  return {limit:Number(q.limit),used:Number(q.usage),time:Date.now()}
 }
 return {capacity,
  async get(id){
   const file=await locate(id)
   if(!file)throw Error('MISSING')
   return Buffer.from(await request(api+'/'+file+'?alt=media',{responseType:'arraybuffer'}))
  },
  async put(id,bytes){
   if(await locate(id))return
   const {used,limit}=await capacity()
   if(used+bytes.length>=limit)throw Error('FULL')
   const boundary=require('node:crypto').randomUUID()
   const meta=JSON.stringify({name:id+'.xlb',parents:[folder]})
   const data=Buffer.concat([Buffer.from('--'+boundary+'\r\nContent-Type: application/json\r\n\r\n'+meta+'\r\n--'+boundary+'\r\nContent-Type: application/octet-stream\r\n\r\n'),bytes,Buffer.from('\r\n--'+boundary+'--')])
   await request('upload/'+api+'?uploadType=multipart',{method:'POST',headers:{'content-type':'multipart/related; boundary='+boundary},data,retry:false})
  },
  async trash(id){
   const file=await locate(id)
   if(file)await request(api+'/'+file,{method:'PATCH',data:{trashed:true}})
  }
 }
}
module.exports={source,drive}
