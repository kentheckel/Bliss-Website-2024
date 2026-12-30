// Touch the real binder and deck links with a local guest collection.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {existsSync}=require('node:fs');
const game=path.resolve(__dirname,'../games/odd-atlas');
const url='http://localhost/games/odd-atlas/';

test('Missing card links go directly to the chosen booster',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  for(const [width,height,route] of [[375,812,'binder/after-dark'],[768,1024,'decks/set%3Aafter-dark']]){
    await t.test(route,async t=>{
      const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,serviceWorkers:'block'});
      t.after(()=>page.close());
      const errors=[];
      page.on('pageerror',err=>errors.push(err.message));
      page.setDefaultTimeout(8000);
      await page.route('**/*',route=>{
        const u=new URL(route.request().url());
        if(u.host!=='localhost')return route.abort();
        if(u.pathname.startsWith('/api/'))return route.fulfill({json:{guest:true}});
        const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
        if(!file.startsWith(game+path.sep)||!existsSync(file))return route.abort();
        return route.fulfill({path:file});
      });
      await page.goto(url+'#'+route);
      const slot=page.locator('[data-pocket="luna"] .hunt-card');
      await slot.waitFor();
      const origin=page.url();
      const binder=route.startsWith('binder');
      if(binder){
        await page.evaluate(()=>{
          const deck=OddCatalogBrowser.collectingDecks().find(d=>d.id==='after-dark');
          OddEngine.setPinned(deck.id,true);
          for(const card of deck.cards)if(card.id!=='luna')OddEngine.grant(card.id);
          OddEngine.state.wallet.cents=500;
          OddEngine.save();
          window.dispatchEvent(new Event('atlas:restored'));
        });
      }else{
        // Leave Transit first on the shelf, with only the collector pack eligible.
        await page.evaluate(()=>{
          const bag=OddEngine.state.pocket;
          bag.stock.midnight=0;
          bag.unlocked.push('ce-nightsignals');
          bag.stock['ce-nightsignals']=1;
          OddEngine.save();
        });
      }
      const balance=()=>page.evaluate(()=>[OddEngine.state.wallet.cents,OddEngine.state.packsOpened,OddEngine.stock().stock]);
      const expected=await balance();
      for(const id of ['nightsignals','midnight']){
        if(binder&&id==='midnight')await page.locator('.binder-hunt-links button').tap();
        else await slot.tap();
        await page.locator('[data-route-pack="'+id+'"]').tap();
        assert.equal(page.url(),origin);
        const buy=page.locator('#guide-dialog[open] [data-buy="'+id+'"]');
        await buy.waitFor();
        if(id==='nightsignals'){
          assert.equal(await buy.isDisabled(),true);
          assert.match(await page.locator('.market-help').innerText(),/unlock/i);
        }
        await page.locator('#guide-dialog [data-store-pool]').tap();
        await page.getByRole('button',{name:'Back to pack'}).tap();
        await page.locator('#guide-dialog .store-close').tap();
        await slot.waitFor();
        assert.equal(page.url(),origin);
      }
      // A previously indexed pack can leave the shop before the tap.
      await slot.tap();
      await page.evaluate(()=>{
        window.originalCatalog=OddMerch.editions;
        OddMerch.editions=OddMerch.editions.filter(p=>p.id!=='nightsignals');
      });
      await page.locator('[data-route-pack="nightsignals"]').tap();
      const shop=page.locator('#guide-dialog[open]');
      assert.equal(await shop.locator('#guide-title').innerText(),'Night Signals');
      assert.match(await shop.innerText(),/isn’t in today’s shop/);
      assert.equal(await shop.locator('[data-buy],[data-listing]').count(),0);
      await shop.locator(binder?'[data-dismiss]':'.store-close').tap();
      await page.evaluate(()=>{OddMerch.editions=window.originalCatalog;});
      assert.equal(page.url(),origin);
      assert.deepEqual(await balance(),expected);
      const held=binder?'midnight':'ce-nightsignals';
      if(binder){
        // Already owning sealed copies must not bypass checkout.
        await slot.tap();
        await page.locator('[data-route-pack="midnight"]').tap();
        const price=await page.evaluate(()=>OddExchange.buyPrice(OddEngine.gear.pack('midnight')));
        await shop.locator('[data-buy="midnight"]').tap();
        await shop.locator('[data-open-purchase]').waitFor();
        expected[0]-=price;
        expected[2].midnight++;
        assert.deepEqual(await balance(),expected);
        await shop.locator('.store-close').tap();
        assert.equal(page.url(),origin);
        await slot.waitFor();
        assert.equal(await page.locator('dialog[open]').count(),0);
      }
      if(!binder){
        // If the last sealed copy disappears while the finder is open, show
        // that booster's shop page. Never substitute an unrelated wrapper.
        await slot.tap();
        await page.evaluate(id=>{OddEngine.state.pocket.stock[id]=0;},held);
        await page.locator('[data-shelf-pack="'+held+'"]').tap();
        await page.locator('#guide-dialog[open] [data-buy="nightsignals"]').waitFor();
        await page.locator('#guide-dialog .store-close').tap();
        await page.evaluate(id=>{OddEngine.state.pocket.stock[id]=1;},held);
      }
      await slot.tap();
      await page.locator('[data-shelf-pack="'+held+'"]').tap();
      const opened=page.locator('#pack-dialog[open]');
      assert.equal(await opened.locator('#reveal-title').innerText(),'Break the seal');
      assert.equal(await opened.locator('.dialog-top .overline').textContent(),await page.evaluate(id=>OddEngine.gear.pack(id).title,held));
      await opened.locator('[data-close]').tap();
      assert.deepEqual(await balance(),expected);
      assert.deepEqual(errors,[]);
    });
  }
});
