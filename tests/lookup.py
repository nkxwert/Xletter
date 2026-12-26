from playwright.sync_api import sync_playwright,expect
root='http://127.0.0.1:3189/'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for width,secure in [(320,True),(390,False),(1280,False)]:
  page=b.new_page(viewport={'width':width,'height':780},is_mobile=width<500,has_touch=True,timezone_id='America/New_York',reduced_motion='reduce')
  page.set_default_timeout(9000)
  requests=[]
  page.on('request',lambda req:requests.append(req) if 'action=expiry' in req.url else None)
  page.goto(root+'#write')
  page.click('[data-mode=text]');page.fill('textarea','QA content')
  page.click('#share')
  if secure:page.check('#secure')
  if width==1280:page.select_option('#expiry','never')
  page.click('#confirmSend')
  page.wait_for_selector('#link')
  link=page.input_value('#link')
  page.click('#sharing .close')
  page.click('#checkExpiry')
  field=page.get_by_label('편지 읽기 링크',exact=True)
  submit=page.locator('.expiryLookup button.red')
  status=page.locator('.expiryResult')
  for bad in ['https://example.org/#l/'+'a'*32,root+'#manage/'+'a'*32+'/'+ 'b'*32,root+'?id=x#l/'+'a'*32]:
   field.fill(bad);submit.click()
   expect(status).to_contain_text('붙여 넣어')
  assert not requests
  field.fill(link)
  with page.expect_response('**/api/letters?action=expiry') as r:submit.click()
  result=r.value.json()
  assert set(result)<=set(['state','expires','now'])
  assert len(requests)==1
  assert 'QA content' not in r.value.text()
  if secure:assert link.split('/')[-1] not in str(requests[0].headers)
  assert len(requests[0].headers['x-letter-id'])==32
  expect(status).to_contain_text('무제한' if width==1280 else '한국 시간')
  assert field.input_value()==''
  assert page.url==root
  assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
  if width==390:page.screenshot(path='/tmp/expiry-mobile.png')
  page.click('.expiryLookup .close')
  if width==390:page.screenshot(path='/tmp/expiry-home.png')
  page.click('#checkExpiry')
  assert field.input_value()=='' and status.inner_text()==''
  if width==390:
   page.route('**/api/letters?action=expiry',lambda route:route.fulfill(json={'state':'active','now':1735142399500,'expires':1735142400000}))
   field.fill(link);field.press('Enter')
   expect(status).to_contain_text('1분 미만')
   expect(status).to_contain_text('2024년 12월 26일')
   expect(status).to_contain_text('이미 만료')
   assert len(requests)==2
  page.close()
 print('Mobile and desktop expiry lookup, invalid URLs, encrypted links and unlimited passed')
