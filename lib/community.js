import {homeCopy} from './siteDesign'
import themes from '../themes.json'
import {copied} from './buttons'
import {derive} from './privateLetter'
import {tickets,owners} from './tickets'
import {letterRequest} from './letterRequest'
import {linkOrigin,isLetterOrigin} from './domains'
import {allowed,startMetrics,setMetrics} from './metrics'
let randomMailbox=false
import {choice,remember} from './sitePrefs'
import {challenge} from './turnstile'
const q=s=>document.querySelector(s)
const make=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text})
const add=(parent,tag,text)=>parent.appendChild(make(tag,text))
const button=(parent,text,fn)=>{
 const b=add(parent,'button',text);b.type='button';b.onclick=fn;return b
}
function dialog(title){
 const d=document.createElement('dialog')
 d.className='postOffice'
 document.body.append(d)
 const close=button(d,'×',()=>d.close())
 close.className='close';close.setAttribute('aria-label','닫기')
 const h=add(d,'h2',title)
 h.id='post-'+crypto.randomUUID();d.setAttribute('aria-labelledby',h.id)
 d.onclose=()=>d.remove()
 d.showModal()
 return d
}
export const retentionNotice='편지를 보낸 지 1년이 지나도 최대한 보관할게요. 다만 그 이후에는 서비스 운영이나 저장 공간 사정으로 사전 안내 없이 삭제될 수 있어요. 소중한 편지는 따로 저장해 주세요.'
const policies=()=>({
 '이용약관':[
 ['서비스와 비용','Xletter는 무료 편지 작성·공유 서비스입니다. 유료 결제, 구독, 광고성 이메일을 제공하지 않습니다.'],
 ['보내기 전 주의','저작권이나 초상권을 침해하는 자료, 동의 없는 개인정보, 불법 콘텐츠, 사칭, 협박, 성적 내용, 차별, 괴롭힘, 광고를 보내지 마세요. 작성자는 권리를 보유하며 서비스 제공과 신고 검토에 필요한 범위에서만 Xletter가 처리합니다.'],
 ['1년을 넘는 장기 보관',retentionNotice],
 ['링크와 삭제','읽기 링크를 아는 사람은 편지를 읽을 수 있습니다. 관리 링크는 삭제 권한을 포함하므로 혼자 보관하세요. 관리 링크로 공유본을 삭제해도 받은 사람이 저장한 사본과 기기의 임시 편지는 남습니다. 이전 버전의 편지는 삭제 요청 창구를 이용해 주세요.'],
 ...(randomMailbox?[['랜덤 우체통','연락처·SNS·학교·이름·외부 링크를 적지 마세요. 기기별 하루 세 통까지 신청할 수 있으며 운영자 검토 후 다른 브라우저의 승인된 편지와 한 번씩 교환됩니다. 매칭 시점은 보장하지 않습니다.']]:[]),
 ['신고와 제한','신고된 편지는 숨김 처리하고 운영자가 검토합니다. 운영자는 위반 편지의 승인을 거절하거나 열람을 제한할 수 있습니다. 이의 제기는 신고·문의에서 접수할 수 있습니다.']
 ],
 '개인정보처리방침':[
 ['운영 및 문의','운영 주체는 Xletter입니다. 메인 화면의 신고·문의에서 열람, 정정, 처리 정지 및 삭제를 요청할 수 있습니다. 일반 문의와 개인정보 문의는 디스코드 또는 이메일로 받습니다. 외부 서비스의 개인정보 처리방침이 적용됩니다. 편지 신고·삭제 요청은 사이트에서 비공개로 접수합니다.'],
 ['일반 편지','보내기를 누르면 글, 손글씨, 사진, 디자인, 생성 시각, 안내 버전과 링크 식별값을 공유·열람·관리 목적으로 처리합니다. 편지는 보낼 때 선택한 기간(기본 90일)이 지나면 열람이 종료됩니다. 무제한은 자동 만료일이 없습니다. '+retentionNotice+' 관리 링크에서 삭제를 예약하면 열람이 즉시 중지되며 10일 동안 취소할 수 있습니다. 문의로 접수한 삭제 요청은 운영자가 권한을 확인하고 승인해야 합니다. 두 경우 모두 접수 10일 후 정기 작업에서 삭제하며 기존 만료일이 더 빠르면 만료일을 따릅니다. 이전 버전에는 자동 만료가 적용되지 않습니다.'],
 randomMailbox?['랜덤 편지와 문의','교환용 글·서식·브라우저 식별값·상태·반응은 30일, 신고·문의 본문과 대상 식별값, 답변은 30일 보관합니다. 승인된 랜덤 글은 익명의 한 명에게 전달됩니다. 삭제·신고 또는 상대의 보관 기간 종료에 따라 더 일찍 사라질 수 있습니다. 운영자는 검토와 지원을 위해 내용을 볼 수 있습니다.']:['신고·문의와 기존 기록','신고·문의 본문, 신고·삭제 대상 식별값과 답변은 30일 보관합니다. 기존 교환용 글과 서식, 브라우저 식별값, 상태 및 반응에도 기존 30일 보관 기간이 적용됩니다. 운영자는 검토와 지원을 위해 내용을 볼 수 있습니다.'],
 ['파기와 한계','만료 후 정기 삭제 작업에서 서버 기록과 첨부물을 삭제합니다. 외부 저장소의 백업이나 변경 이력은 제공자 정책을 따릅니다. 종단 간 암호화를 선택한 편지는 브라우저에서 암호화하며 복호화 키가 공유 링크에 포함됩니다. 해당 링크를 잃으면 내용을 복구할 수 없습니다. 일반 편지는 운영자가 열람할 수 있습니다. 신고란에 암호화 링크를 적지 마세요. 민감정보를 올리지 마세요.'],
 ['외부 서비스와 국외 처리','Vercel은 요청 처리와 호스팅, Google Sheets·Apps Script는 글과 접수 내역, Firebase Firestore는 일반 편지의 손글씨와 사진 저장, Cloudflare Turnstile은 자동화 방지를 담당합니다. 서비스 이용 시 IP 주소, 브라우저 정보와 접속 기록 등이 처리될 수 있습니다. 제공자의 인프라에 따라 해외에서 처리될 수 있습니다.'],
 ['카카오톡 공유','카카오톡 전용 공유 화면을 열면 카카오 SDK가 로드되며, 공유할 때 읽기 링크와 공개 미리보기 정보가 카카오에 전달됩니다. 관리 링크는 포함하지 않습니다.'],
 ['선택권과 문의','온라인 전송 없이도 기기에서 편지를 작성하고 편집할 수 있습니다. 개인정보 침해 신고는 개인정보침해 신고센터(118)에서도 가능합니다.']
 ],
 '쿠키·기기 저장':[
 ['내 보관함','직접 저장한 관리 링크 코드와 티켓 코드, 저장 시각은 이 브라우저의 IndexedDB에 보관됩니다. 관리 링크는 편지 만료 후, 티켓은 저장 후 30일이 지나면 다음 목록 조회 때 지워집니다. 무제한 편지의 관리 링크는 직접 지워 주세요. 링크 자체의 유효기간은 연장되지 않습니다. 기기 기록을 지워도 공유한 편지와 접수 내역은 유지됩니다.'],
 ['필수 저장','임시 편지 한 통은 이 브라우저의 IndexedDB에 보관됩니다. 화면을 떠날 때 저장이 끝나지 않은 내용은 복구를 위해 이 브라우저의 로컬 저장소에 임시로 남고, 저장 완료 또는 다음 작성 화면 진입 시 정리됩니다. 마지막 저장 7일 후 다음 편집기 접속 시 지워집니다. 하단 임시저장 메뉴에서도 삭제할 수 있습니다.'],
 randomMailbox?['브라우저 설정','허용한 경우에만 펜 모드를 기억합니다. 첫 편지를 열면 이 브라우저에 첫 편지 번호를 저장합니다. 랜덤 우체통에 참여하면 발급되는 익명 키는 이 기기에 저장됩니다. 같은 브라우저를 쓰는 사람도 접근할 수 있습니다. 사이트 데이터를 삭제하면 복구할 수 없습니다.']:['브라우저 설정','허용한 경우에만 펜 모드를 기억합니다. 이전에 저장된 익명 키는 브라우저의 사이트 데이터를 삭제하면 지워집니다.'],
 ['쿠키와 외부 서비스','광고 쿠키는 사용하지 않습니다. 전송 요청 시 Cloudflare 인증 도구가 로드되며 필수 보안 쿠키나 기기 신호를 사용할 수 있습니다. 브라우저의 사이트 설정에서 쿠키를 차단하면 일부 기능이 제한될 수 있습니다.']
 ]
})
export function policy(title){
 const d=dialog(title)
 if(title!=='이용약관'){
  add(d,'h3','방문·성능 분석 (선택)')
  add(d,'div','동의하면 Vercel Web Analytics와 Speed Insights가 공개 홈 방문 수와 로딩·응답 속도 등을 측정합니다. 브라우저·기기와 접속 지역 등의 정보가 처리될 수 있습니다. 동의 여부는 이 기기에 저장됩니다. 거부해도 모든 편지 기능을 사용할 수 있고 쿠키·기기 저장에서 언제든 철회할 수 있습니다.')
 }
 for(const [heading,body] of policies()[title]){
  add(d,'h3',heading);add(d,'div',body)
 }
 if(title!=='이용약관'){
  for(const [name,url] of [['Google','https://policies.google.com/privacy'],['Cloudflare','https://www.cloudflare.com/privacypolicy/'],['Vercel','https://vercel.com/legal/privacy-policy']]){
   const a=add(d,'a',name+' 정책');a.href=url;a.target='_blank';a.rel='noopener noreferrer'
  }
 }
 if(title==='쿠키·기기 저장'){
  add(d,'h3','선택 설정')
  preferenceButtons(d,()=>d.close())
 }
 button(d,'확인',()=>d.close()).className='red'
}
export function consent(box,summary){
 box.replaceChildren()
 add(box,'div',summary)
 add(box,'small','동의를 거부할 수 있으며, 거부하면 전송할 수 없어요.')
 for(const [key,text] of [['terms','이용약관에 동의합니다.'],['privacy','개인정보 수집·이용에 동의합니다.']]){
  const row=add(box,'div','')
  const label=add(row,'label',''),cb=add(label,'input','')
  cb.type='checkbox';cb.required=true;cb.name=key;label.append(text)
  button(row,'보기',()=>policy(key==='terms'?'이용약관':'개인정보처리방침')).setAttribute('aria-label',text.split('에 ')[0]+' 보기')
 }
}
const notices={DISABLED:'랜덤 우체통이 닫혔어요.',NETWORK:'연결을 확인하고 다시 시도해 주세요.',TIMEOUT:'응답이 늦어 처리 결과를 확인할 수 없어요.',LIMIT:'오늘 보낼 수 있는 세 통을 모두 보냈어요.',BLOCKED:'연락처, 외부 링크, 숫자나 부적절한 표현을 빼 주세요.',INVALID:'입력 내용을 다시 확인해 주세요.',MISSING:'기록을 찾을 수 없거나 권한이 없어요.',RATE:'잠시 후 다시 시도해 주세요.',CAPTCHA:'인증을 다시 진행해 주세요.',CAPTCHA_LOAD:'인증 서비스를 불러오지 못했어요.'}
async function action(d,op,data={},secret=''){
 if(d.getAttribute('aria-busy')==='true')return
 d.setAttribute('aria-busy','true')
 const status=d.querySelector('[role=status]')||add(d,'div','')
 status.setAttribute('role','status');status.textContent='처리 중…'
 const container=add(d,'div','')
 const sending=op==='contact'||op==='flag'
 let slow
 if(sending){
  status.className='ticketProgress'
  status.setAttribute('aria-live','polite')
  d.scrollTop=0
 }
 try{
  const token=['submit','contact','flag'].includes(op)?await challenge(d,container,status,op):''
  if(!d.open)return
  if(sending){
   status.textContent='문의 접수 중…'
   slow=setTimeout(()=>{status.textContent='아직 접수 중이에요. 잠시만 기다려 주세요.'},6000)
  }
  const out=await letterRequest('/api/letters?action='+op,{method:'POST',headers:{
   'Content-Type':'application/json','x-private-key':secret,'x-policy':'xletter-v2','x-turnstile-token':token
  },body:JSON.stringify(data)},40000)
  status.textContent=''
  if(d.open)return out
 }catch(e){if(e.message==='DISABLED')setMailbox(false);status.textContent=notices[e.message]||'처리가 완료되지 않았어요. 운영자 설정을 확인하거나 잠시 후 다시 시도해 주세요.'}
 finally{
  clearTimeout(slow)
  status.classList.remove('ticketProgress')
  container.remove();d.removeAttribute('aria-busy')
 }
}
export function saveControl(container,code,owner=false,expires){
 const save=button(container,owner?'관리 링크를 내 보관함에 저장':'티켓을 내 보관함에 저장',async()=>{
  save.disabled=true
  try{
   await (owner?owners:tickets)('save',code,expires)
   save.textContent='내 보관함에 저장했어요'
  }catch{
   save.disabled=false
   save.textContent='저장 실패 · 다시 시도'
  }
 })
 save.className='savePrivate'
 add(container,'small','홈 상단의 내 보관함에서 열 수 있어요. 같은 브라우저를 쓰는 사람도 '+(owner?'편지를 삭제할 수 있어요.':'답변을 볼 수 있어요.'))
}
function answer(code,fromVault=false){
 const d=dialog('문의 답변')
 action(d,'ticket',{},code).then(out=>{
  if(!out)return
  add(d,'div',out.reply||'답변을 기다리고 있어요.')
  if(!fromVault)saveControl(d,code)
 })
 return d
}
function readLink(value){
 const raw=value.trim(),url=new URL(raw)
 if(!isLetterOrigin(url.origin)||raw!==url.origin+'/'+url.hash||
    !/^#l\/(?:[-\w]{22}|[-\w]{32})$/.test(url.hash))throw Error('INVALID')
 return url.hash.slice(3)
}
function expiryLookup(){
 const d=dialog('편지 만료일 확인')
 d.classList.add('expiryLookup')
 const form=add(d,'form','')
 const label=add(form,'label','편지 읽기 링크')
 const input=add(label,'input','')
 input.type='url';input.inputMode='url';input.autocomplete='off';input.spellcheck=false
 input.autocapitalize='off';input.placeholder=linkOrigin+'/#l/…'
 form.noValidate=true
 add(form,'small','편지를 열지 않고 만료일만 확인해요. 입력한 링크는 이 기기에 저장하지 않아요.')
 const submit=add(form,'button','만료일 확인')
 submit.className='red'
 const result=add(d,'div','')
 result.className='expiryResult'
 result.setAttribute('role','status')
 let timer,request
 function reset(){
  clearTimeout(timer)
  request?.abort()
  result.replaceChildren()
  submit.disabled=false
  submit.textContent='만료일 확인'
 }
 input.oninput=reset
 d.addEventListener('close',()=>{reset();input.value=''})
 form.onsubmit=async e=>{
  e.preventDefault()
  if(submit.disabled)return
  reset()
  let id
  try{id=readLink(input.value)}catch{
   result.textContent='Xletter 편지 읽기 링크를 붙여 넣어 주세요. 관리 링크와 티켓 링크는 사용할 수 없어요.'
   input.focus();return
  }
  const controller=request=new AbortController()
  const active=()=>d.open&&!controller.signal.aborted
  submit.disabled=true
  submit.textContent='만료일 확인 중…'
  try{
   if(id.length===22)id=(await derive(id,true)).id
   if(!active())return
   const {state,expires,now}=await letterRequest('/api/letters?action=expiry',{
    method:'GET',headers:{'x-letter-id':id},signal:controller.signal
   },26000)
   if(!active())return
   input.value=''
   if(state==='unlimited'||state==='legacy'){
    add(result,'strong',state==='unlimited'?'무제한 · 자동 만료 없음':'자동 만료일이 없는 이전 편지예요.')
    add(result,'small',retentionNotice)
    return
   }
   if(!Number.isSafeInteger(expires)||!Number.isSafeInteger(now))throw Error('RESPONSE')
   const date=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'long',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(expires)
   const title=add(result,'strong','')
   add(result,'small',date+' 만료 · 한국 시간')
   const start=Date.now()
   function tick(){
    const remaining=expires-now-Math.max(0,Date.now()-start)
    if(remaining<=0){title.textContent='이미 만료된 편지예요.';return}
    const minutes=Math.floor(remaining/60000)
    const parts=[Math.floor(minutes/1440)+'일',Math.floor(minutes%1440/60)+'시간',minutes%60+'분']
    title.textContent=minutes?parts.filter(p=>!p.startsWith('0')).join(' ')+' 남음':'1분 미만 남음'
    timer=setTimeout(tick,remaining%60000+1)
   }
   tick()
  }catch(error){
   if(!active())return
   result.textContent=error.message==='MISSING'?'편지를 찾을 수 없어요. 링크가 잘못됐거나 만료·삭제 등으로 확인할 수 없는 편지예요.':
    error.message==='RATE'?'요청이 많아요. 1분 뒤 다시 확인해 주세요.':'만료일을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.'
  }finally{
   if(active()){submit.disabled=false;submit.textContent='만료일 확인'}
  }
 }
 input.focus()
}
function vault(){
 const d=dialog('내 보관함')
 if(randomMailbox)button(d,'랜덤 편지 보관함',()=>inbox()).className='savePrivate'
 add(d,'small','이 브라우저에 직접 저장한 링크만 보여요. 기기에서 지워도 보낸 편지와 접수 기록은 유지돼요.')
 for(const owner of [true,false]){
  const storage=owner?owners:tickets
  add(d,'h3',owner?'편지 관리 링크':'티켓 링크')
  const list=add(d,'div','불러오는 중…')
  function show(items){
   list.textContent=items.length?'':owner?'편지를 보낸 뒤 관리 링크를 저장하면 여기에 표시돼요.':'저장한 티켓이 없어요.'
   for(const {code,saved,expires} of items){
    const row=add(list,'article','')
    add(row,'div',new Date(saved).toLocaleString('ko-KR')+' 저장')
    if(owner&&expires!==undefined)add(row,'small',expires?new Date(expires).toLocaleString('ko-KR')+' 만료':'자동 만료 없음')
    button(row,owner?'편지 관리':'답변 확인',()=>owner?manageLetter(...code.split('/'),true):answer(code,true))
    button(row,'링크 복사',async e=>{
     if(owner&&!confirm('관리 링크를 가진 사람은 편지를 삭제할 수 있어요. 본인 보관용으로 복사할까요?'))return
     try{
      await navigator.clipboard.writeText(linkOrigin+(owner?'/#manage/':'/#ticket/')+code)
      copied(e.target)
     }catch{e.target.textContent='복사 실패'}
    })
    button(row,'이 기기에서 지우기',async()=>{
     if(!confirm('이 기기에서 기록을 지울까요? 따로 링크를 보관하지 않았다면 다시 열 수 없어요.'))return
     try{show(await storage('forget',code))}
     catch{add(row,'small','기록을 지우지 못했어요.')}
    })
   }
  }
  storage().then(show).catch(()=>{list.textContent='브라우저 저장소를 열 수 없어요.'})
 }
}
function receipt(d,code){
 add(d,'h3','접수했어요')
 add(d,'div','답변을 확인할 수 있는 비공개 링크예요. 30일 동안 유효합니다.')
 const field=add(d,'input','');field.readOnly=true;field.value=linkOrigin+'/#ticket/'+code
 field.setAttribute('aria-label','문의 확인 링크')
 button(d,'확인 링크 복사',async e=>{
  field.select()
  try{await navigator.clipboard.writeText(field.value);copied(e.target)}catch{field.focus()}
 }).className='red'
 saveControl(d,code)
}
function contact(target='',randomKey='',secret='',done){
 const d=dialog('신고·문의'),f=add(d,'form','')
 const kind=add(f,'select','');kind.setAttribute('aria-label','분류')
 for(const [value,name] of [['report','편지 신고'],['removal','편지 삭제 요청'],['help','문의·이의 제기']]){
  if(randomKey&&value!=='report')continue
  const o=add(kind,'option',name);o.value=value
 }
 if(!target&&!randomKey)kind.value='help'
 const discord=add(f,'div','')
 const invite=add(discord,'a','디스코드에서 문의하기 ↗')
 invite.href='https://discord.gg/vKwygA7H8f'
 invite.target='_blank';invite.rel='noopener noreferrer';invite.className='discordInvite'
 add(discord,'small','Xletter 디스코드 서버가 열려요. 공개 채널에 편지 링크나 개인정보를 올리지 마세요.')
 const email=add(discord,'a','이메일 문의 · nk123@proton.me')
 email.href='mailto:nk123@proton.me';email.className='emailSupport'
 add(discord,'small','답장이 늦으면 문의 메일이 스팸함으로 분류됐을 수 있어요. 디스코드로 다시 알려 주세요. 답장이 보이지 않으면 내 스팸함도 확인해 주세요.')
 const ticket=add(f,'div','')
 const field=add(ticket,'input','')
 field.placeholder='편지 읽기 링크 (필수)';field.setAttribute('aria-label','관련 편지 링크')
 const hint=add(ticket,'small','')
 const linked=()=>['report','removal'].includes(kind.value)
 kind.onchange=()=>{
  discord.hidden=linked()
  ticket.hidden=!linked()
  for(const el of ticket.querySelectorAll('textarea,fieldset,button'))el.disabled=ticket.hidden
  field.hidden=field.disabled=!!(target||randomKey)||!linked()
  field.required=!field.hidden
  if(field.hidden)field.value=''
  hint.hidden=!linked()
  hint.textContent=(target?'지금 보고 있는 편지에 대한 요청이에요. ':'')+(kind.value==='removal'
   ?'운영자가 권한을 확인하고 승인하면 접수 10일 후 정기 작업에서 삭제해요. 기존 만료일이 더 빠르면 그날 만료돼요.'
   :'신고하면 편지가 즉시 숨겨져요.')
 }
 const message=add(ticket,'textarea','');message.placeholder='상황만 적어 주세요. 연락처와 관리 링크는 적지 마세요.';message.required=true;message.maxLength=500;message.setAttribute('aria-label','신고 또는 문의 내용')
 consent(add(ticket,'fieldset',''),'신고·삭제 요청 내용과 편지 식별값, 답변은 30일 보관합니다. Discord 알림에는 접수 유형만 전송합니다.')
 const submit=add(ticket,'button','접수하기')
 submit.className='red'
 kind.onchange()
 const feedback=add(d,'div','')
 feedback.setAttribute('role','status')
 f.onsubmit=async e=>{
  e.preventDefault()
  if(!linked())return
  let id=target
  if(!field.disabled&&field.value.trim()){
   try{
    id=readLink(field.value)
   }catch{return alert('Xletter 읽기 링크를 확인해 주세요.')}
  }
  if(id?.length===22){
   try{id=(await derive(id,true)).id}catch{return alert('읽기 링크를 확인해 주세요.')}
  }
  if(!randomKey&&!id&&linked())return alert('관련 편지의 읽기 링크를 입력해 주세요.')
  if(submit.disabled)return
  submit.disabled=true
  f.hidden=true
  const out=await action(d,randomKey?'flag':'contact',{kind:kind.value,key:randomKey,target:id,message:message.value.trim()},secret)
  if(!out){
   submit.disabled=false;f.hidden=false
   submit.textContent='다시 접수하기'
   if(d.open)feedback.scrollIntoView({block:'nearest'})
   return
  }
  feedback.remove()
  f.remove()
  if(randomKey){add(d,'div','신고를 접수하고 편지를 숨겼어요.');done()}
  else receipt(d,out.ticket)
 }
}
const keyName='xletter:mailbox'
function mailbox(create=false){
 try{
  let key=localStorage.getItem(keyName)
  if(!key&&create){key=crypto.randomUUID().replaceAll('-','');localStorage.setItem(keyName,key)}
  return key
 }catch{return null}
}
function selector(f,name,values){
 const sel=add(f,'select','');sel.setAttribute('aria-label',name)
 for(const [value,text] of values)add(sel,'option',text).value=value
 return sel
}
function randomWrite(d){
 const f=add(d,'form','')
 add(f,'div','30~1,000자 · 이름, 학교, 숫자, 연락처, SNS 아이디와 링크는 빼 주세요.')
 const row=add(f,'div','');row.className='pickers'
 const theme=selector(row,'편지지',[['cream','크림'],['ice','눈꽃'],['rose','장미']])
 const font=selector(row,'글씨체',[['gowun','고운바탕'],['pen','손글씨체'],['sans-serif','고딕']])
 const ink=selector(row,'색상',[['#38261e','갈색'],['#174537','초록'],['#902030','버건디']])
 const text=add(f,'textarea','');text.minLength=30;text.maxLength=1000;text.required=true;text.setAttribute('aria-label','랜덤 편지 내용')
 text.placeholder='오늘 하루를 보낸 누군가에게 따뜻한 말을 남겨주세요.'
 const count=add(f,'small','0 / 1,000')
 f.oninput=()=>{text.className=theme.value;text.style.fontFamily=font.value;text.style.color=ink.value;count.textContent=text.value.length+' / 1,000'}
 f.oninput()
 consent(add(f,'fieldset',''),'검토·교환을 위해 글과 서식, 익명 브라우저 식별값, 반응을 30일 보관합니다. 승인 후 한 명에게 전달돼요.')
 add(f,'button','검토 요청하기').className='red'
 f.onsubmit=async e=>{
  e.preventDefault()
  const secret=mailbox(true)
  if(!secret)return alert('이 브라우저에서 기기 저장을 허용해 주세요.')
  if(d.getAttribute('aria-busy')==='true')return
  d.querySelector('[role=status]')?.remove()
  const result=await action(d,'submit',{text:text.value,font:font.value,ink:ink.value,theme:theme.value},secret)
  if(result){d.close();inbox()}
 }
}
const greetings=[
 '오늘 길을 걷다가 작은 틈에 핀 꽃을 봤어요. 그냥 지나칠 뻔했는데, 한 번 보고 나니 돌아오는 길에도 눈이 가더라고요. 당신의 하루에도 다시 보고 싶은 장면이 하나 생기면 좋겠어요.',
 '요즘 자주 듣는 노래가 있나요? 같은 노래도 버스 창가에서 들을 때랑 집에 걸어갈 때가 참 다르더라고요. 오늘은 좋아하는 노래 한 곡이 끝날 때까지 천천히 걸어 보는 건 어때요?',
 '늦은 오후에 햇빛이 책상 끝에 걸려 있었어요. 잠깐 하던 일을 멈추고 손을 올려 보니 따뜻했어요. 이 편지를 읽는 동안 그 따뜻함을 조금 나누고 싶어요.'
]
const welcomeKey='xletter:welcome'
function welcome(d){
 const box=add(d,'article','')
 box.className='welcomeLetter'
 const note=add(box,'div','')
 note.className='randomBody cream'
 note.hidden=true
 let id
 try{id=localStorage.getItem(welcomeKey)}catch{}
 const saved=()=>Number.isInteger(id)&&id>=0&&id<greetings.length
 id=id===null?undefined:Number(id)
 const label=()=>saved()?'첫 편지 다시 읽기':'첫 편지 열기'
 const open=button(box,label(),()=>{
  if(!saved()){
   id=Math.floor(Math.random()*greetings.length)
   try{localStorage.setItem(welcomeKey,String(id))}catch{}
  }
  note.textContent=greetings[id]
  note.hidden=!note.hidden
  open.textContent=note.hidden?label():'편지 접기'
  open.setAttribute('aria-expanded',String(!note.hidden))
 })
 open.className='letterSeal'
 open.setAttribute('aria-expanded','false')
 box.prepend(open)
 add(box,'small','Xletter가 준비한 첫 편지')
}
async function inbox(){
 if(!randomMailbox)return
 const d=dialog('랜덤 우체통')
 welcome(d)
 add(d,'div','다음 편지는 직접 한 통을 쓰면 받을 수 있어요. 검토를 통과한 두 사람의 글이 한 통씩 교환돼요.')
 add(d,'small','하루 최대 3통 · 교환 편지는 각 글의 보관 기간인 30일 안에 다시 볼 수 있어요.')
 const secret=mailbox()
 const compose=next=>{
  const write=button(d,next?'다음 편지를 위해 한 통 쓰기':'익명 편지 쓰기',()=>{
   write.hidden=true
   randomWrite(d)
   const field=d.querySelector('textarea')
   field.focus({preventScroll:true})
   field.form.scrollIntoView({block:'start'})
  })
  write.className='red'
 }
 if(!secret){compose(false);return}
 const history=add(d,'section','')
 add(history,'h3','받은 편지와 교환 기록')
 const controls=add(d,'div','')
 button(controls,'이 기기에서 우체통 연결 지우기',()=>{
  if(confirm('기기 키를 지우면 받은 편지와 내 글 삭제 기능을 다시 사용할 수 없어요. 서버 글은 만료까지 남습니다. 계속할까요?')){
   localStorage.removeItem(keyName);localStorage.removeItem(welcomeKey);d.close()
  }
 })
 const refresh=()=>{d.close();inbox()}
 button(controls,'받은 편지 새로고침',refresh)
 const out=await action(d,'inbox',{},secret)
 if(!out)return
 const waiting=out.items.some(item=>item.status==='pending'||item.status==='approved'&&!item.paired)
 if(waiting)add(d,'p','지금은 검토 또는 매칭을 기다리고 있어요. 받은 편지 새로고침으로 도착 여부를 확인해 주세요.').className='waiting'
 else compose(out.items.some(item=>item.paired))
 for(const item of out.items.reverse()){
  const card=add(history,'article','')
  add(card,'h3',new Date(item.created).toLocaleDateString('ko-KR'))
  add(card,'div',({pending:'운영자 검토 중',approved:item.paired?'교환 완료':'상대 기다리는 중',reported:'신고 검토 중',rejected:'전달 거절',withdrawn:'내 글 삭제됨'})[item.status]||'검토 중')
  if(item.reaction)add(card,'div','내 편지에 온 반응 · '+item.reaction)
  if(item.letter){
   const panel=document.createElement('div')
   panel.hidden=true
   const read=button(card,'받은 편지 열기',()=>{
    panel.hidden=!panel.hidden
    read.textContent=panel.hidden?'받은 편지 열기':'편지 접기'
    read.setAttribute('aria-expanded',String(!panel.hidden))
   })
   read.className='letterSeal'
   read.setAttribute('aria-expanded','false')
   card.append(panel)
   const l=item.letter,body=add(panel,'div',l.text)
   body.className='randomBody '+l.theme;body.style.fontFamily=l.font;body.style.color=l.ink
   if(item.reacted)add(panel,'div','보낸 반응 · '+item.reacted)
   else for(const reaction of ['따뜻해요','고마워요','감동이에요'])button(panel,reaction,async()=>{
    if(await action(d,'react',{key:item.key,reaction},secret))refresh()
   })
   button(panel,'신고',()=>contact('',item.key,secret,refresh))
  }
  if(item.status!=='withdrawn')button(card,'내 글 삭제',async()=>{
   if(confirm('보낸 글을 지울까요? 받은 글도 더 이상 볼 수 없어요.')&&await action(d,'withdraw',{key:item.key},secret))refresh()
  })
 }
}
function preferenceButtons(container,done){
 const options=add(container,'div','')
 const option=(text,checked)=>{
  const label=add(options,'label',''),box=add(label,'input','')
  box.type='checkbox';box.checked=checked;label.append(text)
  return box
 }
 const pen=option('펜 설정 기억',choice()==='yes')
 const metrics=option('Vercel 방문·성능 분석',allowed())
 for(const [save,text] of [[false,'필수만'],[true,'선택 저장']]){
  button(container,text,()=>{
   remember(save&&pen.checked)
   setMetrics(save&&metrics.checked)
   done()
  }).className='prefBtn'
 }
}
let version=0
function setMailbox(open,design=q('#scene').dataset.design){
 const scene=q('#scene')
 const id=Object.hasOwn(themes,design)?design:'christmas'
 if(id==='christmas')delete scene.dataset.design
 else scene.dataset.design=id
 const {title,intro}=homeCopy(id,open)
 q('#hero h1').textContent=title
 q('#hero p').textContent=intro

 version++
 randomMailbox=open
 const slot=q('#mailboxSlot')
 if(!open)slot.replaceChildren()
 else if(!slot.firstChild)button(slot,'랜덤 우체통',inbox).id='mailbox'
}
export async function refreshMailbox(){
 if(location.hash.startsWith('#l/'))return
 const request=++version
 const out=await letterRequest('/api/letters?config=mailbox',{method:'GET'},8000).catch(()=>null)
 if(request!==version)return
 const scene=q('#scene')
 setMailbox(out?.randomMailbox===true,out?.design||scene.dataset.design||'christmas')
 scene.removeAttribute('data-pending')
}
export function initCommunity(){
 startMetrics()
 const foot=q('#legal')
 for(const name of Object.keys(policies()))button(foot,name,()=>policy(name))
 button(foot,'신고·문의',()=>contact())
 q('#vault').onclick=vault
 q('#checkExpiry').onclick=expiryLookup
 const ready=refreshMailbox()
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!location.hash&&!q('#scene').hasAttribute('data-pending'))refreshMailbox()})
 q('#report').onclick=()=>contact(location.hash.slice(3))
 const [,id,secret]=location.hash.split('/')
 if(location.hash.startsWith('#manage/')){
  const d=manageLetter(id,secret)
  d.addEventListener('close',()=>history.replaceState(null,'','/'))
 }
 if(location.hash.startsWith('#ticket/')){
  const d=answer(id)
  d.addEventListener('close',()=>history.replaceState(null,'','/'))
 }
 return ready
}

