import json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    t=b.new_page(viewport={'width':360,'height':760},reduced_motion='reduce',is_mobile=True,has_touch=True)
    t.on('pageerror',lambda e:print('Page error',e))
    t.set_default_timeout(5000)
    root='http://127.0.0.1:3189/'
    t.goto(root)
    t.screenshot(path='/workspace/scratch/newhome.jpg')
    if json.load(open('features.json'))['randomMailbox']:
        t.tap('#mailbox')
        t.get_by_text('익명 편지 쓰기',exact=True).tap()
        t.fill('textarea[aria-label="랜덤 편지 내용"]','오늘도 정말 수고 많았어. 올해의 마지막 날까지 좋은 일만 가득하고 늘 건강하길 바라!')
        for el in t.locator('.postOffice input[type=checkbox]').all():el.check()
        t.tap('.postOffice form button.red')
        t.get_by_text('운영자 검토 중').wait_for()
        t.tap('.postOffice .close')
    else:
        assert t.locator('#mailbox').count()==0
    t.get_by_text('신고·문의',exact=True).first.tap()
    field=t.get_by_label('관련 편지 링크')
    assert field.is_hidden()
    t.get_by_label('분류').select_option('removal')
    assert t.locator('.discordInvite').is_hidden()
    field.fill('example')
    t.get_by_label('분류').select_option('help')
    assert field.is_hidden() and field.input_value()==''
    invite=t.locator('.discordInvite')
    assert invite.is_visible() and invite.get_attribute('href')=='https://discord.gg/vKwygA7H8f'
    assert 'noreferrer' in invite.get_attribute('rel')
    t.tap('.postOffice summary')
    t.fill('.postOffice textarea','문의 테스트')
    for el in t.locator('.postOffice input[type=checkbox]').all():el.check()
    pending=[]
    t.route('**/api/letters?action=contact',lambda route:pending.append(route))
    t.tap('.postOffice form button.red')
    t.get_by_text('문의 접수 중…',exact=True).wait_for()
    assert t.is_hidden('.postOffice form') and len(pending)==1
    pending.pop().fulfill(status=503,json={'error':'SETUP'})
    t.get_by_text('다시 접수하기',exact=True).wait_for()
    assert t.input_value('.postOffice textarea')=='문의 테스트'
    t.unroute('**/api/letters?action=contact')
    t.tap('.postOffice form button.red')
    t.get_by_label('문의 확인 링크').wait_for()
    t.tap('.postOffice .close')
    t.tap('#hero .red')
    t.tap('button[data-mode=text]');t.fill('textarea','겨울')
    assert t.is_hidden('#sendNotice') and not t.locator('#accept').count()
    t.tap('#share');t.wait_for_selector('#link')
    owner=t.input_value('#owner input')
    reader=t.input_value('#link')
    assert owner!=reader
    t.goto(owner)
    t.on('dialog',lambda d:d.accept())
    t.get_by_text('삭제 예약',exact=True).tap()
    t.get_by_text('삭제 예약 취소',exact=True).tap()
    t.get_by_text('삭제 예약',exact=True).tap()
    t.get_by_text('삭제 예약 취소',exact=True).wait_for()
    t.goto(reader)
    t.get_by_text('편지를 찾지 못했어요.',exact=False).wait_for()
    print('community, direct send and owner deletion OK')
