from playwright.sync_api import sync_playwright,expect
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(viewport={'width':360,'height':750},is_mobile=True,has_touch=True)
 t.set_default_timeout(7000)
 pending=[]
 t.route('**/api/letters?config=mailbox',lambda route:pending.append(route))
 for theme in ['moon','airmail','christmas',None]:
  t.goto('http://127.0.0.1:3189/')
  t.wait_for_selector('#boot')
  t.wait_for_timeout(500)
  assert not t.is_visible('#hero') and not t.is_visible('#snow')
  assert t.evaluate("getComputedStyle(document.querySelector('#scene'),'::before').display==='none'")
  route=pending.pop()
  if not theme:route.abort()
  else:route.fulfill(json={'design':theme,'randomMailbox':True})
  t.wait_for_selector('#hero')
  assert not t.is_visible('#boot')
  if not theme:
   assert not t.is_visible('#mailbox')
   continue
  assert t.get_attribute('#scene','data-design')==(None if theme=='christmas' else theme)
  t.tap('#mailbox')
  if theme=='moon':
   t.wait_for_timeout(550)
   t.screenshot(path='/tmp/welcome.png')
   t.get_by_text('첫 편지 열기',exact=True).tap()
   message=t.locator('.welcomeLetter .randomBody').inner_text()
   assert len(message)>40
  else:
   t.get_by_text('첫 편지 다시 읽기',exact=True).tap()
   expect(t.locator('.welcomeLetter .randomBody')).to_have_text(message)
  t.tap('.postOffice .close')
  t.tap('#vault')
  t.get_by_text('랜덤 편지 보관함').tap()
  t.get_by_text('첫 편지 다시 읽기').wait_for()
 print('Slow settings, fallback, all themes, welcome and vault OK')
