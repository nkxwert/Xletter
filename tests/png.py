from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for w in (360,1280):
  for shape in ('portrait','landscape','square'):
   t=b.new_page(viewport={'width':w,'height':820},reduced_motion='reduce')
   t.set_default_timeout(10000)
   t.goto('http://127.0.0.1:3189/#write')
   t.click('button[data-mode=design]');t.click('#tabs [data-tab=size]')
   if shape=='square':t.select_option('#format','150,150')
   if shape=='landscape':t.click('#rotate')
   t.click('#tabs [data-tab=bg]')
   if shape=='square':
    t.set_input_files('#upload','web/night.png');t.wait_for_selector('#photoLayer')
   if shape=='landscape':
    t.eval_on_selector('#solid',"""e=>{e.value='#427657';e.dispatchEvent(new Event('input',{bubbles:true}))}""")
   t.click('button[data-mode=text]');t.fill('textarea','겨울')
   t.click('#share');t.click('#confirmSend');t.wait_for_selector('#link')
   t.goto(t.input_value('#link'));t.wait_for_selector('#letterDate')
   t.click('[aria-label=확대]');t.click('#menuToggle');t.click('#savePng')
   with t.expect_download() as d:t.click('#withBackground')
   img=Image.open(d.value.path())
   assert img.size=={'portrait':(1588,2068),'landscape':(2068,1588),'square':(1488,1488)}[shape]
   if shape=='landscape':assert sum(abs(a-b) for a,b in zip(img.getpixel((2,2)),[66,118,87]))<10
   t.close()
 print('PNG photo, solid and default backgrounds on mobile and desktop passed')
