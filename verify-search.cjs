const fs=require('node:fs')
const file='web/index.html'
const source=fs.readFileSync(file,'utf8')
const token=process.env.GOOGLE_SITE_VERIFICATION?.trim()
if(token&&!/^[A-Za-z0-9_-]+$/.test(token))throw Error('GOOGLE_SITE_VERIFICATION requires the content value only')
const html=source.replace(/<meta name="google-site-verification" content="[-_a-zA-Z0-9]+">/g,'')
fs.writeFileSync(file,token?html.replace('</title>','</title><meta name="google-site-verification" content="'+token+'">'):html)
