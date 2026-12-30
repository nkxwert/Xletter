const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const pulses=new WeakMap()
document.addEventListener('pointerdown',e=>{
 if(reduced.matches||!e.isPrimary||e.button!==0)return
 const b=e.target.closest('#modes button:enabled')
 if(!b)return
 const box=b.getBoundingClientRect()
 b.style.setProperty('--tap-x',e.clientX-box.left+'px')
 b.style.setProperty('--tap-y',e.clientY-box.top+'px')
 b.classList.add('lit')
},true)
document.addEventListener('animationend',e=>{
 if(e.animationName==='tapLight')e.target.classList.remove('lit')
},true)
document.addEventListener('click',e=>{
 const b=e.target.closest('button:enabled')
 if(!b||b.matches('.red,#share,#mailbox')||reduced.matches||!b.animate)return
 pulses.get(b)?.cancel()
 // Independent scale keeps the pen toolbar's own transform and the sheet intact.
 pulses.set(b,b.animate([{scale:'.95'},{scale:'1.02',offset:.58},{scale:"1"}],
  {duration:240,easing:'ease-out'}))
},true)

const timers=new WeakMap()
export function copied(button){
 clearTimeout(timers.get(button))
 button.dataset.original??=button.textContent
 button.textContent='✓ 복사 완료'
 timers.set(button,setTimeout(()=>{button.textContent=button.dataset.original},1600))
}
