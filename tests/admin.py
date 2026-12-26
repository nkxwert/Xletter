from playwright.sync_api import sync_playwright,expect
import time
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width in [320,390,1280]:
  page=b.new_page(viewport={'width':width,'height':800})
  page.set_default_timeout(6000)
  state={'settings':dict(primary='A',maintenance=False,mirror=False,mode='mixed',automatic=False,hour=2,minute=0,period='daily',weekday=1,days=0,autoTrash=False,subscription=''),
         'expires':int(time.time()*1000)+60000,'archives':[dict(id='a'*36,locations=['A'],time=12345,counts={'Xletter':1},size=400)],'audit':[]}
  calls=[]
  def status(route):
   calls.append(route.request.method)
   if len(calls)==1:return route.fulfill(status=401,json={'error':'LOGIN'})
   route.fulfill(json=state)
  page.route('**/api/admin?action=status',status)
  page.goto('http://127.0.0.1:3189/admin/backups?demo=1')
  page.get_by_role('link',name='Google 로그인').wait_for()
  assert '?' not in page.url and '둘러보기' not in page.inner_text('body')
  assert not page.locator('nav').count()
  if width==390:page.screenshot(path='/tmp/x-auth.png')
  page.reload()
  page.get_by_text('지금 백업하기').wait_for()
  if width==390:page.screenshot(path='/tmp/x-home.png')
  page.get_by_text('저장 및 운영 설정').click()
  page.get_by_text('저장소 및 연결 상태').click()
  page.locator('details.entry summary').click()
  page.get_by_text('복구 연습').wait_for()
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert calls==['GET','GET']
  page.close()
 print('Former demo URL requires authentication, mobile and desktop layouts passed')
