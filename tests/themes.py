from playwright.sync_api import sync_playwright,expect
root='http://127.0.0.1:3189/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width,design,opened in [(320,'airmail',True),(390,'moon',True),(1280,'airmail',False),(1280,'moon',True)]:
  t=b.new_page(viewport={'width':width,'height':740},is_mobile=width<500,has_touch=True,reduced_motion='reduce')
  t.set_default_timeout(6000)
  t.route('**/api/letters?config=mailbox',lambda r:r.fulfill(json={'randomMailbox':opened,'design':design}))
  t.goto(root)
  t.wait_for_selector('[data-design='+design+']')
  t.evaluate('document.fonts.ready')
  t.screenshot(path='/tmp/theme'+str(width)+design+'.png',full_page=True)
  assert t.evaluate('document.documentElement.scrollWidth<=innerWidth && document.querySelector("#hero").getBoundingClientRect().bottom<=document.querySelector("#legal").getBoundingClientRect().top')
  assert t.locator('#mailbox').count()==int(opened)
  if opened:
   t.evaluate("localStorage.setItem('xletter:mailbox','a'.repeat(32))")
   item={'key':'a'*64,'status':'pending','paired':False,'created':1234}
   t.route('**/api/letters?action=inbox',lambda r:r.fulfill(json={'items':[item]}))
   t.click('#mailbox')
   t.locator('.waiting').wait_for()
   assert not t.get_by_text('익명 편지 쓰기').is_visible()
   item.update(status='approved',paired=True,letter={'text':'QA random','theme':'cream','font':'pen','ink':'#38261e'})
   t.get_by_text('받은 편지 새로고침',exact=True).click()
   t.get_by_text('받은 편지 열기').wait_for()
   assert not t.get_by_text('QA random').is_visible()
   t.get_by_text('받은 편지 열기').click()
   t.get_by_text('QA random').wait_for()
   t.get_by_text('다음 편지를 위해 한 통 쓰기').click()
   t.get_by_label('랜덤 편지 내용').wait_for()
   t.keyboard.press('Escape');t.keyboard.press('Escape')
  t.click('#hero .red')
  t.wait_for_selector('.ln-bar')
  assert not t.is_checked('#motion input')
  t.click('button[data-mode=text]');t.fill('#sheet textarea','Test')
  expect(t.locator('#draft')).to_have_text('저장됨')
  old=t.locator('#studio').evaluate('s=>s.style.background')
  design='christmas'
  t.reload();t.wait_for_selector('.ln-bar')
  assert t.input_value('#sheet textarea')=='Test' and t.locator('#studio').evaluate('s=>s.style.background')==old
  t.close()
 print('Themes, mailbox, mobile layout and draft preservation passed')
