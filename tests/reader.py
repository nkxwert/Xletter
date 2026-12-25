from playwright.sync_api import sync_playwright
root='http://127.0.0.1:3189/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(viewport={'width':360,'height':760},is_mobile=True,has_touch=True,reduced_motion='reduce')
 t.set_default_timeout(10000)
 t.on('pageerror',lambda e:print('error',e))
 t.goto(root+'#write')
 t.tap('button[data-mode=text]')
 t.fill('textarea','To. 소중한 친구에게\n\n메리 크리스마스!\n올해도 고마웠어.\n따뜻한 겨울 보내!')
 t.tap('button[data-mode=pen]')
 t.mouse.move(100,410);t.mouse.down();t.mouse.move(225,460,steps=16);t.mouse.up()
 t.tap('#share');t.tap('#confirmSend');t.wait_for_selector('#link')
 link=t.input_value('#link')
 t.goto(link);t.wait_for_selector('.ln-layer')
 assert t.is_hidden('nav')
 t.tap('#menuToggle')
 t.screenshot(path='/tmp/menu-x.png')
 t.tap('#report');t.wait_for_selector('.postOffice');t.tap('.postOffice .close')
 t.tap('[aria-label=확대]');t.tap('#menuToggle')
 assert t.is_visible('#letterDate')
 t.tap('#savePng')
 with t.expect_download() as d:t.tap('#withBackground')
 from PIL import Image
 assert Image.open(d.value.path()).size==(1588,2068)
 t.tap('#menuToggle');t.tap('#savePng')
 with t.expect_download() as d:t.tap('#onlyPaper')
 assert Image.open(d.value.path()).size==(1280,1760)
 d.value.save_as('/tmp/xletter-output.png')
 assert d.value.suggested_filename=='Xletter.png'
 t.tap('#menuToggle');t.tap('#goHome');t.wait_for_selector('#hero')
 t.emulate_media(reduced_motion='no-preference')
 t.goto(root+'#l/invalid')
 t.wait_for_selector('#loading.failed')
 assert t.inner_text('#loading strong')=='편지를 찾지 못했어요.'
 assert t.inner_text('#loading small')=='받은 링크를 확인해 주세요.'
 assert t.locator('.mail').evaluate('el=>getComputedStyle(el).animationName')=='none'
 t.screenshot(path='/tmp/err-x.png')
 print('Reader menu, report, PNG, home and static error OK')
