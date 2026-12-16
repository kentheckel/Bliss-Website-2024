// CHROMIUM_PATH=/path/to/chromium node --test tests/odd-atlas-sale-alerts.cjs
// Local marketplace and account sync. Never send a real trade.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {existsSync}=require('node:fs');
const game=path.resolve(__dirname,'../games/odd-atlas');
const url='http://localhost/games/odd-atlas/';
const sale=id=>({id,subject:'cube',serial:String(id).padStart(20,'0'),finish:'Standard',grade:123456,
  seller:'me',buyer:'bot',price:25,sold_at:'2026-12-17T12:00:00Z',game_trade:true});

async function open(page,book,remote,trades,controls={}){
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
      if(req.method()==='GET')return route.fulfill({json:book});
      const {action,input,revision}=req.postDataJSON();
      if(action==='claim' && controls.race)await controls.race();
      if(revision!==remote.revision)return route.fulfill({status:409,json:{error:'Stale revision'}});
      trades.push({action,input});
      if(action==='seen'){
        for(const n of book.notices)if(n.id<=input.until)n.seen=true;
      }else if(action==='claim'){
        if(controls.fail)return route.fulfill({status:503,json:{error:'Offline'}});
        if(!book.proceeds)return route.fulfill({status:409,json:{error:'No proceeds'}});
        const state=JSON.parse(remote.snapshot);
        const cash=book.proceeds;
        state.wallet.cents+=cash;
        state.wallet.marketStamp='paid-'+remote.revision;
        book.proceeds=0;
        remote.snapshot=JSON.stringify(state);
        remote.revision+=2;
        controls.settled?.();
        if(controls.hold)await controls.hold;
        if(controls.drop)return route.abort();
        return route.fulfill({json:{cash,remote}});
      }else return route.abort();
      remote.revision++;
      return route.fulfill({json:{remote}});
    }
    const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    if(!file.startsWith(game+path.sep)||!existsSync(file))return route.abort();
    return route.fulfill({path:file});
  });
  await page.goto(url);
  await page.waitForSelector('.shop-header',{timeout:20000});
  await page.evaluate(async()=>{await WikiMarket.book();});
}

