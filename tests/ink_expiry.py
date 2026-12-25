from playwright.sync_api import sync_playwright,expect
import os
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 t=b.new_page(viewport={'width':320,'height':740},has_touch=True,is_mobile=True,reduced_motion='reduce')
 t.set_default_timeout(7000)
 t.on('pageerror',lambda e:print('error',e))
 root='http://127.0.0.1:'+os.getenv('TEST_PORT','3189')+'/'
 t.goto(root+'#write')
 t.wait_for_selector('.ln-bar')
 def draw(x1,y1,x2,y2):
  t.mouse.move(x1,y1);t.mouse.down();t.mouse.move(x2,y2,steps=14);t.mouse.up()
 def ink():
  expect(t.locator('#draft')).to_have_text('저장됨')
  return t.evaluate("""()=>new Promise(done=>{
   const r=indexedDB.open('xletter')
   r.onsuccess=()=>{const q=r.result.transaction('drafts').objectStore('drafts').get('current')
    q.onsuccess=()=>done(q.result.data.strokes)}
  })""")
 draw(55,350,255,350)
 first=ink()
 assert len(first)==1
 t.tap('[aria-label=지우개]')
 t.tap('[aria-label="영역 지우기"]')
 draw(155,315,155,395)
 split=ink()
 assert len(split)==2
 t.tap('[aria-label=되돌리기]');assert ink()==first
 t.tap('[aria-label=다시하기]');assert ink()==split
 t.tap('[aria-label="획 지우기"]')
 draw(90,315,90,395)
 assert len(ink())==1
 t.tap('[aria-label=되돌리기]');assert ink()==split
 t.reload();t.wait_for_selector('.ln-layer')
 sent=[]
 t.on('request',lambda req:sent.append(req) if req.url==root+'api/letters' and req.method=='POST' else None)
 t.tap('#share')
 assert not sent and t.input_value('#expiry')=='129600'
 notice=t.locator('#retentionNotice')
 assert notice.is_hidden()
 t.select_option('#expiry','525600')
 assert notice.is_hidden()
 t.select_option('#expiry','custom')
 for unit,year in [('1440',365),('60',8760),('1',525600)]:
  t.select_option('#unit',unit)
  t.fill('#amount',str(year+1))
  assert notice.is_visible() and '사전 안내 없이 삭제' in notice.inner_text()
  t.fill('#amount',str(year))
  assert notice.is_hidden()
 t.select_option('#unit','60')
 t.fill('#amount','0');t.tap('#confirmSend');assert not sent
 t.fill('#amount','6');t.tap('#confirmSend')
 t.wait_for_selector('#link')
 assert sent[0].headers['x-letter-minutes']=='360' and sent[0].post_data_json['strokes']==split
 link=t.input_value('#link')
 t.goto(link);t.wait_for_selector('#studio[data-mode=received] .ln-layer')
 t.goto(root+'#write');t.wait_for_selector('.ln-layer')
 t.tap('#share');t.select_option('#expiry','never')
 assert notice.is_visible()
 t.tap('#confirmSend');t.wait_for_selector('#link')
 assert notice.is_visible()
 assert sent[-1].headers['x-letter-minutes']=='never' and '자동 만료' in t.inner_text('#status')
 t.tap('#saveOwner button');t.get_by_text('내 보관함에 저장했어요',exact=True).wait_for()
 t.tap('#sharing .close');t.tap('#vault')
 t.get_by_text('자동 만료 없음',exact=True).wait_for()
 print('Both erasers, undo/redo, reload, send, custom duration, unlimited, vault OK')
