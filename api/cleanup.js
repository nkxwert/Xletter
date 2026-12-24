const {store}=require('../server/storage')
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store')
 const secret=process.env.CRON_SECRET
 if(req.method!=='GET'||!secret||req.headers.authorization!=='Bearer '+secret)
  return res.status(403).json({error:'DENIED'})
 try{return res.status(200).json(await store().sweep())}
 catch{return res.status(502).json({error:'STORAGE'})}
}
