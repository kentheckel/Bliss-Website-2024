// CHROMIUM_PATH=/path/to/chromium node --test tests/odd-atlas-purchases.cjs
// Exercise the real sync, finder, market and reward UI against a disposable account.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const {existsSync}=require('node:fs');
require('../games/odd-atlas/save-codec.js');
const game=path.resolve(__dirname,'../games/odd-atlas');
const luna='1'.repeat(20),aurora='2'.repeat(20);

async function setup(page,{rejectFirst=true,stock={luna,aurora},bounties=[]}={}){
  const remote={owner:'test',revision:0,snapshot:null};
  const listings=Object.entries(stock).map(([subject,serial])=>({subject,serial,
    grade:123456,ask:125,finish:'Standard',dealer:'Local Dealer',seller:'local'}));
  const market={profile:'test',profiles:{},listings,sales:[],notices:[],auctions:[],bounties};
  const attempts=[],refresh=Promise.withResolvers();
  await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.host!=='localhost')return route.abort();
    if(u.pathname==='/api/odd-market'){
      if(u.searchParams.get('op')==='save'){
        if(req.method()==='PUT'){
          if(req.postDataJSON().revision!==remote.revision)return route.fulfill({status:409,json:{}});
          remote.snapshot=req.postDataJSON().snapshot;
          remote.revision++;
        }
        return route.fulfill({json:remote});
      }
      if(req.method()==='GET'){
        if(listings.length===1)await refresh.promise;
        return route.fulfill({json:market});
      }
      const {action,input,revision}=req.postDataJSON();
      if(action==='social' && input.op==='summary')return route.fulfill({json:{incoming:0,unread:0}});
      if(action==='interest')return route.fulfill({json:{count:1}});
      if(action!=='buy')return route.abort();
      attempts.push(input.serial);
      // Even a rejected request can install a fresh snapshot and emit atlas:trade.
      if(rejectFirst && attempts.length===1)return route.fulfill({status:409,json:{error:'Review the listing again.',remote}});
      const copy=listings.find(l=>l.serial===input.serial&&l.ask===input.ask);
      if(!copy||revision!==remote.revision)return route.fulfill({status:409,json:{error:'Stale purchase'}});
      const state=OASaveCodec.decode(JSON.parse(remote.snapshot));
      state.wallet.cents-=copy.ask;
      state.wallet.marketStamp='sale-'+revision;
      state.collection[copy.subject]={Standard:1,Holographic:0,purchased:{Standard:1},
        prints:{Standard:[copy.grade]},serials:{Standard:[copy.serial]}};
      listings.splice(listings.indexOf(copy),1);
      remote.snapshot=JSON.stringify(OASaveCodec.encode(state));
      remote.revision++;
      return route.fulfill({json:{remote}});
    }
    const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    if(!file.startsWith(game+path.sep)||!existsSync(file))return route.abort();
    return route.fulfill({path:file});
  });
  await page.goto('http://localhost/games/odd-atlas/');
  await page.locator('.shop-header').waitFor();
  const prize=await page.evaluate(()=>{
    const deck=OddCatalogBrowser.collectingDecks().find(d=>d.id==='after-dark');
    OddEngine.state.pinnedSets=[deck.id];
    OddEngine.state.wallet.cents=2000;
    for(const card of deck.cards)if(!['luna','aurora'].includes(card.id))OddEngine.grant(card.id);
    // Both missing subjects are also eligible for the higher priority second printing.
    OddEngine.state.pinnedSets.unshift('after-dark-ii');
    OddEngine.save();
    location.hash='binder/after-dark';
    return OddEngine.deckPrize(deck);
  });
  return {attempts,refresh,prize,remote};
}

