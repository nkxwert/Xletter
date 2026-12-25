"""Local test server only. Check real hash navigation and short landscape screens."""
from playwright.sync_api import sync_playwright

root='http://127.0.0.1:3189/'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    t=b.new_page(viewport={'width':320,'height':640},has_touch=True,is_mobile=True,reduced_motion='reduce')
    t.set_default_timeout(5000)
    t.goto(root)
    t.tap('#hero .red')
    assert t.url==root+'#write'
    t.tap('#share')
    assert t.is_visible('#warning') and t.is_hidden('#sharing')
    t.tap('button[data-mode=text]')
    t.fill('textarea','안녕, 겨울')
    t.tap('#back')
    assert t.url==root
    t.tap('#example')
    t.wait_for_selector('#demo')
    t.tap('#menuToggle');t.tap('#writeNew')
    assert t.input_value('textarea')=='안녕, 겨울'
    t.tap('#share');t.tap('#confirmSend')
    t.wait_for_selector('#link')
    link=t.input_value('#link')
    t.tap('#sharing .close')
    t.goto(link)
    t.wait_for_selector('#studio[data-mode=received]')
    assert t.input_value('textarea')=='안녕, 겨울' and t.is_hidden('#share')
    t.goto(root+'#l/invalid')
    t.wait_for_selector('#loading .dots[hidden]',state='attached')
    assert t.is_visible('#loading') and not t.input_value('textarea')
    t.tap('#cancel')
    t.wait_for_selector('#hero')
    t.tap('#hero .red')
    t.tap('button[data-mode=design]')
    t.tap('button[data-tab=bg]')
    t.set_input_files('#upload','web/night.png')
    t.wait_for_selector('#adjust')
    for width,height in [(568,320),(640,320),(812,375),(932,430)]:
        t.set_viewport_size({'width':width,'height':height})
        t.wait_for_timeout(150)
        settings=t.locator('#settings').bounding_box()
        clear=t.locator('#clearLetter').bounding_box()
        assert clear['x']+clear['width']<=width
        assert t.locator('#sheet').bounding_box()['x']>settings['x']+settings['width']
        t.tap('button[data-mode=pen]')
        paper=t.locator('#sheet').bounding_box()
        t.tap('button[data-mode=design]')
        assert t.locator('#sheet').bounding_box()==paper,(paper,t.locator('#sheet').bounding_box())
        assert paper['x']+paper['width']<=width
        print(width,height,'ok')
