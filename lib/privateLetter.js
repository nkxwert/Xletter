// Only the lookup identifier leaves the browser. Read secrets stay in the fragment.
const encode=new TextEncoder()
const base64=bytes=>{
 let s=''
 for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(s).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
export async function derive(secret,lookupOnly=false){
 if(!/^[-_A-Za-z0-9]{22}$/.test(secret)||base64(decode(secret))!==secret)throw Error('MISSING')
 const source=await crypto.subtle.importKey('raw',decode(secret),'HKDF',false,['deriveBits','deriveKey'])
 const params=label=>({name:'HKDF',hash:'SHA-256',salt:encode.encode('Xletter/v1'),info:encode.encode(label)})
 const id=base64(new Uint8Array(await crypto.subtle.deriveBits(params('lookup'),source,192)))
 if(lookupOnly)return {id}
 const key=await crypto.subtle.deriveKey(params('letter'),source,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 return {key,id}
}
async function pack(data,key,label){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const stream=new Blob([JSON.stringify(data)]).stream().pipeThrough(new CompressionStream('gzip'))
 const bytes=await new Response(stream).arrayBuffer()
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encode.encode(label)},key,bytes)
 return base64(iv)+base64(new Uint8Array(encrypted))
}
async function unpack(text,key,label,limit){
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(text.slice(0,16)),additionalData:encode.encode(label)},key,decode(text.slice(16)))
 const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
 const chunks=[]
 while(true){
  const {done,value}=await reader.read()
  if(done)break
  limit-=value.byteLength
  if(limit<0){await reader.cancel();throw Error('SIZE')}
  chunks.push(value)
 }
 return JSON.parse(await new Blob(chunks).text())
}
export async function sealLetter({image,strokes,...meta}){
 if(!window.CompressionStream||!window.DecompressionStream||!crypto.subtle)throw Error('UNSUPPORTED')
 const secret=base64(crypto.getRandomValues(new Uint8Array(16)))
 const {id,key}=await derive(secret)
 const attached=!!(strokes.length||image)
 if(encode.encode(JSON.stringify({image,strokes})).length>3400000)throw Error('SIZE')
 const sealed=await pack({meta,attached},key,'meta')
 const assets=attached?await pack({image,strokes},key,'assets'):''
 if(sealed.length>44000||assets.length>1266667)throw Error('SIZE')
 return {secret,id,body:JSON.stringify({sealed,strokes:[],image:assets})}
}
export async function unsealLetter({sealed,image},key){
 const {meta,attached}=await unpack(sealed,key,'meta',48000)
 if(attached!==!!image)throw Error('INVALID')
 const assets=attached?await unpack(image,key,'assets',3400000):{image:'',strokes:[]}
 return {...meta,image:assets.image,strokes:assets.strokes}
}