test('Wikipedia opens from a protected bounty print without listing or selling it',async t=>{
  const {readWikipedia}=require('./helpers/card-wikipedia.cjs');
  const browser=await (process.env.WEBKIT?webkit.launch({executablePath:process.env.WEBKIT_PATH})
    :chromium.launch({executablePath:process.env.CHROMIUM_PATH}));
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(8000);
  await page.context().route('https://en.wikipedia.org/**',r=>r.fulfill({contentType:'text/html',body:'Article'}));
  const {attempts,refresh}=await setup(page,{bounties:[{
    id:'moon',subject:'luna',finish:'Standard',maxGrade:1000000,dealer:'Museum',amount:50,
    expires:new Date(Date.now()+3600000).toISOString()
  }]});
  t.after(()=>refresh.resolve());
  await page.locator('.binder-cover').waitFor();
  await page.evaluate(()=>{
    OddEngine.grant('luna');
    WikiMarket.open(null,null,false,undefined,null,'bounties');
  });
  const request=page.locator('[data-bounty="moon"]');
  await request.getByRole('button',{name:/Inspect protected print/}).click();
  await readWikipedia(page.locator('.wi-gallery[open] .ob-card[data-subject="luna"]').first());
  await page.keyboard.press('Escape');
  assert.equal(await request.locator('select').count(),0);
  await request.locator('[data-find-bounty]').click();
  const finder=page.locator('.card-finder[open]');
  await finder.getByText('Required print · Standard · Any float').waitFor();
  await finder.getByRole('button',{name:/Back to bounty/}).click();
  await page.waitForFunction(()=>document.activeElement.matches('[data-find-bounty="moon"]'));
  assert.deepEqual(attempts,[]);
});

test('Wikipedia works from marketplace tiles, checkout and sale drafts without changing the transaction',async t=>{
  const browser=await (process.env.WEBKIT
    ?webkit.launch({executablePath:process.env.WEBKIT_PATH})
    :chromium.launch({executablePath:process.env.CHROMIUM_PATH}));
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,
    reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  await page.context().route('https://en.wikipedia.org/**',r=>r.fulfill({contentType:'text/html',body:'Article'}));
  const {attempts,refresh}=await setup(page,{stock:{q5604:'3'.repeat(20),aurora}});
  t.after(()=>refresh.resolve());
  await page.locator('.binder-cover').waitFor();
  await page.evaluate(()=>{
    // Two loose copies of the same edition leave one eligible for bulk listing.
    const serials=['4'.repeat(20),'5'.repeat(20)];
    OddEngine.state.collection.q5604={Standard:2,Holographic:0,
      prints:{Standard:[100,100]},serials:{Standard:serials}};
    OddEngine.state.story.binderFiles.loose=serials;
    OddEngine.save();
    location.hash='packs/marketplace';
  });
  const market=page.locator('.collector-market-room[open]');
  const tile=market.locator('.mx-tile').filter({hasText:'Frank Lloyd Wright'});
  const detail=market.locator('.mx-detail');
  async function read(container,slug='Frank_Lloyd_Wright',activate=source=>source.tap()){
    const source=container.locator('.ob-card-source');
    const [article]=await Promise.all([page.waitForEvent('popup'),activate(source)]);
    await article.waitForLoadState();
    assert.equal(article.url(),'https://en.wikipedia.org/wiki/'+slug);
    await article.close();
    assert.equal(await source.isVisible(),true);
    assert.equal(await page.locator('dialog[open]').count(),1);
    assert.deepEqual(attempts,[]);
  }
  await read(market.locator('.mx-tile').filter({hasText:'Aurora'}),'Aurora');
  await read(tile);
  await read(tile,'Frank_Lloyd_Wright',source=>source.press('Enter'));
  await tile.locator('.mx-cover').tap();
  await read(detail);
  await market.getByRole('button',{name:'Review purchase'}).tap();
  await read(detail);
  assert.equal(await detail.locator('.wi-model').getAttribute('data-side'),'front');
  assert.ok(await market.getByRole('button',{name:/^Buy for /}).isVisible());
  await market.locator('[data-mode=list]').tap();
  await read(tile);
  assert.equal(await market.locator('.mx-print-choice').count(),0);
  await market.getByRole('button',{name:'Bulk list cards'}).tap();
  const row=market.locator('.bl-print').filter({hasText:'Frank Lloyd Wright'});
  await read(row,'Frank_Lloyd_Wright',source=>source.click());
  assert.ok(await row.getByRole('checkbox').isChecked());
  await row.locator('.wi-trigger').tap();
  await page.locator('.wi-gallery[open]').waitFor();
});

