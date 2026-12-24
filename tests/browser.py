from consent import approve
from playwright.sync_api import sync_playwright
import sys
live=len(sys.argv)>1
url=sys.argv[1] if live else 'http://127.0.0.1:3189/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width,height in [(390,844),(1440,900)]:
  t=b.new_page(viewport={'width':width,'height':height},reduced_motion='reduce')
  t.set_default_timeout(8000)
  t.on('pageerror',lambda e:print(e))
  t.goto(url+'#write')
  t.wait_for_selector('.ln-bar')
  def mode(m):t.click('button[data-mode='+m+']')
  def pos():return t.locator('#sheet').bounding_box()
  t.click('[aria-label=확대]');mode('move')
  t.mouse.move(width/2,400);t.mouse.down();t.mouse.move(width/2+20,433,steps=6);t.mouse.up()
  before=pos()
  for m in ['pen','text','move','design']:
   mode(m);assert pos()==before,(m,before,pos())
  t.click('button[data-tab=bg]');t.set_input_files('#upload','web/night.png');t.wait_for_selector('#photoLayer')
  assert pos()==before
  mode('text');t.fill('textarea','안녕, 겨울!');mode('pen')
  t.mouse.move(width/2,360);t.mouse.down();t.mouse.move(width/2+55,410,steps=12);t.mouse.up()
  t.wait_for_selector('.ln-layer');t.click('#next');t.click('#next');assert pos()==before,(before,pos())
  t.click('#next')
  if not live:
   t.click('#share');approve(t);t.wait_for_timeout(600);print(t.inner_text('#status'))
   t.wait_for_selector('#link');link=t.input_value('#link')
   r=b.new_page(viewport={'width':420,'height':820},reduced_motion='reduce')
   r.on('pageerror',lambda e:print(e))
   r.goto(link);r.wait_for_selector('.ln-layer',timeout=4000)
   assert r.input_value('textarea')=='안녕, 겨울!' and r.is_visible('#photoLayer') and r.is_hidden('#share')
   r.close()
  print(width,'ok')
