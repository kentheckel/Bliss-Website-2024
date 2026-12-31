// Synced account, listings and balances exist only in this browser test.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path'),fs=require('node:fs');
const game=path.resolve(__dirname,'../games/odd-atlas');
const url='http://localhost/games/odd-atlas/';
const luna='a'.repeat(20),aurora='b'.repeat(20);

async function collector(t,width,height,finalOnly=false){
  const b=process.env.WEBKIT ? await webkit.launch({executablePath:process.env.WEBKIT_PATH}):
    await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true,serviceWorkers:'block',reducedMotion:'reduce'});
  const errors=[],buys=[];
  t.after(async()=>{await b.close();assert.deepEqual(errors,[]);});
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(12000);
  const remote={owner:'returning',revision:0,snapshot:null};
  const listings=Object.entries({luna,aurora}).map(([subject,serial])=>({subject,serial,grade:123456,ask:125,
    finish:'Standard',dealer:'Test dealer',seller:'local'}));
  await page.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.origin!=='http://localhost')return route.abort();
    if(u.pathname==='/api/odd-market'){
      if(u.searchParams.get('op')==='save'){
        if(req.method()==='PUT'){
          const {revision,snapshot}=req.postDataJSON();
          if(remote.revision!==revision)return route.fulfill({status:409,json:{remote}});
          remote.snapshot=snapshot;remote.revision++;
        }
        return route.fulfill({json:remote});
      }
      if(req.method()==='GET')return route.fulfill({json:{profile:'returning',profiles:{},listings,sales:[],auctions:[],notices:[]}});
      const {action,input,revision}=req.postDataJSON();
      if(action==='social')return route.fulfill({json:{incoming:0,unread:0}});
      if(action!=='buy')return route.abort();
      const copy=listings.find(l=>l.serial===input.serial&&l.ask===input.ask);
      if(!copy||remote.revision!==revision)return route.fulfill({status:409,json:{error:'Stale purchase',remote}});
      const s=JSON.parse(remote.snapshot);
      s.wallet.cents-=copy.ask;
      s.wallet.marketStamp='sale-'+revision;
      s.collection[copy.subject]={Standard:1,Holographic:0,purchased:{Standard:1},
        prints:{Standard:[copy.grade]},serials:{Standard:[copy.serial]}};
      buys.push(copy.serial);listings.splice(listings.indexOf(copy),1);
      remote.snapshot=JSON.stringify(s);remote.revision++;
      return route.fulfill({json:{remote}});
    }
    if(!u.href.startsWith(url))return route.abort();
    const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    return file.startsWith(game+path.sep)&&fs.existsSync(file)?route.fulfill({path:file}):route.abort();
  });
  await page.goto(url+'#packs');
  await page.locator('.shop-header').waitFor();
  const prize=await page.evaluate(finalOnly=>{
    const e=OddEngine,d=OddCatalogBrowser.collectingDecks().find(d=>d.id==='after-dark');
    e.state.wallet.cents=2000;e.state.pinnedSets=[d.id];
    for(const c of d.cards)if(c.id!=='aurora'&&(finalOnly||c.id!=='luna'))e.grant(c.id);
    // The higher priority second printing would normally get either print.
    e.state.pinnedSets.unshift('after-dark-ii');
    e.save();
    window.dispatchEvent(new Event('atlas:restored'));
    return e.deckPrize(d);
  },finalOnly);
  const finder=page.locator('.atlas-browser[open]'),market=page.locator('.collector-market-room[open]');
  async function review(){
    await finder.getByText('1 copy for sale at $1.25').waitFor();
    await finder.getByText('View listings',{exact:true}).tap();
    await market.locator('.mx-cover').tap();
    await market.getByRole('button',{name:'Review purchase'}).tap();
    assert.match(await market.locator('.mx-buy').innerText(),/For After Dark\n/);
  }
  const buy=()=>market.getByRole('button',{name:'Buy for $1.25'}).tap();
  return {page,prize,finder,market,review,buy,buys,remote};
}