test('Card sale receipts, read status and collection',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  for(const [width,height] of [[375,812],[768,1024],[1366,856]]){
    await t.test(width+'px',async t=>{
      const page=await browser.newPage({viewport:{width,height},hasTouch:true,serviceWorkers:'block'});
      t.after(()=>page.close());
      const errors=[],trades=[],remote={owner:'test',revision:0,snapshot:null};
      page.on('pageerror',err=>errors.push(err.message));
      page.setDefaultTimeout(8000);
      const book={profile:'me',profiles:{bot:{name:'Coastal Cards'},other:{name:'Alex'}},proceeds:75,
        listings:[{...sale(999),seller:'bot',dealer:'Coastal Cards',ask:100}],
        sales:Array.from({length:500},(_,i)=>({...sale(500-i),sold_at:'2026-12-01T12:00:00Z'})),
        notices:[],auctions:[]};
      book.sales.unshift({...sale(501),buyer:'me',seller:'other'}, {...sale(502),seller:'other'});
      await open(page,book,remote,trades);
      await page.waitForFunction(()=>OddEngine.state.wallet.cents===75);
      assert.deepEqual(trades,[{action:'claim',input:{}}]);
      assert.equal(await page.locator('.mast-ledger button:last-child').innerText(),'$0.75 cash');
      const bell=page.locator('#auction-bell'),badge=bell.locator('span');
      const inbox=page.getByRole('dialog',{name:'Notifications'});
      const button=name=>inbox.getByRole('button',{name,exact:true});
      const rows=inbox.locator('.mx-receipts li');
      const checkWidth=async()=>assert.ok(await inbox.evaluate(d=>d.scrollWidth<=d.clientWidth));
      assert.equal(await badge.innerText(),'1');
      await bell.tap();
      await inbox.getByText('500 cards sold').waitFor();
      assert.equal(await rows.count(),5);
      await inbox.getByText('$125.00 in total sales').waitFor();
      await button('Show more sales').tap();
      assert.equal(await rows.count(),30);
      await rows.last().locator('button').tap();
      await inbox.getByText('Sold for').waitFor();
      await button('← Back').tap();
      assert.equal(await rows.count(),30);
      await button('Mark all read').tap();
      // A sale during confirmation must remain unread, even with a different notice ID range.
      book.sales.unshift(sale(503));
      await page.evaluate(async()=>{await WikiMarket.book();});
      await button('Mark alerts read').tap();
      await inbox.getByText('Alerts marked read.').waitFor();
      assert.deepEqual(trades.map(x=>x.action),['claim']);
      assert.equal(await badge.innerText(),'1');
      assert.equal(await rows.locator('.sr-only').count(),1);
      await button('Close').tap();
      await page.waitForFunction(()=>OddAccount.phase==='saved');
      assert.equal(JSON.parse(remote.snapshot).story.club.salesRead.through,500);
      await page.reload();
      await page.waitForSelector('.shop-header',{timeout:20000});
      await page.evaluate(async()=>{
        OddEngine.state.story.club.wishes=['cube'];
        OddEngine.save();
        await WikiMarket.book();
      });
      assert.equal(await badge.innerText(),'2');
      book.sales.unshift({...sale(504),game_trade:false,buyer:'other',price:1234,finish:'Holographic'});
      book.auctions=[{...sale(504),id:'lot',price:1234,mine:true,closed:true,ends:'2026-12-17T11:59:00Z'}];
      book.notices=[{id:22,lot:'lot',message:'Your card sold',seen:false},
        {id:20,lot:'different',message:'You were outbid',seen:false}];
      await bell.tap();
      await inbox.getByText('2 new · $12.59').waitFor();
      await checkWidth();
      assert.equal(await badge.innerText(),'4');
      assert.equal(await inbox.getByText('Your card sold',{exact:true}).count(),0);
      assert.match(await rows.first().innerText(),/Holographic.*\nSold to Alex/);
      assert.match(await rows.nth(1).innerText(),/Coastal Cards · Dealer/);
      assert.equal(await inbox.getByText('On your wishlist').count(),1);
      if(process.env.SALE_SCREEN_DIR)await page.screenshot({path:path.join(process.env.SALE_SCREEN_DIR,width+'.png')});
      await button('Mark all read').tap();
      await button('Mark alerts read').tap();
      await inbox.getByText('Alerts marked read.').waitFor();
      assert.deepEqual(trades,[{action:'claim',input:{}},{action:'seen',input:{until:22}}]);
      assert.equal(await badge.innerText(),'1');
      assert.equal(await button('Mark all read').count(),0);
      book.proceeds=25;
      book.sales.unshift(sale(505));
      await page.evaluate(async()=>{await WikiMarket.book();});
      await inbox.getByText('1 new · $0.25').waitFor();
      assert.equal(await badge.innerText(),'2');
      await page.waitForFunction(()=>OddEngine.state.wallet.cents===100);
      assert.deepEqual(trades.map(x=>x.action),['claim','seen','claim']);
      assert.equal(await inbox.getByRole('button',{name:/Collect /}).count(),0);
      await inbox.getByText('Sales and refunds deposit automatically').waitFor();
      assert.equal(await badge.innerText(),'2');
      await button('Close').tap();
      await page.evaluate(()=>WikiMarket.open(null,null,false,undefined,null,'mine'));
      const mine=page.getByRole('dialog',{name:'Card marketplace'});
      await mine.getByText('Sales and refunds deposit automatically').waitFor();
      assert.equal(await mine.getByRole('button',{name:/Collect /}).count(),0);
      assert.equal(await mine.locator('.mx-wallet strong').innerText(),'$1.00');
      assert.deepEqual(errors,[]);
    });
  }
});

