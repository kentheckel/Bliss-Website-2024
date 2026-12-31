// CHROMIUM_PATH=/path/to/chromium node --test tests/odd-atlas-merchant.cjs
// Synthetic guests only. Serve the real catalog locally and intercept every request.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const {existsSync}=require('node:fs');
const root=path.resolve(__dirname,'../games/odd-atlas');
const url='http://localhost/games/odd-atlas/';
const music='atlas:Arts/Music · Musical instruments';
const monday=Date.UTC(2026,11,28);

async function guest(browser,t,width,height){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<1000,
    reducedMotion:'reduce',serviceWorkers:'block',locale:'en-US'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  t.after(async()=>{await page.close();assert.deepEqual(errors,[]);});
  page.setDefaultTimeout(12000);
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.host!=='localhost')return route.abort();
    if(u.pathname.startsWith('/api/')){
      if(route.request().method()!=='GET')errors.push('Unexpected write '+u.pathname);
      return route.fulfill({json:{guest:true}});
    }
    const file=path.resolve(root,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    return file.startsWith(root+path.sep)&&existsSync(file)?route.fulfill({path:file}):route.abort();
  });
  await page.clock.setFixedTime(new Date(monday+2*86400000));
  await page.goto(url);
  await page.locator('.shop-header').waitFor();
  return page;
}
const snapshot=p=>p.evaluate(()=>JSON.stringify(OddEngine.state));
const fits=async p=>assert.ok(await p.locator('#guide-dialog').evaluate(d=>
  [d,...d.querySelectorAll('.travel-merchant, .travel-wares button, .travel-odds, .travel-odds ul')]
    .every(el=>el.scrollWidth<=el.clientWidth+1)));
const weekly='.travel-merchant > .travel-wares';