test('A confirmed purchase returns directly to its binder',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  for(const [width,height] of [[375,812],[768,1024]])await t.test(width+'px',async t=>{
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,serviceWorkers:'block',
      reducedMotion:width===375?'no-preference':'reduce'});
    t.after(()=>page.close());
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.setDefaultTimeout(8000);
    const {attempts,refresh,prize,remote}=await setup(page);
    const market=page.locator('.collector-market-room[open]');
    const finder=page.locator('.atlas-browser[open]');
    const title=page.locator('.binder-cover-copy h2');
    const wallet=()=>page.evaluate(()=>OddEngine.state.wallet.cents);
    async function review(){
      await finder.getByText('View listings',{exact:true}).tap();
      await market.locator('.mx-cover').tap();
      await market.getByRole('button',{name:'Review purchase'}).tap();
    }
    const buy=market.getByRole('button',{name:/^Buy for /});
    const close=market.locator('.store-close');
    const missing=page.locator('[data-ob-filter="missing"]');
    if(width===768)await missing.tap();
    await page.locator('[data-pocket="luna"] .hunt-card').tap();
    await review();
    await close.tap();
    await finder.waitFor();
    assert.deepEqual(attempts,[]);

    await review();
    await buy.tap();
    await market.getByText('Review the listing again.').waitFor();
    assert.equal(await market.locator('.mx-receipt').count(),0);
    await close.tap();
    await finder.waitFor();
    assert.equal(await wallet(),2000);

    await review();
    // Two attempts in the same turn must send only one trade.
    await buy.evaluate(button=>{button.click();button.click();});
    // Neither confirmation nor the return to the binder may wait on a listings refresh.
    try{
      await market.locator('.mx-receipt').waitFor();
      assert.match(await market.locator('.mx-destination').textContent(),/^Filed in After Dark\s*\d+\s*\/\s*\d+$/);
      const motion=await market.locator('.mx-receipt .wi-frame').evaluate(card=>getComputedStyle(card).animationName);
      assert.equal(motion,width===375?'mx-land':'none');
      await market.locator('.mx-receipt .wi-flip').tap();
      await market.locator('.mx-receipt .wi-model[data-side=back]').waitFor();
      assert.equal(await market.evaluate(d=>d.scrollWidth-d.clientWidth),0);
      await close.tap();
      await finder.waitFor({state:'hidden'});
      if(width===768){
        assert.equal(await missing.getAttribute('aria-pressed'),'true');
        assert.equal(await page.locator('[data-pocket="luna"]').count(),0);
        await page.locator('[data-pocket="aurora"] .hunt-card').waitFor();
      }else await page.locator('[data-pocket="luna"][data-serial="'+luna+'"]').waitFor();
      assert.equal(await title.innerText(),'After Dark');
      assert.equal(await wallet(),1875);
    }finally{refresh.resolve();}

    await page.locator('.binder-hunt-links button').tap();
    await review();
    await buy.tap();
    const ceremony=page.locator('.oc-ceremony[open]');
    await ceremony.waitFor();
    assert.equal(await ceremony.locator('.oc-title').innerText(),'After Dark');
    assert.equal(await ceremony.locator('.oc-cash-amount').innerText(),'+$'+prize/100+' game cash added to your wallet');
    const expectedBalance=1750+prize;
    assert.equal(await ceremony.locator('.oc-wallet-balance').innerText(),'Wallet balance · $'+(expectedBalance/100).toFixed(2));
    await page.waitForFunction(()=>document.querySelector('.oc-wallet-status')?.textContent==='Reward saved to your account');
    const confirmed=JSON.parse(remote.snapshot);
    assert.equal(confirmed.wallet.cents,expectedBalance);
    assert.equal(confirmed.wallet.deckHonors['set:after-dark'].cents,prize);
    await ceremony.locator('.oc-close').tap();
    await page.waitForFunction(()=>!history.state?.oddAtlasReward&&!document.querySelector('dialog[open]'));
    assert.equal(await title.innerText(),'After Dark');
    const files=await page.evaluate(()=>OddEngine.state.story.binderFiles.books['set:after-dark']);
    assert.equal(files.luna,luna);
    assert.equal(files.aurora,aurora);
    assert.equal(await wallet(),1750+prize);
    await page.waitForFunction(()=>OddAccount.phase==='saved');
    await page.reload();
    await page.waitForFunction(()=>window.OddAccount?.phase==='saved' && window.OddEngine);
    assert.equal(await wallet(),expectedBalance);
    assert.equal(await page.locator('.oc-ceremony[open]').count(),0);
    assert.deepEqual(attempts,[luna,luna,aurora]);
    assert.deepEqual(errors,[]);
  });
});

