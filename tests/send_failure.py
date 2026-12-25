"""Exercise text-only sending in a mobile browser without touching production."""
from playwright.sync_api import sync_playwright
root='http://127.0.0.1:3189/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(viewport={'width':360,'height':760},is_mobile=True,has_touch=True,reduced_motion='reduce')
 t.set_default_timeout(9000)
 t.add_init_script('Element.prototype.getAnimations=undefined;AbortSignal.timeout=undefined')
 t.goto(root+'#write')
 t.tap('button[data-mode=text]')
 t.fill('textarea','글자만 적은 편지입니다. 🎄')
 posts=[]
 def respond(r):
  posts.append(r.request.post_data_json)
  if len(posts)==1:return r.fulfill(status=502,json={'error':'STORAGE'})
  if len(posts)==2:return r.fulfill(status=504,content_type='text/plain',body='Gateway Timeout')
  r.continue_()
 t.route('**/api/letters',respond)
 t.tap('#share');t.tap('#confirmSend')
 t.wait_for_selector('#retry')
 print('POST count',len(posts),'status',t.inner_text('#status'),flush=True)
 assert len(posts)==1 and '저장소' in t.inner_text('#status')
 t.tap('#retry')
 t.wait_for_selector('#retry')
 assert '시간' in t.inner_text('#status')
 t.tap('#retry')
 t.wait_for_selector('#link')
 assert len(posts)==3 and posts[0]==posts[1]==posts[2] and not posts[0]['strokes'] and not posts[0]['image']
 t.goto(t.input_value('#link'))
 t.wait_for_selector('#studio[data-mode=received]')
 assert t.input_value('textarea')==posts[0]['text']
 print('Text-only retry, readback and browser compatibility OK')
