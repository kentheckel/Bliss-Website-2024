// node --test tests/odd-atlas-commerce-navigation.cjs
// Exercise the game offline. The market is a read-only fixture, including on return.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {existsSync}=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../games/odd-atlas');
const listings=Array.from({length:26},(_,i)=>({
  subject:'luna',finish:'Standard',grade:300000+i,ask:500+i,
  serial:i.toString(16).padStart(20,'0'),seller:'seller'
}));
const market={profile:'me',profiles:{seller:{name:'Sample Seller'}},listings,sales:[],notices:[],auctions:[],bounties:[],proceeds:0};

test('Commerce navigation',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  async function scene(t,book=market){
    const page=await browser.newPage({viewport:{width:375,height:812},reducedMotion:'reduce',serviceWorkers:'block'});
    const errors=[];
    t.after(async()=>{await page.close();assert.deepEqual(errors,[]);});
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(6000);
    await page.route('**/*',route=>{
      const req=route.request(),u=new URL(req.url());
      if(u.host!=='localhost')return route.abort();
      if(u.pathname==='/api/odd-market'){
        if(u.searchParams.get('op')==='save')return route.fulfill({json:{guest:true}});
        if(req.method()==='POST'){
          const {action}=req.postDataJSON();
          if(!['social','interest'].includes(action))errors.push('Unexpected transaction '+action);
          return route.fulfill({json:{incoming:0,unread:0,count:1}});
        }
        return route.fulfill({json:book});
      }
      if(!u.pathname.startsWith('/games/odd-atlas/'))return route.abort();
      const file=path.resolve(root,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
      return file.startsWith(root+path.sep)&&existsSync(file)?route.fulfill({path:file}):route.abort();
    });
    await page.goto('http://localhost/games/odd-atlas/');
    await page.locator('.shop-header').waitFor();
    return page;
  }

  await t.test('card hunt opens over the exact listing, then refreshes funds and price before review',async t=>{
    const data={...market,listings:[{...listings[0],ask:1}]};
    const p=await scene(t,data);
    await p.evaluate(()=>{
      Object.defineProperty(OddAccount,'signedIn',{value:true});
      OddEngine.state.wallet.cents=0;
      WikiMarket.open();
    });
    await p.locator('.mx-cover').first().click();
    const hunt=p.locator('[data-market-earn=daily]');
    assert.equal(await hunt.innerText(),'Open card hunt');
    await hunt.click();
    await p.locator('dialog.atlas-browser[open]').waitFor();
    await p.keyboard.press('Escape');
    await p.evaluate(()=>{OddEngine.state.wallet.cents=10;});
    data.listings[0].ask=5;
    await p.getByRole('button',{name:'Back to listing'}).click();
    await p.locator('.mx-ask .mx-price',{hasText:'$0.05'}).waitFor();
    assert.ok(await p.getByRole('button',{name:'Review purchase'}).isEnabled());
    assert.match(await p.locator('.mx-facts').innerText(),/00000000/);
    assert.equal(await hunt.count(),0);
    assert.equal(await p.locator('dialog[open]').count(),1);
  });

  await t.test('Back after funding drops sold peers and keeps the current asking price',async t=>{
    const data={...market,listings:[{...listings[0],ask:800},{...listings[1],ask:1000}]};
    const p=await scene(t,data);
    await p.evaluate(()=>{
      Object.defineProperty(OddAccount,'signedIn',{value:true});
      OddEngine.state.wallet.cents=0;
      WikiMarket.open();
    });
    await p.locator('.mx-query input').fill('Luna');
    await p.getByRole('button',{name:/Compare copies/}).click();
    await p.locator('.mx-cover').first().click();
    await p.locator('[data-market-earn=sale]').click();
    data.listings=[{...listings[0],ask:900}];
    await p.evaluate(()=>{OddEngine.state.wallet.cents=830;});
    await p.getByRole('button',{name:'Back to listing'}).click();
    await p.locator('.mx-price',{hasText:'$9.00'}).waitFor();
    await p.getByRole('button',{name:'← Back',exact:true}).click();
    assert.equal(await p.locator('.mx-cover').count(),1);
    await p.locator('.mx-cover').click();
    assert.equal(await p.locator('.mx-price').innerText(),'$9.00');
    assert.equal(await p.getByRole('button',{name:'Review purchase'}).isDisabled(),true);
    await p.getByRole('button',{name:'← Back',exact:true}).click();
    await p.getByRole('button',{name:'← Back to results'}).click();
    assert.equal(await p.locator('.mx-query input').inputValue(),'Luna');
  });

  await t.test('seller returns to the current ask after an offer refresh',async t=>{
    const data={...market,listings:[{...listings[0],ask:800}],swaps:[]};
    const p=await scene(t,data);
    await p.evaluate(()=>{
      Object.defineProperty(OddAccount,'signedIn',{value:true});
      OddEngine.state.wallet.cents=830;
      WikiMarket.open();
    });
    await p.locator('.mx-cover').first().click();
    await p.locator('[data-listing-seller]').click();
    await p.locator('.mx-cover').first().click();
    await p.locator('[data-offer-trade]').click();
    data.listings[0].ask=900;
    await p.getByRole('button',{name:'Back to listing',exact:true}).click();
    await p.locator('.mx-price',{hasText:'$9.00'}).waitFor();
    await p.getByRole('button',{name:'← Back',exact:true}).click();
    await p.getByRole('button',{name:'Back to listing',exact:true}).click();
    assert.equal(await p.locator('.mx-price').innerText(),'$9.00');
    assert.ok(await p.getByRole('button',{name:'Review purchase'}).isDisabled());
  });

  await t.test('a sale cannot substitute another print for a missing listing',async t=>{
    const data={...market,listings:[{...listings[0],ask:2000}]};
    const p=await scene(t,data);
    await p.evaluate(()=>{
      Object.defineProperty(OddAccount,'signedIn',{value:true});
      OddEngine.state.wallet.cents=0;
      WikiMarket.open();
    });
    await p.locator('.mx-query input').fill('Luna');
    await p.locator('.mx-cover').first().click();
    await p.locator('[data-market-earn=sale]').click();
    data.listings=[listings[1]];
    await p.getByRole('button',{name:'Back to listing'}).click();
    await p.locator('.mx-status',{hasText:'no longer available'}).waitFor();
    assert.equal(await p.locator('.mx-query input').inputValue(),'Luna');
    assert.equal(await p.locator('.mx-detail').count(),0);
  });

  await t.test('auction shortfall rechecks the lot and current minimum after Challenges or Sell',async t=>{
    const lot={...listings[1],id:'abc',price:1200,ends:new Date(Date.now()+3600000).toISOString()};
    const data={...market,auctions:[lot]};
    const p=await scene(t,data);
    await p.evaluate(()=>{
      Object.defineProperty(OddAccount,'signedIn',{value:true});
      OddEngine.state.wallet.cents=0;
      WikiMarket.open();
    });
    await p.locator('[data-mode=auctions]').click();
    await p.locator('.mx-cover').first().click();
    await p.getByRole('button',{name:'View challenges'}).click();
    await p.locator('.challenge-board[open]').waitFor();
    lot.price=1999;lot.leader='another player';
    await p.getByRole('button',{name:'Back to auction'}).click();
    await p.locator('.mx-notes',{hasText:'$20.00 more'}).waitFor();
    await p.locator('[data-market-earn=sale]').click();
    await p.evaluate(()=>{OddEngine.state.wallet.cents=5000;});
    await p.getByRole('button',{name:'Back to auction'}).click();
    const bid=p.locator('.mx-offer input');
    assert.equal(await bid.getAttribute('min'),'20.00');
    assert.equal(await bid.inputValue(),'');
    assert.equal(await p.locator('.mx-funding').count(),0);
  });

  await t.test('a cash shortfall opens either counter and returns to the selected booster box',async t=>{
    const p=await scene(t);
    await p.evaluate(()=>{OddEngine.state.wallet.cents=0;WikiOpenShop('midnight');});
    await p.locator('[data-qty="20"]').click();
    assert.ok(await p.locator('[data-buy]').isDisabled());
    for(const mode of ['sale','daily']){
      await p.locator('[data-earn="'+mode+'"]').click();
      const counter=p.locator('dialog.counter-dlg[open]');
      assert.equal(await counter.locator('h2').innerText(),mode==='sale'?'Sell cards':'Challenges');
      if(mode==='daily'){
        await counter.locator('[data-goal=lostFound] .job-play').waitFor();
        await counter.getByRole('button',{name:/Weekly/}).click();
        await counter.locator('[data-goal=tour] .job-play').waitFor();
        await p.evaluate(()=>{OddEngine.state.wallet.cents=10000000;});
      }
      await counter.getByRole('button',{name:'Close',exact:true}).click();
      const target=mode==='sale'?'[data-earn="sale"]':'[data-qty="20"],[data-buy]';
      await p.waitForFunction(selector=>document.activeElement.matches(selector),target);
      assert.equal(await p.locator('[data-qty="20"]').getAttribute('aria-pressed'),'true');
      assert.equal(await p.locator('[data-buy]').getAttribute('data-buy'),'midnight');
    }
    await p.locator('[data-earn]').first().waitFor({state:'detached'});
    assert.doesNotMatch(await p.locator('.market-help').innerText(),/more in game cash/);
  });

  await t.test('Play opens the Archive challenge even if the shop already covers that room',async t=>{
    const p=await scene(t);
    for(let visit=0;visit<2;visit++){
      await p.evaluate(()=>{OddEngine.state.wallet.cents=0;WikiOpenShop('midnight');});
      await p.getByRole('button',{name:'View challenges',exact:true}).click();
      await p.locator('.challenge-board [data-goal=lostFound] .job-play').click();
      await p.locator('.lf-ticket').waitFor();
      await p.locator('dialog[open]').first().waitFor({state:'hidden'});
      assert.equal(new URL(p.url()).hash,'#story/lost-found');
    }
  });

  await t.test('seller round trip keeps exact print, comparison page and browse filters',async t=>{
    const p=await scene(t);
    await p.evaluate(()=>WikiMarket.open());
    await p.locator('.mx-query input').fill('Luna');
    await p.locator('.mx-filter-toggle').click();
    await p.locator('.mx-search select').nth(1).selectOption('high');
    await p.getByRole('button',{name:/Compare copies/}).click();
    await p.getByRole('button',{name:'Show more cards'}).click();
    await p.locator('.mx-cover').nth(25).click();
    const print=p.locator('.mx-facts');
    assert.match(await print.innerText(),/00000000/);
    await p.locator('[data-listing-seller]').click();
    await p.locator('.mx-cover').nth(2).click();
    assert.match(await print.innerText(),/00000002/);
    await p.getByRole('button',{name:'← Back',exact:true}).click();
    await p.getByRole('button',{name:'Back to listing',exact:true}).click();
    assert.match(await print.innerText(),/00000000/);
    assert.equal(await p.locator('[data-listing-seller]:focus').count(),1);
    await p.getByRole('button',{name:'← Back',exact:true}).click();
    assert.equal(await p.locator('.mx-cover').count(),26);
    assert.equal(await p.locator('.mx-cover').nth(25).evaluate(el=>document.activeElement===el),true);
    await p.getByRole('button',{name:'← Back to results'}).click();
    assert.equal(await p.locator('.mx-query input').inputValue(),'Luna');
    assert.equal(await p.locator('.mx-search select').nth(1).inputValue(),'high');
    assert.equal(await p.locator('.mx-cover:focus').count(),1);
  });

  await t.test('Sell and Bulk list open filed matches and restore search, protections and custom asks',async t=>{
    const p=await scene(t);
    await p.evaluate(()=>{
      OddEngine.campaignTransaction((state,credit)=>{
        for(let i=0;i<4;i++){
          const serial=String(i+1).repeat(20);
          // Same grade keeps the treatment identical, even when the catalog changes.
          credit('luna','Standard',300000,false,serial);
          (state.story.binderFiles??={books:{},loose:[]}).loose.push(serial);
        }
        return true;
      },true);
      Object.defineProperty(OddAccount,'signedIn',{value:true});
      WikiMarket.open();
    });
    await p.locator('[data-mode=list]').click();
    const search=p.locator('.mx-sell-search input[type=search]');
    await search.fill('Luna');
    await p.locator('.mx-sell-keep summary').first().click();
    async function roundTrip(needle){
      await p.getByRole('button',{name:'Manage filed prints in My Cards'}).click();
      await p.locator('[data-visit-return]').waitFor();
      assert.equal(await p.locator('dialog[open]').count(),0);
      assert.equal(await p.locator('.copy-controls input').inputValue(),needle);
      assert.equal(await p.locator('select[aria-label="Copy status"]').inputValue(),'filed');
      await p.locator('[data-visit-return]').click();
      await p.locator('.mx-sell-heading').waitFor();
      assert.equal(await p.locator('dialog[open]').count(),1);
    }
    await roundTrip('Luna');
    assert.equal(await search.inputValue(),'Luna');
    assert.equal(await p.locator('.mx-sell-keep[open]').count(),1);
    await p.getByRole('button',{name:'Bulk list cards'}).click();
    const prices=p.locator('.bl-field input');
    assert.equal(await prices.count(),3);
    await prices.first().fill('9.99');
    await p.locator('.bl-pick input').last().uncheck();
    const bulk=p.locator('.bl-tools input[type=search]');
    await bulk.fill('Moth');
    await p.locator('.bl-tools [aria-expanded]').click();
    await p.locator('.bl-tools select').last().selectOption('name');
    await p.locator('.bl-scope-toggle').click();
    await roundTrip('Moth');
    assert.equal(await bulk.inputValue(),'Moth');
    assert.equal(await prices.first().inputValue(),'9.99');
    assert.equal(await p.locator('.bl-pick input').last().isChecked(),false);
    assert.equal(await p.locator('.bl-rules.bl-open').count(),1);
    assert.equal(await p.locator('.bl-tools.bl-open select').last().inputValue(),'name');
    assert.equal(await p.locator('.bl-review').count(),0);
    await p.getByRole('button',{name:'Review listings'}).click();
    await p.getByRole('button',{name:'Keep editing'}).click();
    // A changed player must never inherit the previous seller's pending asks.
    await p.route('**/api/odd-market',r=>r.fulfill({json:{...market,profile:'other'}}));
    await roundTrip('Moth');
    assert.equal(await bulk.inputValue(),'');
    assert.equal(await p.locator('.bl-custom').count(),0);
  });

  await t.test('an empty batch opened above the counter returns without stale dialogs',async t=>{
    const p=await scene(t);
    await p.evaluate(()=>{
      Object.defineProperty(OddAccount,'signedIn',{value:true});
      WikiOpenShop('midnight');
    });
    await p.locator('[data-earn=sale]').click();
    await p.getByRole('button',{name:'Bulk list cards'}).click();
    await p.getByRole('button',{name:'View filed prints in My Cards'}).click();
    await p.locator('[data-visit-return]').waitFor();
    assert.equal(await p.locator('dialog[open]').count(),0);
    await p.locator('[data-visit-return]').click();
    await p.locator('.bl-empty').waitFor();
    assert.equal(await p.locator('dialog[open]').count(),1);
    await p.locator('dialog[open] .store-close').click();
    assert.equal(await p.locator('dialog[open]').count(),0);
  });

  await t.test('Wanted routes to loose Standards with the right sort and safely handles rollover',async t=>{
    const p=await scene(t);
    await p.evaluate(()=>{
      OddEngine.grant('luna');
      OddEngine.state.story.redLink={found:true,trust:12};
      window.setWeek=w=>{Date.now=()=>Date.UTC(2026,11,28)+w*604800000;};
    });
    for(const [week,id,sort] of [[0,'creases','high'],[1,'photos','low'],[2,'dots','copies'],[2,'stack','copies']]){
      await p.evaluate(week=>{window.setWeek(week);WikiNight.open('bounties');},week);
      await p.locator('[data-job="'+id+'"] '+(id==='stack'?'.nw-pile':'button.nw-slot')).first().click();
      const heading=await p.locator('.nr-body h2').innerText();
      await p.getByRole('button',{name:'View loose Standards in My Cards'}).click();
      await p.locator('[data-visit-return]').waitFor();
      assert.deepEqual(await p.locator('.copy-controls select').evaluateAll(els=>els.map(e=>e.value)),['loose','Standard',sort]);
      if(id==='dots')await p.evaluate(()=>window.setWeek(3));
      await p.locator('[data-visit-return]').click();
      assert.equal(await p.locator('.nr-room[open] .nr-body h2').innerText(),id==='dots'?'Wanted':heading);
      assert.equal(await p.locator('.nr-room[open] .nr-give').count(),0);
    }
  });
});
