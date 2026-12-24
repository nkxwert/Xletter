let session={}
export function choice(){
 try{return localStorage.getItem('xletter:preferences')}catch{return null}
}
export function remember(enabled){
 try{
  localStorage.setItem('xletter:preferences',enabled?'yes':'no')
  if(!enabled)localStorage.removeItem('site:prefs')
  else saveSitePrefs(session)
 }catch{}
}
export function loadSitePrefs(){
 try{if(choice()==='yes')return {...session,...JSON.parse(localStorage.getItem('site:prefs')||'{}')}}catch{}
 return session
}
export function saveSitePrefs(patch){
 session={...session,...patch}
 try{if(choice()==='yes')localStorage.setItem('site:prefs',JSON.stringify(session))}catch{}
}
