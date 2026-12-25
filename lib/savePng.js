// Use the browser's line breaks, independent of the reader's pan and zoom.
function drawText(ctx,el){
 const s=getComputedStyle(el),box=document.createElement('div')
 const text=el.value??el.textContent
 Object.assign(box.style,{position:'fixed',left:'0',top:'0',visibility:'hidden',width:s.width,
  font:s.font,letterSpacing:s.letterSpacing,lineHeight:s.lineHeight,whiteSpace:s.whiteSpace,
  wordBreak:s.wordBreak,overflowWrap:s.overflowWrap,padding:s.padding})
 box.textContent=text
 document.body.append(box)
 try{
  const range=document.createRange(),lines=new Map()
  for(let i=0;i<text.length;i++){
   if(text[i]==='\n')continue
   range.setStart(box.firstChild,i);range.setEnd(box.firstChild,i+1)
   const y=Math.round(range.getBoundingClientRect().top)
   lines.set(y,(lines.get(y)||'')+text[i])
  }
  ctx.font=s.fontSize+' '+s.fontFamily
  ctx.fillStyle=s.color
  ctx.letterSpacing=s.letterSpacing==='normal'?'0px':s.letterSpacing
  ctx.textBaseline='middle'
  const metric=ctx.measureText('가Ag')
  const half=((metric.fontBoundingBoxAscent||parseFloat(s.fontSize))+(metric.fontBoundingBoxDescent||0))/2
  for(const [top,line] of lines)ctx.fillText(line,el.offsetLeft+parseFloat(s.paddingLeft),el.offsetTop+top+half)
 }finally{box.remove()}
}
async function backdrop(ctx,w,h,{bg,photo,snow,adjust}){
 const fill=color=>{ctx.fillStyle=color;ctx.fillRect(0,0,w,h)}
 if(bg===0||bg==='photo'){
  const img=bg===0?new Image():photo
  if(bg===0)img.src='/night.webp'
  await img.decode()
  const [scale,x,y]=bg===0?[100,50,50]:adjust
  const factor=Math.max(w/img.naturalWidth,h/img.naturalHeight)*scale/100
  const dw=img.naturalWidth*factor,dh=img.naturalHeight*factor
  ctx.drawImage(img,(w-dw)*x/100,(h-dh)*y/100,dw,dh)
  if(bg===0)fill('#07193044')
 }else if(typeof bg==='string')fill(bg)
 else{
  if(bg===1){
   const g=ctx.createLinearGradient(0,0,w,h)
   g.addColorStop(0,'#111637');g.addColorStop(.75,'#4b4787');g.addColorStop(1,'#c991ad')
   fill(g)
  }
  ctx.save()
  ctx.scale(w,h)
  const x=bg===1?.1:.5,y=bg===1?.95:0
  const g=ctx.createRadialGradient(x,y,0,x,y,bg===1?.88:1.12)
  g.addColorStop(0,['','#57b9ac','#2c6659','#a34848'][bg])
  g.addColorStop(1,['','transparent','#082d29','#48111e'][bg])
  ctx.fillStyle=g;ctx.fillRect(0,0,1,1);ctx.restore()
 }
 if(snow){
  ctx.save()
  for(let i=1;i<=160;i++){
   ctx.fillStyle='rgba(255,255,255,'+(.25+i%6/10)+')'
   ctx.beginPath();ctx.arc((i*.618034%1)*w,(i*i*.3711%1)*h,1+i%3,0,2*Math.PI);ctx.fill()
  }
  ctx.restore()
 }
}
export async function savePng(sheet,sample,background){
 await document.fonts.ready
 const w=sheet.offsetWidth,h=sheet.offsetHeight
 const canvas=document.createElement('canvas')
 const margin=background?Math.round(Math.min(w,h)*.12):0
 const width=w+2*margin,height=h+2*margin
 canvas.width=width*2;canvas.height=height*2
 const ctx=canvas.getContext('2d')
 ctx.scale(2,2)
 if(background){
  await backdrop(ctx,width,height,background)
  ctx.translate(margin,margin)
  ctx.shadowColor='#06152a88';ctx.shadowBlur=margin*.7;ctx.shadowOffsetY=margin*.24
 }
 ctx.fillStyle=getComputedStyle(sheet).backgroundColor
 ctx.fillRect(0,0,w,h)
 ctx.shadowColor="transparent"
 ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip()
 const svg=sheet.querySelector('#art svg').cloneNode(true)
 svg.setAttribute('width',w*2);svg.setAttribute('height',h*2)
 const image=new Image()
 image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg))
 await image.decode()
 ctx.drawImage(image,0,0,w,h)
 drawText(ctx,sheet.querySelector(sample?'#demo':'textarea'))
 const ink=sheet.querySelector('.ln-layer')
 if(!sample&&ink){
  const {e,f}=new DOMMatrix(ink.style.transform||undefined)
  ctx.drawImage(ink,e,f,ink.offsetWidth,ink.offsetHeight)
 }
 const date=sheet.querySelector('#letterDate')
 if(date&&!date.hidden){
  const style=getComputedStyle(date)
  ctx.fillStyle=style.color;ctx.font=style.fontSize+' Georgia,serif';ctx.letterSpacing=style.letterSpacing
  ctx.textBaseline='middle'
  ctx.fillText(date.textContent,date.offsetLeft,date.offsetTop+date.offsetHeight/2)
 }
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
 if(!blob)throw Error('PNG')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download='Xletter.png'
 document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
