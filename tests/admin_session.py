from playwright.sync_api import sync_playwright,expect
import time
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page(viewport={'width':360,'height':800})
 page.set_default_timeout(10000)
 page.on('dialog',lambda dialog:dialog.accept())
 state={'settings':dict(primary='A',maintenance=False,mirror=False,mode='mixed',automatic=False,hour=2,minute=0,period='daily',weekday=1,days=0,autoTrash=False,subscription=''),
        'expires':int(time.time()*1000)+60000,'archives':[],'audit':[],'job':dict(type='snapshot',time=12345,progress=0,attempt=0)}
 actions=[]
 def mock(route):
  req=route.request
  if req.method=='GET':
   assert req.url.endswith('/api/admin?action=status')
   if not actions:return route.fulfill(status=403,json={'error':'OTP'})
   return route.fulfill(json=state)
  assert req.headers.get('x-admin')=='1'
  body=req.post_data_json
  action=body['action']
  actions.append(action)
  if action=='cancelJob':
   assert body['time']==12345
   state['job']=None
  if action=='design':state['design']=body['design']
  if action=='mailbox':state['randomMailbox']=body['enabled']
  if action=='snapshot':
   return route.fulfill(json={'ok':True,'result':{'ok':True,'count':3}})
  if action=='inbox':
   return route.fulfill(json={'items':[{'id':'a'*64,'kind':'report','message':'QA REPORT','reply':'','time':123}], 'count':1,'total':1})
  if action=='review':return route.fulfill(status=401,json={'error':'LOGIN'})
  route.fulfill(json={'ok':True})
 page.route('**/api/admin*',mock)
 page.goto('http://127.0.0.1:3189/admin')
 page.fill('input[name=code]','123456')
 page.get_by_role('button',name='확인',exact=True).click()
 page.get_by_text('대기 취소',exact=True).click()
 expect(page.locator('.hero progress')).to_have_count(0)
 page.get_by_text('지금 백업하기',exact=True).click()
 page.get_by_text('지금 백업하기 완료 · 3건').wait_for()
 assert not page.get_by_text('자동 백업',exact=True).count()
 page.get_by_text('디자인',exact=True).click()
 page.get_by_role('button',name='항공우편').click()
 page.get_by_role('button',name='디자인 적용').click()
 page.get_by_text('현재 디자인 · 항공우편').wait_for()
 page.get_by_text('접수함',exact=True).click()
 switch=page.get_by_role('switch',name='랜덤 우체통')
 expect(switch).to_have_attribute('aria-checked','false')
 for value in ['true','false']:
  switch.click()
  expect(switch).to_have_attribute('aria-checked',value)
 page.get_by_text('접수함 열기').click()
 page.get_by_text('QA REPORT').wait_for()
 page.fill('textarea','test')
 page.get_by_text('답변 저장').click()
 page.get_by_text('Google 로그인').wait_for()
 expect(page.get_by_text('QA REPORT')).to_have_count(0)
 assert actions==['otp','cancelJob','snapshot','design','mailbox','mailbox','inbox','review']
 print('Session expiry clears private data and pending cancellation is bound to its job')
