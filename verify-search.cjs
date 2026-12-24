const fs=require('node:fs')
const file='web/index.html'
const source=fs.readFileSync(file,'utf8')
const token=process.env.GOOGLE_SITE_VERIFICATION?.trim()
if(token&&!/^[A-Za-z0-9_-]+$/.test(token))throw Error('GOOGLE_SITE_VERIFICATION requires the content value only')
const html=source.replace(/<meta name="google-site-verification" content="[-_a-zA-Z0-9]+">\n?/g,'')
const charset='<meta charset="utf-8">'
if(!html.includes('<head>\n'+charset)||!html.includes('</head>\n<body>'))throw Error('Missing explicit head or charset')
const tag='<meta name="google-site-verification" content="'+token+'">'
fs.writeFileSync(file,token?html.replace(charset,charset+'\n'+tag):html)
