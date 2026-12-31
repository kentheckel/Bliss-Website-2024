// Local-only browser regression: no production requests or trades.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {existsSync}=require('node:fs');
const game=path.resolve(__dirname,'../games/odd-atlas');
const url='http://localhost/games/odd-atlas/';
test('weekly release UI works on phone, tablet, desktop',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  for(const [width,height] of [[375,812],[768,1024],[1366,856]])await t.test(width+'px',async t=>{
    const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000,serviceWorkers:'block'});
    t.after(()=>page.close());
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
      const u=new URL(route.request().url());
      if(u.host!=='localhost')return route.abort();
      if(u.pathname==='/api/odd-market'){
        if(u.searchParams.get('op')==='save')return route.fulfill({json:{guest:true}});
        return route.fulfill({json:{listings:[],sales:[],auctions:[],notices:Array.from({length:116},(_,i)=>({id:i+1,message:'Test notice',seen:false}))}});
      }
      const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
      if(file.startsWith(game+path.sep)&&existsSync(file))return route.fulfill({path:file});
      return route.abort();
    });
    await page.goto(url);
    await page.waitForSelector('.shop-header');
    await page.evaluate(()=>WikiMarket.book());
    assert.equal(await page.locator('#auction-bell span').innerText(),'115+');
    assert.match(await page.locator('#auction-bell').getAttribute('aria-label'),/116 unread/);
    await page.locator('.mast-more summary').click();
    await page.getByRole('button',{name:'What’s new'}).click();
    const dlg=page.getByRole('dialog',{name:'What’s new in WikiTCG'});
    await dlg.getByText('The Fanfare & Foundry update').waitFor();
    assert.equal(await dlg.evaluate(d=>d.scrollWidth<=d.clientWidth),true);
    await dlg.getByRole('button',{name:'Back to the game'}).click();
    await page.locator('.mast-shop').click();
    const merchant=page.getByRole('region',{name:'Traveling merchant'});
    await merchant.waitFor();
    assert.ok(await merchant.getByRole('button').count()>=2);
    assert.equal(await merchant.evaluate(d=>d.scrollWidth<=d.clientWidth),true);
    await merchant.getByRole('button').first().click();
    await page.waitForSelector('[data-product], .market');
    await page.locator('#guide-dialog').evaluate(d=>d.close());
    await page.goto(url+'#story/foundry');
    await page.getByText('The luthier’s locked cabinet').waitFor();
    const shape=page.locator('.weekly-foundry-preview');
    assert.equal(await shape.getAttribute('data-press'),'guitarcut');
    assert.notEqual(await shape.evaluate(n=>getComputedStyle(n).clipPath),'none');
    if(process.env.SCREENSHOT_DIR)await page.screenshot({path:process.env.SCREENSHOT_DIR+'/foundry-'+width+'.png'});
    await page.getByRole('textbox',{name:'Six notes, from lowest to highest'}).fill('E A D G B E');
    await page.getByRole('button',{name:'Unlock the cabinet'}).click();
    await page.getByText('You already claimed the Guitar Silhouette Full Art.',{exact:true}).waitFor();
    const story=await page.evaluate(()=>({receipt:OddEngine.state.story.foundryGuitar,qty:OddEngine.state.collection.q6607['Full Art']}));
    assert.match(story.receipt,/zguitarcut$/);assert.equal(story.qty,1);
    assert.deepEqual(errors,[]);
  });
});