function manageLetter(id,secret,fromVault=false){
  const d=dialog('공유한 편지 삭제')
  const info=add(d,'div','')
  const control=button(d,'',null)
  control.className='red';control.hidden=true
  function render(out){
   if(!out)return
   const when=out.deleteAt
   const expired=when&&when<=Date.now()
   info.textContent=expired?'삭제 예약 기한이 지났어요. 다음 정기 작업에서 삭제돼요.':when
    ?'열람을 중지했어요. '+new Date(when).toLocaleString('ko-KR')+' 이후 정기 작업에서 삭제돼요. 그 전까지 이 링크에서 취소할 수 있어요.'
    :'삭제를 예약하면 열람이 즉시 중지되고 10일 후 정기 작업에서 편지와 첨부 파일이 삭제돼요. 편지 만료일이 더 빠르면 그날 만료돼요. 기기의 임시 편지는 따로 지워 주세요.'
   control.hidden=!!expired
   control.textContent=when?'삭제 예약 취소':'삭제 예약'
   control.onclick=async()=>{
    if(!confirm(when?'삭제 예약을 취소할까요?':'열람을 중지하고 삭제를 예약할까요?'))return
    control.disabled=true
    render(await action(d,when?'cancelDelete':'delete',{id},secret))
    control.disabled=false
   }
  }
  action(d,'manage',{id},secret).then(out=>{
   render(out)
   if(out&&!fromVault)saveControl(d,id+'/'+secret,true,out.expires)
  })
  return d
}
