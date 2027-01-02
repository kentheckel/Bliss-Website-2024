// node --test tests/odd-atlas-shop.cjs — route all traffic to local files and a disposable market.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {existsSync}=require('node:fs');
const path=require('node:path');
const game=path.resolve(__dirname,'../games/odd-atlas');
const listings=['luna','aurora','cube','opal','nautilus','amber','wombat','origami'].map((subject,i)=>({
  subject,serial:String(40+i).repeat(10),grade:123456+i,ask:1000+i*100,
  finish:i%2?'Holographic':'Standard',dealer:'Local Dealer',seller:'local'
}));

test('Shop switches departments without stacking dialogs or buying previews',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  for(const [width,height] of [[320,670],[375,812],[820,1180],[1024,768],[1366,856]])await t.test(width+'px',async t=>{
    const touch=width<=1024,errors=[];
    const p=await browser.newPage({viewport:{width,height},hasTouch:touch,serviceWorkers:'block',reducedMotion:'reduce'});
    t.after(()=>p.close());
    p.setDefaultTimeout(10000);
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('**/*',route=>{
      const req=route.request(),u=new URL(req.url());
      if(u.host!=='localhost')return route.abort();
      if(u.pathname==='/api/odd-market'){
        if(u.searchParams.get('op')==='save')return route.fulfill({json:{guest:true}});
        if(req.method()==='POST'){
          const {action,input}=req.postDataJSON();
          if(action==='social'&&input.op==='summary')return route.fulfill({json:{incoming:0,unread:0}});
          if(action!=='interest')errors.push('Unexpected trade: '+action);
          return route.fulfill({json:{count:1}});
        }
        return route.fulfill({json:{listings,profile:'test',profiles:{},sales:[],notices:[],bounties:[],auctions:[]}});
      }
      const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
      return file.startsWith(game+path.sep)&&existsSync(file)?route.fulfill({path:file}):route.abort();
    });
    await p.goto('http://localhost/games/odd-atlas/');
    await p.locator('.shop-header').waitFor();
    await p.evaluate(()=>{
      Object.defineProperty(OddAccount,'signedIn',{value:true});
      OddEngine.state.wallet.cents=1500;
    });
    const shop=p.locator('dialog[open]'),packs=shop.locator('[data-search]'),cards=shop.locator('.mx-query input');
    const press=el=>touch?el.tap():el.click();
    const tab=id=>shop.locator('.shop-switch button[data-store-'+id+']');
    async function enter(button,department){
      await press(button);
      await p.locator(department==='boosters'?'#guide-dialog[open] [data-search]':'.collector-market-room[open] .mx-query input').waitFor();
      assert.equal(await shop.count(),1);
      assert.ok(await shop.evaluate(d=>d.scrollWidth<=d.clientWidth));
      const boxes=[];
      for(const id of ['boosters','market']){
        const el=tab(id),box=await el.boundingBox();
        assert.equal(await el.getAttribute('aria-pressed'),String(id===department));
        assert.ok(box&&box.height>=44&&box.y>=0&&box.y+box.height<=height&&box.x>=0&&box.x+box.width<=width,id+' must be visible');
        assert.ok(await el.evaluate(b=>b.scrollWidth<=b.clientWidth),id+' must fit');
        boxes.push(box);
      }
      assert.ok(Math.abs(boxes[0].width-boxes[1].width)<=1,'equal destinations');
    }
    async function close(){
      await press(shop.locator('.store-close'));
      await shop.waitFor({state:'detached'});
    }
    async function capture(name){
      if(process.env.SHOP_SHOTS)await p.screenshot({path:path.join(process.env.SHOP_SHOTS,name+'-'+width+'.png')});
    }
    const mast=p.locator('.mast-shop');
    await enter(mast,'boosters');
    const first=shop.locator('.travel-wares [data-product], .market-tile').first();
    assert.ok((await first.boundingBox()).y<height/2,'first pack above halfway');
    await capture('boosters');
    const shelf=shop.locator('.proof-shelf');
    assert.equal(await shelf.locator('[data-product]').count(),3);
    if(width===375 || width===820){
      for(const id of ['midnight','merch-flight-hardware','merch-deep-sea-encounters']){
        const item=shelf.locator('[data-product="'+id+'"]');
        await press(item);
        assert.equal(await shop.locator('.market-showcase > img').getAttribute('src'),'./assets/packs/photos/'+id+'.svg');
        const source=shop.locator('.cover-credit a').first();
        assert.ok((await source.getAttribute('href')).startsWith('https://commons.wikimedia.org/wiki/File:'));
        if(id==='midnight'){
          await capture('midnight');
          const credit=shop.locator('.cover-credit');
          await press(credit.locator('summary'));
          assert.ok(await credit.locator('img').isVisible());
          assert.ok(await credit.evaluate(el=>el.scrollWidth<=el.clientWidth));
          await capture('credit');
          await press(credit.locator('summary'));
        }
        assert.equal(await shop.locator('[data-buy]').getAttribute('data-buy'),id);
        await press(shop.locator('[data-back]'));
        assert.ok(await item.evaluate(el=>document.activeElement===el));
      }
      await press(shelf.locator('summary'));
      await press(shop.locator('[data-aisle="20"]'));
      assert.equal(await shelf.count(),0);
      await press(shop.locator('[data-aisle="1"]'));
      assert.equal(await shelf.evaluate(el=>el.open),false);
      await press(shelf.locator('summary'));
    }
    await packs.fill('No results zzz987654');
    assert.equal(await shelf.isVisible(),false);
    assert.equal(await shop.locator('[data-lucky]').count(),0);
    await packs.fill('Midnight Edition');
    await press(shop.locator('.market-section [data-lucky]'));
    assert.equal(await shop.locator('[data-buy]').getAttribute('data-buy'),'midnight');
    await press(shop.locator('[data-back]'));
    assert.equal(await packs.inputValue(),'Midnight Edition');
    await enter(tab('market'),'market');
    await capture('market');
    const covers=shop.locator('.mx-cover');
    assert.equal(await covers.count(),listings.length);
    for(const id of ['afford','missing']){
      const toggle=shop.locator('.mx-quick [data-quick="'+id+'"]');
      await press(toggle);
      assert.equal(await toggle.getAttribute('aria-pressed'),'true');
      if(id==='afford')assert.equal(await covers.count(),listings.filter(l=>l.ask<=1500).length);
      await press(toggle);
      assert.equal(await toggle.getAttribute('aria-pressed'),'false');
      assert.equal(await covers.count(),listings.length);
    }
    await cards.fill('No results zzz987654');
    assert.equal(await shop.locator('[data-lucky]').isDisabled(),true);
    await cards.fill('Luna Moth');
    await press(shop.locator('.mx-quick [data-lucky]'));
    assert.equal(await shop.locator('.mx-detail h2').innerText(),'Luna Moth');
    await press(shop.getByRole('button',{name:'← Back',exact:true}));
    assert.equal(await cards.inputValue(),'Luna Moth');
    await enter(tab('boosters'),'boosters');
    assert.equal(await packs.inputValue(),'Midnight Edition');
    await enter(tab('market'),'market');
    assert.equal(await cards.inputValue(),'Luna Moth');
    await close();
    await enter(mast,'market');
    await close();
    await enter(p.locator('[data-shop]'),'boosters');
    await close();
    assert.equal(await p.evaluate(()=>OddEngine.state.wallet.cents),1500);
    assert.deepEqual(errors,[]);
  });
});