test('Buying from an empty Night binder pocket shows the exact print on return and reload',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:390,height:844}});
  page.setDefaultTimeout(8000);
  const serial='3'.repeat(20);
  const {refresh,remote}=await setup(page,{rejectFirst:false,stock:{q33609:serial,aurora}});
  t.after(()=>refresh.resolve());
  await page.locator('.binder-cover-copy h2').waitFor();
  await page.evaluate(()=>{
    OddEngine.state.story.redLink={found:true,trust:0};
    OddEngine.save();
    WikiNightBooks.open('estate');
  });
  const book=page.locator('.nk-books'),pocket=book.locator('[data-pocket="1"]');
  await book.getByRole('button',{name:/^Buy binder/}).click();
  await pocket.locator('.hunt-card').click();
  await page.locator('.card-finder .finder-market-link').click();
  const market=page.locator('.collector-market-room[open]');
  await market.locator('.mx-cover').click();
  await market.getByRole('button',{name:'Review purchase'}).click();
  await market.getByRole('button',{name:/^Buy for /}).click();
  assert.match(await market.locator('.mx-destination').textContent(),/^Filed in The Estate Sale\s*12\s*\/\s*24$/);
  await market.getByRole('button',{name:'Back to binder'}).click();
  await pocket.locator('.ob-pocket-stack').waitFor();
  assert.equal(await pocket.getAttribute('data-serial'),serial);
  assert.equal(await book.locator('progress').getAttribute('value'),'12');
  assert.equal(await page.locator('.nr-cash').innerText(),'$14.25');
  refresh.resolve();
  await page.waitForFunction(()=>OddAccount.phase==='saved');
  const saved=OASaveCodec.decode(JSON.parse(remote.snapshot)).story;
  assert.equal(saved.redLink.books.estate.slots[1].serial,serial);
  assert.equal(saved.binderFiles.books['night:reserved']['p'+serial],serial);
  await page.reload();
  await page.waitForFunction(()=>window.OddAccount?.phase==='saved' && window.WikiNightBooks);
  await page.evaluate(()=>WikiNightBooks.open('estate'));
  assert.equal(await pocket.getAttribute('data-serial'),serial);
});

async function lunaModel(panel){
  const model=panel.locator('.wi-model');
  assert.equal(await model.locator('.wi-stamp').textContent(),'№ '+luna);
  assert.equal(await model.locator('.wi-condition').textContent(),'FLOAT 0.123456');
  return model;
}

