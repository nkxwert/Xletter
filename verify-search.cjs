const fs=require('node:fs')
const file='web/index.html'
const source=fs.readFileSync(file,'utf8')
const token=process.env.GOOGLE_SITE_VERIFICATION?.trim()
if(token&&!/^[A-Za-z0-9_-]+$/.test(token))throw Error('GOOGLE_SITE_VERIFICATION requires the content value only')
const html=source.replace(/<meta name="google-site-verification" content="[-_a-zA-Z0-9]+">\n?/g,'')
const charset='<meta charset="utf-8">'
if(!html.includes('<head>\n'+charset)||!html.includes('</head>\n<body>'))throw Error('Missing explicit head or charset')
const tokens=new Set(['yxlzouArMd8yW674gHgG6tGtZwHsfE9emByaB9AK-KI'])
if(token)tokens.add(token)
const tags=[...tokens].map(value=>'<meta name="google-site-verification" content="'+value+'">').join('\n')
fs.writeFileSync(file,html.replace(charset,charset+'\n'+tags))

// Only Kakao's public JavaScript key may be included in the static share page.
const kakao=process.env.KAKAO_JAVASCRIPT_KEY?.trim()
if(kakao&&!/^[a-f0-9]{32}$/i.test(kakao))throw Error('Check the Kakao JavaScript key')
for(const page of [file,'web/kakao.html']){
 const base=fs.readFileSync(page,'utf8').replace(/<meta name="kakao-js-key" content="[a-f0-9]+">\n?/gi,'')
 fs.writeFileSync(page,kakao?base.replace('</head>','<meta name="kakao-js-key" content="'+kakao+'">\n</head>'):base)
}
