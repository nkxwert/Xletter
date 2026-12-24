import {production} from './domains'
import {inject} from '@vercel/analytics'
import {injectSpeedInsights} from '@vercel/speed-insights'

const home=location.origin+'/'
const key='xletter:metrics'
const publicEntry=production&&location.href===home
let started=false
export function allowed(){
 try{return localStorage.getItem(key)==='yes'}catch{return false}
}
function filter(event){
 if(!allowed()||location.href!==home||!['pageview','vital'].includes(event.type))return null
 try{
  if(new URL(event.url,home).href!==home)return null
 }catch{return null}
 return event.type==='vital'?{type:'vital',url:home,route:'/'}:{type:'pageview',url:home}
}
export function startMetrics(){
 if(started||!publicEntry||location.href!==home||!allowed())return
 started=true
 inject({beforeSend:filter})
 injectSpeedInsights({beforeSend:filter,route:'/',softNavs:false})
}
export function setMetrics(value){
 try{localStorage.setItem(key,value?'yes':'no')}catch{return}
 if(value)startMetrics()
}