test('Inspect the same print before and after buying, then browse during refresh',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:670},hasTouch:true,serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(10000);
  const {attempts,refresh}=await setup(page,{rejectFirst:false});
  try{
    await page.locator('.binder-cover').waitFor();
    await page.evaluate(()=>{location.hash='packs/marketplace';});
    const market=page.locator('.collector-market-room[open]');
    await market.getByRole('button',{name:/View listing · Luna Moth/}).tap();
    const detail=market.locator('.mx-detail .wi-frame');
    const inspect=market.getByRole('button',{name:'Inspect in 3D'});
    const viewer=page.locator('dialog.wi-focus[open]');
    const control=name=>viewer.getByRole('button',{name,exact:true});
    const listing=await lunaModel(detail);
    const inline=await listing.boundingBox();
    await listing.tap();
    await detail.locator(':scope > .wi-model[data-side=back]').waitFor();
    await inspect.tap();
    const enlarged=await lunaModel(viewer);
    assert.ok((await enlarged.boundingBox()).width>inline.width,'Inspection enlarges the print');
    assert.ok(await viewer.evaluate(d=>d.scrollWidth<=d.clientWidth && [...d.querySelectorAll('button,.wi-model')].every(el=>{
      const r=el.getBoundingClientRect();
      return r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth;
    })),'3D controls and print fit the phone');
    const side=name=>viewer.locator('.wi-model[data-side="'+name+'"]').waitFor();
    await side('back');
    await page.waitForFunction(()=>document.querySelector('.wi-focus .wi-body')?.style.transform.includes('rotateY(180deg)'));
    await control('Reset').tap();
    await side('front');
    await page.waitForFunction(()=>document.querySelector('.wi-focus .wi-body')?.style.transform.includes('rotateY(360deg)'));
    await control('Flip').tap();
    await side('back');
    await control('Spin').tap();
    // Check the final angle, without relying on a particular animation frame.
    await page.waitForFunction(()=>document.querySelector('.wi-focus .wi-body')?.style.transform.includes('rotateY(900deg)'));
    await control('Close 3D inspection').tap();
    await viewer.waitFor({state:'hidden'});
    await market.getByRole('button',{name:'Review purchase'}).tap();
    const buy=market.getByRole('button',{name:/^Buy for /});
    const box=await buy.boundingBox();
    assert.ok(box.y+box.height<=670,'Buy fits without scrolling');
    const reviewed=await lunaModel(detail);
    const card=await reviewed.boundingBox();
    const y=card.y+card.height/2;
    await page.mouse.move(card.x+card.width*.15,y);
    await page.mouse.down();
    await page.mouse.move(card.x+card.width*.85,y,{steps:6});
    await detail.locator(':scope > .wi-model[data-side=back]').waitFor();
    await page.mouse.up();
    await inspect.tap();
    await lunaModel(viewer);
    await page.keyboard.press('Escape');
    await viewer.waitFor({state:'hidden'});
    assert.deepEqual(attempts,[],'Inspecting or dismissing a print must not buy it');
    await buy.tap();
    const receipt=market.locator('.mx-receipt .wi-frame');
    const received=await lunaModel(receipt);
    const keep=market.getByRole('button',{name:'Keep browsing'});
    const actions=await keep.boundingBox();
    assert.ok(actions.y+actions.height<=670,'Receipt actions fit without scrolling');
    await received.tap();
    await receipt.locator(':scope > .wi-model[data-side=back]').waitFor();
    await inspect.tap();
    await lunaModel(viewer);
    await control('Close 3D inspection').tap();
    await receipt.locator('.wi-model[data-side=back]').waitFor();
    assert.equal(await receipt.evaluate(el=>getComputedStyle(el).animationName),'none');
    assert.equal(await market.getByText('Back to binder').count(),0);
    await keep.tap();
    await market.getByRole('button',{name:/View listing · Aurora/}).waitFor();
    assert.equal(await market.getByRole('button',{name:/View listing · Luna Moth/}).count(),0);
    await market.locator('.store-close').tap();
    await page.locator('.shop-header').waitFor();
    assert.deepEqual(attempts,[luna]);
    assert.deepEqual(errors,[]);
  }finally{refresh.resolve();}
});
