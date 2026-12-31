// CHROMIUM_PATH=/path/to/chromium node --test tests/wikitcg-edition-market.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';

const {chromium}=createRequire(import.meta.url)('playwright');
const read=name=>readFileSync(new URL('../games/odd-atlas/'+name,import.meta.url),'utf8');

test('edition finder, friend matches and sale locks all check the physical print',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}));
  await page.goto('https://game.example/games/odd-atlas/');
  const assets=[...read('index.html').matchAll(/data-game="([^"]+)"/g)].map(m=>m[1]);
  const files=[...assets.slice(0,assets.indexOf('engine.js')+1),'decks.js','card-almanac.js','market-history.js',
    'collection-value.js','collector-market.js','inspect-card.js','celebration.js','binder.js','binder-sales.js','compare.js'];
  await page.addScriptTag({content:files.map(read).join('\n;\n')});
  const {id,serial}=await page.evaluate(()=>{
    const deck=OddCatalogBrowser.collectingDecks().find(d=>d.rewardKey==='edition:wood');
    const card=deck.cards.find(c=>c.article==='Woodworking');
    const listings=['','','zwood'].map((stamp,i)=>({
      subject:card.id,finish:i?'Full Art':'Standard',grade:100+i,ask:i===2?1299:1,
      serial:'m'+String(i).padStart(19,'0')+stamp,seller:'friend'
    }));
    window.fixture={deck,card,listings};
    OddEngine.state.wallet.cents=10000;
    OddEngine.state.packsOpened=120;
    window.fetch=async()=>new Response(JSON.stringify({profile:'me',listings,offers:[],sales:[]}));
    window.OddAccount={signedIn:true,trade:async(...args)=>{window.purchase=args;}};
    OddCatalogBrowser.showCardRoutes(card,OddEngine,()=>{},deck,()=>{});
    return {id:card.id,serial:listings[2].serial};
  });
  assert.equal(await page.locator('.finder-market-status b').innerText(),'$12.99');
  await page.locator('.wp-offer').click();
  await page.locator('.mx-offer select').waitFor();
  assert.deepEqual(await page.locator('.mx-offer option').evaluateAll(opts=>opts.map(o=>o.value)),['Full Art/wood']);
  await page.locator('.collector-market-room .store-close').click();
  await page.locator('.finder-market-link').click();
  await page.locator('.mx-cover').click(); // Strict locator fails if a cheaper wrong edition survived.
  await page.locator('.mx-ask button').first().click();
  await page.locator('.mx-buy button').click();
  assert.deepEqual(await page.evaluate(()=>window.purchase),['buy',{serial,ask:1299},{pocket:{key:'edition:wood',id}}]);
  await page.locator('.collector-market-room .store-close').click();

  const result=await page.evaluate(()=>{
    const {deck,card,listings}=fixture,state=OddEngine.state,slots={};
    state.story.binderFiles={books:{[deck.rewardKey]:slots},loose:[]};
    for(const [i,c] of deck.cards.entries()){
      if(c.id===card.id)continue;
      const serial=slots[c.id]='w'+String(i).padStart(19,'0')+'zwood';
      state.collection[c.id]={'Full Art':1,serials:{'Full Art':[serial]},prints:{'Full Art':[100]}};
    }
    const groups=WikiCompare.compare({relation:'friend',collection:listings,forTrade:[listings[0]]},state);
    const matches=groups.last.find(g=>g.deck===deck).matches.map(m=>m.copy.serial);
    // A past completion protects spare Woodcuts, while ordinary prints remain sellable.
    state.wallet.deckHonors[deck.rewardKey]={seen:true,cents:deck.prizeCents};
    state.story.binderSalePolicy='all';
    const copies=[...listings,{...listings[1],serial:'u'.repeat(20),grade:10}];
    const row=state.collection[card.id]={prints:{},serials:{}};
    for(const c of copies){
      (row.serials[c.finish]??=[]).push(c.serial);
      (row.prints[c.finish]??=[]).push(c.grade);
      row[c.finish]=row.serials[c.finish].length;
      state.story.binderFiles.loose.push(c.serial);
    }
    const guard=WikiBinderSales.locks(state);
    const allowed=WikiBinderSales.plan(copies,{guard}).allowed.map(c=>c.serial);
    const buyback=OddExchange.offers([card],state.collection,'each',guard).flatMap(r=>r.copies.map(c=>c.serial));
    WikiMarket.open();
    return {matches,allowed,buyback,ordinary:listings[1].serial};
  });
  assert.deepEqual(result.matches,[serial]);
  assert.equal(result.allowed.length,3);
  assert.ok(!result.allowed.includes(serial));
  assert.deepEqual(result.buyback,[result.ordinary]);
  await page.locator('.mx-filter-toggle').click();
  await page.getByRole('button',{name:/Missing.*binders/i}).click();
  assert.match(await page.locator('.mx-cover').getAttribute('aria-label'),/Woodcut/);
  assert.deepEqual(errors,[]);
});
