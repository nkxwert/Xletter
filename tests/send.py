from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(has_touch=True,is_mobile=True,reduced_motion='reduce')
 t.set_default_timeout(6500)
 t.add_init_script("Object.defineProperty(navigator,'share',{value:async data=>window.sent=data.url})")
 t.goto((sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:3189/')+'#write')
 t.wait_for_selector('#share')
 for width in [320,360,390,430,768,821,1280]:
  t.set_viewport_size({'width':width,'height':820})
  for mode in ['design','pen','move','text']:
   t.tap('button[data-mode='+mode+']')
   assert t.evaluate("""Array.from(document.querySelectorAll('nav button:not([hidden])')).every(b=>{
    const r=b.getBoundingClientRect()
    return r.left>=0 && r.right<=innerWidth && b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
   })"""),(width,mode)
  print(width,'ok')
 t.set_viewport_size({'width':360,'height':760})
 t.fill('textarea','메리 크리스마스!')
 t.screenshot(path='/workspace/send-mobile.jpg',quality=90)
 if len(sys.argv)==1:
  t.tap('#share');t.tap('#confirmSend');t.wait_for_selector('#nativeShare');t.tap('#nativeShare')
  assert t.evaluate('window.sent')==t.input_value('#link')
  t.tap('#sharing .close');t.wait_for_selector('#hero')
  assert t.url.endswith('/') and t.is_hidden('#studio')
  t.tap('#hero .red')
 t.tap('#next');t.wait_for_selector('#share')
 assert t.inner_text('#share')=='보내기'
