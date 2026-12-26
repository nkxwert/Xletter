const {api}=require('./mock.cjs')
const fs=require('node:fs')
require('node:http').createServer(async(req,res)=>{
 for(const {key,value} of require('../vercel.json').headers[0].headers)res.setHeader(key,value)
 const u=new URL(req.url,'http://localhost')
 if(u.pathname==='/api/letters'){
  let body=''
  for await(const chunk of req)body+=chunk
  req.body=body?JSON.parse(body):null;req.query=Object.fromEntries(u.searchParams)
  res.status=n=>{res.statusCode=n;return res}
  res.json=data=>res.end(JSON.stringify(data))
  return api(req,res)
 }
 const file=['/admin','/admin/backups'].includes(u.pathname)?'admin.html':u.pathname==='/'?'index.html':u.pathname.slice(1)
 if(!/^[a-z0-9.-]+$/i.test(file)||!fs.existsSync('web/'+file)){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',({'svg':'image/svg+xml','html':'text/html','css':'text/css','js':'application/javascript','webp':'image/webp','woff2':'font/woff2','png':'image/png'})[file.split('.').pop()]||'application/octet-stream')
 fs.createReadStream('web/'+file).pipe(res)
}).listen(Number(process.env.TEST_PORT||3189),'127.0.0.1')
