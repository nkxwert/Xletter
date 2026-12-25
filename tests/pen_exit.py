"""Don't wait for the saved label before leaving the page."""
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    ctx=browser.new_context(viewport={'width':360,'height':740},is_mobile=True,has_touch=True,reduced_motion='reduce')
    root='http://127.0.0.1:'+os.getenv('TEST_PORT','3189')+'/#write'
    t=ctx.new_page()
    t.set_default_timeout(6000)
    t.goto(root)
    t.wait_for_selector('.ln-bar')
    def draw(n):
        t.evaluate("""n=>{
          const el=document.querySelector('#sheet')
          for(let j=0;j<n;j++)for(let i=0;i<10;i++){
            el.dispatchEvent(new PointerEvent(i===0?'pointerdown':i===9?'pointerup':'pointermove',
              {pointerId:1,bubbles:true,pointerType:'pen',clientX:110+i*10,clientY:300+j*12}))
          }
        }""",n)
    def check(n):
        t.wait_for_selector('.ln-layer')
        count=t.evaluate("""()=>new Promise(done=>{
          const r=indexedDB.open('xletter')
          r.onsuccess=()=>{const q=r.result.transaction('drafts').objectStore('drafts').get('current')
            q.onsuccess=()=>done(q.result.data.strokes.length)}
        })""")
        assert count==n,(count,n)
        assert not t.evaluate("Object.keys(localStorage).some(k=>k.startsWith('xletter:pending:'))")
    draw(1)
    t.reload()
    check(1)
    draw(2)
    t.wait_for_timeout(40)
    t.reload()
    check(3)
    draw(8)
    t.goto('about:blank')
    t.goto(root)
    check(11)
    t.tap('[aria-label=지우개]')
    t.tap('[aria-label="영역 지우기"]')
    for i in range(2):
        if i:t.tap('[aria-label=확대]')
        t.mouse.move(145+i,380)
        ring=t.locator('#eraserRing')
        ring.wait_for(state='visible')
        box=ring.bounding_box()
        scale=t.locator('#sheet').bounding_box()['width']/640
        assert abs(box['width']-20*scale)<.2 and abs(box['height']-20*scale)<.2
        assert abs(box['x']+box['width']/2-145-i)<.2
        assert abs(box['y']+box['height']/2-380)<.2
    t.tap('[aria-label="획 지우기"]')
    t.mouse.move(155,380)
    assert t.is_hidden('#eraserRing')
    print('Immediate exit, 40 ms reload, rapid pen burst and scaled eraser cursor passed')
