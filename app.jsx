import {copied} from './lib/buttons'
import letterDay from './lib/letterDay.cjs'
import {derive,sealLetter,unsealLetter} from './lib/privateLetter'
import validLetter from './lib/validate.cjs'
import {letterRequest} from './lib/letterRequest'
import {savePng} from './lib/savePng'
import {linkOrigin} from './lib/domains'
import {policy,initCommunity,refreshMailbox,saveControl,retentionNotice} from './lib/community'
import {draft,checkpointDraft} from './lib/drafts'
import {challenge} from './lib/turnstile'
import {createRoot} from 'react-dom/client'
import LessonNotes from './components/LessonNotes'
import {PenIcon,HandIcon} from './components/whiteboardIcons'
import {loadSitePrefs} from './lib/sitePrefs'

const guide=document.querySelector('#guide')
const snow=document.querySelector('#snow')
document.querySelector('#logo').onclick=()=>location.reload()
document.querySelector('#help').onclick=()=>guide.showModal()
document.querySelector('#flakes').onclick=function(){snow.hidden=this.classList.toggle('off')}
document.querySelector('#seal').onclick=document.querySelector('#example').onclick=()=>window.sample()
document.querySelector('#hero .red').onclick=()=>window.start()
guide.querySelector('.close').onclick=()=>guide.close()
guide.querySelector('.red').onclick=()=>{guide.close();window.start()}


for(let j=0;j<66;j++){let dot=document.createElement('i'),s=Math.random()*3+1;dot.style.cssText='width:'+s+'px;height:'+s+'px;left:'+Math.random()*100+'%;opacity:'+Math.random()*.75+';animation-duration:'+(9+Math.random()*16)+'s;animation-delay:-'+Math.random()*25+'s';snow.append(dot)}

const studio=document.querySelector('#studio')
import settingsHTML from "./settings.html"
studio.innerHTML=`
<div id="loading" hidden><div role="status" aria-live="polite"><div class="mail" aria-hidden="true"><svg width="66" height="52" viewBox="0 0 66 52" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"><rect x="3" y="5" width="60" height="42" rx="5"/><path d="M5 8l28 22L61 8M5 45l20-21m36 21L41 24"/></svg></div><strong>편지를 가져오는 중…</strong><small></small><div class="dots"><span></span><span></span><span></span></div></div><button id="cancel">돌아가기</button></div>
<img id="photoLayer" alt="사용자가 선택한 배경 사진" hidden>
<div class="envelope back" aria-hidden="true"></div>
<div class="envelope front" aria-hidden="true"><span></span><em>✦</em></div>
<button id="opening" aria-label="개봉 애니메이션 건너뛰기" hidden></button>
<nav>
<button id="back" aria-label="뒤로">‹</button>
<div id="modes">
<button data-mode="design"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>디자인</button>
<button data-mode="text"><b>T</b>글쓰기</button>
<button data-mode="pen"><span id="picon"></span>펜</button>
<button data-mode="move"><span id="hicon"></span>이동</button></div>
<strong id="heading"></strong><div id="actions"><button id="next"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/></svg><span></span></button><button hidden id="share">보내기</button></div></nav>
<div id="reader" hidden>
<button id="menuToggle" aria-label="편지 메뉴" aria-expanded="false" aria-controls="readActions"><svg viewBox="0 0 24 24"><path d="M3 5h18M3 12h18M3 19h18"/></svg></button>
<div id="readActions" hidden>
<button id="goHome"><svg viewBox="0 0 24 24"><path d="M4 10l8-7 8 7v11h-6v-7h-4v7H4z"/></svg>홈으로 돌아가기</button>
<button id="writeNew"><svg viewBox="0 0 24 24"><path d="M4 20l1-5L17 3l4 4L9 19zM14 6l4 4"/></svg>편지 쓰기</button>
<button id="savePng"><svg viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>PNG로 저장</button>
<button id="report"><svg viewBox="0 0 24 24"><path d="M5 21V4q4-2 8 0t7 0v10q-3 2-7 0t-8 0"/></svg>신고·문의</button>
</div></div>
<div id="options">${settingsHTML}
<div id="type"><select aria-label="글씨체"><option value="gowun">고운바탕</option><option value="pen">나눔손글씨 펜</option><option value="sans-serif">고딕</option></select>
<select aria-label="글자 크기">${[20,24,28,32,36,42].map(n=>'<option '+(n===28?'selected':'')+'>'+n+'</option>').join('')}</select><input type="color" value="#38261e" aria-label="글자 색상"></div>
<div id="notes"></div></div>
<div id="viewport"><article data-note-root id="sheet"><div id="art"></div><textarea spellcheck="false" aria-label="편지 내용"></textarea><div id="demo"></div><time hidden id="letterDate"></time><div id="eraserRing" hidden aria-hidden="true"></div></article></div>
<div id="zoom"><button aria-label="축소">−</button><button aria-label="화면에 맞추기">100%</button><button aria-label="확대">+</button><button id="focusView" aria-label="메뉴 숨기기" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/></svg></button><button id="draft" aria-label="임시저장 관리">임시저장</button><button id="clearLetter" aria-label="편지 초기화">초기화</button></div>
<dialog id="draftDialog" aria-labelledby="draftTitle"><button id="closeDraft" class="close" aria-label="닫기">×</button><h2 id="draftTitle"></h2><div id="draftInfo"></div>
<small>이 브라우저에 편지 한 통이 자동 저장돼요. 같은 기기를 쓰는 사람도 열 수 있어요. 마지막 저장 후 7일이 지나면 다음 작성 화면 진입 시 삭제돼요.</small>
<button class="red" id="continueDraft"></button><button id="discardDraft">임시 편지 삭제</button></dialog>
<dialog id="pngChoice"><button class="close" aria-label="닫기">×</button><h2>PNG 저장</h2><button class="red" id="withBackground">배경 포함 저장</button><button id="onlyPaper">편지만 저장</button></dialog>
<dialog id="sharing" aria-label="편지 공유"><button class="close" aria-label="닫기">×</button><h2>편지 공유</h2><div id="status" role="status"></div><div id="captcha" hidden></div>
<div id="packing" hidden aria-hidden="true">
 <div class="parcel"><span class="note">♥</span><span class="pocket"></span><span class="flap"></span><span class="wax">
  <svg viewBox="-12 -12 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
   ${[0,60,120].map(angle=>`<path transform="rotate(${angle})" d="M0-10V10M-3-8L0-5L3-8M-3 8L0 5L3 8"/>`).join('')}
  </svg>
 </span></div>
</div>
<form id="expiryForm" hidden>
<label for="expiry">편지 링크 유효기간</label>
<select id="expiry"><option value="1440">1일</option><option value="10080">7일</option><option value="43200">30일</option><option value="129600" selected>90일 (기본)</option><option value="525600">1년</option><option value="custom">직접 입력</option><option value="never">무제한</option></select>
<div id="duration" hidden><input type="number" min="1" step="1" required id="amount" value="14" aria-label="기간" inputmode="numeric"><select id="unit" aria-label="기간 단위"><option value="1">분</option><option value="60">시간</option><option value="1440" selected>일</option></select></div>
<label id="secureOption"><input type="checkbox" id="secure"> 종단 간 암호화</label>
<small id="secureHelp" hidden>공유 링크에 복호화 키가 포함돼요. 링크를 가진 사람은 누구나 읽을 수 있고, 잃어버리면 운영자도 내용을 복구할 수 없어요. 임시저장은 기기에 평문으로 남아요.</small>
</form>
<div id="retentionNotice" role="note" aria-live="polite" hidden>${retentionNotice}</div>
<div id="sendNotice" hidden>편지를 보내면 <button id="terms">이용약관</button>에 동의합니다.<br><span id="lifetime"></span> <button id="privacy">개인정보 안내</button></div>
<button class="red" id="confirmSend" form="expiryForm" hidden>링크 만들기</button><button class="red" id="retry" hidden>다시 시도</button><input readonly aria-label="편지 링크" id="link" hidden><a id="kakaoShare" hidden target="_blank" rel="noopener noreferrer">카카오톡으로 공유</a><button class="red" id="nativeShare" hidden>앱으로 공유</button><button class="red" id="copy" hidden>링크 복사</button><div hidden id="saveOwner"></div><details hidden id="owner"><summary>보낸 사람 전용 · 관리 링크 보관</summary><small>이 주소로 편지를 삭제할 수 있어요. 다른 사람에게 공유하지 마세요.</small><input readonly aria-label="비공개 관리 링크"><button id="copyOwner">관리 링크 복사</button></details></dialog>
<div id="warning" role="status"></div>`
const $=s=>studio.querySelector(s)
const sheet=$('#sheet'),view=$('#viewport'),input=$('textarea'),zoom=$('#zoom'),notes=createRoot($('#notes'))
createRoot($('#picon')).render(<PenIcon/>)
createRoot($('#hicon')).render(<HandIcon/>)
const holly=`<g id="holly" transform="translate(42 40)"><path fill="#20523e" d="M0 0Q12-6 15-18Q23-6 36-15Q38-6 59-9Q50 0 54 8Q40 4 32 16Q23 5 0 0"/><path fill="#3d7458" d="M0 0Q5 12 14 17Q6 26 13 37Q0 40-4 59Q-7 40-18 37Q-8 27-17 21Q-4 16 0 0"/><path fill="none" stroke="#d1b477" d="M45-4L0 0L-3 46"/><g fill="#ae2732" stroke="#86222b"><circle cx="-5" cy="-4" r="8"/><circle cx="10" cy="0" r="8"/><circle cx="0" cy="10" r="8"/></g></g>`
const frame=c=>`<rect x="19" y="19" width="${W-38}" height="${H-38}" rx="2" stroke="${c}" fill="none" stroke-width="2"/><rect x="25" y="25" width="${W-50}" height="${H-50}" stroke="${c}" fill="none"/>`
const themes=()=>[
 ['홀리','#fff8e8',frame('#c3a269')+holly+`<use href="#holly" transform="rotate(180 ${W/2} ${H/2})"/>`],
 ['눈꽃','#edf6ff',frame('#a6c2df')+`<g font-size="54" fill="#75a0c4"><text x="30" y="75">❄</text><text x="${W-85}" y="${H-39}">❄</text></g>`],
 ['체크','#fff9f3',`<defs><pattern id="gingham" width="36" height="36" patternUnits="userSpaceOnUse"><path fill="#a32c36" opacity=".45" d="M0 0h18v36H0Z"/><path fill="#a32c36" opacity=".45" d="M0 0h36v18H0Z"/></pattern></defs><rect width="${W}" height="${H}" fill="url(#gingham)"/><rect x="24" y="24" width="${W-48}" height="${H-48}" rx="6" fill="#fff9f3"/>`],
 ['무지','#fffefa','']]
