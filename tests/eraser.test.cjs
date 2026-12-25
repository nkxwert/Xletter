const test=require('node:test'),assert=require('node:assert/strict')
test('swept eraser clips long segments, dots, parallel passes and multiple crossings',async()=>{
 const {eraseStroke}=await import('../lib/erase.mjs')
 const stroke={points:[[0,0],[100,0]],size:4,tool:'hl'}
 const erase=(s,area=true)=>eraseStroke(s,[50,-30],[50,30],10,area)
 assert.deepEqual(erase(stroke).map(s=>s.points),[[[0,0],[38,0]],[[62,0],[100,0]]])
 assert.deepEqual(erase(stroke,false),[])
 assert.deepEqual(erase({...stroke,points:[[50,0]]}),[])
 assert.equal(erase({...stroke,points:[[12,0]]}),null)
 assert.equal(erase({...stroke,points:[[0,0],[100,0],[0,10]]}).length,3)
 assert.deepEqual(eraseStroke(stroke,[25,0],[75,0],10,true).map(s=>s.points),[[[0,0],[13,0]],[[87,0],[100,0]]])
 assert.deepEqual(stroke.points,[[0,0],[100,0]])
})
