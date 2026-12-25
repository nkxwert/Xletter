// Clip an ink segment against the capsule swept between two pointer samples.
// The capsule is the union of a rectangle and two circular end caps.
function cut(a,b,p,q,r){
 const dx=b[0]-a[0],dy=b[1]-a[1],len2=dx*dx+dy*dy
 let start=Infinity,end=-Infinity
 function include(lo,hi){
  if(lo<=hi&&hi>=0&&lo<=1){start=Math.min(start,Math.max(0,lo));end=Math.max(end,Math.min(1,hi))}
 }
 function circle(c){
  const x=a[0]-c[0],y=a[1]-c[1],dist=x*x+y*y-r*r
  if(!len2){if(dist<=0)include(0,1);return}
  const dot=x*dx+y*dy,disc=dot*dot-len2*dist
  if(disc<0)return
  const h=Math.sqrt(disc)
  include((-dot-h)/len2,(-dot+h)/len2)
 }
 circle(p)
 const u=q[0]-p[0],v=q[1]-p[1],length=Math.hypot(u,v)
 if(length){
  circle(q)
  const x=a[0]-p[0],y=a[1]-p[1]
  let lo=0,hi=1
  function slab(pos,step,min,max){
   if(!step){if(pos<min||pos>max)hi=-1;return}
   const t=(min-pos)/step,s=(max-pos)/step
   lo=Math.max(lo,Math.min(t,s));hi=Math.min(hi,Math.max(t,s))
  }
  slab(x*u+y*v,dx*u+dy*v,0,u*u+v*v)
  slab(x*v-y*u,dx*v-dy*u,-r*length,r*length)
  include(lo,hi)
 }
 return start<=end?[start,end]:null
}
const between=(a,b,t)=>a.map((x,i)=>Math.round((x+(b[i]-x)*t)*100)/100)

// null denotes an untouched stroke. Reuse unchanged point arrays for undo.
export function eraseStroke(s,p,q,radius,area){
 const points=s.points,r=radius+s.size/2
 if(points.length===1)return cut(points[0],points[0],p,q,r)?[]:null
 let result=null,part=null
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i]
  const hit=cut(a,b,p,q,r)
  if(!hit){if(part)part.push(b);continue}
  if(!area)return []
  if(!result){result=[];part=points.slice(0,i)}
  if(hit[0]>0)part.push(between(a,b,hit[0]))
  if(part.length>1)result.push({...s,points:part})
  part=hit[1]<1?[between(a,b,hit[1]),b]:[b]
 }
 if(part?.length>1)result.push({...s,points:part})
 return result
}
