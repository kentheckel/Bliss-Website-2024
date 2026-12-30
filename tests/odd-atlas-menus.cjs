// node --test tests/odd-atlas-menus.cjs   (requires Playwright Chromium)
// Local game assets only. No account requests or trades leave the test browser.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const path = require('node:path');
const { existsSync } = require('node:fs');
const game = path.resolve(__dirname, '../games/odd-atlas');
const url = 'http://localhost/games/odd-atlas/';
const listings = ['cube','aurora','opal','nautilus','greatwave','astrolabe','wombat','amber','pulsar','luna','theremin','origami'].map((subject,i)=>({
  subject, serial:String(40+i).repeat(10), grade:123456+i, ask:1000+i*100,
  finish:i%2?'Holographic':'Standard', dealer:'Local Dealer', seller:'local'
}));
const market = { listings, profile:'test', profiles:{test:{name:'Local Collector'}}, sales:[], notices:[], bounties:[], auctions:[] };

test('WikiTCG menus work with a local account and market', async t=>{
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  for (const [width,height] of [[320,670],[375,812],[768,1024],[1024,768],[1366,856]]) {
    await t.test(width+'px', async t=>{
      const page=await browser.newPage({viewport:{width,height},hasTouch:width<=1024,serviceWorkers:'block'});
      t.after(()=>page.close());
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      page.setDefaultTimeout(8000);
      const book={...market,notices:[{id:1,lot:'test-lot',message:'You were outbid.',seen:false}],
        auctions:[{...listings[0],id:'test-lot',price:1200,ends:new Date(Date.now()+3600000).toISOString()}]};
      await page.route('**/*',route=>{
        const request=route.request(),u=new URL(request.url());
        if(u.host!=='localhost')return route.abort();
        if(u.pathname==='/api/odd-market'){
          if(u.searchParams.get('op')==='save')return route.fulfill({status:401,json:{}});
          if(request.method()==='POST'){
            const {action,input}=request.postDataJSON();
            if(action==='social' && input.op==='summary')return route.fulfill({json:{incoming:0,unread:0}});
            if(action!=='interest')errors.push('Unexpected trade');
            return route.fulfill({json:{count:1}});
          }
          return route.fulfill({json:book});
        }
        const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
        if(!file.startsWith(game+path.sep)||!existsSync(file))return route.abort();
        return route.fulfill({path:file});
      });
      const click=selector=>page.locator(selector).first().click();
      const byText=text=>page.getByText(text,{exact:true}).first().click();
      const checkWidth=async()=>assert.equal(await page.evaluate(()=>{
        const view=[...document.querySelectorAll('dialog[open]')].at(-1)||document.documentElement;
        return view.scrollWidth-view.clientWidth;
      }),0);
      await page.goto(url);
      await page.waitForSelector('.shop-header',{timeout:20000});
      await page.evaluate(()=>{
        Object.defineProperty(OddAccount,'signedIn',{value:true});
        OddEngine.state.wallet.cents=151225;
        OddEngine.state.story.binderFiles={books:{},loose:['1'.repeat(20),'2'.repeat(20)]};
        OddEngine.state.collection.cube={Standard:2,prints:{Standard:[234567,345678]},serials:{Standard:['1'.repeat(20),'2'.repeat(20)]}};
      });
      if(width<=1024){
        await page.evaluate(async()=>{await WikiMarket.book();});
        const bell=page.locator('#auction-bell');
        const rect=await bell.boundingBox(),shop=await page.locator('.mast-shop').boundingBox();
        if(width>=768){
          assert.ok(rect.width>=48 && rect.height>=48);
          assert.ok(rect.x-(shop.x+shop.width)>=8);
          assert.ok((await page.locator('.mast-ledger button:last-child').boundingBox()).y-(rect.y+rect.height)>=8);
        }
        assert.equal(await bell.locator('span').innerText(),'1');
        const inbox=page.getByRole('dialog',{name:'Notifications'});
        for(const target of [await bell.locator('svg').boundingBox(),await bell.locator('span').boundingBox(),{x:rect.x,y:rect.y,width:4,height:rect.height}]){
          await page.touchscreen.tap(target.x+target.width/2,target.y+target.height/2);
          await inbox.getByText(/You were outbid/).waitFor();
          assert.equal(await page.locator('#guide-dialog[open], .mx-rail:visible').count(),0);
          await checkWidth();
          await inbox.getByRole('button',{name:'Close'}).tap();
        }
        await page.evaluate(()=>{(OddEngine.state.story.club??={}).wishes=['cube'];});
        await bell.tap();
        await inbox.getByText('On your wishlist').waitFor();
        await inbox.getByText(/Rubik.*Standard/).tap();
        await inbox.getByText('Review purchase').waitFor();
        await inbox.getByText('← Back').tap();
        await inbox.getByText(/You were outbid/).tap();
        await inbox.getByText('Review maximum bid').waitFor();
        await inbox.getByText('← Back').tap();
        await inbox.getByText('Mark all read').tap();
        await inbox.getByText('Clear the unread count.').waitFor();
        await inbox.getByRole('button',{name:'Close'}).tap();
        await page.locator('.mast-shop').tap();
        await page.locator('#guide-dialog .store-close').tap();
      }
      const checkCollect=async(selector,label,ink,paper)=>{
        const button=page.locator(selector).first();
        await button.waitFor();
        assert.equal(await button.textContent(),label);
        assert.deepEqual(await button.evaluate(el=>{
          const css=getComputedStyle(el);
          return [css.color,css.webkitTextFillColor,css.backgroundColor,css.opacity];
        }),[ink,ink,paper,'1']);
      };
      await page.evaluate(()=>{
        const s=OddEngine.state;
        s.pocket.mounts=[{id:s.pocket.equipped,since:Date.now()-61000},null];
        window.refillBaseline=OddEngine.stock().total;
        OddSelectPack(Object.keys(OddEngine.stock().stock).find(id=>OddEngine.stock().stock[id]));
      });
      const pine='rgb(23, 62, 51)';
      await page.waitForFunction(()=>OddEngine.stock().total>window.refillBaseline);
      assert.equal(await page.locator('button[data-mount-slot]').count(),0);
      await click('.mast-shop');
      await checkWidth();
      // A traveling merchant may now be the first purchasable shelf.
      const firstPack=page.locator('.travel-wares [data-product], .market-tile').first();
      assert.ok((await firstPack.boundingBox()).y < height/2);
      await click('[data-show-gear]');
      await checkWidth();
      assert.equal(await page.locator('.upgrade-grid progress').count(),3);
      await page.evaluate(()=>{
        const s=OddEngine.state;
        s.packsOpened=25;
        const d=OddCatalogBrowser.collectingDecks().find(d=>OddEngine.gear.qualifies(d));
        s.wallet.deckHonors[d.rewardKey]={cents:20};
      });
      await click('[data-show-gear]');
      await click('.earned summary');
      await checkCollect('[data-earned]','Collect','rgb(255, 255, 255)',pine);
      await checkWidth();
      await click('[data-gear="reserve"] >> xpath=../summary');
      await click('[data-gear="reserve"] + [data-cancel]');
      assert.equal(await page.evaluate(()=>OddEngine.state.wallet.cents),151225);
      await click('[data-aisle="20"]');
      assert.equal(await page.locator('.daily-offer').isVisible(),false);
      assert.ok((await page.locator('.market-tile').first().boundingBox()).y < height/2);
      await click('.market-tile');
      assert.equal(await page.getAttribute('[data-qty="20"]','aria-pressed'),'true');
      await checkWidth();
      assert.equal(await page.getAttribute('[data-equip]','data-equip'),'1');
      await click('[data-store-pool]');
      await click('[data-close]');
      await click('[data-back]');
      await page.evaluate(()=>{
        OddEngine.state.wallet.deckHonors={};
        OddEngine.state.packsOpened=0;
        delete OddEngine.state.pocket.mounts;
      });
      await click('[data-store-market]');
      await page.waitForSelector('.mx-cover');
      await checkWidth();
      assert.ok((await page.locator('.mx-ticket').first().boundingBox()).y < height);
      await click('.mx-filter-toggle');
      // Choose a real checklist with a matching fixture listing; ensure browse results narrow and reset.
      const binderTarget=await page.evaluate(listings=>{
        const state=OddEngine.state,files=WikiFiling.index(state);
        const row=WikiMarket.binderMarketChoices(state,'',files).find(({deck})=>listings.some(WikiMarket.binderMarketNeeds(deck,files)));
        if(!row)return null;
        return {key:row.deck.rewardKey,subjects:new Set(listings.filter(WikiMarket.binderMarketNeeds(row.deck,files)).map(l=>l.subject)).size};
      },listings);
      assert.ok(binderTarget,'fixture has a matching checklist');
      await page.getByLabel('Binder checklist').selectOption(binderTarget.key);
      assert.equal(await page.locator('.mx-cover').count(),binderTarget.subjects);
      await page.getByText(/To give a pocket first pick/).waitFor();
      await checkWidth();
      await page.getByLabel('Binder checklist').selectOption('');
      await page.selectOption('.mx-search select[aria-label=Edition]','Standard');
      assert.equal(await page.locator('.mx-cover').count(),6);
      await click('.mx-filter-toggle');
      await page.locator('.mx-cover').last().scrollIntoViewIfNeeded();
      const top=await page.locator('.collector-market-room').evaluate(d=>d.scrollTop);
      await page.locator('.mx-cover').last().click();
      await click('.mx-inspector .wi-flip');
      await page.waitForSelector('.mx-inspector .wi-model[data-side=back]');
      await click('.mx-inspector .wi-zoom');
      await page.waitForSelector('.wi-focus .wi-model[data-side=back]');
      await page.keyboard.press('Escape');
      await page.waitForSelector('.mx-inspector .wi-model[data-side=back]');
      await byText('Review purchase');
      await page.waitForSelector('.mx-inspector .wi-model[data-side=front]');
      await byText('← Back');
      await byText('← Back');
      assert.equal(await page.locator('.mx-cover').count(),6);
      await page.waitForFunction(y=>Math.abs(document.querySelector('.collector-market-room').scrollTop-y)<3,top);
      await click('.mx-more summary');await page.keyboard.press('Escape');
      assert.equal(await page.locator('.collector-market-room[open]').count(),1);
      await click('[data-mode=list]');await click('.mx-cover');await click('.mx-cover');
      await page.selectOption('.mx-offer select','auction');
      await page.fill('.mx-offer input','21');
      await byText('Review listing');
      await page.waitForSelector('.mx-offer h3');
      assert.equal(await page.innerText('.mx-offer h3'),'Review auction');
      await click('.collector-market-room .store-close');await click('#guide-dialog .store-close');
      await page.evaluate(()=>location.hash='binder');
      await click('.binder-more summary');await checkWidth();
      const rect=await page.locator('.binder-more .menu-sheet').boundingBox();
      assert.ok(rect.x>=0 && rect.x+rect.width<=width);
      await page.keyboard.press('Escape');await click('.binder-tools a[href="#binder/my-cards"]');
      const cardSort=page.locator('.copy-controls [aria-label="Sort by"]');
      assert.equal(await cardSort.inputValue(),'priceDown');
      await cardSort.selectOption('rareDown');
      await click('.nav-link[href="#binder"]:visible');
      await page.waitForSelector('.binder-tools');
      await click('.nav-link[href="#binder/my-cards"]:visible');
      assert.equal(await cardSort.inputValue(),'rareDown');
      assert.equal(await page.locator('.nav-link[aria-current=page]:visible').textContent(),'My cards');
      await page.fill('.copy-controls input','cube');
      assert.equal(await page.locator('.gallery-subject').count(),1);
      await click('.gallery-nav button');
      await page.waitForSelector('.bulk-results .sale-row');
      assert.equal(await page.locator('.bulk-checkout').isVisible(),false);
      await byText('Select all');await click('.bulk-checkout .btn-light');
      assert.equal(await page.innerText('.bulk-counter h2'),'Review your sale');
      await page.keyboard.press('Escape');
      await page.evaluate(()=>location.hash='decks');await page.fill('.deck-tools input','cube');
      assert.equal(await page.locator('.deck-banner').isVisible(),false);
      await checkWidth();
      await page.evaluate(()=>location.hash='story');await page.waitForSelector('.cases');await checkWidth();
      assert.equal(await page.locator('.cases a').count(),8);
      for(const key of ['1','2','4','5','6','7','8','gallery','watch','weekly','mystery']){
        await page.evaluate(key=>location.hash='story/'+key,key);
        await page.waitForSelector('.club .cabinet');
        await page.waitForTimeout(80);await checkWidth();
      }
      await page.evaluate(()=>location.hash='story/campaign');await click('.cw-act:nth-child(2) summary');
      assert.equal(await page.locator('.cw-act:nth-child(2) .cw-chapter').count(),12);
      await checkWidth();
      await page.reload();
      await click('.nav-link[href="#binder/my-cards"]:visible');
      assert.equal(await cardSort.inputValue(),'rareDown');
      assert.equal(await page.inputValue('.copy-controls input'),'');
      await checkWidth();
      assert.deepEqual(errors,[]);
    });
  }
});
