const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const {init,validate}=require('../backup/setup.cjs')
test('bootstrap refuses overwrites, keeps secrets separate, checks key formats without logging values',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'xletter-setup-')),out=temp+'/private'
 try{
  assert.throws(()=>init('web/credentials'),/OUTSIDE/)
  init(out)
  assert.throws(()=>init(out),/EEXIST/)
  const [admin,worker]=['admin','worker'].map(n=>{
   const file=out+'/'+n+'.credentials'
   assert.equal(fs.statSync(file).mode&0o777,0o600)
   return require('node:util').parseEnv(fs.readFileSync(file,'utf8'))
  })
  assert(!admin.BACKUP_KEY&&!worker.ADMIN_TOTP)
  assert(!validate('admin',admin).includes('ADMIN_TOTP'))
  assert(!validate('worker',worker).includes('BACKUP_KEY'))
  assert(validate('admin',{...admin,APPS_SCRIPT_SECRET:admin.ADMIN_SCRIPT_SECRET}).includes('ADMIN_SCRIPT_SECRET'))
 }finally{fs.rmSync(temp,{recursive:true,force:true})}
})
test('Apps Script health check requires administrator and returns no private records',async()=>{
 const {db}=require('./mock.cjs')
 await assert.rejects(db.operation('adminHealth','0'.repeat(64),{}))
 const r=await db.operation('adminHealth','0'.repeat(64),{admin:'test'})
 assert.deepEqual(Object.keys(r),['ready'])
 assert.equal(r.ready,true)
})