test('Traveling merchant compares real draws without altering a collection',async t=>{
  const browser=await (process.env.WEBKIT?webkit.launch({executablePath:webkit.executablePath()}):
    chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined}));
  t.after(()=>browser.close());
  for(const [width,height] of [[375,812],[820,1180],[1366,856]])await t.test(width+'px',async t=>{
    const p=await guest(browser,t,width,height);
    const press=el=>width<1000?el.tap():el.click();
    await p.evaluate(key=>{
      const e=OddEngine;
      e.setPinned(key,true);
      e.setPinned('edition:wood',true);
      e.grant('q8371'); // The ordinary Cello doesn't satisfy All Woodcuts.
      e.grant('q6607');
      e.state.wallet.cents=500;
      e.save();
    },music);
    await p.reload();
    const notice=p.getByRole('complementary',{name:'Game update'});
    await notice.waitFor();
    assert.equal(await p.locator('dialog[open]').count(),0);
    const before=await snapshot(p);
    if(width===820){
      await press(notice.getByRole('button',{name:'Dismiss update'}));
      await press(p.locator('.mast-more summary'));
      await press(p.getByRole('button',{name:'What’s new'}));
    }else await press(notice.getByRole('button',{name:/What’s new/}));
    await press(p.locator('.desk-release summary').filter({hasText:'A strange classified ad'}));
    await press(p.getByRole('button',{name:'Visit the traveling merchant'}));
    const select=p.getByLabel('Match packs to');
    const pack=p.locator(weekly+' [data-product="weekly-string-theory"]');
    const gap=pack.locator('[data-gap]');
    assert.equal(await select.inputValue(),'pins');
    // 17 instrument subjects less Guitar and Cello, plus Cello only for
    // Woodcut and one other wood-only subject. Overlapping stamps count once.
    assert.equal(await gap.innerText(),'17 matches');
    await fits(p);
    await select.selectOption(music);
    assert.equal(await gap.innerText(),'15 matches');
    await select.selectOption('edition:wood');
    assert.equal(await gap.innerText(),'3 matches');
    await press(pack);
    const odds=p.locator('.travel-odds');
    assert.equal(await odds.locator('li').count(),3);
    const cello=odds.locator('li').filter({hasText:'Cello'});
    assert.match(await cello.innerText(),/All Woodcuts · Woodcut/);
    assert.equal(await cello.locator('b').innerText(),await p.evaluate(()=>{
      const card=OddCatalogBrowser.collectingDecks().find(d=>d.rewardKey==='edition:wood').cards.find(c=>c.id==='q8371');
      return (OddEngine.editionChance('weekly-string-theory',card)*100).toLocaleString('en-US',{maximumSignificantDigits:3})+'%';
    }));
    assert.match(await p.locator('[data-qty="1"]').innerText(),/\$1\.89/);
    await fits(p);
    await press(p.locator('[data-back]'));
    assert.equal(await select.inputValue(),'edition:wood');
    assert.ok(await pack.evaluate(el=>el===document.activeElement));
    const daily=p.locator('[data-finds]');
    await press(daily.locator('summary'));
    const choices=daily.locator('button[data-product]');
    assert.equal(await choices.count(),3);
    assert.ok(await choices.evaluateAll(items=>items.every(item=>{
      const pack=OddMerch.canonical(item.dataset.product);
      return OddExchange.buyPrice(pack,1)<=OddEngine.state.wallet.cents&&item.querySelector('[data-gap]');
    })));
    await fits(p);
    const dailyId=await choices.first().getAttribute('data-product');
    await press(choices.first());
    assert.equal(await p.locator('[data-buy]').getAttribute('data-buy'),dailyId);
    await press(p.locator('[data-back]'));
    assert.ok(await choices.first().evaluate(el=>el===document.activeElement));
    assert.equal(await snapshot(p),before);
    await p.reload();
    await p.locator('.shop-header').waitFor();
    assert.equal(await notice.count(),0);
    assert.equal(await p.locator('.weekly-release[open]').count(),0);
    await p.evaluate(()=>{
      const e=OddEngine;
      e.grant('q8371','Full Art');
      e.state.collection.q8371.serials['Full Art'][0]+='zwood';
      e.save();
    });
    await press(p.locator('.mast-shop'));
    await select.selectOption('edition:wood');
    assert.equal(await gap.innerText(),'2 matches');
  });

  await t.test('All four UTC shelves, unpinned previews, zero cash and eligible story substitutes',async t=>{
    const p=await guest(browser,t,320,670);
    const select=p.getByLabel('Match packs to');
    for(const [week,title] of ['The instrument case','The orchard cart','The observatory van','The cabinet on wheels','The instrument case'].entries()){
      await p.clock.setFixedTime(new Date(monday+week*7*86400000));
      await p.locator('.mast-shop').tap();
      assert.equal(await p.locator('.travel-merchant h3').innerText(),title);
      assert.equal(await select.inputValue(),'featured');
      assert.equal(await p.locator('[data-finds]').count(),0);
      const tiles=p.locator(weekly+' button');
      assert.equal(await tiles.count(),3);
      await p.waitForFunction(()=>[...document.querySelectorAll('.travel-wares img')].every(img=>img.naturalWidth>0));
      assert.ok(await tiles.evaluateAll(items=>items.every(item=>{
        const pack=OddMerch.canonical(item.dataset.product);
        return parseInt(item.querySelector('[data-gap]').textContent)>0 &&
          item.innerText.includes(OddExchange.cash(OddExchange.buyPrice(pack,1)));
      })));
      await fits(p);
      await p.locator('.store-close').tap();
    }
    await p.evaluate(()=>{
      const e=OddEngine;
      e.setPinned('atlas:Odd Atlas/The Midnight Collection',true);
      if(!e.grant('oa-c05','Archive'))throw Error('Missing story Camera');
    });
    await p.locator('.mast-shop').tap();
    const original=p.locator(weekly+' [data-product="instruments"]');
    assert.equal(await original.locator('[data-gap]').innerText(),'12 matches');
    await original.tap();
    assert.equal(await p.locator('.travel-odds li strong').count(),12);
    assert.ok(await p.locator('[data-buy]').isDisabled());
  });
});
