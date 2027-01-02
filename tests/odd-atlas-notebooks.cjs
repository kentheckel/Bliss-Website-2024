// CHROMIUM_PATH=/path/to/chromium node --test tests/odd-atlas-notebooks.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const { existsSync } = require('node:fs');
const game = path.resolve(__dirname, '../games/odd-atlas');
const url = 'http://localhost/games/odd-atlas/';

test('Completed notebooks keep receipts, real prints, bookmarks and page turns',async t=>{
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page = await browser.newPage({viewport:{width:375,height:812},hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(15000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.host!=='localhost')return route.abort();
    if(u.pathname.startsWith('/api/'))return route.fulfill({json:{guest:true}});
    const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    if(!file.startsWith(game+path.sep)||!existsSync(file))return route.abort();
    return route.fulfill({path:file});
  });

  await page.goto(url+'#binder');
  await page.locator('.binder-tabs a[href="#binder/completed"]').tap();
  await page.locator('.nb-empty a').waitFor();
  assert.equal(await page.locator('.nb-pick').count(),0);
  await page.locator('.binder-tabs a[href="#binder"]').tap();
  await page.locator('.binder-tabs a[href="#binder/completed"]').waitFor();

  const data = await page.evaluate(()=>{
    const decks=OddCatalogBrowser.collectingDecks(),s=OddEngine.state;
    // File this book before seeding receipts for overlapping binders.
    // A physical print can only fill one pocket.
    OddEngine.setPinned(decks[0].id,true);
    let n=0;
    for (const c of decks[0].cards) {
      const finish=c.id==='luna'?'Illustrator':'Standard';
      s.collection[c.id]={Standard:0,Holographic:0,Illustrator:0,Archive:0,'Full Art':0,[finish]:1,prints:{[finish]:[++n*200]},serials:{[finish]:[String(n).padStart(20,'0')]}};
    }
    if(!OddEngine.save())throw Error('Could not persist notebook fixture.');
    const atlas=decks.find(d=>!d.binder && d.cards.length>30);
    const huge=decks.reduce((a,b)=>a.cards.length>b.cards.length?a:b);
    for(const d of [...decks.slice(1,6),atlas,huge,OACampaignCollection.rewardDecks[0]]) {
      s.wallet.deckHonors[d.rewardKey]={cents:OddEngine.deckPrize(d),seen:true};
    }
    if(!OddEngine.save())throw Error('Could not persist notebook fixture.');
    Object.values(s.wallet.deckHonors).forEach(h=>h.seen=true);
    Object.values(s.rewards).forEach(r=>r.seen=true);
    delete s.collection.firefly;
    if(!OddEngine.save())throw Error('Could not persist notebook fixture.');
    window.dispatchEvent(new Event('atlas:restored'));
    return {cash:s.wallet.cents,holds:JSON.stringify(s.collection),atlas:atlas.rewardKey,huge:huge.rewardKey,
      size:huge.cards.length,honors:Object.keys(s.wallet.deckHonors).length};
  });
  const pick = id=>page.locator('.nb-pick[data-notebook="'+id+'"]');
  const close = ()=>page.locator('.nb-header .nb-close').click();
  const waitAt = n=>page.waitForFunction(n=>document.querySelector('.nb-pages:not([inert]) .nb-page')?.dataset.page===String(n),n);
  const checkSize = async (width,height,leaves)=>{
    await page.setViewportSize({width,height});
    // Both desktop and phone landscape show two pages. The count can stay
    // unchanged while the page containers are still resizing their sleeves.
    await page.waitForFunction(n=>{
      if(document.querySelectorAll('.nb-page').length!==n)return false;
      const rect=document.querySelector('.nb-book').getBoundingClientRect();
      return rect.x>=0 && rect.y>=0 && rect.right<=innerWidth && rect.bottom<=innerHeight &&
        document.documentElement.scrollWidth<=innerWidth &&
        [...document.querySelectorAll('.nb-sleeve')].every(s=>{
          const bounds=s.getBoundingClientRect(),p=s.closest('.nb-page').getBoundingClientRect();
          return bounds.right<=p.right && bounds.left>=p.left && bounds.bottom<=p.bottom && bounds.y>=p.y;
        });
    },leaves,{timeout:2000});
  };
  // Selling a card after completion must not revive the pin or a final-card hunt.
  assert.equal(await page.locator('.binder-welcome h2').textContent(),'All pinned binders complete');
  assert.equal(await page.locator('.binder-tile, .fh-tile').count(),0);
  await page.locator('.binder-welcome a[href="#binder/discover"]').tap();
  await page.getByLabel('Sort binders').selectOption('closest');
  await page.getByRole('searchbox').fill('After Dark');
  assert.equal(await page.locator('.binder-tile[data-ob-set="after-dark"]').count(),0);
  await page.locator('.binder-tabs a[href="#binder/completed"]').tap();
  await pick(data.atlas).waitFor();
  assert.equal(await page.locator('.nb-pick').count(),data.honors);
  assert.equal(await page.locator('.nb-reader').count(),0);
  const search=page.locator('.nb-shelf input');
  await search.fill('after dark');
  assert.equal(await page.locator('.nb-pick').count(),1);
  const cover=pick('set:after-dark').locator('.nb-frame .binder-photo img');
  const photo=await page.evaluate(()=>WikiJackets.photo('set:after-dark'));
  assert.equal(await cover.getAttribute('src'),photo);
  await pick('set:after-dark').tap();
  await waitAt(0);
  await page.locator('.nb-lift').waitFor({state:'detached'});
  await checkSize(375,812,1);
  assert.equal(await page.locator('.nb-grid .ob-card').count(),4);
  assert.equal(await page.locator('.nb-reference [data-subject=firefly]').count(),1);
  assert.equal(await page.locator('.nb-reference .nb-inspect').count(),0);
  await page.getByRole('button',{name:/Find copy · Firefly · After Dark/}).tap();
  await page.locator('.card-finder.fh-dialog .finder-head').waitFor();
  assert.match(await page.locator('.finder-head').innerText(),/After Dark · 19\/20 filed/);
  await page.getByRole('button',{name:'Close card finder'}).tap();
  await waitAt(0);
  assert.equal(await page.locator('.nb-grid [data-subject=luna]').getAttribute('data-finish'),'Illustrator');
  await page.locator('.nb-inspect').first().tap();
  await page.locator('.ob-inspector[open] .ob-close').click();
  await waitAt(0);
  const touch=await page.context().newCDPSession(page);
  async function swipe(x,to,commit){
    const send=(type,points)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:points});
    await send('touchStart',[{x,y:330}]);
    await send('touchMove',[{x:x+(to-x)/2,y:330}]);
    await send('touchMove',[{x:to,y:330}]);
    await page.waitForSelector('.nb-pages[inert]');
    assert.match(await page.locator('.nb-page').first().getAttribute('style')||'',/z-index/);
    await send(commit?'touchEnd':'touchCancel',[]);
  }
  await swipe(296,65,false);
  await waitAt(0);
  await swipe(296,65,true);
  await waitAt(1);
  assert.equal(await page.locator('.ob-inspector').count(),0);
  await swipe(55,300,true);
  await waitAt(0);
  await page.getByRole('button',{name:'Cover',exact:true}).tap();
  await page.getByRole('button',{name:'Blueprint'}).tap();
  assert.equal(await page.locator('.nb-reader').getAttribute('data-binding'),'plan');
  await page.locator('.nb-jump').selectOption('3');
  await waitAt(3);
  await close();
  assert.equal(await pick('set:after-dark').locator('.nb-cover').getAttribute('data-binding'),'plan');
  assert.equal(await cover.getAttribute('src'),photo);
  await pick('set:after-dark').tap();
  await waitAt(3);
  await checkSize(320,670,1);
  await checkSize(768,1024,2);
  await waitAt(2);
  await page.keyboard.press('ArrowRight');
  await waitAt(4);
  await page.locator('.nb-seal').waitFor();
  assert.equal(await page.locator('.nb-end .jacket-credit a').count(),2);
  assert.equal(await page.locator('.nb-total').textContent(),'19 of 20 currently held');
  assert.equal(await page.locator('.nb-end .ob-card').getAttribute('data-subject'),'planisphere');
  await checkSize(1366,856,2);
  await page.keyboard.press('ArrowLeft');
  await waitAt(2);
  await page.keyboard.press('Escape');
  await page.locator('.nb-reader').waitFor({state:'detached'});
  await search.fill('');
  await page.emulateMedia({reducedMotion:'reduce'});
  await pick(data.huge).click();
  await waitAt(0);
  assert.equal(await page.locator('.nb-lift').count(),0);
  assert.equal(await page.locator('.nb-grid .ob-card').count(),8);
  await page.locator('.nb-jump').selectOption({index:Math.floor(Math.ceil(data.size/4)/2)});
  await page.locator('.nb-end').waitFor();
  await close();
  await pick('campaign:0').click();
  await waitAt(0);
  await checkSize(812,375,2);
  await page.locator('.nb-find').first().tap();
  await page.locator('.card-finder .finder-earn').waitFor();
  assert.match(await page.locator('.card-finder .finder-packs').innerText(),/chapter 2/);
  await page.getByRole('button',{name:'Close card finder'}).tap();
  await close();
  const state=await page.evaluate(()=>({cash:OddEngine.state.wallet.cents,holds:JSON.stringify(OddEngine.state.collection)}));
  assert.equal(state.cash,data.cash);
  assert.equal(state.holds,data.holds);
  assert.deepEqual(errors,[]);
});
