// Exercise the actual pack, filing, and ceremony UI with a disposable local save.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const path = require('node:path');
const {existsSync} = require('node:fs');
const game = path.resolve(__dirname,'../games/odd-atlas');
const url = 'http://localhost/games/odd-atlas/';

async function open(browser,t,mode) {
  const page = await browser.newPage({
    viewport:mode==='both'?{width:375,height:812}:{width:768,height:1024},
    reducedMotion:mode==='both'?'no-preference':'reduce',hasTouch:true,serviceWorkers:'block'
  });
  t.after(()=>page.close());
  page.setDefaultTimeout(12000);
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
  await page.goto(url);
  await page.locator('.shop-header').waitFor();
  if(mode==='bounty')return {page,errors};
  const expected = await page.evaluate(mode=>{
    const e=OddEngine,s=e.state,decks=OddCatalogBrowser.collectingDecks();
    const night=decks.find(d=>d.id==='after-dark');
    const inventions=decks.find(d=>d.id==='human-ingenuity');
    let n=0;
    function add(id){
      const serial=String(++n).padStart(20,'0');
      s.collection[id]={Standard:1,Holographic:0,Archive:0,Illustrator:0,"Full Art":0,prints:{Standard:[100]},serials:{Standard:[serial]}};
      return serial;
    }
    // The same subject belongs to two books. Only a second Luna Moth
    // should complete After Dark, even though the player owns every title.
    const first=add('luna');
    s.story.binderFiles={books:{'set:natural-history':{luna:first}},loose:[]};
    s.pinnedSets=[night.id,inventions.id];
    for(const c of night.cards)if(c.id!=='luna')add(c.id);
    if(mode==='both')for(const c of inventions.cards)if(c.id!=='cyanotype')add(c.id);
    if(!s.pocket.unlocked.includes('nightsignals'))s.pocket.unlocked.push('nightsignals');
    s.pocket.stock.nightsignals=1;
    e.save();
    window.dispatchEvent(new Event('atlas:restored'));
    OddSelectPack('nightsignals');
    // The deterministic Midnight wrapper starts with Cyanotype and
    // finishes with a duplicate Luna Moth. Criteria still use real serials.
    Math.random=()=>.12;
    return {cash:s.wallet.cents,night:e.deckPrize(night),inventions:e.deckPrize(inventions),total:night.cards.length};
  },mode);
  assert.equal(await page.locator('.shop-progress').innerText(),
    'After Dark · '+(expected.total-1)+' of '+expected.total+' slots filled');
  return {page,errors,expected};
}
async function tear(page){
  await page.locator('[data-stock-pack="midnight"]').tap();
  await page.locator('#pack-dialog [data-open="top"]').tap();
  await page.locator('.os-action').waitFor();
  const pulls=await page.evaluate(()=>OddEngine.opening.cards);
  assert.equal(pulls[0].id,'cyanotype');
  assert.equal(pulls.at(-1).id,'luna');
  assert.equal(pulls.at(-1).isNew,false);
}
async function advance(page) {
  const stage=page.locator('#pack-dialog .os-stage');
  const prior=await stage.getAttribute('aria-label');
  await page.locator('.os-action[aria-disabled="false"],.os-action:not([aria-disabled])').tap();
  await page.waitForFunction(prior=>document.querySelector('#pack-dialog .os-stage')?.getAttribute('aria-label')!==prior,prior);
  await page.locator('.os-action[aria-disabled="false"]').waitFor();
}
async function dismiss(page) {
  await page.locator('.oc-ceremony .oc-close').tap();
  await page.locator('.oc-ceremony').waitFor({state:'detached'});
  await page.waitForFunction(()=>!history.state?.oddAtlasReward);
}
test('Pack celebrations follow the specific print, even before the wrapper is filed',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  await t.test('A difficult twenty-slot binder displays and pays its $200 bounty exactly once',async t=>{
    const {page,errors}=await open(browser,t,'bounty');
    await page.setViewportSize({width:375,height:812});
    const cash=await page.evaluate(()=>{
      const deck=OddCatalogBrowser.collectingDecks().find(d=>d.title==='Marsupials & Monotremes');
      OddEngine.setPinned(deck.rewardKey,true);
      location.hash='decks/'+encodeURIComponent(deck.rewardKey);
      return OddEngine.state.wallet.cents;
    });
    const line=page.locator('.binder-cover .binder-bounty');
    await line.waitFor();
    assert.match(await line.innerText(),/Complete for \$200/);
    assert.match(await line.locator('.binder-odds').innerText(),/11 cards below 1%/);
    await page.evaluate(()=>{
      const deck=OddCatalogBrowser.collectingDecks().find(d=>d.title==='Marsupials & Monotremes');
      for(const card of deck.cards)OddEngine.grant(card.id);
    });
    const popup=page.locator('.oc-ceremony[open]');
    await popup.waitFor();
    assert.match(await popup.locator('.oc-payout').innerText(),/\+\$200/);
    assert.equal(await popup.locator('.oc-wallet-balance').innerText(),'Wallet balance · $'+((cash+20000)/100).toFixed(2));
    assert.equal(await popup.locator('.oc-wallet-status').innerText(),'Saved on this device');
    await popup.locator('.oc-main').tap();
    assert.equal(await popup.locator('.oc-cash-seal .oc-back-name').innerText(),'+$200');
    await popup.locator('.oc-main').tap();
    await popup.waitFor({state:'detached'});
    assert.match(await line.innerText(),/Earned \$200/);
    assert.equal(await page.evaluate(()=>OddEngine.state.wallet.cents),cash+20000);
    assert.deepEqual(errors,[]);
  });
  await t.test('Two books in reverse receipt order celebrate as each matching print appears',async t=>{
    const {page,errors,expected}=await open(browser,t,'both');
    await tear(page);
    assert.equal(await page.locator('.oc-ceremony').count(),0);
    await advance(page);
    await advance(page);
    const popup=page.locator('.oc-ceremony[open]');
    await popup.waitFor();
    assert.equal(await popup.locator('.oc-title').innerText(),'Human Ingenuity');
    assert.match(await popup.locator('.oc-total').first().innerText(),/Cyanotype/);
    assert.ok(await popup.locator('.oc-particles-mastery i').count()>0);
    assert.ok(await popup.locator('.oc-main').evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight),
      'the celebration action must fit the phone without scrolling');
    await dismiss(page);
    assert.equal(await page.evaluate(()=>OddEngine.opening.index),0);
    assert.equal(await page.evaluate(()=>OddEngine.peekReward().deck.title),'After Dark');
    for(let i=1;i<7;i++) {
      assert.equal(await popup.count(),0,'unrevealed cards must not be spoiled');
      await advance(page);
    }
    await popup.waitFor();
    assert.equal(await popup.locator('.oc-title').innerText(),'After Dark');
    assert.match(await popup.locator('.oc-total').first().innerText(),/Luna Moth/);
    assert.ok((await popup.locator('.oc-payout').allTextContents()).some(s=>s.includes('$'+expected.night/100+' ')));
    await popup.locator('.oc-main').tap();
    await popup.locator('.oc-obverse .ob-card').waitFor();
    await popup.locator('.oc-main').tap();
    await page.waitForFunction(()=>!document.querySelector('.oc-ceremony')&&!history.state?.oddAtlasReward);
    const balance=expected.cash+expected.night+expected.inventions;
    assert.equal(await page.evaluate(()=>OddEngine.state.wallet.cents),balance);
    await page.locator('.os-previous').tap();
    await advance(page);
    assert.equal(await popup.count(),0);
    await page.locator('.os-action').tap();
    await page.locator('#pack-dialog .ot-tear').waitFor();
    assert.equal(await page.evaluate(()=>OddEngine.peekReward()),null);
    assert.equal(await page.evaluate(()=>OddEngine.state.wallet.cents),balance);
    assert.deepEqual(errors,[]);
  });
  for(const mode of ['close','reload'])await t.test('Undisplayed completion survives '+mode, async t=>{
    const {page,errors,expected}=await open(browser,t,mode);
    await tear(page);
    if(mode==='close')await page.locator('#pack-dialog [data-close]').tap();
    else await page.reload();
    const popup=page.locator('.oc-ceremony[open]');
    await popup.waitFor();
    assert.equal(await popup.locator('.oc-title').innerText(),'After Dark');
    assert.equal(await page.locator('.weekly-release[open]').count(),0);
    await dismiss(page);
    const balance=expected.cash+expected.night;
    assert.equal(await page.evaluate(()=>OddEngine.state.wallet.cents),balance);
    if(mode==='close'){
      // Refill the exact pocket after deliberately taking the print out.
      assert.equal(await page.evaluate(()=>{
        const e=OddEngine,state=e.state;
        return e.filePrint(state.story.binderFiles.books['set:after-dark'].luna,null,null);
      }),true);
      await tear(page);
      for(let i=0;i<8;i++)await advance(page);
      await popup.waitFor();
      assert.match(await popup.locator('.oc-kicker').textContent(),/refilled/);
      assert.equal(await popup.locator('.oc-payout').count(),0);
      assert.equal(await popup.locator('.oc-cash-amount').innerText(),'$'+expected.night/100+' previously credited');
      assert.equal(await popup.locator('.oc-wallet-balance').innerText(),'Wallet balance · $'+(balance/100).toFixed(2));
      assert.equal(await popup.locator('.oc-main').textContent(),'Continue');
      await popup.locator('.oc-main').tap();
      await page.waitForFunction(()=>!document.querySelector('.oc-ceremony'));
    }
    await page.reload();
    await page.locator('.shop-header').waitFor();
    assert.equal(await page.evaluate(()=>OddEngine.peekReward()),null);
    assert.equal(await page.evaluate(()=>OddEngine.state.wallet.cents),balance);
    assert.deepEqual(errors,[]);
  });
});
