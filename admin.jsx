import {useState,useEffect} from 'react'
import {createRoot} from 'react-dom/client'
const demo=new URLSearchParams(location.search).get('demo')==='1'
const date=n=>n?new Date(n).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'없음'
const mb=n=>(n/1048576).toFixed(1)+' MB'
const labels={cancelJob:'대기 취소',snapshot:'지금 백업하기',check:'저장소 확인',copyAll:'전체 복사',copy:'복사',drill:'복구 연습',verify:'검증',trash:'휴지통',protect:'보호 변경',settings:'설정 저장',review:'처리',inbox:'접수함',login:'로그인',denied:'인증 실패',restore:'격리 복구',export:'내보내기'}
const descriptions={cancelJob:'아직 실행하지 않은 요청만 취소합니다.',protect:'백업 보호 상태를 변경합니다. 보호를 해제하면 설정한 보관 기간이 지난 뒤 자동 이동 대상이 될 수 있어요.',copy:'다른 계정에 기준본까지 복사합니다. 원본은 유지됩니다.',copyAll:'현재 기본 저장소의 모든 백업을 다른 계정으로 복사합니다.',drill:'최신 삭제 기록을 대조해 복구 가능한 편지 수만 확인합니다.',trash:'이 백업의 모든 사본을 Drive 휴지통으로 옮깁니다. Google이 휴지통에서 영구 삭제할 수 있습니다.',verify:'암호화 파일과 첨부물의 무결성을 검사합니다.',snapshot:'기본 저장소에 전체 백업을 요청합니다.',approve:'작성자 권한을 확인했나요? 접수 후 10일이 지나면 삭제 대상이 됩니다.',dismiss:'다른 신고도 검토했나요? 숨김 해제 후 링크로 다시 열 수 있습니다.',hide:'편지를 숨깁니다.',revoke:'삭제 승인을 취소합니다.'}
const errors={SETUP:'관리자 계정과 저장소 설정이 필요해요.',SCRIPT:'Apps Script 관리자 연결을 확인해 주세요.',BUSY:'진행 중인 작업이 끝난 뒤 다시 시도해 주세요.',VERIFY:'저장소 확인을 먼저 실행해 주세요.',INVALID:'입력값을 확인해 주세요.',FAILED:'설정과 권한을 확인해 주세요.',OTP:'새 인증 코드를 입력하세요. 5회 실패 시 5분 후 다시 시도하세요.',LOGIN:'허용된 Google 계정으로 로그인하세요.'}
const now=Date.now()
const sample={settings:{primary:'A',maintenance:false,mirror:false,mode:'mixed',automatic:true,hour:2,minute:0,period:'daily',weekday:1,days:0,autoTrash:false,subscription:''},lastSuccess:now-3600000,next:now+82800000,capacity:{A:{limit:100e9,used:38e9},B:{limit:15e9,used:2e9}},archives:[0,1,2].map(i=>({id:i+'abcdefg',time:now-3600000-86400000*i,locations:['A'],parent:i===2?'':'prev',counts:{Xletter:128-i},protected:i===2,size:1150000*(i+1)})),audit:[{time:now-3600000,action:'snapshot',ok:true,count:128}]}
function Config({s,run}){
 const [v,set]=useState(s)
 const field=(k,title,options,type='checkbox',max)=> <label>{title}
 {options?<select value={v[k]} onChange={e=>set({...v,[k]:k==='weekday'?Number(e.target.value):e.target.value})}>{Object.entries(options).map(([value,t])=><option key={value} value={value}>{t}</option>)}</select>:
 <input type={type} min={type==='number'?0:undefined} max={max} checked={type==='checkbox'?v[k]:undefined} value={type==='checkbox'?undefined:v[k]} onChange={e=>set({...v,[k]:type==='number'?Number(e.target.value):type==='date'?e.target.value:e.target.checked})}/>}</label>
 return <details><summary>주기 및 운영 설정</summary><form onSubmit={e=>{
 e.preventDefault()
 if((v.primary!==s.primary||v.autoTrash||v.maintenance!==s.maintenance)&&!confirm('기본 저장소 '+v.primary+' · 자동 휴지통 '+(v.autoTrash?v.days+'일 후 모든 사본 이동':'끔')+' · 새 편지 접수 '+(v.maintenance?'중지':'허용')+'\n저장소를 바꿔도 이전 파일은 그대로 남습니다. 적용할까요?'))return
 run('settings',{value:v})
 }}>
 <div className="grid">
 {field('automatic','자동 백업')}{field('period','주기',{6:'6시간',12:'12시간',daily:'매일',weekly:'매주',monthly:'매월 1일'})}
 {v.period==='weekly'&&field('weekday','요일',[...'일월화수목금토'])}
 {field('hour','시 (한국 시간)',null,'number',23)}{field('minute','분',null,'number',59)}
 {field('mode','방식',{mixed:'주 1회 전체 + 증분',full:'전체',delta:'증분'})}
 {field('primary','기본 저장소',{A:'Drive A',B:'Drive B'})}{field('mirror','두 계정에 저장')}
 {field('subscription','Google One 만료일',null,'date')}
 {field('maintenance','점검 모드 · 새 편지 중지')}{field('autoTrash','자동 휴지통 이동')}
 {v.autoTrash&&field('days','보관 일수',null,'number',3650)}</div>
 <small>자동 이동은 예약 백업 성공 시에만 실행돼요. 보호본과 필요한 기준본은 유지돼요. 휴지통 파일은 Google 정책에 따라 영구 삭제될 수 있어요.</small>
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
function App(){
 const [data,set]=useState(demo?sample:null),[tab,tabTo]=useState(location.pathname.endsWith('backups')?1:0),[box,show]=useState(null),[error,msg]=useState(''),[busy,wait]=useState(false)
 async function api(body){
  const r=await fetch(body?'/api/admin':'/api/admin?action=status',{cache:'no-store',redirect:'error',mode:'same-origin',signal:AbortSignal.timeout(30000),...(body?{method:'POST',headers:{'Content-Type':'application/json','X-Admin':'1'},body:JSON.stringify(body)}:{})})
  const result=await r.json()
  if(!r.ok)throw Error(result.error)
  return result
 }
 function fail(e){
  if(['LOGIN','OTP','SETUP'].includes(e.message)){set(null);show(null)}
  msg(e.message)
 }
 async function refresh(){try{set(await api());msg('')}catch(e){fail(e)}}
 useEffect(()=>{
  if(demo)return
  refresh()
  const resume=e=>{if(e.persisted)location.reload()}
  window.addEventListener('pageshow',resume)
  return ()=>window.removeEventListener('pageshow',resume)
 },[])
 useEffect(()=>{
  if(!data?.expires||demo)return
  const timer=setTimeout(()=>fail(Error('LOGIN')),Math.max(0,data.expires-Date.now()))
  return ()=>clearTimeout(timer)
 },[data?.expires])
 useEffect(()=>{
  if(!data||demo||busy)return
  const timer=setInterval(refresh,data.job?5000:60000)
  return ()=>clearInterval(timer)
 },[data,busy])
 async function run(action,body={}){
  if(busy)return
  const info=descriptions[body.decision||action]
  if(info&&!confirm(info+'\n'+(body.id?body.id.slice(0,8)+' · ':'')+'계속할까요?'))return
  msg('');wait(true)
  try{
   if(demo){
    if(action==='inbox')show({count:1,total:128,items:[{id:'demo',kind:'report',message:'예시 신고입니다.',time:now}]})
    else if(action==='settings')set({...data,settings:body.value})
    else if(action==='protect')set({...data,archives:data.archives.map(a=>a.id===body.id?{...a,protected:!a.protected}:a)})
    else if(action==='snapshot'){
     set({...data,job:{type:action,time:now,progress:55}})
     setTimeout(()=>set({...data,lastSuccess:Date.now(),archives:[{...sample.archives[0],time:Date.now(),id:String(Date.now()),parent:''},...data.archives]}),1300)
    }else msg('가상 화면이에요. 실제 데이터는 변경되지 않았어요.')
    return
   }
   const result=await api({action,...body})
   if(action==='logout'){location.replace('/admin');return}
   if(action==='inbox')show(result)
   if(action==='review')show(await api({action:'inbox'}))
   await refresh()
   if(['settings','review','protect'].includes(action))msg('변경 사항을 저장했어요.')
  }catch(e){fail(e)}finally{wait(false)}
 }
 const {settings:s,job,last,archives,audit,capacity}=data||{}
 const button=(action,id,title)=><button key={action} className={action==='trash'?'warn':''} disabled={busy||!!job} onClick={()=>run(action,{id})}>{title||labels[action]}</button>
 return <><header><strong>Xletter</strong><b>관리실</b>{data&&!demo&&<button onClick={()=>run('logout')}>로그아웃</button>}</header>
 {demo&&<aside>미리보기 · 예시 데이터만 사용해요.</aside>}
 {busy&&<aside role="status">처리 중…</aside>}
 {error&&<aside role="status">{errors[error]||error}</aside>}
 {!data?<section><h1>관리자 인증</h1>
 {error==='OTP'?<form onSubmit={e=>{e.preventDefault();run('otp',{code:e.target.elements.code.value});e.target.reset()}}><input aria-label="인증 코드" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" placeholder="인증 앱 6자리" required/> <button className="on">확인</button></form>:error==='LOGIN'?<a className="login" href="/api/admin?action=login">Google 로그인</a>:null}
 {error==='SETUP'&&<p><a href="https://github.com/nkxwert/Xletter/blob/main/docs/ADMIN.md" rel="noreferrer">관리실 연결 안내</a></p>}
 <p><a href="/admin/backups?demo=1">가상 데이터로 둘러보기</a></p></section>:<>
 <nav>{['현황','백업','접수함','기록'].map((t,i)=><button key={i} className={i===tab?'on':''} onClick={()=>{tabTo(i);history.replaceState(null,'',(i===1?'/admin/backups':'/admin')+location.search)}}>{t}</button>)}</nav>
 {tab<2?<><section className="hero"><small>마지막 백업 성공 {data.lastDrive&&'· Drive '+data.lastDrive}</small><h1>{date(data.lastSuccess)}</h1><p>다음 실행　{s.automatic?date(data.next):'자동 백업 꺼짐'}</p>
 {job&&<><b>{labels[job.type]} · {job.progress?job.progress+'%':'실행기 대기 중'}</b><progress value={job.progress} max="100"/></>}
 <div className="actions">{button('snapshot')}{button('check')}{job?.attempt===0&&<button disabled={busy} onClick={()=>run('cancelJob',{time:job.time})}>대기 취소</button>}</div></section>
 {!demo&&<section><h2>운영 연결 상태</h2>
 <div className="row"><b>백업 실행기</b><small>{data.heartbeat?date(data.heartbeat)+' 확인':'연결 전'}</small></div>
 {(!data.heartbeat||Date.now()-data.heartbeat>3600000)&&<p className="warn">최근 1시간 내 실행 신호가 없어요. 요청은 실행기를 시작할 때 처리돼요.</p>}
 <div className="row"><b>신고·답변</b><small>{data.scriptConfigured?'설정 등록됨':'Apps Script 설정 필요'}</small></div>
 <div className="row"><b>Discord 알림</b><small>{data.notifications?'설정 등록됨':'미확인'}</small></div>
 </section>}
 {last&&<aside>{date(last.time)} · {labels[last.action]} {last.ok?'완료':'실패 · '+last.error} {last.count!=null&&last.count+'건'}</aside>}
 <div className="grid">{['A','B'].map(n=>{const q=capacity?.[n];return <section key={n}><div className="row"><b>Drive {n}</b><small>{n===s.primary?'기본 저장소':s.mirror?'이중 백업':'보조 저장소'}</small></div>
 {q?<><progress value={q.used} max={q.limit}/><small>{Math.round(q.used/q.limit*100)}% 사용 · {mb(q.limit-q.used)} 남음</small></>:<p>연결 확인 전</p>}</section>})}</div>
 <Config key={JSON.stringify(s)} s={s} run={run}/>
 <section><div className="row"><h2>백업 이력</h2>{button('copyAll')}</div>
 <small>최근 100건 · 모든 시각은 한국 기준</small>
 {!archives.length&&<p>아직 백업이 없어요.</p>}
 {archives.slice(0,tab?100:3).map(a=><article key={a.id}><div className="row"><b>{date(a.time)} · {a.parent?'증분':'전체'}</b><small>{a.trashed?'휴지통':a.protected?'보호 중':a.locations.join(' + ')}</small></div>
 <small>{a.id} · 편지 {a.counts.Xletter}건 · {mb(a.size)}</small>
 {!a.trashed&&<div className="actions">{button('protect',a.id,a.protected?'보호 해제':'보호')}{['verify','copy','drill'].map(k=>button(k,a.id))}{!a.protected&&button('trash',a.id)}</div>}</article>)}
 {!tab&&<button onClick={()=>tabTo(1)}>백업 더 보기</button>}</section></>:tab===2?<Inbox box={box} run={run}/>:<section><h2>최근 관리 기록</h2>{audit.map((a,i)=><article key={i}>{labels[a.action]||a.action} {a.ok===true?'완료':a.error} {a.count!=null&&a.count+'건'}<small>{date(a.time)} {a.target?.slice(0,8)} {a.decision}</small></article>)}</section>}
 </>}</>
}
createRoot(document.querySelector('#admin')).render(<App/>)
