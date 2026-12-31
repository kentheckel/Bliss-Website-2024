// CHROMIUM_PATH=/path/to/chromium node --test tests/odd-atlas-workshop.cjs
// Synthetic guests only. Serve the real catalog locally and intercept every request.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const {existsSync}=require('node:fs');
const root=path.resolve(__dirname,'../games/odd-atlas');
const url='http://localhost/games/odd-atlas/';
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

async function checkLayout(page){
  const issues=await page.evaluate(()=>{
    const errors=[],ids=new Set();
    const frames='.wkshop-dialog,.wkshop-inner,.wkshop-grid,.wkshop-door,.wkshop-scene,[data-w^="slot-"],[data-w^="see-"]';
    for(const node of document.querySelectorAll(frames)){
      if(node.scrollWidth>node.clientWidth+1)errors.push((node.dataset.w||node.className)+' overflows');
    }
    for(const svg of document.querySelectorAll('svg.workshop-art')){
      const kind=svg.dataset.machine, rect=svg.getBoundingClientRect();
      const frame=svg.closest('button,.wkshop-scene,.refill-exhibit').getBoundingClientRect();
      const art=svg.getBBox(), view=svg.viewBox.baseVal;
      if(!rect.width||!rect.height||!art.width||!art.height||getComputedStyle(svg).visibility!=='visible')
        errors.push(kind+' invisible');
      if(rect.left<frame.left-1||rect.right>frame.right+1||rect.top<frame.top-1||rect.bottom>frame.bottom+1)
        errors.push(kind+' overflows frame');
      if(art.x<view.x-1||art.y<view.y-1||art.x+art.width>view.x+view.width+1||art.y+art.height>view.y+view.height+1)
        errors.push(kind+' clipped by viewBox');
      if(svg.getAnimations({subtree:true}).length)errors.push(kind+' moves under reduced motion');
    }
    for(const {id} of document.querySelectorAll('svg.workshop-art[id],svg.workshop-art [id]')){
      if(ids.has(id))errors.push('Duplicate ID '+id);
      ids.add(id);
    }
    return errors;
  });
  assert.deepEqual(issues,[]);
}

