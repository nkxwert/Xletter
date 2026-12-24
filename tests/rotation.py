from playwright.sync_api import sync_playwright,expect

with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(viewport={'width':320,'height':740},has_touch=True,is_mobile=True,reduced_motion='reduce')
 t.set_default_timeout(6000)
 t.goto('http://127.0.0.1:3189/#write')
 t.wait_for_selector('.ln-bar')
 def mode(m):t.tap('button[data-mode='+m+']')
 def size():return t.eval_on_selector('#sheet','e=>[e.offsetWidth,e.offsetHeight]')
 def saved():expect(t.locator('#draft')).to_have_text('저장됨')
 def snapshot():
  saved()
  return t.evaluate("""()=>new Promise(done=>{
   const r=indexedDB.open('xletter')
   r.onsuccess=()=>{const q=r.result.transaction('drafts').objectStore('drafts').get('current')
    q.onsuccess=()=>done(q.result.data)}
  })""")
 assert t.locator('#clearLetter').bounding_box()['x']+48<=320
 mode('design');t.tap('[data-tab=size]');t.tap('#rotate')
 assert size()==[880,640]
 t.tap('#rotate')
 mode('text')
 text='\n'.join(['겨울']*15)
 t.fill('textarea',text)
 mode('pen')
 box=t.locator('#sheet').bounding_box()
 t.mouse.move(100,box['y']+45);t.mouse.down()
 t.mouse.move(200,box['y']+box['height']-25,steps=12);t.mouse.up()
 t.wait_for_selector('.ln-layer')
 first=snapshot()
 assert first['strokes'] and first['text']==text
 mode('design');t.tap('#rotate')
 assert size()==[880,640],t.inner_text('#warning')
 second=snapshot()
 assert second['size']==20 and second['text']==text
 assert all(0<=x<=880 and 0<=y<=640 for s in second['strokes'] for x,y in s['points'])
 t.tap('#rotate')
 assert snapshot()==first
 mode('pen')
 t.tap('[aria-label=되돌리기]')
 assert not snapshot()['strokes']
 t.tap('[aria-label=다시하기]')
 assert snapshot()==first
 t.tap('#next')
 assert t.is_hidden('#clearLetter')
 t.tap('#next')
 t.once('dialog',lambda d:d.dismiss())
 t.tap('#clearLetter');assert t.input_value('textarea')==text
 t.once('dialog',lambda d:d.accept())
 with t.expect_navigation():t.tap('#clearLetter')
 t.wait_for_selector('.ln-bar')
 assert not t.input_value('textarea') and size()==[640,880]
 assert t.is_hidden('.ln-layer')
 print('Rotation, ink, font, restore, reset and cancel OK')
