const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
const color=c=>typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c)
function valid(v){
 if(!v||typeof v!=='object')return false
 const {text,w,h,theme,font,size,ink,bg,snow,strokes,image,adjust}=v
 if(Object.keys(v).length!==12||typeof text!=='string'||text.length>6000||
 !integer(w,320,1600)||!integer(h,320,1600)||!integer(theme,0,3)||
 !['gowun','pen','sans-serif'].includes(font)||![20,24,28,32,36,42].includes(size)||
 !color(ink)||!(integer(bg,0,3)||color(bg)||bg==='photo')||typeof snow!=='boolean'||
 !Array.isArray(adjust)||adjust.length!==3||!adjust.every((n,i)=>i?integer(n,0,100):integer(n,100,300))||
 typeof image!=='string'||(bg==='photo'?!/^data:image\/jpeg;base64,\/9j\/[a-z0-9+/]+=*$/i.test(image):image!=='')||
 !Array.isArray(strokes)||strokes.length>5000||(!text.trim()&&!strokes.length))return false
 let count=0
 return strokes.every(s=>s&&Object.keys(s).length===6&&s.anchor==='page'&&
 ['pen','hl'].includes(s.tool)&&integer(s.size,1,40)&&[.2,.5].includes(s.sl)&&color(s.color)&&
 Array.isArray(s.points)&&s.points.length>0&&(count+=s.points.length)<=120000&&
 s.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<100000)))
}
module.exports=valid
