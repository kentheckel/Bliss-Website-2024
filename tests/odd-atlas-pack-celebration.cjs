// Exercise the actual pack, filing, and ceremony UI with a disposable local save.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium,webkit} = require('playwright');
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
  if(mode==='bounty'||mode==='choices')return {page,errors};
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
    if(mode==='both'){
      // This collector is in the continuous opening flow, past the first-pack receipt.
      s.packsOpened=1;
      for(const c of inventions.cards)if(c.id!=='cyanotype')add(c.id);
    }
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
  const browser=await (process.env.WEBKIT ? webkit.launch({executablePath:process.env.WEBKIT_PATH}) :
    chromium.launch({executablePath:process.env.CHROMIUM_PATH}));
  t.after(()=>browser.close());
  await t.test('The Great Wave offers only empty pockets and never swaps a newly occupied one',async t=>{
    const {page,errors}=await open(browser,t,'choices');
    await page.setViewportSize({width:320,height:568});
    await page.evaluate(()=>{
      OddEngine.setPinned('field-trip',true);
      Math.random=()=>251/501;
    });
    await page.locator('[data-stock-pack="midnight"]').tap();
    await page.locator('#pack-dialog [data-open="top"]').tap();
    for(let i=0;i<4;i++)await advance(page);
    const toggle=page.locator('.wp-choose'),panel=page.locator('.wp-choices');
    const original=await page.evaluate(()=>OddEngine.opening.cards[2]);
    assert.equal(original.id,'greatwave');
    await toggle.tap();
    assert.equal(await panel.locator('.wp-option').count(),3);
    const next=await page.locator('.os-action').boundingBox();
    assert.ok(next.y+next.height<=568);
    await page.keyboard.press('Escape');
    await toggle.waitFor();
    await toggle.tap();
    // Another tab places a second copy while the player considers the list.
    const other=await page.evaluate(()=>{
      const e=OddEngine;
      e.grant('greatwave');
      const copy=e.state.collection.greatwave.serials.Standard.at(-1);
      const deck=OddCatalogBrowser.collectingDecks().find(d=>d.title==='Artists at Work');
      return e.filePrint(copy,deck,deck.cards.find(c=>c.id==='greatwave')) && copy;
    });
    assert.ok(other);
    await panel.locator('.wp-option').filter({hasText:'Artists at Work'}).tap();
    await page.locator('.wp-error').waitFor();
    assert.match(await toggle.innerText(),/1 other binder/);
    await toggle.tap();
    assert.doesNotMatch(await panel.innerText(),/Artists at Work/);
    await advance(page);
    assert.equal(await panel.count(),0);
    assert.deepEqual(await page.evaluate(()=>{
      const books=OddEngine.state.story.binderFiles.books;
      return [books['set:field-trip'].greatwave,books['atlas:Arts & Music/Artists at Work'].greatwave];
    }),[original.serial,other]);
    assert.deepEqual(errors,[]);
  });
  await t.test('Swipe keeps the default, then a reviewed pull can finish another binder once',async t=>{
    const {page,errors}=await open(browser,t,'choices');
    await page.setViewportSize({width:375,height:812});
    const expected=await page.evaluate(()=>{
      const e=OddEngine,second=OddCatalogBrowser.collectingDecks().find(d=>d.id==='desk-drawer-ii');
      // File the other 24 prints into II first. Pinning the original afterwards
      // sends the new Bubble Wrap there, leaving a real choice on card two.
      e.campaignTransaction((s,credit)=>{
        s.pinnedSets=[second.id];
        for(const card of second.cards)if(card.id!=='bubblewrap')credit(card.id,'Standard');
      });
      e.setPinned(second.id,false);
      e.setPinned('desk-drawer',true);
      window.dispatchEvent(new Event('atlas:restored'));
      Math.random=()=>.12;
      return {title:second.title,cash:e.state.wallet.cents+e.deckPrize(second)};
    });
    await page.locator('[data-stock-pack="midnight"]').tap();
    await page.locator('#pack-dialog [data-open="top"]').tap();
    await advance(page); // extract
    await advance(page); // flip
    await advance(page); // second pull
    const serial=await page.evaluate(()=>OddEngine.opening.cards[1].serial);
    const placement=()=>page.evaluate(()=>{
      const books=OddEngine.state.story.binderFiles.books;
      return [books['set:desk-drawer']?.bubblewrap,books['set:desk-drawer-ii']?.bubblewrap];
    });
    const trigger=page.locator('.wp-choose'),panel=page.locator('.wp-choices');
    assert.deepEqual(await placement(),[serial,undefined]);
    assert.match(await trigger.innerText(),/2 other binders/i);
    assert.match(await trigger.innerText(),/1\/20/,'keep the third pull hidden');
    assert.match(await trigger.innerText(),/Finish Desk Drawer · II/);
    assert.equal(await panel.isVisible(),false);
    const stage=page.locator('.os-stage');
    const {x,y,width,height}=await stage.boundingBox();
    await page.mouse.move(x+width*.75,y+height/2);
    await page.mouse.down();
    await page.mouse.move(x+width*.25,y+height/2,{steps:4});
    await page.mouse.up();
    assert.match(await stage.getAttribute('aria-label'),/^Card 3 /);
    assert.deepEqual(await placement(),[serial,undefined]);
    await page.locator('.os-previous').tap();
    const next=page.locator('.os-action'),before=await next.boundingBox();
    await trigger.tap();
    const after=await next.boundingBox();
    assert.ok(after.y+after.height<=page.viewportSize().height && Math.abs(after.y-before.y)<2,
      'Next card stays visible and in the same place while choosing a binder');
    assert.equal(await panel.locator('.wp-option').count(),3);
    assert.match(await panel.locator('.is-current').innerText(),/Desk Drawer[\s\S]*2\/20/);
    const target=panel.locator('.wp-option').filter({hasText:expected.title});
    assert.match(await target.innerText(),/24\s*→\s*25/);
    await panel.locator('.wp-close').tap();
    assert.equal(await panel.isVisible(),false);
    assert.deepEqual(await placement(),[serial,undefined]);
    // A regular move should update the strip immediately and leave the
    // original pocket open. The player can change their mind on this card.
    await trigger.tap();
    await panel.locator('.wp-option').filter({hasText:'The Midnight Collection'}).tap();
    assert.match(await trigger.innerText(),/The Midnight Collection[\s\S]*1\/61/);
    assert.deepEqual(await placement(),[undefined,undefined]);
    await trigger.tap();
    assert.match(await panel.locator('.wp-option').filter({hasText:/Desk Drawer(?! · II)/}).innerText(),/1\s*→\s*2\/20/);
    await target.tap();
    const popup=page.locator('.oc-ceremony[open]');
    await popup.waitFor();
    assert.equal(await popup.locator('.oc-title').innerText(),expected.title);
    assert.match(await popup.locator('.oc-total').first().innerText(),/Bubble Wrap/);
    await dismiss(page);
    assert.deepEqual(await placement(),[undefined,serial]);
    assert.equal(await trigger.isVisible(),false,'leave a newly completed binder intact');
    assert.equal(await page.evaluate(()=>OddEngine.opening.index),2,'review must not rewind the pack');
    for(let i=2;i<7;i++)await advance(page);
    await page.locator('.os-action').tap();
    await page.locator('.wp-gains').waitFor();
    assert.equal(await page.locator('.wp-run').count(),0);
    const receipt=page.locator('.wp-gain.wp-finished');
    assert.match(await receipt.innerText(),/Desk Drawer · II/);
    assert.match(await receipt.innerText(),/Bubble Wrap/);
    assert.equal(await page.locator('.summary-row').count(),7);
    await page.reload();
    await page.locator('.shop-header').waitFor();
    assert.deepEqual(await placement(),[undefined,serial]);
    assert.equal(await page.evaluate(()=>OddEngine.peekReward()),null);
    assert.equal(await page.evaluate(()=>OddEngine.state.wallet.cents),expected.cash);
    assert.deepEqual(errors,[]);
  });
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
