from consent import approve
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
 t.click('button[data-mode=text]');t.fill('textarea','test');t.click('#next');t.click('#share');approve(t)
 t.wait_for_selector('#captcha');t.click('#sharing .close');assert not posts
 t.click('#share');approve(t);t.wait_for_selector('#captcha');t.evaluate("options['error-callback']()")
 t.wait_for_selector('#retry');assert not posts
 t.click('#retry');t.wait_for_selector('#captcha');t.evaluate("options.callback('test-response')")
 t.wait_for_selector('#link');assert posts==['test-response']
 print('widget cancel, error, retry, save passed')
