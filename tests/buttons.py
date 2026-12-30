from playwright.sync_api import sync_playwright,expect
root='http://127.0.0.1:3189/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in (360,1280):
  page=b.new_page(viewport={'width':width,'height':790},is_mobile=width<500,has_touch=True)
  page.set_default_timeout(8000)
  page.goto(root)
  page.wait_for_selector('#hero .red')
  def transparent():
   missed=page.evaluate("""()=>[...document.querySelectorAll('html,body,body *')].filter(el=>
    ['', '::before', '::after'].some(part=>getComputedStyle(el,part||null).webkitTapHighlightColor!=='rgba(0, 0, 0, 0)')
   ).map(el=>el.localName+'#'+el.id)""")
   assert not missed,missed[:15]
  transparent()
  page.keyboard.press('Tab')
  assert page.evaluate("document.activeElement.matches(':focus-visible') && getComputedStyle(document.activeElement).outlineStyle!=='none'")
  if page.locator('#mailbox').count():
   page.tap('#mailbox')
   page.wait_for_selector('.letterSeal')
   transparent()
   page.tap('.postOffice .close')
  primary=page.locator('#hero .red')
  assert primary.evaluate("el=>getComputedStyle(el).backgroundColor")=='rgb(216, 38, 46)'
  primary.hover()
  page.wait_for_timeout(250)
  before=primary.bounding_box()
  page.mouse.down()
  page.wait_for_timeout(160)
  pressed=primary.bounding_box()
  assert abs(pressed['y']-before['y']-5)<.1 and pressed['width']==before['width']
  assert primary.evaluate("el=>getComputedStyle(el).scale==='none'&&getComputedStyle(el).boxShadow.includes('0px 1px')")
  page.mouse.up()
  page.wait_for_selector('#share')

  page.tap('#zoom [aria-label="확대"]')
  sheet=page.locator('#sheet')
  transform=sheet.evaluate('s=>s.style.transform')
  for mode in ['move','text','pen','design','pen']:
   page.tap('button[data-mode='+mode+']')
   transparent()
   assert transform==sheet.evaluate('s=>s.style.transform')
  btn=page.locator('button[data-mode=pen]')
  check="""b=>{b.click();b.click();return b.getAnimations().filter(a=>a.effect.getTiming().duration===240).length}"""
  transparent()
  assert btn.evaluate(check)==1
  page.wait_for_timeout(400)
  page.emulate_media(reduced_motion='reduce')
  assert btn.evaluate(check)==0
  page.click('button[data-mode=text]')
  page.fill('#sheet textarea','편지 내용')
  assert page.locator('#sheet textarea').evaluate("el=>{el.select();return el.selectionEnd-el.selectionStart===el.value.length}")
  page.emulate_media(reduced_motion='no-preference')
  share=page.locator('#share')
  assert share.evaluate('''b=>{
    const s=getComputedStyle(b), d=document.querySelector('#sharing')
    window.openCount=0
    const show=d.showModal.bind(d)
    d.showModal=()=>{openCount++;show()}
    b.click();b.click()
    return !d.open && s.backgroundColor==='rgb(169, 44, 50)' && s.boxShadow==='none' &&
      b.getAnimations().filter(a=>a.effect.getTiming().duration===240).length===1
  }''')
  page.wait_for_selector('#sharing[open]')
  assert page.evaluate('openCount===1')
  page.click('#sharing .close')
  page.emulate_media(reduced_motion='reduce')
  assert share.evaluate("b=>{b.click();return document.querySelector('#sharing').open}")
  page.route('**/api/admin*',lambda r:r.fulfill(status=401,json={'error':'LOGIN'}))
  page.goto(root+'admin')
  page.wait_for_selector('a.login')
  transparent()
  page.goto(root+'kakao.html')
  transparent()
  page.close()
 print('Button feedback, repeated taps, reduced motion and sheet zoom passed')
