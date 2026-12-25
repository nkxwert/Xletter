# Local UI test with a stub widget and no external calls.
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
 t.set_default_timeout(4000)
 t.route('**/api/letters?config=turnstile',lambda r:r.fulfill(json={'enabled':True,'siteKey':'test'}))
 t.route('https://challenges.cloudflare.com/**',lambda r:r.fulfill(content_type='application/javascript',body="""
 window.turnstile={render(el,o){window.options=o;el.textContent='test';return 1},remove(){document.querySelector('#captcha').textContent=''}}
 """))
 posts=[]
 def save(r):
  posts.append(r.request.headers.get('x-turnstile-token'))
  r.fulfill(json={'id':'a'*32})
 t.route('**/api/letters',save)
 t.goto('http://127.0.0.1:3189/#write')
 t.click('button[data-mode=text]');t.fill('textarea','test');t.click('#next');t.click('#share');t.click('#confirmSend')
 t.wait_for_selector('#captcha')
 assert t.inner_text('#status')=='보안 인증 중...'
 assert t.locator('#sendNotice').bounding_box()['y']>t.locator('#captcha').bounding_box()['y']
 for btn in ['#terms','#privacy']:
  t.click(btn);t.click('.postOffice .close')
 t.click('#sharing .close');assert not posts and t.is_visible('#studio')
 t.click('#share');t.click('#confirmSend');t.wait_for_selector('#captcha');t.evaluate("options['error-callback']()")
 t.wait_for_selector('#retry');assert not posts
 t.emulate_media(reduced_motion='no-preference')
 t.click('#retry');t.wait_for_selector('#captcha');t.evaluate("options.callback('test-response')")
 t.wait_for_selector('#packing');assert t.is_hidden('#link')
 assert t.evaluate('''()=>{
  const seal=document.querySelector('.wax'),flake=seal.querySelector('svg')
  const a=seal.getBoundingClientRect(),b=flake.getBoundingClientRect()
  return Math.abs(a.x+a.width/2-b.x-b.width/2)<0.1 && Math.abs(a.y+a.height/2-b.y-b.height/2)<0.1
 }''')
 t.wait_for_selector('#link');assert t.is_hidden('#packing') and t.is_hidden('#sendNotice');assert posts==['test-response']
 print('widget cancel, error, retry, save passed')
