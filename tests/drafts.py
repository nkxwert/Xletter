from playwright.sync_api import sync_playwright,expect
import sys
url=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:3189/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 ctx=b.new_context(viewport={'width':360,'height':740},is_mobile=True,has_touch=True,reduced_motion='reduce')
 requests=[]
 ctx.on('request',lambda r:requests.append((r.method,r.url,r.post_data)) if '/api/' in r.url else None)
 ctx.set_default_timeout(6000)
 t=ctx.new_page()
 t.on('pageerror',lambda e:print('Page error',e))
 t.on('console',lambda e:print(e.text[:180]) if e.type=='error' else None)
 def mode(name):t.tap('button[data-mode='+name+']')
 def saved():expect(t.locator('#draft')).to_have_text('저장됨')
 t.goto(url)
 t.tap('#hero .red');mode('design')
 t.tap('#design button:nth-child(2)');t.tap('button[data-tab=size]');t.select_option('#format','148,210')
 t.tap('button[data-tab=bg]');t.set_input_files('#upload','web/night.png');t.wait_for_selector('#photoLayer')
 mode('text');t.select_option('#type select:first-child','pen')
 t.fill('textarea','임시 편지 QA')
 mode('pen');t.mouse.move(120,330);t.mouse.down();t.mouse.move(195,380,steps=7);t.mouse.up()
 t.wait_for_selector('.ln-layer');saved()
 t.reload();t.wait_for_selector('.ln-layer')
 assert t.input_value('textarea')=='임시 편지 QA'
 assert t.is_visible('#photoLayer') and t.input_value('#format')=='148,210'
 assert t.input_value('#type select:first-child')=='pen'
 assert t.locator('#design button:nth-child(2)').get_attribute('class')=='chosen'
 other=ctx.new_page();other.goto(url+'#write');other.wait_for_selector('.ln-layer')
 mode('text');t.fill('textarea','새 내용');saved()
 other.click('button[data-mode=text]');other.fill('textarea','동시 변경')
 expect(other.locator('#draft')).to_have_text('저장 실패')
 other.close()
 t.reload();t.wait_for_selector('.ln-layer')
 assert t.input_value('textarea')=='새 내용'
 t.tap('#draft');t.on('dialog',lambda d:d.accept());t.tap('#discardDraft')
 t.wait_for_selector('.ln-bar');assert not t.input_value('textarea') and not t.is_visible('#draftDialog')
 mode('text');t.fill('textarea','만료 검사');saved()
 t.add_init_script('Date.now = () => new Date().getTime()+8*86400000')
 t.reload();t.wait_for_selector('.ln-bar')
 assert t.is_hidden('#draftDialog') and not t.input_value('textarea')
 assert requests and all(r==('GET',url+'api/letters?config=mailbox',None) for r in requests),requests
 print('Local-only draft, restore, conflict and deletion OK')
