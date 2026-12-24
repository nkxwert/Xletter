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
export async function savePng(sheet,sample){
 await document.fonts.ready
 const w=sheet.offsetWidth,h=sheet.offsetHeight
 const canvas=document.createElement('canvas')
 canvas.width=w*2;canvas.height=h*2
 const ctx=canvas.getContext('2d')
 ctx.scale(2,2)
 ctx.fillStyle=getComputedStyle(sheet).backgroundColor
 ctx.fillRect(0,0,w,h)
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
 const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
 if(!blob)throw Error('PNG')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download='Xletter.png'
 document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
