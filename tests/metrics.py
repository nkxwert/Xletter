from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

home='https://xletter.kro.kr/'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    t=b.new_page(viewport={'width':320,'height':760},reduced_motion='reduce',is_mobile=True,has_touch=True)
    t.set_default_timeout(5000)
    def fixture(route):
        path=urlparse(route.request.url).path
        if path.startswith('/_vercel/'):
            return route.fulfill(body='',content_type='application/javascript')
        file=Path('web')/(path.lstrip('/') or 'index.html')
        if file.is_file():return route.fulfill(path=file)
        route.abort()
    t.route('**/*',fixture)
    t.goto(home)
    scripts=t.locator('script[src^="/_vercel/"]')
    assert scripts.count()==0
    assert not t.locator('#preferences').count()
    t.click('#legal button:nth-child(3)')
    t.get_by_label('Vercel 방문·성능 분석').check()
    t.get_by_text('선택 저장',exact=True).click()
    assert scripts.count()==2
    assert t.evaluate("""()=>{
      const f=window.vaq[0][1],g=window.siq[0][1],url=location.href
      return f({url,type:'pageview'}).url===url && g({url,type:'vital'}).route==='/' &&
       !f({url:url+'#l/private',type:'pageview'}) && !g({url:url+'?key=private',type:'vital'})
    }""")
    t.click('#hero .red')
    assert t.evaluate("!window.vaq[0][1]({url:location.origin+'/',type:'pageview'})")
    for path in ['#write','#l/'+'a'*32,'#manage/a/b','#ticket/a','?key=test']:
        t.goto("about:blank")
        t.goto(home+path)
        assert scripts.count()==0
    t.goto(home)
    t.reload()
    assert scripts.count()==2
    t.click('#legal button:nth-child(3)')
    t.locator('dialog[open]').get_by_text('필수만',exact=True).click()
    t.reload()
    assert scripts.count()==0
    print('Opt-in, URL filter, private entries, revocation passed')
    legacy='https://xletter-irl.vercel.app/'
    letter={}
    def letters(route):
        req=route.request
        if req.url.endswith('config=turnstile'):
            return route.fulfill(json={'enabled':False})
        if req.method=='POST':
            letter.update(req.post_data_json)
            return route.fulfill(json={'id':'b'*32,'manage':'c'*32})
        return route.fulfill(json=letter)
    t.route('**/api/letters*',letters)
    t.goto(legacy)
    assert scripts.count()==0
    t.click('#legal button:nth-child(3)')
    t.get_by_label('Vercel 방문·성능 분석').check()
    t.get_by_text('선택 저장',exact=True).click()
    assert scripts.count()==2
    t.click('#hero .red')
    t.click('button[data-mode=text]')
    t.fill('textarea','도메인 테스트')
    t.click('#share');t.click('#confirmSend')
    t.wait_for_selector('#link')
    assert t.input_value('#link')==home+'#l/'+'b'*32
    assert t.input_value('#owner input')==home+'#manage/'+'b'*32+'/'+'c'*32
    for origin in [home,legacy]:
        t.goto('about:blank')
        t.goto(origin+'#l/'+'b'*32)
        t.wait_for_selector('#studio[data-mode=received]')
        assert t.input_value('textarea')=='도메인 테스트' and scripts.count()==0
    print('Both domains read the letter, new links use the primary domain')
