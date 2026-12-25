from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(viewport={'width':360,'height':760},is_mobile=True,has_touch=True,reduced_motion='reduce')
 t.set_default_timeout(8000)
 root='http://127.0.0.1:3189/'
 calls=[]
 t.on('request',lambda req:calls.append(req) if '/api/' in req.url else None)
 t.goto(root+'#write')
 t.tap('[data-mode=text]');t.fill('textarea','private message')
 t.tap('[data-mode=pen]');t.mouse.move(120,330);t.mouse.down();t.mouse.move(175,390,steps=6);t.mouse.up()
 t.tap('#next');t.wait_for_selector('#letterDate')
 t.tap('#share');t.check('#secure');t.tap('#confirmSend');t.wait_for_selector('#link')
 link=t.input_value('#link');key=link.split('/')[-1]
 assert len(key)==22
 t.goto(link);t.wait_for_selector('#studio[data-mode=received] .ln-layer')
 assert t.input_value('textarea')=='private message'
 assert t.is_visible('#letterDate')
 t.tap('#menuToggle');t.tap('#report')
 t.fill('.postOffice textarea','review')
 for cb in t.locator('.postOffice input[type=checkbox]').all():cb.check()
 t.tap('.postOffice form button.red');t.get_by_label('문의 확인 링크').wait_for()
 for req in calls:
  payload=str(req.headers)+str(req.post_data)+req.url
  assert key not in payload and 'private message' not in payload
 print('Encrypted reading, attachment and report passed')
