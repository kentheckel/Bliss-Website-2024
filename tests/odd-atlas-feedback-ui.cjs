// node --test tests/odd-atlas-feedback-ui.cjs
// Use the real guest game, including its saved sound setting. No live account.
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {existsSync}=require('node:fs');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../games/odd-atlas');
const base='/games/odd-atlas/';

test('game sound and motion stay independent through a whole pack',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  for(const reduced of [false,true])await t.test(reduced?'reduced motion':'full motion',async t=>{
    const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,
      serviceWorkers:'block',reducedMotion:reduced?'reduce':'no-preference'});
    t.after(()=>page.close());
    page.setDefaultTimeout(8000);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/*',route=>{
      const u=new URL(route.request().url());
      if(u.host!=='localhost')return route.abort();
      if(u.pathname.startsWith('/api/'))return route.fulfill({json:{guest:true}});
      const file=path.resolve(root,u.pathname.slice(base.length)||'index.html');
      return file.startsWith(root+path.sep)&&existsSync(file)?route.fulfill({path:file}):route.abort();
    });
    await page.addInitScript(()=>{
      window.starts=0;
      for(const type of [AudioBufferSourceNode,OscillatorNode]){
        const start=type.prototype.start;
        type.prototype.start=function(...args){window.starts++;return start.apply(this,args);};
      }
    });
    await page.goto('http://localhost'+base);
    await page.waitForSelector('.fan-front');
    const starts=()=>page.evaluate(()=>window.starts);
    const tap=s=>page.locator(s).tap();
    await tap('[data-fan-step="-1"]');
    assert.equal(await starts(),0);
    await tap('.mast-more summary');
    await tap('#sound svg');
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem(OddAccount.storageKey)).sound),true);
    await page.reload();
    await page.waitForSelector('.fan-front');
    assert.equal(await starts(),0,'loading a save is silent');
    await tap('.shop-order [data-open]');
    assert.equal(await page.locator('[data-sound]').getAttribute('aria-pressed'),'true');
    assert.ok(await starts()>0);
    await tap('[data-sound]');
    const muted=await starts();
    await tap('[data-open=top]');
    const advance=()=>tap('.os-action[aria-disabled=false],.os-action:not([aria-disabled])');
    await advance();
    await page.evaluate(()=>{
      window.flared=false;
      new MutationObserver(records=>{
        if(records.some(r=>[...r.addedNodes].some(n=>n.classList?.contains('os-halo'))))window.flared=true;
      }).observe(document.querySelector('.os-stage'),{childList:true});
    });
    await advance();
    await page.waitForSelector('.os-reading');
    assert.equal(await starts(),muted,'muting silences both tear and reveal');
    await tap('[data-sound]');
    await tap('.reveal-favorite .copy-star');
    assert.ok(await starts()>muted+1);
    for(let i=1;i<7;i++)await advance();
    await page.waitForFunction(()=>OddEngine.opening.index===6);
    // The first pack has a guaranteed special finish, in a random slot.
    assert.equal(await page.evaluate(()=>window.flared),!reduced);
    await tap('.os-previous');
    assert.equal(await page.locator('.os-title').innerText(),'Card 6 of 7');
    assert.equal(await page.locator('.os-halo').count(),0,'review never repeats a reveal');
    await advance();
    await advance();
    await page.waitForSelector('.wp-gains');
    assert.equal(await page.locator('.summary-row').count(),7);
    assert.equal(await page.locator('.mast-ledger a').innerText(),'7 cards');
    assert.deepEqual(errors,[]);
  });
});