test('Earned boosters, auction actions and edition-aware trades stay reachable on a small phone',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:320,height:670},hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(20000);
  const market={listings:[],sales:[],auctions:[],profile:'me',profiles:{},swaps:[],pickups:[],notices:[]};
  await p.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.host!=='localhost')return route.abort();
    if(u.pathname==='/api/odd-market'){
      if(u.searchParams.get('op')==='save')return route.fulfill({json:{guest:true}});
      if(req.method()==='POST'){
        const {action}=req.postDataJSON();
        if(!['social','interest'].includes(action))errors.push('Unexpected trade: '+action);
        return route.fulfill({json:{}});
      }
      return route.fulfill({json:market});
    }
    const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    return file.startsWith(game+path.sep)&&existsSync(file)?route.fulfill({path:file}):route.abort();
  });
  await p.goto('http://localhost/games/odd-atlas/');
  await p.locator('.shop-header').waitFor();
  const card=await p.evaluate(()=>{
    const e=OddEngine,books=OddCatalogBrowser.collectingDecks(),s=e.state;
    for(const d of books.filter(d=>e.gear.qualifies(d)).slice(0,2))s.wallet.deckHonors[d.rewardKey]={seen:true,cents:e.deckPrize(d)};
    s.wallet.cents=100;
    s.pocket.workshop.limits=[0];
    e.setPinned('edition:wood',true);
    return books.find(d=>d.rewardKey==='edition:wood').cards.find(c=>c.article==='Woodworking').id;
  });
  const before=await p.evaluate(()=>OddEngine.stock().total);
  await p.locator('.mast-shop').click();
  await p.locator('.earned summary').click();
  assert.equal(await p.locator('#guide-dialog').evaluate(d=>d.scrollWidth-d.clientWidth),0);
  await p.locator('[data-collect-all]').click();
  await p.locator('[data-gear-status]').filter({hasText:'2 Collector'}).waitFor();
  assert.equal(await p.evaluate(()=>OddEngine.stock().total),before+2);
  assert.equal(await p.locator('.earned').count(),0);
  const standard={subject:card,serial:'s'.repeat(20),finish:'Standard',grade:123456,ask:75,seller:'seller'};
  const wood={...standard,serial:'m'.repeat(20)+'zwood',finish:'Full Art'};
  const mine={...listings[0],mine:true,dealer:null,seller:'me'};
  market.listings=[standard,wood,mine];
  const auction={...listings[1],ends:new Date(Date.now()+3600000).toISOString(),price:250};
  market.auctions=[{...auction,id:'active'}, {...auction,id:'mine',mine:true,subject:'opal'},
    {...auction,id:'won',closed:true,leading:true,collect:true,subject:'luna'}];
  market.swaps=[{incoming:true,other:'seller',id:'review',expires:auction.ends,wanted:mine.serial,give:[wood.serial],prints:[mine,wood]}];
  await p.evaluate(()=>Object.defineProperty(OddAccount,'signedIn',{value:true}));
  await p.locator('[data-store-market]').click();
  const mx=p.locator('.collector-market-room');
  await mx.locator('.mx-query').waitFor();
  await mx.locator('[data-mode=auctions]').click();
  assert.deepEqual(await mx.locator('h3:not(.mx-caption h3)').allTextContents(),['Ready to collect · 1','Your auctions and leading bids','Open for bidding']);
  await mx.locator('.mx-cover').first().click();
  await mx.getByText('Collect won card',{exact:true}).waitFor();
  await mx.getByText('← Back',{exact:true}).click();
  await mx.locator('.mx-cover').last().click();
  await mx.getByText('You need $1.50 more game cash to bid.').waitFor();
  await mx.locator('.mx-more summary').click();
  await mx.locator('.mx-more').getByText('Trades',{exact:true}).click();
  await mx.getByText('Review trade',{exact:true}).click();
  await mx.getByText('Accept trade',{exact:true}).waitFor();
  await mx.getByText('← Trades',{exact:true}).click();
  const pick=mx.locator('.wt-desk > button').filter({hasText:'Woodworking'});
  assert.equal(await pick.count(),1);
  assert.match(await pick.textContent(),/Woodcut/);
  await pick.click();
  await mx.locator('.wt-picker button').first().click();
  await mx.getByText('Review offer',{exact:true}).click();
  await mx.getByText('Change cards',{exact:true}).click();
  assert.ok(await mx.getByText('Review offer',{exact:true}).isEnabled());
  assert.equal(await mx.evaluate(d=>d.scrollWidth-d.clientWidth),0);
  assert.deepEqual(errors,[]);
});
