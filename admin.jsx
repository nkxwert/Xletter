import {homeCopy} from './lib/siteDesign'
import themes from './themes.json'
import './lib/buttons'
import driveStatus from './lib/driveStatus.cjs'
import {useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
if(location.search||location.hash)history.replaceState(null,'',location.pathname)
const date=n=>n?new Date(n).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'없음'
const mb=n=>n>=1073741824?(n/1073741824).toFixed(1)+' GB':(n/1048576).toFixed(1)+' MB'
const labels={design:'사이트 디자인',mailbox:'랜덤 우체통',cancelJob:'대기 취소',snapshot:'지금 백업하기',check:'저장소 확인',copyAll:'전체 복사',copy:'복사',drill:'복구 연습',verify:'검증',trash:'휴지통',protect:'보호 변경',settings:'설정 저장',review:'처리',inbox:'접수함',login:'로그인',denied:'인증 실패',restore:'격리 복구',export:'내보내기'}
const descriptions={cancelJob:'아직 실행하지 않은 요청만 취소합니다.',protect:'백업 보호 상태를 변경합니다. 보호를 해제하면 설정한 보관 기간이 지난 뒤 자동 이동 대상이 될 수 있어요.',copy:'다른 계정에 기준본까지 복사합니다. 원본은 유지됩니다.',copyAll:'현재 기본 저장소의 모든 백업을 다른 계정으로 복사합니다.',drill:'최신 삭제 기록을 대조해 복구 가능한 편지 수만 확인합니다.',trash:'이 백업의 모든 사본을 Drive 휴지통으로 옮깁니다. Google이 휴지통에서 영구 삭제할 수 있습니다.',verify:'암호화 파일과 첨부물의 무결성을 검사합니다.',snapshot:'기본 저장소에 전체 백업을 요청합니다.',approve:'작성자 권한을 확인했나요? 접수 후 10일이 지나면 삭제 대상이 됩니다.',dismiss:'다른 신고도 검토했나요? 숨김 해제 후 링크로 다시 열 수 있습니다.',hide:'편지를 숨깁니다.',revoke:'삭제 승인을 취소합니다.'}
const failure=r=>[r.drive&&'Drive '+r.drive,r.error,driveStatus[r.error]].filter(Boolean).join(' · ')
const errors={BACKUP_SETUP:'Vercel의 백업 설정을 확인하세요. 아직 실행되지 않았어요.',SETUP:'관리자 계정과 저장소 설정이 필요해요.',SCRIPT:'Apps Script 관리자 연결을 확인해 주세요.',BUSY:'진행 중인 작업이 끝난 뒤 다시 시도해 주세요.',VERIFY:'저장소 확인을 먼저 실행해 주세요.',INVALID:'입력값을 확인해 주세요.',FAILED:'설정과 권한을 확인해 주세요.',OTP:'새 인증 코드를 입력하세요. 5회 실패 시 5분 후 다시 시도하세요.',LOGIN:'등록된 Google 계정으로 로그인하세요.'}
function Config({s,run}){
 const [v,set]=useState(s)
 const field=(k,title,options,type='checkbox',max)=> <label>{title}
 {options?<select value={v[k]} onChange={e=>set({...v,[k]:k==='weekday'?Number(e.target.value):e.target.value})}>{Object.entries(options).map(([value,t])=><option key={value} value={value}>{t}</option>)}</select>:
 <input type={type} min={type==='number'?0:undefined} max={max} checked={type==='checkbox'?v[k]:undefined} value={type==='checkbox'?undefined:v[k]} onChange={e=>set({...v,[k]:type==='number'?Number(e.target.value):type==='date'?e.target.value:e.target.checked})}/>}</label>
 return <details><summary>저장 및 운영 설정</summary><form onSubmit={e=>{
 e.preventDefault()
 if((v.primary!==s.primary||v.maintenance!==s.maintenance)&&!confirm('기본 저장소 '+v.primary+' · 새 편지 접수 '+(v.maintenance?'중지':'허용')+'\n저장소를 바꿔도 이전 파일은 그대로 남습니다. 적용할까요?'))return
 run('settings',{value:v})
 }}>
 <div className="grid">
 {field('primary','기본 저장소',{A:'Drive A',B:'Drive B'})}{field('mirror','두 계정에 저장')}
 {field('subscription','Google One 만료일',null,'date')}
 {field('maintenance','점검 모드 · 새 편지 중지')}</div>
 <small>버튼을 누르면 전체 백업을 만듭니다. 이전 백업은 자동으로 삭제되지 않아요.</small>
 <div className="actions"><button className="on">설정 저장</button></div></form></details>
}
function Inbox({box,run}){
 if(!box)return <section><h2>신고와 삭제 요청</h2><p>신고 내용과 처리 상태만 불러옵니다. 편지 본문은 표시하지 않아요.</p><button onClick={()=>run('inbox')}>접수함 열기</button></section>
 return <section><h2>편지 {box.total}건 · 접수 {box.count}건</h2>
 {box.items.map(item=><article key={item.id}><b>{item.kind==='removal'?'삭제 요청':item.kind==='report'?'신고':'기타'} {item.approved&&'· 승인됨'}</b><small>{date(item.time)}</small><p>{item.message}</p>
 <form onSubmit={e=>{e.preventDefault();run('review',{id:item.id,decision:'reply',reply:e.target.elements.reply.value})}}>
 <textarea name="reply" aria-label="답변" defaultValue={item.reply} placeholder="답변 작성" required maxLength={1500}/>
 <div className="actions"><button className="on">답변 저장</button>
 {(item.kind==='removal'?[[item.approved?'revoke':'approve',item.approved?'승인 취소':'삭제 승인']]:item.kind==='report'?[['hide','숨김'],['dismiss','숨김 해제']]:[]).map(([decision,title])=><button type="button" key={decision} onClick={()=>run('review',{id:item.id,decision})}>{title}</button>)}</div></form></article>)}</section>
}
function Design({current,run,busy,open}){
 const [selected,select]=useState(current)
 const {title,intro}=homeCopy(selected,open)
 return <section><h2>사이트 디자인</h2><p>현재 디자인 · {themes[current].name}</p>
 <div className="themes">{Object.entries(themes).map(([id,t])=>
  <button key={id} aria-pressed={selected===id} disabled={busy} onClick={()=>select(id)}>
   <span className={'swatch '+id} aria-hidden="true"/>{t.name}
  </button>)}</div>
 <article><strong>Xletter</strong><h2>{title}</h2><p>{intro}</p></article>
 <small>홈과 새 편지의 기본 배경이 바뀌어요. 기존 편지와 임시저장, 랜덤 우체통 공개 설정은 유지돼요.</small>
 <div className="actions"><button className="on" disabled={busy||selected===current} onClick={()=>{
 if(confirm(themes[selected].name+' 디자인을 모든 방문자에게 적용할까요?'))run('design',{design:selected})
 }}>디자인 적용</button></div></section>
}
function App(){
 const version=useRef(0)
 const [data,set]=useState(null),[tab,tabTo]=useState(0),[box,show]=useState(null),[error,msg]=useState(''),[busy,wait]=useState(false)
 async function api(body){
  const r=await fetch(body?'/api/admin':'/api/admin?action=status',{cache:'no-store',redirect:'error',mode:'same-origin',signal:AbortSignal.timeout(body?310000:30000),...(body?{method:'POST',headers:{'Content-Type':'application/json','X-Admin':'1'},body:JSON.stringify(body)}:{})})
  if(r.status===504)throw Error('실행 시간이 초과됐어요. 백업 이력을 확인하세요.')
  const result=await r.json()
  if(!r.ok)throw Error(result.error)
  return result
 }
 function fail(e){
  if(['LOGIN','OTP','SETUP','DENIED'].includes(e.message)){version.current++;set(null);show(null);tabTo(0)}
  msg(e.message)
 }
 async function refresh(){
  const request=++version.current
  try{
   const result=await api()
   if(request!==version.current)return false
   if(!result.expires||result.expires<=Date.now())throw Error('LOGIN')
   set(result);msg('');return true
  }catch(e){if(request===version.current)fail(e);return false}
 }
 useEffect(()=>{
  refresh()
  const resume=e=>{if(e.persisted)location.reload()}
  window.addEventListener('pageshow',resume)
  return ()=>window.removeEventListener('pageshow',resume)
 },[])
 useEffect(()=>{
  if(!data?.expires)return
  const timer=setTimeout(()=>fail(Error('LOGIN')),Math.max(0,data.expires-Date.now()))
  return ()=>clearTimeout(timer)
 },[data?.expires])
 useEffect(()=>{
  if(!data||busy)return
  const resume=()=>{
   if(document.hidden)return
   if(data.expires<=Date.now())fail(Error('LOGIN'))
   else refresh()
  }
  const timer=setInterval(()=>{if(!document.hidden)refresh()},data.job?5000:60000)
  document.addEventListener('visibilitychange',resume)
  return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',resume)}
 },[data,busy])
 async function run(action,body={}){
  if(busy)return
  const info=descriptions[body.decision||action]
  if(info&&!confirm(info+'\n'+(body.id?body.id.slice(0,8)+' · ':'')+'계속할까요?'))return
  const request=++version.current
  wait(action)
  try{
   const result=await api({action,...body})
   if(request!==version.current)return
   if(action==='logout'){set(null);show(null);location.replace('/admin');return}
   if(action==='inbox'){show(result);return}
   if(action==='review'){
    const inbox=await api({action:'inbox'})
    if(request!==version.current)return
    show(inbox)
   }
   if(await refresh()){
    if(result.result?.ok)msg(labels[action]+' 완료'+(result.result.count!=null?' · '+result.result.count+'건':''))
    else if(action==='design')msg('사이트 디자인을 적용했어요.')
    else if(action==='mailbox')msg(body.enabled?'랜덤 우체통을 켰어요.':'랜덤 우체통을 껐어요.')
    else if(['settings','review','protect'].includes(action))msg('변경 사항을 저장했어요.')
   }
  }catch(e){if(request===version.current)fail(e)}finally{wait(false)}
 }
 const {settings:s,job,last,archives,audit,capacity}=data||{}
 const button=(action,id,title)=><button key={action} className={action==='trash'?'warn':''} disabled={!!busy||!!job} onClick={()=>run(action,{id})}>{title||labels[action]}</button>
 if(!data)return <main className="auth">
  <strong>Xletter</strong>
  <h1>{error==='OTP'?'2단계 인증':'관리자 로그인'}</h1>
  <p role="status">{busy||!error?'확인 중…':errors[error]||'접속할 수 없어요. 다시 시도해 주세요.'}</p>
  {error==='OTP'?<form onSubmit={e=>{e.preventDefault();run('otp',{code:e.target.elements.code.value});e.target.reset()}}>
   <input aria-label="인증 코드" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="인증 앱 6자리" required/>
   <button className="on" disabled={!!busy}>확인</button></form>:error==='LOGIN'?<a className="login" href="/api/admin?action=login">Google 로그인</a>:error?<button onClick={refresh}>다시 시도</button>:null}
 </main>
 return <><header><strong>Xletter</strong><button disabled={!!busy} onClick={()=>run('logout')}>로그아웃</button></header>
 <nav>{['백업','접수함','기록','디자인'].map((t,i)=><button key={i} aria-current={i===tab?'page':undefined} disabled={!!busy} onClick={()=>{tabTo(i);show(null);msg('');history.replaceState(null,'',i===0?'/admin/backups':'/admin')}}>{t}</button>)}</nav>
 {(busy||error)&&<aside role="status">{busy?(labels[busy]||'요청')+' 처리 중…':errors[error]||error}</aside>}
 {tab===0?<><section className="hero"><small>최근 백업 {data.lastDrive&&'· Drive '+data.lastDrive}</small><h1>{date(data.lastSuccess)}</h1><p>수동 백업 · Drive {s.primary}</p>
 {job&&<><b>{labels[job.type]} · {job.progress?job.progress+'%':'이전 대기 요청'}</b><progress value={job.progress} max="100"/></>}
 <div className="actions">{button('snapshot')}{button('check')}{job&&(job.cancelable||job.attempt===0)&&<button disabled={!!busy} onClick={()=>run('cancelJob',{time:job.time})}>대기 취소</button>}</div></section>
 {data.missing?.length>0&&<details><summary className="warn">백업 설정 필요 · {data.missing.length}개</summary>
 <p>Vercel의 Production 환경 변수를 확인한 뒤 다시 배포하세요.</p>
 {data.missing.map(name=><small key={name}>{name}</small>)}
 {data.missing.includes('BACKUP_POLICY_APPROVED')&&<small>보관 및 파기 정책을 확정하고 이용자에게 고지한 후에만 백업을 승인하세요.</small>}
 </details>}
 <Config key={JSON.stringify(s)} s={s} run={run}/>
 {last?.ok===false&&<aside className="warn">{labels[last.action]} 실패 · {failure(last)}</aside>}
 <details><summary>저장소 및 연결 상태</summary>
 <div className="row"><b>실행 방식</b><small>관리자 직접 실행</small></div>
 <div className="row"><b>신고·답변</b><small>{data.scriptConfigured?'설정 등록됨':'Apps Script 설정 필요'}</small></div>
 {s.subscription&&<div className="row"><b>Google One 만료일</b><small>{s.subscription}</small></div>}
 <div className="row"><b>Discord 알림</b><small>{data.notifications?'설정 등록됨':'미확인'}</small></div>
 {last?.ok&&<aside>{date(last.time)} · {labels[last.action]} {last.ok?'완료':'실패 · '+last.error} {last.count!=null&&last.count+'건'}</aside>}
 <div className="grid">{['A','B'].map(n=>{const q=capacity?.[n];return <section key={n}><div className="row"><b>Drive {n}</b><small>{n===s.primary?'기본 저장소':s.mirror?'이중 백업':'보조 저장소'}</small></div>
 {q?<><progress value={q.used} max={q.limit}/><small>{Math.round(q.used/q.limit*100)}% 사용 · {mb(q.limit-q.used)} 남음</small></>:<p>연결 확인 전</p>}</section>})}</div>
 </details>
 <section><div className="row"><h2>백업 이력</h2>{button('copyAll')}</div>
 <small>최근 100건 · 모든 시각은 한국 기준</small>
 {!archives.length&&<p>아직 백업이 없어요.</p>}
 {archives.map(a=><details className="entry" key={a.id}><summary><b>{date(a.time)} · {a.parent?'증분':'전체'}</b><small>{a.trashed?'휴지통':a.protected?'보호 중':a.locations.join(' + ')}</small></summary>
 <small>{a.id} · 편지 {a.counts.Xletter}건 · {mb(a.size)}</small>
 {!a.trashed&&<div className="actions">{button('protect',a.id,a.protected?'보호 해제':'보호')}{['verify','copy','drill'].map(k=>button(k,a.id))}{!a.protected&&button('trash',a.id)}</div>}</details>)}
 </section></>:tab===1?<><section><div className="row"><h2>랜덤 우체통</h2>
 <button role="switch" aria-label="랜덤 우체통" aria-checked={!!data.randomMailbox} className={data.randomMailbox?'on':''} disabled={!!busy}
 onClick={()=>{if(confirm(data.randomMailbox?'랜덤 우체통을 끌까요? 기존 글은 보관 기간까지 유지돼요.':'홈에 랜덤 우체통을 공개하고 익명 편지 접수를 시작할까요?'))run('mailbox',{enabled:!data.randomMailbox})}}>
 {data.randomMailbox?'켜짐':'꺼짐'}</button></div>
 <small>켜면 홈에 표시돼요. 글은 RandomLetters 시트에서 승인한 뒤 교환돼요.</small></section>
 <Inbox box={box} run={run}/></>:tab===3?<Design open={data.randomMailbox} key={data.design} current={data.design||'christmas'} run={run} busy={!!busy}/>:<section><h2>최근 관리 기록</h2>{audit.map((a,i)=><article key={i}>{labels[a.action]||a.action} {a.ok===true?'완료':a.error} {a.count!=null&&a.count+'건'}<small>{date(a.time)} {a.target?.slice(0,8)} {a.decision}</small></article>)}</section>}
 </>
}
createRoot(document.querySelector('#admin')).render(<App/>)
