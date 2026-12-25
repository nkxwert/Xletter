from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(viewport={'width':360,'height':760},is_mobile=True,has_touch=True)
 t.set_default_timeout(10000)
 t.goto('http://127.0.0.1:3189/#write')
 t.click('button[data-mode=text]')
 t.fill('textarea','메리 크리스마스!\n\n올겨울도 따뜻하게 보내.')
 t.click('#share');t.click('#confirmSend')
 t.wait_for_selector('#link')
 link=t.input_value('#link')
 t.click('#sharing .close')
 t.wait_for_selector('#hero')
 assert t.url.endswith('/')
 r=b.new_page(viewport={'width':360,'height':760},is_mobile=True,has_touch=True)
 r.goto(link)
 r.wait_for_selector('#opening')
 for ms in [310,1250,1480,1820,2180]:
  r.evaluate("""ms=>document.getAnimations().filter(a=>a.effect.getTiming().duration===2200).forEach(a=>{a.pause();a.currentTime=ms})""",ms)
  r.screenshot(path='/tmp/open%d.png'%ms)
  if ms==1480:
   paper=r.locator('#sheet').bounding_box()
   front=r.locator('.envelope.front').bounding_box()
   assert paper['y']+paper['height']<front['y']
 r.evaluate("document.getAnimations().forEach(a=>a.play())")
 r.wait_for_selector('#opening',state='hidden')
 assert '크리스마스' in r.input_value('textarea')
 assert r.locator('#sheet').bounding_box()['width']>paper['width']
 r.click('button[aria-label="확대"]')
 r.reload();r.click('#opening')
 assert r.is_hidden('#opening') and r.is_visible('#zoom')
 print('Sent, returned home, opened, expanded, skipped')