test('A confirmed payout survives overlapping refreshes, changes during play and lost replies',{timeout:90000},async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({serviceWorkers:'block'});
  const remote={owner:'test',revision:0,snapshot:null},trades=[],controls={};
  const book={profile:'me',listings:[],sales:[],proceeds:0};
  const refresh=()=>page.evaluate(async()=>{await WikiMarket.book();});
  const paid=amount=>page.waitForFunction(n=>OddEngine.state.wallet.cents===n,amount);
  const synced=()=>page.waitForFunction(()=>OddAccount.phase==='saved');
  await open(page,book,remote,trades,controls);
  assert.equal(trades.length,0);
  // Refunds can arrive without a sale. A failed attempt should retry on the next poll.
  controls.fail=true;
  book.proceeds=20;
  const expectPending=()=>page.evaluate(()=>{
    window.failed=new Promise(done=>window.addEventListener('atlas:deposit-pending',()=>done(true),{once:true}));
  });
  await expectPending();
  await refresh();
  await page.evaluate(()=>window.failed);
  assert.equal(await page.evaluate(()=>OddEngine.state.wallet.cents),0);
  controls.fail=false;
  let release;
  controls.hold=new Promise(ok=>release=ok);
  const settled=new Promise(ok=>controls.settled=ok);
  await refresh();
  await settled;
  assert.equal(book.proceeds,0);
  await Promise.all([refresh(),refresh()]);
  const ticket=await page.evaluate(async()=>{
    const pack=await OddEngine.deal(Object.keys(OddEngine.stock().stock).find(id=>OddEngine.stock().stock[id]));
    OddEngine.state.story.duringDeposit=true;OddEngine.save();
    return pack.ticket;
  });
  release();
  await paid(20);
  await synced();
  assert.equal(await page.evaluate(()=>OddEngine.opening?.ticket),ticket);
  assert.ok(JSON.parse(remote.snapshot).story.duringDeposit);
  assert.equal(trades.length,2);
  // A second device can learn about a payment on its usual account sync.
  const second=await browser.newPage({serviceWorkers:'block'});
  await open(second,book,remote,trades,controls);
  controls.drop=true;
  book.proceeds=30;
  await expectPending();
  await refresh();
  await page.evaluate(()=>window.failed);
  await page.evaluate(()=>OddAccount.retry());
  await paid(50);
  await second.evaluate(()=>OddAccount.retry());
  await second.waitForFunction(()=>OddEngine.state.wallet.cents===50);
  await refresh();
  assert.equal(trades.length,3);
  assert.equal(JSON.parse(remote.snapshot).wallet.cents,50);
  assert.equal(await page.evaluate(()=>OddAccount.conflict),null);
  // Both devices see the same outstanding amount before either POST reaches the exchange.
  controls.drop=false;
  let first;
  controls.race=()=>new Promise(resolve=>{
    if(!first)first=resolve;
    else {first();resolve();}
  });
  book.proceeds=80;
  const race=async device=>{
    const reply=device.waitForResponse(r=>r.request().method()==='POST' && r.request().postDataJSON().action==='claim');
    await device.evaluate(async()=>{await WikiMarket.book();});
    const outcome=await reply;
    await device.waitForFunction(()=>OddAccount.phase==='saved');
    return outcome.status();
  };
  assert.deepEqual((await Promise.all([race(page),race(second)])).sort(),[200,409]);
  for(const device of [page,second]){
    await device.evaluate(()=>OddAccount.retry());
    await device.waitForFunction(()=>OddEngine.state.wallet.cents===130);
    assert.equal(await device.evaluate(()=>OddAccount.conflict),null);
  }
  assert.equal(book.proceeds,0);
  assert.equal(trades.length,4);
  assert.equal(JSON.parse(remote.snapshot).wallet.cents,130);
});
