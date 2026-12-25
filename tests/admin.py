from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in [320,390,1280]:
  page=b.new_page(viewport={'width':width,'height':800})
  page.set_default_timeout(6000)
  calls=[]
  page.on('request',lambda req:calls.append(req.url) if '/api/' in req.url else None)
  page.on('dialog',lambda d:d.accept())
  page.goto('http://127.0.0.1:3189/admin/backups?demo=1')
  page.click('summary')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  page.get_by_text('지금 백업하기').click()
  page.wait_for_selector('.hero progress')
  page.wait_for_selector('.hero progress',state='hidden')
  page.get_by_text('접수함',exact=True).click()
  page.get_by_text('접수함 열기').click()
  page.get_by_text('예시 신고입니다.').wait_for()
  assert not calls
 print('Admin demo isolation and mobile layouts passed')
