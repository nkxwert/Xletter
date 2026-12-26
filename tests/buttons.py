from playwright.sync_api import sync_playwright,expect
root='http://127.0.0.1:3189/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in (360,1280):
  page=b.new_page(viewport={'width':width,'height':790},is_mobile=width<500,has_touch=True)
  page.set_default_timeout(8000)
  page.goto(root)
  page.tap('#hero .red')
  page.tap('#zoom [aria-label="확대"]')
  sheet=page.locator('#sheet')
  transform=sheet.evaluate('s=>s.style.transform')
  for mode in ['move','text','pen','design','pen']:
   page.tap('button[data-mode='+mode+']')
   assert transform==sheet.evaluate('s=>s.style.transform')
  btn=page.locator('button[data-mode=pen]')
  check="""b=>{b.click();b.click();return b.getAnimations().filter(a=>a.effect.getTiming().duration===240).length}"""
  assert btn.evaluate(check)==1
  page.wait_for_timeout(400)
  page.emulate_media(reduced_motion='reduce')
  assert btn.evaluate(check)==0
  page.close()
 print('Button feedback, repeated taps, reduced motion and sheet zoom passed')
