// Termux helper. Read only explicitly selected files and the two Xletter key files.
const fs=require('node:fs')
const path=require('node:path')
const {parseEnv}=require('node:util')
const {createPrivateKey,randomUUID}=require('node:crypto')
const {GoogleAuth}=require('google-auth-library')
const {tables}=require('./archive.cjs')
function sheetId(value){
 const input=value.trim().replace(/^BOOK_ID\s*=\s*/i,'')
 const match=input.match(/^https:\/\/(?:docs\.google\.com\/spreadsheets\/(?:u\/\d+\/)?d\/(?:u\/\d+\/)?|drive\.google\.com\/file\/d\/)([\w-]+)(?:[/?#]|$)/i)
 let id=match?match[1]:input
 if(/^https:\/\/drive\.google\.com\/open\?/i.test(input))id=new URL(input).searchParams.get('id')||''
 if(!/^[\w-]{12,}$/.test(id))throw Error('SHEET')
 return id
}
function pins(sheets){
 return Object.fromEntries(tables.map((title,i)=>{
  const entry=sheets.find(s=>s.properties.title===title)
  if(!entry)throw Error('TAB_'+title)
  const id=entry.properties.sheetId??0
  if(!Number.isSafeInteger(id)||id<0)throw Error('SHEET')
  return [['XLETTER_SHEET_ID','REPORTS_ID','RANDOMLETTERS_ID'][i],String(id)]
 }))
}
function account(raw){
 const {type,project_id,client_email,private_key}=JSON.parse(raw)
 if(type!=='service_account'||!/^xletter-backup-reader@[\w-]+\.iam\.gserviceaccount\.com$/.test(client_email)||
    !/^[a-z][a-z0-9-]+$/.test(project_id)||createPrivateKey(private_key).asymmetricKeyType!=='rsa')throw Error('ACCOUNT')
 return {type,project_id,client_email,private_key}
}
function serialize(values){
 return Object.entries(values).map(([k,v])=>{
  if(typeof v!=='string'||!v||!/^[A-Za-z0-9_./+=~-]+$/.test(v))throw Error('VALUE')
  return k+'='+v+'\n'
 }).join('')
}
function diagnostic(e,project){
 const err=e?.response?.data?.error
 const status=e?.response?.status
 const reason=err?.details?.find?.(d=>d.reason)?.reason||err?.errors?.[0]?.reason
 if(reason==='SERVICE_DISABLED'||reason==='accessNotConfigured'||/has not been used|is disabled/i.test(err?.message||''))return 'API_OFF · 백업 뷰어 계정의 프로젝트에서 Google Sheets API를 사용 설정하세요.\nhttps://console.cloud.google.com/apis/library/sheets.googleapis.com?project='+project
 if(err==='invalid_grant'||err==='invalid_client'||status===401)return 'AUTH · 휴대폰 자동 시간 설정과 읽기 계정 키의 활성 상태를 확인하세요.'
 if(status===429||reason==='rateLimitExceeded')return 'LIMIT · Sheets 요청 한도에 도달했어요. 잠시 후 다시 실행하세요.'
 if(status===403)return 'ACCESS · 원본 시트를 선택한 JSON의 client_email에 뷰어로 공유했는지 확인하세요.'
 if(status===404)return 'NOT_FOUND · BOOK_ID가 다르거나 선택한 계정에서 시트를 볼 수 없어요.'
 if(status===400)return 'SHEETS_400 · Google에서 시트 조회 요청을 거절했어요. Apps Script의 BOOK_ID 값을 사용하세요.'
 if(status>=500)return 'GOOGLE · Google 서비스가 일시적으로 응답하지 않아요.'
 if(['EAI_AGAIN','ENOTFOUND','ECONNRESET','ETIMEDOUT','ENETUNREACH','ECONNREFUSED','UND_ERR_CONNECT_TIMEOUT'].includes(e?.cause?.code||e?.code)||['AbortError','TimeoutError'].includes(e?.name))return 'NETWORK · 인터넷 연결과 휴대폰 날짜를 확인한 뒤 다시 실행하세요.'
 return 'LOOKUP · 시트 정보 조회에 실패했어요. Node 버전과 오류 코드만 알려 주세요.'
}
async function lookupTabs(credentials,id){
 const auth=new GoogleAuth({credentials,scopes:['https://www.googleapis.com/auth/spreadsheets.readonly']})
 const params=new URLSearchParams({fields:'sheets(properties(sheetId,title))'})
 // A missing named range fails the entire request. Read only metadata, never cell values.
 const response=await auth.request({url:'https://sheets.googleapis.com/v4/spreadsheets/'+id+'?'+params,timeout:20000})
 return response.data.sheets
}
async function prepare(home,env,lookup=lookupTabs){
 const privateHome=path.join(home,'xletter-private')
 const file=path.join(privateHome,'backup-'+randomUUID().slice(0,8)+'.env')
 const read=f=>fs.readFileSync(f,'utf8')
 let stage='기존 Termux 백업 키와 Drive A 연결 파일을 확인하세요.'
 try{
  const {BACKUP_KEY}=parseEnv(read(path.join(privateHome,'worker.credentials')))
  const {DRIVE_A_FOLDER,DRIVE_A_TOKEN}=parseEnv(read(path.join(home,'xletter-a.credentials')))
  if(!BACKUP_KEY||Buffer.from(BACKUP_KEY,'base64').length!==32||!DRIVE_A_FOLDER||!DRIVE_A_TOKEN)throw Error()
  stage='백업 읽기 전용 계정 xletter-backup-reader의 JSON 파일을 선택하세요.'
  const credentials=account(read(env.READER_FILE))
  stage='Drive 연결에 사용했던 백업 OAuth 클라이언트 정보를 확인하세요.'
  let {DRIVE_CLIENT_ID,DRIVE_CLIENT_SECRET}=env
  if(env.OAUTH_FILE){
   const web=JSON.parse(read(env.OAUTH_FILE)).web
   DRIVE_CLIENT_ID=web.client_id
   DRIVE_CLIENT_SECRET=web.client_secret
  }
  if(!DRIVE_CLIENT_ID?.endsWith('.apps.googleusercontent.com')||!DRIVE_CLIENT_SECRET)throw Error()
  stage='ADDRESS · 시트 링크 대신 Apps Script 속성의 BOOK_ID 값만 입력해 보세요.'
  const BOOK_ID=sheetId(env.BOOK_ID)
  let sheets
  try{sheets=await lookup(credentials,BOOK_ID)}
  catch(e){stage=diagnostic(e,credentials.project_id);throw e}
  stage='METADATA · 시트 탭 목록을 읽지 못했어요.'
  const absent=tables.filter(title=>!sheets.some(s=>s.properties?.title===title))
  if(absent.length){
   stage='TAB · 이 문서에서 찾지 못한 탭은 '+absent.join(', ')+'입니다. 원본 시트와 탭 이름을 확인하세요.'
   throw Error()
  }
  const ids=pins(sheets)
  stage='입력값이나 Termux 비공개 폴더 권한을 확인하세요.'
  const content=serialize({DRIVE_CLIENT_ID,DRIVE_CLIENT_SECRET,DRIVE_A_FOLDER,DRIVE_A_TOKEN,BACKUP_KEY,
   SOURCE_ACCOUNT_BASE64:Buffer.from(JSON.stringify(credentials)).toString('base64'),
   ASSET_PROJECT:credentials.project_id,BOOK_ID,...ids,...(env.APPROVE_POLICY==='yes'?{BACKUP_POLICY_APPROVED:'yes'}:{})})
  fs.writeFileSync(file,content,{flag:'wx',mode:0o600})
  return file
 }catch{throw Error(stage)}
}
if(require.main===module)prepare(require('node:os').homedir(),process.env).then(file=>{
 console.log('완료 · Termux → xletter-private → '+path.basename(file))
 console.log('Vercel Production에만 가져오세요. 이 파일에는 비밀 키가 포함돼요.')
}).catch(e=>{console.error(e.message);process.exitCode=1})
module.exports={prepare,sheetId,pins,serialize,diagnostic,lookupTabs}