for(const [width,height] of [[375,812],[768,1024]])test('Packs keeps the chosen pocket through checkout and a final reward at '+width+'px',async t=>{
  const {page,prize,finder,market,review,buy,buys,remote}=await collector(t,width,height);
  const open=()=>finder.getByRole('button',{name:'Open binder · After Dark'}).tap();
  const binder=page.locator('.binder-cover-copy h2');
  const home=()=>page.evaluate(()=>{location.hash='packs';});
  const packs=page.locator('[data-desk-packs]'),last=page.locator('[data-desk-last]');
  await packs.tap();
  await finder.getByLabel('Wanted card').selectOption('luna');
  assert.match(await finder.locator('[data-route-pack=midnight]').textContent(),/0.9% · 1 in 111.*\$0\.25/);
  await review();
  await market.locator('.store-close').tap();
  assert.equal(await finder.getByLabel('Wanted card').inputValue(),'luna');
  assert.equal(await finder.evaluate(d=>d.scrollWidth-d.clientWidth),0);
  await open();
  await binder.waitFor();
  assert.deepEqual(buys,[]);
  assert.equal(await page.evaluate(()=>OddEngine.state.wallet.cents),2000);
  await home();
  await packs.tap();
  await finder.getByLabel('Wanted card').selectOption('luna');
  await review();
  await buy();
  assert.match(await market.locator('.mx-destination').textContent(),/^Filed in After Dark19 \/ 20$/);
  await market.getByRole('button',{name:'Back to binder'}).tap();
  await page.locator('[data-pocket=luna][data-serial="'+luna+'"]').waitFor();
  assert.equal(await page.locator('dialog[open]').count(),0);
  assert.equal(await binder.innerText(),'After Dark');
  await home();
  await last.tap();
  await open();
  await page.locator('[data-pocket=aurora] .hunt-card').waitFor();
  await home();
  await last.tap();
  await review();
  await buy();
  const reward=page.locator('.oc-ceremony[open]');
  await reward.locator('.oc-wallet-status').filter({hasText:'Reward saved to your account'}).waitFor();
  // A hash jump from the old return path fired popstate before dismissal.
  await market.waitFor({state:'detached'});
  assert.equal(new URL(page.url()).hash,'#packs');
  assert.match(await reward.locator('.oc-title').innerText(),/^After Dark$/);
  assert.equal(await reward.locator('.oc-cash-amount').innerText(),'+$'+prize/100+' game cash added to your wallet');
  if(width===375)await reward.locator('.oc-close').tap();
  else await page.keyboard.press('Escape');
  await page.waitForURL(url+'#binder/after-dark');
  await page.waitForFunction(()=>!history.state?.oddAtlasReward&&OddAccount.phase==='saved'&&!document.querySelector('dialog[open]'));
  const saved=JSON.parse(remote.snapshot);
  assert.equal(saved.story.binderFiles.books['set:after-dark'].luna,luna);
  assert.equal(saved.story.binderFiles.books['set:after-dark'].aurora,aurora);
  assert.equal(saved.wallet.cents,1750+prize);
  await page.reload();
  await page.locator('[data-pocket=aurora][data-serial="'+aurora+'"]').waitFor();
  assert.equal(await page.evaluate(()=>OddEngine.state.wallet.cents),1750+prize);
  assert.equal(await page.locator('.oc-ceremony[open]').count(),0);
  assert.deepEqual(buys,[luna,aurora]);
});

test('Leaving a reward through an unrelated route cancels the pending binder return',async t=>{
  const {page,review,buy}=await collector(t,320,640,true);
  await page.locator('[data-desk-last]').tap();
  await review();
  await buy();
  await page.locator('.oc-ceremony[open] .oc-wallet-status').filter({hasText:'Reward saved to your account'}).waitFor();
  await page.locator('.collector-market-room').waitFor({state:'detached'});
  await page.evaluate(()=>{location.hash='binder/my-cards';});
  await page.locator('.oc-ceremony').waitFor({state:'detached'});
  await page.locator('.gallery-fan').first().waitFor();
  assert.equal(new URL(page.url()).hash,'#binder/my-cards');
});

test('An unaffordable listing points to an unclaimed hunt that covers the gap',async t=>{
  const {page,market,finder,buys}=await collector(t,375,812,true);
  await page.evaluate(()=>{OddEngine.state.wallet.cents=0;OddEngine.save();});
  await page.locator('[data-desk-last]').tap();
  await finder.getByText('View listings',{exact:true}).tap();
  await market.locator('.mx-cover').tap();
  await market.getByText(/Challenges → Weekly, find 5 cards in .+ for \$1\.25/).waitFor();
  assert.ok(await market.getByRole('button',{name:'Review purchase'}).isDisabled());
  assert.deepEqual(buys,[]);
  assert.equal(await page.evaluate(()=>OddEngine.state.wallet.cents),0);
});
