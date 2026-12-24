// This page only handles the public reading link. Do not load the editor or analytics.
const send=document.querySelector('#send'),copy=document.querySelector('#copy'),state=document.querySelector('#state')
const key=document.querySelector('meta[name="kakao-js-key"]')?.content
const hash=location.hash
history.replaceState(null,'',location.pathname)
const url='https://xletter.kro.kr/'+hash
function fallback(){state.textContent='카카오톡 공유를 열 수 없어요. 읽기 링크를 복사해 채팅방에 붙여넣어 주세요.'}
if(!/^#l\/[-_A-Za-z0-9]{32}$/.test(hash)){
 send.hidden=copy.hidden=true
 state.textContent='편지 공유 화면에서 다시 열어 주세요.'
}else{
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(url);state.textContent='읽기 링크를 복사했어요.'}
  catch{state.textContent=url;state.style.overflowWrap='anywhere'}
 }
 if(!key)fallback()
 else{
  const sdk=document.createElement('script')
  sdk.src='https://t1.kakaocdn.net/kakao_js_sdk/2.7.5/kakao.min.js'
  sdk.integrity='sha384-dok87au0gKqJdxs7msEdBPNnKSRT+/mhTVzq+qOhcL464zXwvcrpjeWvyj1kCdq6'
  sdk.crossOrigin='anonymous'
  sdk.onerror=fallback
  sdk.onload=()=>{
   try{
    Kakao.init(key)
    send.disabled=false
   }catch{fallback()}
  }
  document.head.append(sdk)
  send.onclick=()=>{
   const link={mobileWebUrl:url,webUrl:url}
   try{
    Kakao.Share.sendDefault({
     objectType:'feed',
     content:{title:'크리스마스 편지가 도착했어요',description:'Xletter에서 편지를 열어 보세요.',
      imageUrl:'https://xletter.kro.kr/christmas-letter.jpg',imageWidth:1200,imageHeight:630,link},
     buttons:[{title:'편지 열기',link}]
    })
   }catch{fallback()}
  }
 }
}
