// CHROMIUM_PATH=/path/to/chromium node --test tests/odd-atlas-woodcut.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {existsSync}=require('node:fs');
const root=path.resolve(__dirname,'../games/odd-atlas');
const url='http://localhost/games/odd-atlas/';

test('Plywood Woodcut and other rectangular Full Art press footers span the print',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.host!=='localhost')return route.abort();
    if(u.pathname==='/api/odd-market'){
      const json=u.searchParams.get('op')==='save'?{guest:true}:{listings:[],sales:[],auctions:[],notices:[]};
      return route.fulfill({json});
    }
    if(!u.href.startsWith(url))return route.abort();
    const file=path.resolve(root,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    return file.startsWith(root+path.sep)&&existsSync(file)?route.fulfill({path:file}):route.abort();
  });
  await page.goto(url);
  await page.waitForSelector('.shop-header');
  // Use mint-format serials so the game selects the real treatments.
  await page.evaluate(()=>{
    for(const [id,serial] of [['q219803','0123456789abcdef0123zwood'],['cube','0123456789abcdef0124zice']]){
      OddEngine.state.collection[id]={Standard:0,Holographic:0,'Full Art':1,
        prints:{'Full Art':[123456]},serials:{'Full Art':[serial]}};
    }
    OddEngine.save();
    location.hash='binder/my-cards';
  });
  for(const stock of ['wood','ice']){
    await page.locator('.gallery-fan').filter({has:page.locator('[data-press='+stock+']')}).tap();
    const selector='.mc-viewer .wi-body > .ob-card[data-press='+stock+']';
    const card=page.locator(selector);
    await card.waitFor();
    if(stock==='wood'){
      assert.equal(await card.locator('.ob-card-name').textContent(),'Plywood');
      assert.equal(await card.locator('.ob-finish').textContent(),'Full Art · Woodcut');
      assert.match(await card.locator('.ob-card-source').getAttribute('href'),/wiki\/Plywood/);
      assert.equal(await card.locator('.ob-float').textContent(),'0.123456');
    }
    for(const [width,height] of [[375,812],[768,1024]]){
      await page.setViewportSize({width,height});
      // A breakpoint change can briefly collapse the frame and then transition
      // its 3D perspective, even under reduced motion. Wait for both to settle.
      await page.waitForFunction(selector=>{
        const frame=document.querySelector(selector)?.closest('.ob-face-frame');
        return frame?.clientWidth>0 && !frame.getAnimations({subtree:true}).some(a=>a instanceof CSSTransition);
      },selector);
      if(process.env.SCREENSHOT_DIR)await card.screenshot({path:path.join(process.env.SCREENSHOT_DIR,stock+'-'+width+'.png')});
      const layout=await card.evaluate(face=>{
        const print=face.querySelector('.ob-print').getBoundingClientRect();
        const bar=face.querySelector('.ob-bottom');
        const box=bar.getBoundingClientRect();
        const [source,grade,finish]=Array.from(bar.children,el=>el.getBoundingClientRect());
        return {width:print.width,height:print.height,left:box.left-print.left,right:print.right-box.right,bottom:print.bottom-box.bottom,
          readable:source.left>print.left&&source.right<grade.left&&grade.right<finish.left&&finish.right<print.right};
      });
      const details=stock+' '+width+'px '+JSON.stringify(layout);
      assert.ok(layout.width>0&&layout.height>0,details);
      assert.ok(['left','right','bottom'].every(edge=>Math.abs(layout[edge])<1),details);
      assert.ok(layout.readable,'Keep footer text inset and separate · '+details);
    }
    await page.locator('.mc-viewer .ob-close').tap();
  }
});