let W=640,H=880,strokes=[],savedSize
let theme=0,mode='pen',last='pen',savedTheme=0,z=1,x=0,y=0,fit=1
function decorate(n){
 theme=n;sheet.style.backgroundColor=themes()[n][1]
 $('#art').setAttribute('aria-hidden','true')
 $('#art').innerHTML=`<svg viewBox="0 0 ${W} ${H}">`+themes()[n][2]+'</svg>'
 Array.from($('#design').children).forEach((b,i)=>b.classList.toggle('chosen',i===n))
}
themes().forEach(([name,c],i)=>{
 let b=document.createElement('button');b.innerHTML='<span style="background:'+c+'">'+['✦','❄','▦',''][i]+'</span>'+name
 b.onclick=()=>decorate(i);$('#design').append(b)
})
decorate(0)
const clamp=(a,b,c)=>Math.max(b,Math.min(a,c))
let centerOffset=0,sideOffset=0
function focusView(on){
 studio.classList.toggle('focused',on)
 $('#focusView').setAttribute('aria-pressed',String(on))
 $('#focusView').setAttribute('aria-label',on?'메뉴 표시':'메뉴 숨기기')
}
$('#focusView').onclick=()=>focusView(!studio.classList.contains('focused'))
window.addEventListener('keydown',e=>{if(e.key==='Escape')focusView(false)})
function render(){
 const w=view.clientWidth,h=view.clientHeight
 // Measure the clear space for fitting only. The drawing surface spans the screen.
 const side=reading()?0:parseFloat(getComputedStyle(studio).getPropertyValue('--side-tools'))||0
 sideOffset=side/2
 const top=$('#reader').hidden?$('nav').offsetHeight+(reading()||side?0:84):$('#reader').offsetTop+$('#menuToggle').offsetHeight
 const bottom=zoom.offsetTop-6
 centerOffset=(top+bottom-h)/2
 fit=Math.max(.05,Math.min((w-side-30)/W,Math.max(h*.35,bottom-top-24)/H))
 const a=z*fit
 x=clamp(x,-W/2*a-w*.27,W/2*a+w*.27);y=clamp(y,-H/2*a-h*.27,H/2*a+h*.27)
 sheet.style.transform='translate('+(x+sideOffset)+'px,'+(y+centerOffset)+'px) scale('+a+')'
 zoom.children[1].textContent=Math.round(z*100)+'%'
}
function reset(){x=y=0;z=1;render()}
function magnify(f,u=0,v=0,dx=0,dy=0){
 let k=clamp(z*f,.45,6)/z
 x=(x-u)*k+u+dx;y=(y-v)*k+v+dy;z*=k;render()
}
zoom.children[0].onclick=()=>magnify(.8)
zoom.children[1].onclick=reset
zoom.children[2].onclick=()=>magnify(1.25)
const resizeObserver=new ResizeObserver(()=>{if(!studio.hidden)render()})
for(const item of [view,$('nav'),zoom])resizeObserver.observe(item)
view.addEventListener('wheel',e=>{
 e.preventDefault();let r=view.getBoundingClientRect()
 magnify(Math.exp(-e.deltaY*.002),e.clientX-r.left-r.width/2-sideOffset,e.clientY-r.top-r.height/2-centerOffset)
},{passive:false})
let points=new Map(),drag=false
function metric(){
 let [a,b=a]=points.values(),r=view.getBoundingClientRect()
 return [(a.clientX+b.clientX)/2-r.left-r.width/2-sideOffset,(a.clientY+b.clientY)/2-r.top-r.height/2-centerOffset,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)]
}
document.addEventListener('pointerdown',e=>{
 if(!view.contains(e.target))return
 if(e.pointerType==='touch'&&[...points.values()].some(p=>p.pointerType==='pen'))return
 points.set(e.pointerId,e)
 drag=points.size>=2||mode==='move'||reading()||!sheet.contains(e.target)||(mode==='pen'&&e.pointerType==='touch'&&loadSitePrefs().notesPenMode)
 if(points.size>=2){
  view.dataset.pinching=''
  for(const id of points.keys())if(view.hasPointerCapture(id)===false)view.setPointerCapture(id)
 }
 if(drag)view.setPointerCapture(e.pointerId)
},true)
window.addEventListener('pointermove',e=>{
 if(!points.has(e.pointerId))return
 let [u,v,d]=metric();points.set(e.pointerId,e)
 if(!drag)return
 let [a,b,l]=metric();magnify(d&&l?l/d:1,u,v,a-u,b-v)
})
function release(e){points.delete(e.pointerId);if(points.size<2)delete view.dataset.pinching;if(!points.size)drag=false}
window.addEventListener('pointerup',release);window.addEventListener('pointercancel',release)
let camera,received=null
const reading=()=>mode==='received'||mode==='read'||mode==='sample'
function displayDate(m){
 const t=$('#letterDate')
 const ms=m==='received'?received?.createdAt:m==='read'?Date.now():0
 t.hidden=!ms
 if(!ms)return
 const day=letterDay(ms)
 t.dateTime=day
 t.textContent=day.replaceAll('-','. ')+'.'
 t.style.fontSize=clamp(Math.round(Math.min(W,H)*.022),11,14)+'px'
 t.style.color=['#78573c','#425f7b','#503c34','#726754'][theme]
 // Avoid writing over pen marks on older letters.
 const marks=m==='received'?received.strokes:strokes
 if(marks.some(s=>s.points.some(([x,y])=>x<158+s.size&&y>H-23-s.size)))t.hidden=true
}
function setMode(m){
 finishOpening()
 focusView(false)
 mode=m;studio.dataset.mode=m;displayDate(m)
 $('#viewport').setAttribute('aria-label',reading()?'편지 읽기':'편지 편집')
 $('#viewport').tabIndex=0
 $('#modes').hidden=reading();$('#heading').hidden=!reading()
 toggleMenu(false)
 $('nav').hidden=m==='sample'||m==='received'
 $('#reader').hidden=!$('nav').hidden
 $('#report').hidden=m!=='received'
 $('#share').hidden=m==='sample'||m==='received'
 $('#heading').textContent='미리보기'
 $('#next span').textContent=m==='sample'||m==='received'?'편지 쓰기':reading()?'이어서 쓰기':'미리보기'
 for(const b of studio.querySelectorAll('button[data-mode]')){b.classList.toggle('chosen',b.dataset.mode===m);b.setAttribute('aria-pressed',String(b.dataset.mode===m))}
 input.readOnly=m!=='text'
 input.placeholder=m==='text'?'여기에 마음을 적어보세요.':''
 draftButton.hidden=$('#clearLetter').hidden=reading()
 notes.render(<LessonNotes key={editorKey} initial={received?.strokes||initialStrokes} onStrokes={updateStrokes} editing={mode==='pen'&&!studio.hidden}/>)
 render()
}
for(const b of studio.querySelectorAll('button[data-mode]'))b.onclick=()=>setMode(b.dataset.mode)
function route(hash){
 history.replaceState(null,'',location.pathname+location.search+hash)
}
// A different letter in this tab must get a fresh editor and stroke history.
window.addEventListener('hashchange',()=>{
 flushDraft()
 studio.hidden=true
 location.reload()
})
function home(){flushDraft();route('');studio.hidden=true;setMode('move');document.querySelector('#scene').hidden=false;refreshMailbox()}
window.start=()=>openEditor()
let requestId=0
async function fetchSample(){
 // Replace this mock with the Apps Script request once the backend is connected.
 await Promise.all([document.fonts.load('36px pen'),new Promise(done=>setTimeout(done,1250))])
 if(document.querySelector('#scene').dataset.design)return 'To. 소중한 친구에게\n\n오늘은 네가 좋아하던 노래가 들려서\n집에 오는 길에 한참을 걸었어.\n\n문득 네 하루가 궁금해졌어.\n요즘은 어떤 노래를 듣고 있어?\n\n다음에 만날 땐 같이 산책하자.\n\n늘 네 편인 친구가'
 return sampleText
}
function toggleMenu(open){
 $('#menuToggle').setAttribute('aria-expanded',String(open))
 $('#readActions').hidden=!open
}
$('#menuToggle').onclick=()=>toggleMenu($('#readActions').hidden)
$('#readActions').addEventListener('click',()=>toggleMenu(false))
document.addEventListener('pointerdown',e=>{if(!$('#reader').contains(e.target))toggleMenu(false)})
$('#reader').onfocusout=e=>{if(e.relatedTarget&&!$('#reader').contains(e.relatedTarget))toggleMenu(false)}
$('#reader').onkeydown=e=>{if(e.key==='Escape'){toggleMenu(false);$('#menuToggle').focus()}}
$('#goHome').onclick=()=>$('#back').click()
$('#writeNew').onclick=()=>$('#next').click()
$('#pngChoice .close').onclick=()=>$('#pngChoice').close()
$('#savePng').onclick=()=>$('#pngChoice').showModal()
$('#onlyPaper').onclick=()=>download(false)
$('#withBackground').onclick=()=>download(true)
async function download(withBackground){
 $('#pngChoice').close()
 const button=$('#savePng')
 button.disabled=true
 try{
  const choice=Array.from(choices.children).findIndex(el=>el.classList.contains('chosen'))
  const bg=choice===5?'photo':choice===4?$('#solid').value:Math.max(0,choice)
  await savePng(sheet,mode==='sample',withBackground?{bg,photo:$('#photoLayer'),snow:!snowfall.hidden,adjust:[scale,left,top].map(e=>Number(e.value))}:null)
 }
 catch{warn('PNG를 저장하지 못했어요. 브라우저에서 다시 시도해 주세요.')}
 finally{button.disabled=false}
}
function loadFailed(missing=false){
 $('#loading').classList.add('failed')
 $('#loading strong').textContent=missing?errors.MISSING:'편지를 불러오지 못했어요.'
 $('#loading small').textContent=missing?'받은 링크를 확인해 주세요.':'잠시 후 다시 시도해 주세요.'
 $('#loading .dots').hidden=true
}
$('#cancel').onclick=()=>{requestId++;studio.querySelector('nav').inert=false;$('#loading').hidden=true;home()}
window.sample=async()=>{
 route('#sample')
 studio.classList.add('sampling')
 const id=++requestId
 studio.hidden=false
 document.querySelector('#scene').hidden=true
 $('#loading').hidden=false
 $('#loading').classList.remove('failed')
 $('#loading small').textContent=''
 $('#loading strong').textContent='편지를 가져오는 중…'
 $('#loading .dots').hidden=false
 studio.querySelector('nav').inert=true
 try{
  const text=await fetchSample()
  if(id!==requestId)return
  $('#demo').textContent=text
  savedTheme=theme;savedSize=[W,H];dimensions(640,880)
  decorate(document.querySelector('#scene').dataset.design?3:0);setMode('sample');reset()
  $('#loading').hidden=true;unseal()
 }catch{
  if(id!==requestId)return
  loadFailed()
 }finally{studio.classList.remove('sampling');studio.querySelector('nav').inert=false}
}
const sampleText='To. 나의 소중한 친구에게\n\n메리 크리스마스!\n\n올해 첫눈이 오던 날,\n같이 눈사람을 만들던 때가 생각났어.\n네가 둘러 준 빨간 목도리 기억나?\n\n올겨울에도 우리 꼭 만나자.\n따뜻한 연말 보내!\n\n                                 유진이가'
$('#back').onclick=()=>{
 if(mode==='received'){route('');location.reload();return}
 if(mode==='read'){resume();return}
 if(mode==='sample'){dimensions(...savedSize);decorate(savedTheme)}
 home()
}
$('#next').onclick=()=>{
 if(mode==='sample'){dimensions(...savedSize);decorate(savedTheme);window.start();return}
 if(mode==='received'){route('#write');location.reload();return}
 if(reading()){resume();return}
 last=mode;camera={x,y,z};setMode('read');reset();unseal()
}
function resume(){setMode(last);({x,y,z}=camera);render()}
let previous='',timer
function fits(){input.scrollTop=0;return !input.value||input.scrollHeight<=input.clientHeight+1}
function warn(message='한 장에 들어가는 분량을 넘었어요.'){$('#warning').textContent=message;clearTimeout(timer);timer=setTimeout(()=>$('#warning').textContent='',2600)}
input.oninput=()=>{if(!fits()){input.value=previous;warn()}else previous=input.value}
input.onscroll=()=>input.scrollTop=0
for(let el of $('#type').children){
 const key=['fontFamily','fontSize','color'][Array.from($('#type').children).indexOf(el)]
 let old=el.value
 el.addEventListener('restored',()=>{old=el.value})
 el.onchange=()=>{const before=input.style[key];input.style[key]=el.value+(key==='fontSize'?'px':'');if(!fits()){input.style[key]=before;el.value=old;warn()}else old=el.value}
}
const settings=$('#settings')
for(const tab of settings.querySelectorAll('button[data-tab]')){
 tab.onclick=()=>{
  settings.dataset.tab=tab.dataset.tab
  for(const t of $('#tabs').children)t.classList.toggle('chosen',tab===t)
  render()
 }
}
const [widthField,heightField]=$('#size').querySelectorAll('input')
const format=$('#format')
function syncSize(){
 widthField.value=W/4;heightField.value=H/4
 format.value=Array.from(format.options).find(o=>o.value===W/4+','+H/4||o.value===H/4+','+W/4)?.value||''
}
function dimensions(w,h){
 W=w;H=h
 Object.assign(sheet.style,{width:w+'px',height:h+'px',marginLeft:-w/2+'px',marginTop:-h/2+'px'})
 decorate(theme)
}
let rotationSource
function fitInk(list,w,h){
 if(!list.length)return list
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity,pad=0
 for(const stroke of list){
  pad=Math.max(pad,stroke.size/2+2)
  for(const [px,py] of stroke.points){
   left=Math.min(left,px);right=Math.max(right,px)
   top=Math.min(top,py);bottom=Math.max(bottom,py)
  }
 }
 if(left>=pad&&right<=w-pad&&top>=pad&&bottom<=h-pad)return list
 const scale=Math.min(1,(w-2*pad)/(right-left||1),(h-2*pad)/(bottom-top||1))
 const dx=clamp(0,pad-left*scale,w-pad-right*scale)
 const dy=clamp(0,pad-top*scale,h-pad-bottom*scale)
 return list.map(s=>({...s,size:Math.max(1,Math.round(s.size*scale)),
  points:s.points.map(([a,b])=>[Math.round((a*scale+dx)*10)/10,Math.round((b*scale+dy)*10)/10])}))
}
function resizePaper(w,h,turn=false){
 const oldW=W,oldH=H
 const size=$('#type').children[1],oldSize=size.selectedIndex
 const source=turn&&rotationSource?.version===changes?rotationSource:null
 const before={list:strokes,index:oldSize}
 dimensions(w,h)
 const useSize=index=>{
  size.selectedIndex=index
  input.style.fontSize=size.value+'px'
  size.dispatchEvent(new Event('restored'))
 }
 if(turn){
  if(source)useSize(source.index)
  while(!fits()&&size.selectedIndex>0)useSize(size.selectedIndex-1)
 }
 const clipped=!turn&&strokes.some(s=>s.points.some(([a,b])=>w<oldW&&a+s.size/2>w||h<oldH&&b+s.size/2>h))
 if(!fits()||clipped){
  dimensions(oldW,oldH)
  useSize(oldSize)
  warn(turn?'글이 한 장에 들어가지 않아요. 줄바꿈을 줄여 주세요.':'글이나 그림이 잘려요. 더 큰 규격을 골라주세요.')
 }else{
  const next=turn?(source?.list??fitInk(strokes,w,h)):strokes
  if(next!==strokes){
   initialStrokes=strokes=next
   setMode(mode)
  }
  reset();reveal();changed()
  rotationSource=turn&&!source?{...before,version:changes}:null
 }
 syncSize()
}
format.onchange=()=>{
 if(!format.value){widthField.select();widthField.focus();return}
 resizePaper(...format.value.split(',').map(n=>Number(n)*4))
}
$('#size form').onsubmit=e=>{e.preventDefault();resizePaper(widthField.value*4,heightField.value*4)}
$('#rotate').onclick=()=>resizePaper(H,W,true)
const backgrounds=['','radial-gradient(ellipse at 10% 95%, #57b9ac,transparent 66%),linear-gradient(135deg,#111637,#4b4787 75%,#c991ad)','radial-gradient(ellipse at top,#2c6659,#082d29)','radial-gradient(ellipse at top,#a34848,#48111e)']
const choices=$('#choices'),photo=$('#photo'),file=$('#upload')
const [scale,left,top]=$('#adjust').querySelectorAll('input')
let objectUrl=''
function choose(button,background){
 studio.classList.toggle('custom',!!background)
 studio.style.background=background
 for(const el of choices.children)el.classList.toggle('chosen',button===el)
 $('#adjust').hidden=button!==photo
 if(button===photo)adjust()
}
function adjust(){
 const img=$('#photoLayer')
 img.hidden=!photo.classList.contains('chosen')
 img.style.objectPosition=img.style.transformOrigin=left.value+'% '+top.value+'%'
 img.style.transform='scale('+scale.value/100+')'
}
backgrounds.forEach((bg,i)=>{
 const btn=choices.children[i]
 btn.style.background=bg||'url(night.webp) 0 85% / 240%'
 btn.onclick=()=>{choose(btn,bg);adjust()}
})
$('#solid').oninput=e=>{choose(e.target,e.target.value);adjust()}
photo.onclick=()=>file.click()
file.onchange=async()=>{
 const data=file.files[0];if(!data)return
 file.value=''
 const url=URL.createObjectURL(data)
 const test=new Image();test.src=url
 try{await test.decode()}catch{URL.revokeObjectURL(url);warn('사진을 열 수 없어요. 다른 파일을 선택해 주세요.');return}
 if(objectUrl)URL.revokeObjectURL(objectUrl)
 objectUrl=url;$('#photoLayer').src=url
 scale.value=110;left.value=top.value=50
 choose(photo,'#101727');changed()
}
for(const range of [scale,left,top])range.oninput=adjust
$('#adjust').hidden=true
const snowfall=document.querySelector('#snow').cloneNode(true)
snowfall.id='flurry'
studio.insertBefore(snowfall,studio.querySelector('nav'))
$('#motion input').checked=!matchMedia('(prefers-reduced-motion: reduce)').matches
function snowToggle(){snowfall.hidden=!$('#motion input').checked}
$('#motion input').onchange=snowToggle;snowToggle()
function reveal(){
 if(!sheet.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 sheet.animate([{opacity:0,translate:'0 42px',rotate:'-3deg'},{opacity:1,translate:'0 0',rotate:'0deg'}],{duration:420,easing:'ease-out'})
}
const cover=$('#opening')
let opening
function finishOpening(){
 if(!opening)return
 opening.onfinish=null
 opening.cancel()
 opening=null
 studio.classList.remove('unsealing')
 cover.hidden=true
}
function unseal(){
 finishOpening()
 if(!sheet.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 studio.classList.add('unsealing')
 cover.hidden=false
 const pocket=$('.envelope').getBoundingClientRect()
 const small=Math.min(pocket.width*.87/W,pocket.height*.91/H)
 const pose=(dy,scale)=>'translateY('+dy+'px) scale('+scale+')'
 // Animate the actual page, including its ink, to its fitted reading position.
 opening=sheet.animate([
  {transform:pose(0,small),opacity:0},
  {offset:.34,transform:pose(0,small),opacity:0},
  {offset:.39,transform:pose(0,small),opacity:1,easing:'cubic-bezier(.4,0,.2,1)'},
  {offset:.68,transform:pose(-pocket.height*.53,small),opacity:1,easing:'cubic-bezier(.22,.7,.2,1)'},
  {transform:sheet.style.transform,opacity:1}
 ],{duration:2200,fill:'both'})
 opening.onfinish=finishOpening
 cover.focus({preventScroll:true})
}
cover.onclick=finishOpening
window.addEventListener('resize',finishOpening)

const sharing=$('#sharing'),link=$('#link'),copy=$('#copy'),status=$('#status')
sharing.querySelector('.close').onclick=()=>sharing.close()
sharing.onclose=()=>{if(!link.hidden)home()}
let photoCache,photoSrc
function snapshot(){
 const [font,size,ink]=$('#type').children
 const selected=Array.from(choices.children).findIndex(el=>el.classList.contains('chosen'))
 const bg=selected===5?'photo':selected===4?$('#solid').value:Math.max(0,selected)
 let image=''
 if(bg==='photo'&&photoSrc===$('#photoLayer').src)image=photoCache
 else if(bg==='photo'){
  const img=$('#photoLayer'),canvas=document.createElement('canvas')
  const factor=Math.min(1,1440/Math.max(img.naturalWidth,img.naturalHeight))
  canvas.width=Math.max(1,Math.round(img.naturalWidth*factor))
  canvas.height=Math.max(1,Math.round(img.naturalHeight*factor))
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
  image=canvas.toDataURL('image/jpeg',.76)
  photoCache=image;photoSrc=img.src
 }
 return {text:input.value,w:W,h:H,theme,font:font.value,size:Number(size.value),ink:ink.value,
  bg,snow:$('#motion input').checked,adjust:[scale,left,top].map(el=>Number(el.value)),strokes,image}
}
async function requestLetter(id,body,captcha,minutes,sealedId,onHeaders){
 return letterRequest('/api/letters',{
  method:id?'GET':'POST',headers:{'Content-Type':'application/json',...(id?{'x-letter-id':id}:{}),...(!id?{'x-policy':'xletter-v2','x-letter-minutes':minutes}:{}),...(sealedId?{'x-sealed-id':sealedId}:{}),...(captcha?{'x-turnstile-token':captcha}:{})},body,
 },id?30000:55000,onHeaders)
}
const errors={
 UNSUPPORTED:'이 브라우저에서는 암호화 편지를 지원하지 않아요. 최신 브라우저에서 열어 주세요.',
 MAINTENANCE:'지금은 점검 중이에요. 임시저장한 뒤 나중에 보내 주세요.',
 STORAGE:'편지 저장소에서 처리 결과를 확인하지 못했어요. 잠시 후 다시 시도해 주세요. (STORAGE)',
 SHEETS:'Google Sheets 저장소에 연결하지 못했어요. 잠시 후 다시 시도해 주세요. (SHEETS)',
 SHEETS_ACCESS:'Google 저장소 접근 권한을 확인해 주세요. (SHEETS_ACCESS)',
 SHEETS_LIMIT:'Google 저장소의 요청 한도에 도달했어요. 잠시 후 다시 시도해 주세요. (SHEETS_LIMIT)',
 SHEETS_HTTP:'Google 저장소가 일시적으로 응답하지 않아요. (SHEETS_HTTP)',
 SHEETS_FORMAT:'Google 저장소에서 예상과 다른 응답이 왔어요. (SHEETS_FORMAT)',
 SHEETS_CONNECT:'Google 저장소에 연결하지 못했어요. (SHEETS_CONNECT)',
 SHEETS_NETWORK:'Google 저장소와 연결이 끊겼어요. (SHEETS_NETWORK)',
 SHEETS_WRITE:'Google Sheets 저장소에서 저장을 거절했어요. 운영자에게 알려 주세요. (SHEETS_WRITE)',
 ASSETS_CONFIG:'사진·손글씨 저장소의 인증 설정을 확인해 주세요. (ASSETS_CONFIG)',
 ASSETS_AUTH:'사진·손글씨 저장소 인증에 실패했어요. (ASSETS_AUTH)',
 ASSETS_DB:'사진·손글씨 저장소를 찾지 못했어요. (ASSETS_DB)',
 ASSETS_ACCESS:'사진·손글씨 저장 권한이 없어요. (ASSETS_ACCESS)',
 ASSETS_LIMIT:'사진·손글씨 저장 한도에 도달했어요. (ASSETS_LIMIT)',
 ASSETS_NETWORK:'사진·손글씨 저장소에 연결하지 못했어요. (ASSETS_NETWORK)',
 ASSETS:'사진이나 손글씨를 저장하지 못했어요. 잠시 후 다시 시도해 주세요. (ASSETS)',
 TIMEOUT:'서버 응답 시간이 길어지고 있어요. 잠시 후 다시 시도해 주세요. (TIMEOUT)',
 NETWORK:'네트워크 연결을 확인하고 다시 시도해 주세요. (NETWORK)',
 RESPONSE:'서버의 응답을 확인하지 못했어요. 잠시 후 다시 시도해 주세요. (RESPONSE)',
 SERVER:'서버 요청을 처리하지 못했어요. (SERVER)',
 BUSY:'서버가 혼잡해요. 잠시 후 다시 시도해 주세요. (BUSY)',
 DENIED:'요청이 차단됐어요. 네트워크를 확인하고 다시 시도해 주세요. (DENIED)',
 CONSENT:'페이지가 업데이트됐어요. 임시저장 후 새로고침해 주세요.',

 CAPTCHA_SETUP:'인증 설정이 완료되지 않았어요. 관리자에게 알려주세요.',
 CAPTCHA:'인증이 만료되었거나 완료되지 않았어요. 다시 시도해 주세요.',
 CAPTCHA_LOAD:'인증 서비스를 불러오지 못했어요. 네트워크를 확인해 주세요.',
 SETUP:'편지 저장소가 아직 연결되지 않았어요. 작성한 내용은 이 화면에 남아 있어요.',
 FIREBASE:'손글씨와 사진을 저장하려면 Firebase 연결이 필요해요.',
 SIZE:'편지 용량이 커요. 사진이나 필기를 줄여주세요.',
 RATE:'요청이 많아요. 잠시 후 다시 시도해 주세요.',
 INVALID:'편지 내용을 확인해 주세요.',
 MISSING:'편지를 찾지 못했어요.'
}
$('#terms').onclick=()=>policy('이용약관')
$('#privacy').onclick=()=>policy('개인정보처리방침')
const owner=$('#owner')
$('#copyOwner').onclick=async e=>{
 const field=owner.querySelector('input')
 field.select()
 try{await navigator.clipboard.writeText(field.value);copied(e.target)}catch{field.focus()}
}
const packing=$('#packing'),sendNotice=$('#sendNotice')
let lastSaved,pending=false
const expiry=$('#expiry'),amount=$('#amount'),unit=$('#unit'),expiryForm=$('#expiryForm')
function period(){
 return expiry.value==='custom'?String(amount.valueAsNumber*Number(unit.value)):expiry.value
}
function showPeriod(){
 const custom=expiry.value==='custom'
 $('#duration').hidden=amount.disabled=!custom
 amount.max=String(52560000/Number(unit.value))
 const label=custom?amount.value+unit.selectedOptions[0].textContent:expiry.selectedOptions[0].textContent.replace(' (기본)','')
 const minutes=period()
 $('#retentionNotice').hidden=!(minutes==='never'||(Number(minutes)>525600&&expiryForm.checkValidity()))
 $('#lifetime').textContent=minutes==='never'?'자동 만료일이 없어요. 관리 링크를 꼭 보관하세요.':
  expiryForm.checkValidity()?'편지와 사진은 '+label+' 동안 공유돼요.':'기간을 1~'+amount.max+' 사이의 정수로 입력하세요.'
}
expiryForm.oninput=expiryForm.onchange=showPeriod
$('#secure').onchange=()=>$('#secureHelp').hidden=!$('#secure').checked
let pressingShare=false
$('#share').onclick=async e=>{
 const button=e.currentTarget
 if(pending||pressingShare||sharing.open)return
 if(button.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  pressingShare=true
  const before=mode
  try{
   await button.animate([
    {transform:'scale(1)'},{transform:'scale(.94)',filter:'brightness(1.13)',offset:.34},
    {transform:'scale(1.02)',offset:.77},{transform:'scale(1)'}
   ],{duration:240,easing:'ease-out'}).finished
  }catch{return}
  finally{pressingShare=false}
  if(studio.hidden||mode!==before||button.hidden||document.hidden||document.querySelector('dialog[open]'))return
 }
 if(!input.value.trim()&&!strokes.length){warn('글이나 손글씨를 먼저 남겨주세요.');return}
 owner.hidden=true;owner.open=false
 $('#saveOwner').hidden=$('#retry').hidden=true
 $('#copyOwner').textContent='관리 링크 복사'
 $('#kakaoShare').hidden=$('#nativeShare').hidden=copy.hidden=link.hidden=true
 expiry.value='129600';status.textContent=''
 sendNotice.hidden=expiryForm.hidden=$('#confirmSend').hidden=false
 showPeriod()
 sharing.showModal()
}
expiryForm.onsubmit=e=>{e.preventDefault();sendLetter()}
async function sendLetter(){
 if(pending||!sharing.open||!expiryForm.reportValidity())return
 const minutes=period()
 expiryForm.hidden=$('#confirmSend').hidden=$('#retry').hidden=true
 pending=true
 try{
  const data=snapshot(),body=JSON.stringify(data),secure=$('#secure').checked
  if(lastSaved?.body!==body||lastSaved.secure!==secure||lastSaved.minutes!==minutes||lastSaved.expires&&lastSaved.expires<=Date.now()){
   const token=await challenge(sharing,$('#captcha'),status)
   if(!sharing.open)return
   status.textContent='편지를 포장하는 중...'
   packing.hidden=false
   const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:1320
   const sealed=secure?await sealLetter(data):null
   const [{id,manage,expires}]=await Promise.all([
    requestLetter(null,sealed?.body||body,token,minutes,sealed?.id),new Promise(done=>setTimeout(done,duration))
   ])
   if(!/^[-_A-Za-z0-9]{32}$/.test(id))throw Error('RESPONSE')
   if(sealed&&id!==sealed.id)throw Error('RESPONSE')
   lastSaved={body,id,manage,minutes,expires,secure,read:sealed?.secret||id}
  }
  sendNotice.hidden=true
  link.value=linkOrigin+'/#l/'+lastSaved.read
  if(lastSaved.manage){
   owner.hidden=false
   const box=$('#saveOwner')
   box.hidden=false;box.replaceChildren()
   saveControl(box,lastSaved.id+'/'+lastSaved.manage,true,lastSaved.expires)
   owner.querySelector('input').value=linkOrigin+'/#manage/'+lastSaved.id+'/'+lastSaved.manage
  }
  copy.hidden=link.hidden=false
  if(!secure&&document.querySelector('meta[name="kakao-js-key"]')){
   $('#kakaoShare').href='/kakao.html#l/'+lastSaved.id
   $('#kakaoShare').hidden=false
  }
  $('#nativeShare').hidden=typeof navigator.share!=='function'
  status.textContent='편지 링크가 만들어졌어요. '+(lastSaved.expires?new Date(lastSaved.expires).toLocaleString('ko-KR')+'에 만료돼요.':minutes==='never'?'자동 만료가 없어요. 관리 링크를 꼭 보관하세요.':'링크를 복사하거나 앱으로 공유해 주세요.')
 }catch(e){
  if(e.message==='CLOSED')return
  $('#retry').hidden=false
  status.textContent=errors[e.message]||'편지를 준비하지 못했어요. 작성 내용은 그대로 남아 있어요. (CLIENT)'}
 finally{packing.hidden=true;pending=false}
}
$('#retry').onclick=sendLetter
$('#nativeShare').onclick=async()=>{
 try{await navigator.share({title:'편지',text:'편지가 도착했어요.',url:link.value})}
 catch(error){if(error.name!=='AbortError')status.textContent='공유 메뉴를 열 수 없어요. 링크를 복사해 주세요.'}
}
copy.onclick=async()=>{
 link.select()
 try{await navigator.clipboard.writeText(link.value);copied(copy);status.textContent='링크를 복사했어요.'}
 catch{status.textContent='선택한 링크를 복사해 주세요.'}
}
const draftButton=$('#draft'),draftDialog=$('#draftDialog')
let opened=false,starting=false,restoring=false,dirty=false,draftTimer,changes=0,editorKey=0
let initialStrokes=strokes,draftRecord
function activeEditor(){
 return opened&&!restoring&&!received&&!studio.hidden&&mode!=='sample'
}
function draftError(error){
 draftButton.textContent='저장 실패'
 warn(error?.message==='conflict'?'다른 탭에서 편지가 변경돼 임시저장을 중단했어요.':'기기에 저장하지 못했어요. 저장 공간과 브라우저 설정을 확인해 주세요.')
}
function changed(){
 if(!activeEditor())return
 changes++;dirty=true
 draftButton.textContent='저장 중…'
 clearTimeout(draftTimer)
 draftTimer=setTimeout(flushDraft,450)
}
let saving
async function flushDraft(){
 if(!dirty||!activeEditor())return saving
 clearTimeout(draftTimer)
 const version=changes
 dirty=false
 try{
  saving=draft(snapshot()).catch(e=>{if(changes===version){dirty=true;draftError(e)}})
  const record=await saving
  if(!record)return
  draftRecord=record
  if(changes===version)draftButton.textContent='저장됨'
 }catch(e){
  if(changes===version){dirty=true;draftError(e)}
 }
}
function updateStrokes(list){
 if(strokes===list)return
 strokes=list
 changed()
 flushDraft()
}
function showDraftDialog(restore){
 $('#draftTitle').textContent=restore?'쓰던 편지가 있어요':'이 기기의 임시저장'
 $('#draftInfo').textContent=draftRecord?'마지막 저장 · '+new Date(draftRecord.saved).toLocaleString('ko-KR'):'아직 저장한 편지가 없어요.'
 $('#continueDraft').textContent=restore?'이어서 쓰기':'지금 저장'
 $('#discardDraft').hidden=!draftRecord&&!dirty
 draftDialog.showModal()
}
function enterEditor(){
 opened=true;starting=false;restoring=false
 setMode('pen');reset();reveal()
}
function useSiteBackground(){
 const design=document.querySelector('#scene').dataset.design
 if(!design||draftRecord||changes||received)return
 decorate(design==='moon'?3:2)
 if(design==='moon')choose(choices.children[1],backgrounds[1])
 else{$('#solid').value='#ccac85';choose($('#solid'),'#ccac85')}
 $('#motion input').checked=false
 snowToggle()
}
async function openEditor(){
 if(starting)return
 route('#write')
 document.querySelector('#scene').hidden=true
 studio.hidden=false
 if(opened){enterEditor();return}
 starting=true
 studio.classList.add('starting')
 studio.querySelector('nav').inert=true
 try{
  draftRecord=await draft()
  if(draftRecord){await restoreDraft();return}
  useSiteBackground()
 }catch(e){draftError(e)}
 finally{studio.classList.remove('starting');studio.querySelector('nav').inert=false}
 enterEditor()
}
draftButton.onclick=async()=>{await flushDraft();showDraftDialog(false)}
draftDialog.oncancel=e=>{if(starting)e.preventDefault()}
$('#closeDraft').onclick=()=>{
 draftDialog.close()
 if(starting){starting=false;home()}
}
$('#continueDraft').onclick=async()=>{
 if(!starting){draftDialog.close();changed();await flushDraft();return}
 return restoreDraft()
}
async function restoreDraft(){
 if(restoring)return
 const data=draftRecord.data
 restoring=true
 try{
  await applyLetter(data)
  if(!starting)return
  previous=input.value
  syncSize()
  initialStrokes=strokes=data.strokes
  editorKey++
  draftButton.textContent='저장됨'
  draftDialog.close()
  enterEditor()
 }catch{
  if(!draftDialog.open)showDraftDialog(true)
  $('#draftInfo').textContent='임시 편지를 열 수 없어요. 다시 시도해 주세요.'
 }finally{restoring=false}
}
$('#clearLetter').onclick=$('#discardDraft').onclick=async()=>{
 if(!confirm('글과 손글씨, 사진, 꾸미기 설정과 이 기기의 임시 편지를 지우고 처음부터 쓸까요? 이미 보낸 편지는 그대로 남아요.'))return
 clearTimeout(draftTimer);dirty=false
 try{await draft(null);route('#write');location.reload()}
 catch(e){draftDialog.close();draftError(e);if(starting){starting=false;home()}}
}
studio.addEventListener('input',e=>{
 if(e.target===input||e.target.closest('#type,#bg'))changed()
})
studio.addEventListener('change',e=>{if(e.target.closest('#type'))changed()})
studio.addEventListener('click',e=>{
 if(e.target.closest('#design button,#choices button:not(#photo)'))changed()
})
function saveBeforeLeaving(){
 flushDraft()
 checkpointDraft()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveBeforeLeaving()})
window.addEventListener('pagehide',saveBeforeLeaving)

async function applyLetter(data){
  if(![data.w,data.h].every(n=>Number.isInteger(n)&&n>=320&&n<=1600)||
     !Number.isInteger(data.theme)||!themes()[data.theme]||
     !['gowun','pen','sans-serif'].includes(data.font)||!Array.isArray(data.strokes)||
     (data.bg==='photo'&&!data.image?.startsWith('data:image/jpeg;base64,')))throw Error('INVALID')
  dimensions(data.w,data.h);decorate(data.theme)
  input.value=data.text
  if(restoring){
   Array.from($('#type').children).forEach((el,i)=>{
    el.value=[data.font,data.size,data.ink][i]
    el.dispatchEvent(new Event('restored'))
   })
  }
  Object.assign(input.style,{fontFamily:data.font,fontSize:data.size+'px',color:data.ink})
  if(data.bg==='photo'){
   $('#photoLayer').src=data.image
   await $('#photoLayer').decode()
   photoSrc=photoCache=data.image
   ;[scale,left,top].forEach((el,i)=>el.value=data.adjust[i])
   choose(photo,'#101727')
  }else if(typeof data.bg==='string'&&/^#[a-f0-9]{6}$/i.test(data.bg)){$('#solid').value=data.bg;choose($('#solid'),data.bg);adjust()}
  else choices.children[data.bg].click()
  $('#motion input').checked=data.snow&&!matchMedia('(prefers-reduced-motion: reduce)').matches
  snowToggle()
  await document.fonts.load(data.size+'px '+data.font)
}
async function receive(id){
 const current=++requestId
 studio.hidden=false;$('#loading').hidden=false
 document.querySelector('#scene').hidden=true
 $('#cancel').onclick=()=>{route('');location.reload()}
 try{
  const access=id.length===22?await derive(id):null
  if(!access&&!/^[-_A-Za-z0-9]{32}$/.test(id))throw Error('MISSING')
  let createdAt
  const raw=await requestLetter(access?.id||id,undefined,undefined,undefined,undefined,h=>{createdAt=Number(h.get('X-Letter-Created'))})
  const data=access?await unsealLetter(raw,access.key):raw
  if(!validLetter(data))throw Error('MISSING')
  if(createdAt>0&&createdAt<=Date.now()+86400000)data.createdAt=createdAt
  if(current!==requestId)return
  received=data
  await applyLetter(data)
  setMode('received');reset();$('#loading').hidden=true;unseal()
 }catch(e){
  loadFailed(e.message==='MISSING')
 }
}
const homeReady=initCommunity()
window.addEventListener('keydown',e=>{
 if(opening){
  if(e.key==='Escape')finishOpening()
  return
 }
 if(studio.hidden||document.querySelector('dialog[open]')||e.target.matches('textarea:not([readonly]),input,select')||e.ctrlKey||e.metaKey||e.altKey)return
 const delta={ArrowLeft:[35,0],ArrowRight:[-35,0],ArrowUp:[0,35],ArrowDown:[0,-35]}[e.key]
 if(delta){e.preventDefault();magnify(1,0,0,...delta)}
 if(['+','='].includes(e.key))magnify(1.25)
 if(e.key==='-')magnify(.8)
 if(e.key==='0')reset()
})
if(location.hash.startsWith('#l/'))receive(location.hash.slice(3))
else homeReady.then(()=>{
 if(location.hash==='#write')window.start()
 else if(location.hash==='#sample')window.sample()
})