test('Workshop phone and tablet',async t=>{
  const browser=await (process.env.WEBKIT?webkit.launch({executablePath:webkit.executablePath()}):chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})); t.after(()=>browser.close());
  for(const w of [375,820,320])await t.test('device '+w,async t=>{
    const p=await guest(browser,t,w,w===820?1024:812);
    const click=s=>p.locator(s).first().click();
    const fits=()=>checkLayout(p);
    const machines=selector=>p.locator(selector+' svg.workshop-art').evaluateAll(art=>art.map(svg=>svg.dataset.machine));
    await p.evaluate(()=>{const e=OddEngine;e.state.packsOpened=1800;e.state.wallet.cents=300000;e.setPinned('after-dark',true);e.save();});
    await fits();
    assert.deepEqual(await machines('.wkshop-door'),['press']);
    await click('.wkshop-door');await fits();
    await p.fill('[data-limit]','2');
    await click('[data-w="limits"]');
    await p.waitForFunction(()=>OddEngine.stock().limit===2);
    await p.fill('[data-limit]','5');
    await click('[data-w="limits"]');
    await p.waitForFunction(()=>OddEngine.stock().limit===5);
    await click('[data-w="see-research"]');await click('[data-w="build-0"]');await fits();
    assert.equal(await p.inputValue('[data-focus]'),'set:after-dark');
    assert.match(await p.locator('[data-focus] option:checked').textContent(),/^★ After Dark/);
    const choices=await p.evaluate(()=>OddEngine.gear.researchChoices('set:after-dark').map(pack=>pack.title));
    assert.ok(choices.length>0);
    assert.ok((await p.textContent('[data-plan]')).includes(choices.join(', ')));
    await p.fill('[data-book-search]','no such binder 99');
    assert.ok(await p.isDisabled('[data-w="install"]'));
    await p.fill('[data-book-search]','after dark');
    await p.selectOption('[data-focus]','set:after-dark');await click('[data-w="install"]');
    await fits();
    await p.waitForFunction(()=>OddEngine.state.pocket.workshop.focus==='set:after-dark');
    await click('[data-w="slot-0"]');await click('[data-w="back"]');await click('[data-w="exit"]');
    await p.reload();await p.waitForSelector('.wkshop-door');
    assert.equal(await p.evaluate(()=>OddEngine.state.pocket.workshop.machines[0]),'research');
    assert.deepEqual(await machines('.wkshop-door'),['research']);

    // A collector can display two presses side by side, plus the same press in the index.
    await p.evaluate(()=>{
      const bag=OddEngine.state.pocket;
      bag.mounts.push({id:'midnight',since:Date.now()},{id:'transit',since:Date.now()});
      bag.workshop.machines.push('press','press');
      bag.workshop.trays.push([],[]);
      bag.workshop.limits=[2,2,1];
      OddSelectPack('midnight');
    });
    const slots=['research','press','press'];
    assert.deepEqual(await machines('.wkshop-door'),slots);
    await click('.wkshop-door');await fits();
    assert.deepEqual(await machines('.wkshop-scene'),slots);
    const kinds=await p.evaluate(()=>Object.keys(OddEngine.gear.specs));
    assert.equal(kinds.length,7);
    const drawings=new Set();
    for(const kind of kinds){
      const tile='[data-w="see-'+kind+'"]';
      assert.deepEqual(await machines(tile),[kind]);
      drawings.add(await p.locator(tile+' svg.workshop-art path').evaluateAll(paths=>
        paths.map(path=>path.getAttribute('d')).join(' ')));
      await click(tile);await fits();
      assert.deepEqual(await machines('.wkshop-large'),[kind]);
      await click('[data-w="back"]');
    }
    assert.equal(drawings.size,kinds.length,'Each machine has its own drawing');
  });
  await t.test('empty shelf and live tray motion',async t=>{
    const p=await guest(browser,t,375,812);
    await p.evaluate(()=>{
      const bag=OddEngine.state.pocket;
      bag.stock={};
      bag.workshop.trays=[[]];
      location.hash='packs';
    });
    await p.waitForSelector('.refill-exhibit .workshop-art[data-machine="press"]');
    await checkLayout(p);
    await p.emulateMedia({reducedMotion:'no-preference'});
    const moving=()=>p.locator('.workshop-art').evaluateAll(art=>
      art.map(svg=>svg.getAnimations({subtree:true}).length>0));
    assert.deepEqual(await moving(),[true,true]);
    await p.evaluate(()=>{
      OddEngine.state.pocket.workshop.limits[0]=0;
      WikiWorkshop.tick(document);
    });
    assert.deepEqual(await moving(),[false,false]);
    assert.equal(await p.locator('.refill-clock').textContent(),'Paused');
    await p.getByRole('button',{name:'Find a card to hunt'}).click();
    await p.locator('dialog.oh-dialog[open]').waitFor();
    await p.getByRole('button',{name:'Close article hunt'}).click();
    await p.locator('dialog.oh-dialog').waitFor({state:'detached'});
    assert.equal(await p.locator('[data-hunt]').count(),1);
    assert.equal(await p.locator('[data-empty-shop]').count(),1);
    await p.evaluate(()=>{OddEngine.state.hunt='luna';OddPackRoom.open();});
    assert.match(await p.locator('[data-hunt]').textContent(),/Hunting · Luna moth/i);
  });
  await t.test('A first pack from empty My Cards still leads back to the offer',async t=>{
    const p=await guest(browser,t,375,812);
    await p.evaluate(()=>OddBinder.openCards({returnLabel:'Return to offer',onReturn:()=>window.offerResumed=true}));
    await p.locator('.mc-empty button').click();
    await p.locator('#pack-dialog[open]').waitFor();
    await p.keyboard.press('Escape');
    await p.locator('#pack-dialog[open]').waitFor({state:'detached'});
    await p.getByRole('button',{name:/Return to offer/}).click();
    assert.equal(await p.evaluate(()=>window.offerResumed),true);
  });
  await t.test('My Cards shortcuts keep their return path across redraws only for this visit',async t=>{
    const p=await guest(browser,t,320,740);
    const back=p.locator('[data-visit-return]');
    const options=()=>[...document.querySelectorAll('.copy-controls input,.copy-controls select')].map(el=>el.value);
    await p.evaluate(()=>{
      OddEngine.grant('luna');
      window.returns=0;
      WikiOpenShop();
      OddCounter.open('sale');
      OddBinder.openCards({search:'Luna',finish:'Standard',scope:'loose',sort:'high',
        returnLabel:'Back to Wanted',onReturn:()=>window.returns++});
    });
    await back.waitFor();
    assert.equal(await p.locator('dialog[open]').count(),0);
    assert.deepEqual(await p.evaluate(options),['Luna','loose','Standard','high']);
    await p.locator('.copy-controls input').fill('moth');
    await p.evaluate(()=>window.dispatchEvent(new Event('atlas:restored')));
    assert.deepEqual(await p.evaluate(options),['moth','loose','Standard','high']);
    assert.equal(await back.count(),1);
    await back.click();
    assert.equal(await p.evaluate(()=>window.returns),1);
    assert.equal(await back.count(),0);
    await p.evaluate(()=>OddBinder.openCards({scope:'filed',returnLabel:'Back to Sell cards',onReturn:()=>window.returns++}));
    assert.deepEqual((await p.evaluate(options)).slice(0,3),['','filed','']);
    await p.evaluate(()=>OddBinder.openCards({returnLabel:'Back to Wanted',onReturn:()=>window.nested=true}));
    await back.click();
    assert.equal(await p.evaluate(()=>window.nested),true);
    assert.match(await back.textContent(),/Back to Sell/);
    await p.evaluate(()=>OddPackRoom.open({returnLabel:'Return to private trade',onReturn:()=>window.returns++}));
    await p.locator('.shop-hero').waitFor();
    assert.match(await back.textContent(),/private trade/);
    await p.evaluate(()=>location.hash='binder/my-cards');
    await p.locator('.copy-head').waitFor();
    assert.equal(await back.count(),0);
    assert.deepEqual((await p.evaluate(options)).slice(0,3),['','','']);
    assert.equal(await p.evaluate(()=>window.returns),1);
  });
});
