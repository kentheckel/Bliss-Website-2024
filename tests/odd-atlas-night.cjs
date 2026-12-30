// Run locally against the real game. No external requests or production mutations.
const test=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'../games/odd-atlas');
test('the classified opens a reversible 3D door, with durable receipts and no repeat grants',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  for(const width of [375,820,1366])await t.test(String(width),async t=>{
    const p=await browser.newPage({viewport:{width,height:812},hasTouch:width<1000,serviceWorkers:'block',reducedMotion:'reduce'});
    const errors=[];p.on('pageerror',err=>errors.push(err.message));t.after(()=>p.close());
    await p.route('**/*',route=>{
      const u=new URL(route.request().url());
      if(u.host!=='localhost')return route.abort();
      if(u.pathname.startsWith('/api/'))return route.fulfill({json:{guest:true}});
      const file=path.resolve(root,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
      return file.startsWith(root+path.sep)&&fs.existsSync(file)?route.fulfill({path:file}):route.abort();
    });
    await p.goto('http://localhost/games/odd-atlas/');
    const shop=async()=>{
      await p.waitForFunction(()=>!!window.WikiOpenShop);
      await p.evaluate(()=>WikiOpenShop());
      const boosters=p.locator('[data-aisle="1"]');
      if(!await p.locator('[data-search]').isVisible()&&await boosters.isVisible())await boosters.click();
    };
    await shop();
    assert.equal(await p.locator('.nr-bookmark').count(),0);
    await p.fill('[data-search]','404');await p.click('.nr-redlink');
    await p.click('.nr-entry>.nr-btn');
    await p.getByRole('button',{name:'Open the red door'}).click();
    await p.click('.nr-letter');await p.click('.wi-gallery .wi-close');
    assert.equal(await p.locator('.nr-letter').count(),0);
    await p.evaluate(()=>{OddEngine.state.wallet.cents=10000;OddEngine.save();});
    await p.reload();await shop();await p.click('.nr-bookmark');
    await p.click('[data-shelf=singles]');await p.locator('.nr-lot>.nr-btn').first().click();
    await p.click('.nr-bill .nr-btn');await p.click('.wi-gallery .wi-close');
    assert.equal(await p.locator('.nr-lot>.nr-btn:disabled').count(),1);
    assert.ok(await p.locator('.nr-room').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
    assert.ok(await p.evaluate(()=>OddEngine.state.story.redLink.trust===2&&!!OddEngine.parseSave(JSON.stringify(OddEngine.state))));
    assert.deepEqual(errors,[]);
  });
});
