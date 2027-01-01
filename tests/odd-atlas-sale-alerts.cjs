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
      if(action==='social'){
        const social=controls.social||{events:[],incoming:[]};
        if(input.op==='summary')return route.fulfill({json:{incoming:social.incoming.length,sender:social.incoming[0],unread:social.events.filter(e=>e.id>(social.through||0)).length}});
        if(input.op==='home')return route.fulfill({json:{me:{id:book.profile},events:social.events,incoming:social.incoming}});
        if(input.op==='seen'){social.through=input.through;return route.fulfill({json:{ok:true}});}
      }
      if(action==='claim' && controls.race)await controls.race();
      if(revision!==remote.revision)return route.fulfill({status:409,json:{error:'Stale revision'}});
      trades.push({action,input});
      if(action==='seen'){
        if(controls.failSeen)return route.fulfill({status:503,json:{error:'Offline'}});
        if(controls.holdSeen)await controls.holdSeen;
        for(const n of book.notices)if(n.id<=input.until)n.seen=true;
        const state=JSON.parse(remote.snapshot);
        state.wallet.marketStamp='read-'+remote.revision;
        remote.snapshot=JSON.stringify(state);
        remote.revision++;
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
      assert.equal(await badge.innerText(),'115+');
      assert.match(await bell.getAttribute('aria-label'),/500 unread/);
      await bell.tap();
      await inbox.getByText('500 cards sold').waitFor();
      assert.equal(await rows.count(),24);
      assert.equal(await badge.textContent(),'');
      assert.equal(await button('Mark all read').count(),0);
      assert.equal(await rows.locator('.sr-only').count(),0);
      await inbox.getByText('500 sold · $125.00').waitFor();
      await inbox.getByText('$125.00 in total sales').waitFor();
      assert.equal(await button('Show more sales').count(),0);
      await inbox.evaluate(d=>{d.scrollTop=d.scrollHeight;});
      await rows.nth(25).waitFor({state:'attached'});
      await rows.nth(30).locator('button').tap();
      await inbox.getByText('Sold for').waitFor();
      await button('← Back').tap();
      assert.equal(await rows.nth(30).locator('.sr-only').count(),0);
      assert.equal(await bell.getAttribute('aria-label'),'Notifications');
      assert.ok(await inbox.evaluate(d=>d.scrollTop>500));
      // No click or 20-item cutoff, even in a large history.
      while(await rows.count()<500){
        const n=await rows.count();
        await inbox.evaluate(d=>{d.scrollTop=d.scrollHeight;});
        await rows.nth(n).waitFor({state:'attached'});
      }
      assert.equal(await rows.count(),500);
      assert.equal(await rows.last().locator('button').getAttribute('data-sale-id'),'1');
      await inbox.evaluate(d=>{d.scrollTop=0;});
      // Only acknowledge the opening snapshot, even when the list updates live.
      book.sales.unshift(sale(503));
      await page.evaluate(async()=>{await WikiMarket.book();});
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
      await inbox.getByText('2 sold · $12.59').waitFor();
      await checkWidth();
      assert.equal(await badge.textContent(),'');
      assert.equal(await inbox.getByText('Your card sold',{exact:true}).count(),0);
      assert.match(await rows.first().innerText(),/Holographic.*\nSold to Alex/);
      assert.match(await rows.nth(1).innerText(),/Coastal Cards · Dealer/);
      if(process.env.SALE_SCREEN_DIR)await page.screenshot({path:path.join(process.env.SALE_SCREEN_DIR,width+'.png')});
      const recent=inbox.getByRole('checkbox',{name:/Since last visit/});
      await recent.check();
      assert.equal(await rows.count(),2);
      await button('Other alerts').tap();
      await inbox.getByText('On your wishlist').waitFor();
      await inbox.getByText('You were outbid').waitFor();
      assert.equal(await inbox.getByText('Your card sold',{exact:true}).count(),0);
      await button('Sales').tap();
      assert.equal(await rows.count(),2);
      await recent.uncheck();
      await page.waitForFunction(()=>OddAccount.phase==='saved'&&!OddAccount.paused);
      assert.deepEqual(trades,[{action:'claim',input:{}},{action:'seen',input:{until:22}}]);
      assert.equal(await badge.textContent(),'');
      assert.equal(await button('Mark all read').count(),0);
      book.proceeds=25;
      book.sales.unshift(sale(505));
      await page.evaluate(async()=>{await WikiMarket.book();});
      await inbox.getByText('3 sold · $12.84').waitFor();
      assert.equal(await badge.innerText(),'1');
      await page.waitForFunction(()=>OddEngine.state.wallet.cents===100);
      assert.deepEqual(trades.map(x=>x.action),['claim','seen','claim']);
      assert.equal(await inbox.getByRole('button',{name:/Collect /}).count(),0);
      await inbox.getByText('Sales and refunds deposit automatically').waitFor();
      assert.equal(await badge.innerText(),'1');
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

test('Seller rankings use completed sales only and link to their receipts',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  for(const [width,height] of [[375,812],[768,1024],[1366,856]]){
    await t.test(width+'px',async t=>{
      const page=await browser.newPage({viewport:{width,height},hasTouch:true,serviceWorkers:'block'});
      t.after(()=>page.close());
      const errors=[],trades=[],remote={owner:'test',revision:0,snapshot:null};
      page.on('pageerror',err=>errors.push(err.message));
      page.setDefaultTimeout(8500);
      const book={profile:'me',profiles:{me:{name:'My Shop'},bot:{name:'Coastal Cards'},other:{name:'Alex'}},
        listings:[],sales:[],notices:[],auctions:[],proceeds:0};
      const when=hours=>new Date(Date.now()-hours*3600e3).toISOString();
      book.sales=[
        {...sale(9),seller:'other',buyer:'me',price:30000},
        {...sale(8),seller:'other',price:32000},
        {...sale(7),subject:'luna',price:120,sold_at:when(1)},
        {...sale(6),price:50,sold_at:when(2)},
        {...sale(5),price:20,sold_at:when(4)},
        {...sale(4),subject:'opal',price:2450,finish:'Full Art',buyer:'other',game_trade:false,sold_at:when(54)},
        {...sale(3),price:10,sold_at:when(60)},
        {...sale(2),subject:'luna',price:70,finish:'Holographic',sold_at:when(80)},
      ];
      await open(page,book,remote,trades);
      const dialog=page.locator('dialog.collector-market-room');
      const click=name=>dialog.getByRole('button',{name,exact:true}).tap();
      const rank=dialog.locator('.mx-rankings li');
      const receipts=dialog.locator('.mx-receipts li');
      const sort=key=>dialog.getByLabel('Sort sales').selectOption(key);
      const check=async()=>assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth));
      await page.evaluate(()=>WikiMarket.open(null,null,false,undefined,null,'profile'));
      await click('My sales');
      await rank.first().waitFor();
      await check();
      assert.match(await rank.first().innerText(),/Rubik.*Cube/);
      assert.match(await rank.first().innerText(),/3 sold/);
      assert.match(await dialog.locator('.mx-report-totals').innerText(),/\$27\.20/);
      await dialog.getByText('5 bought by dealers · 1 by players').waitFor();
      if(process.env.SALE_SCREEN_DIR)await page.screenshot({path:path.join(process.env.SALE_SCREEN_DIR,'report-'+width+'.png')});
      for(const key of ['total','high','average']){
        await sort(key);
        assert.match(await rank.first().innerText(),/Opal/);
      }
      await sort('last');
      assert.match(await rank.first().innerText(),/Luna [Mm]oth/);
      await sort('count');
      await rank.first().getByRole('button').tap();
      assert.equal(await receipts.count(),3);
      await sort('low');
      assert.match(await receipts.first().innerText(),/\$0\.10/);
      await receipts.first().getByRole('button').tap();
      await dialog.getByText('Sold for').waitFor();
      await click('← Back');
      assert.equal(await receipts.count(),3);
      assert.equal(await dialog.getByLabel('Sort sales').inputValue(),'low');
      await click('← By card');
      await click('By finish');
      assert.match(await rank.first().innerText(),/Standard/);
      assert.match(await rank.first().innerText(),/4 sold/);
      await click('All sales');
      assert.equal(await receipts.count(),6);
      await sort('high');
      assert.match(await receipts.first().innerText(),/Opal/);
      await sort('old');
      assert.match(await receipts.first().innerText(),/Holographic/);
      await sort('new');
      assert.match(await receipts.first().innerText(),/Luna [Mm]oth/);
      await dialog.getByRole('combobox',{name:'Period',exact:true}).selectOption('day');
      assert.equal(await receipts.count(),3);
      await dialog.getByRole('combobox',{name:'Period',exact:true}).selectOption('all');
      await dialog.getByRole('combobox',{name:'Buyer',exact:true}).selectOption('player');
      assert.equal(await receipts.count(),1);
      await dialog.getByRole('combobox',{name:'Buyer',exact:true}).selectOption('all');
      await dialog.getByRole('searchbox').fill('Alex');
      assert.equal(await receipts.count(),1);
      await dialog.getByRole('searchbox').fill('not a real card');
      await dialog.getByText('No sales match these filters.').waitFor();
      await dialog.getByRole('searchbox').fill('');
      await check();
      await click('← Seller profile');
      await click('My listings');
      await click('My sales');
      await dialog.getByText('5 bought by dealers · 1 by players').waitFor();
      await click('Close');
      await page.locator('#auction-bell').tap();
      await click('My sales');
      await dialog.getByText('5 bought by dealers · 1 by players').waitFor();
      await click('← Notifications');
      await dialog.getByText('6 cards sold').waitFor();
      assert.equal(trades.length,0);
      assert.deepEqual(errors,[]);
    });
  }
});

test('Inbox sorts every receipt, remembers the selection and keeps search in place during updates',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:670},hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  const remote={owner:'test',revision:0,snapshot:null},trades=[];
  const book={profile:'me',profiles:{bot:{name:'Coastal Cards'},other:{name:'Alex'}},listings:[],
    sales:Array.from({length:65},(_,i)=>sale(65-i)),notices:[],auctions:[]};
  // The highest and lowest prices are both outside the initial window.
  book.sales.push({...sale(76),seller:'other',buyer:'me',price:200000});
  Object.assign(book.sales[64],{subject:'opal',price:15555,game_trade:false,buyer:'other',finish:'Full Art'});
  Object.assign(book.sales[63],{subject:'luna',price:3,sold_at:'2026-12-01T12:00:00Z'});
  Object.assign(book.sales[62],{price:15555,sold_at:'2026-12-02T12:00:00Z'});
  await open(page,book,remote,trades);
  const inbox=page.locator('.mx-inbox'),bell=page.locator('#auction-bell'),rows=inbox.locator('[data-sale-id]');
  const query=inbox.getByRole('searchbox'),sort=inbox.getByLabel('Sort sales');
  const first=()=>rows.first().getAttribute('data-sale-id');
  await bell.tap();
  assert.equal(await first(),'65');
  for(const [key,id] of [['high','1'],['low','2'],['old','2'],['new','65'],['name','2'],['reverse','65'],['buyer','1'],['high','1']]){
    await sort.selectOption(key);
    assert.equal(await first(),id,key);
    assert.ok(await inbox.evaluate(d=>d.scrollWidth<=d.clientWidth));
  }
  await rows.first().tap();
  await inbox.getByText('Sold for').waitFor();
  await inbox.getByRole('button',{name:'← Back'}).tap();
  assert.equal(await sort.inputValue(),'high');
  assert.equal(await first(),'1');
  for(const term of ['alex','opal','full art']){
    await query.fill(term);
    assert.equal(await rows.count(),1);
  }
  await query.fill('nothing matches this');
  await inbox.getByRole('button',{name:'Clear filters'}).tap();
  assert.equal(await first(),'1');
  await query.fill('opal');
  book.sales.unshift({...sale(80),subject:'opal',price:20000});
  await page.evaluate(()=>WikiMarket.book());
  assert.equal(await first(),'80');
  assert.equal(await rows.count(),2);
  assert.equal(await query.evaluate(el=>document.activeElement===el&&el.selectionStart===4),true);
  assert.equal(await bell.locator('span').textContent(),'1');
  await inbox.getByRole('button',{name:'Close'}).tap();
  await bell.tap();
  await inbox.getByText('1 sold · $200.00').waitFor();
  assert.equal(await sort.inputValue(),'high');
  assert.equal(await query.inputValue(),'');
  assert.equal(await bell.locator('span').textContent(),'');
  assert.deepEqual(trades,[]);
});

test('Reading mixed alerts keeps requests and matches actionable, with a retry bounded to the original notices',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({serviceWorkers:'block'});
  page.setDefaultTimeout(6500);
  const remote={owner:'test',revision:0,snapshot:null},trades=[];
  const controls={failSeen:true,social:{events:[{id:41}],incoming:[{id:'sam'}]}};
  const book={profile:'me',profiles:{},listings:[{...sale(5),seller:'other',ask:500,listed_at:'2026-12-01'}],
    sales:[sale(1)],notices:[{id:22,message:'You were outbid',seen:false}],auctions:[]};
  await open(page,book,remote,trades,controls);
  await page.evaluate(async()=>{
    (OddEngine.state.story.club??={}).wishes=['cube'];
    OddEngine.save();
    window.WikiFinalHunt.alerts=()=>[{deck:{rewardKey:'key',title:'My binder'},card:{title:'Opal'},offer:{serial:'abc',ask:125}}];
    await WikiMarket.book();
    window.dispatchEvent(new Event('wiki:friends'));
  });
  const bell=page.locator('#auction-bell'),inbox=page.locator('.mx-inbox');
  const badge=n=>page.waitForFunction(text=>document.querySelector('#auction-bell span').textContent===text,n,{timeout:5000});
  await badge('6');
  await bell.click();
  await inbox.getByRole('button',{name:'Retry'}).waitFor();
  await badge('1');
  assert.equal(controls.social.through,41);
  assert.deepEqual(controls.social.incoming,[{id:'sam'}]);
  await inbox.getByRole('button',{name:'Other alerts'}).click();
  await inbox.getByText('Final Card Hunt').waitFor();
  await inbox.getByText('On your wishlist').waitFor();
  await inbox.getByText('You were outbid').waitFor();
  await inbox.getByText('Friends · 1 request').waitFor();
  controls.failSeen=false;
  book.notices.unshift({id:30,message:'Trade offer received',seen:false});
  await page.evaluate(()=>WikiMarket.book());
  await badge('2');
  const retried=page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON().action==='seen');
  await inbox.getByRole('button',{name:'Retry'}).click();
  assert.ok((await retried).ok());
  await badge('1');
  await page.waitForFunction(()=>OddAccount.phase==='saved'&&!OddAccount.paused);
  assert.deepEqual(trades.map(t=>t.input),[{until:22},{until:22}]);
  assert.equal(book.notices[0].seen,false);
  assert.equal(book.notices[1].seen,true);
  await inbox.getByRole('button',{name:'Close'}).click();
  book.listings[0].ask=350;
  controls.social.incoming=[{id:'jules',name:'Jules',code:'a1b2c3d4'}];
  await page.evaluate(async()=>{await WikiMarket.book();window.dispatchEvent(new Event('wiki:friends'));});
  await badge('3');
  await bell.click();
  await inbox.getByText('Trade offer received').waitFor();
  await badge('');
  assert.equal(await inbox.locator('.unread').count(),0);
  await inbox.getByText('Friend request from Jules · #A1B2C3D4').waitFor();
  assert.equal(controls.social.incoming[0].id,'jules');
});

test('A delayed notice acknowledgement survives closing, reopening, and starting a pack',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  const remote={owner:'test',revision:0,snapshot:null},trades=[];
  const book={profile:'me',profiles:{},listings:[],sales:[sale(8)],notices:[{id:33,message:'Outbid',seen:false}]};
  let release;
  const holdSeen=new Promise(resolve=>release=resolve);
  await open(page,book,remote,trades,{holdSeen});
  const bell=page.locator('#auction-bell'),inbox=page.locator('.mx-inbox');
  const sent=page.waitForRequest(r=>r.method()==='POST'&&r.postDataJSON().action==='seen');
  await bell.click();
  await sent;
  assert.equal(await bell.locator('span').textContent(),'');
  await inbox.getByRole('button',{name:'Close'}).click();
  await bell.click();
  await inbox.getByText('1 card sold',{exact:true}).waitFor();
  assert.equal(await bell.locator('span').textContent(),'');
  book.notices.unshift({id:34,message:'Trade accepted',seen:false});
  book.sales.unshift(sale(9));
  await page.evaluate(()=>WikiMarket.book());
  assert.equal(await bell.locator('span').textContent(),'2');
  await inbox.getByRole('button',{name:'Close'}).click();
  const ticket=await page.evaluate(async()=>{
    const pack=await OddEngine.deal(Object.keys(OddEngine.stock().stock).find(id=>OddEngine.stock().stock[id]));
    return pack.ticket;
  });
  release();
  await page.waitForFunction(()=>OddAccount.phase==='saved'&&OddEngine.state.wallet.marketStamp?.startsWith('read-'));
  assert.equal(await page.evaluate(()=>OddEngine.opening?.ticket),ticket);
  assert.equal(await bell.locator('span').textContent(),'2');
  assert.deepEqual(trades,[{action:'seen',input:{until:33}}]);
  assert.equal(JSON.parse(remote.snapshot).story.club.salesRead.through,8);
  assert.equal(book.notices[0].seen,false);
});

test('Only a loaded inbox marks alerts, including More → Market alerts',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  const remote={owner:'test',revision:0,snapshot:null},trades=[];
  const book={profile:'me',profiles:{},listings:[],sales:[sale(4)],notices:[]};
  await open(page,book,remote,trades);
  const bell=page.locator('#auction-bell'),badge=bell.locator('span');
  const market=page.locator('.collector-market-room');
  await page.route('**/api/odd-market',route=>route.fulfill({status:503,json:{}}),{times:1});
  await bell.click();
  await market.getByText('Could not load notifications.').waitFor();
  assert.equal(await badge.textContent(),'1');
  await market.getByRole('button',{name:'Close'}).click();
  await page.evaluate(()=>WikiMarket.open(null,null,false,undefined,null,'mine'));
  await market.getByText('My listings',{exact:true}).first().waitFor();
  assert.equal(await badge.textContent(),'1');
  await market.locator('.mx-more summary').click();
  await market.getByRole('button',{name:'Market alerts'}).click();
  await market.getByText('1 card sold',{exact:true}).waitFor();
  assert.equal(await badge.textContent(),'');
  book.sales.unshift(sale(5));
  await page.evaluate(()=>WikiMarket.book());
  await market.getByRole('button',{name:'My sales'}).click();
  await market.getByRole('button',{name:'← Notifications'}).click();
  assert.equal(await badge.textContent(),'1');
  assert.equal(await market.locator('[data-sale-id="5"] .sr-only').count(),1);
  assert.deepEqual(trades,[]);
});

test('Calendar totals, charts and receipt filters agree on local seller earnings',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:320,height:710},hasTouch:true,timezoneId:'America/New_York',locale:'en-US',serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  // Monday after the spring clock change. Midnight today was at 04:00 UTC.
  await page.clock.setFixedTime(new Date('2027-03-15T16:00:00Z'));
  const sold=(id,price,sold_at)=>({...sale(id),price,sold_at});
  const book={profile:'me',profiles:{me:{name:'My Shop'},other:{name:'Alex'}},listings:[],notices:[],auctions:[],sales:[
    {...sold(9,50000,'2027-03-15T15:00:00Z'),seller:'other',buyer:'me'},
    {...sold(8,900,'2027-03-15T14:00:00Z'),subject:'opal',buyer:'other',game_trade:false},
    sold(7,75,'2027-03-15T04:00:00Z'),
    sold(6,100,'2027-03-15T03:59:59.999Z'),
    sold(5,150,'2027-03-14T05:00:00Z'),
    sold(4,300,'2027-03-14T04:59:59.999Z'),
    sold(3,400,'2027-03-01T05:00:00Z'),
    sold(2,800,'2027-03-01T04:59:59.999Z'),
    sold(1,1600,'2027-01-01T04:59:59.999Z')
  ]};
  const trades=[];
  await open(page,book,{owner:'test',revision:0,snapshot:null},trades);
  const dialog=page.locator('dialog.collector-market-room');
  const period=dialog.getByRole('combobox',{name:'Period',exact:true});
  const click=name=>dialog.getByRole('button',{name,exact:true}).tap();
  const rows=dialog.locator('[data-sale-id]');
  const checkWidth=async()=>assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth));
  const amount=async(n,value)=>{
    assert.equal(await rows.count(),n);
    assert.equal(await dialog.locator('.mx-sale-totals [role=status]').first().locator('span').textContent(),value+' earned');
  };
  await page.locator('#auction-bell').tap();
  await dialog.locator('.mx-quick-periods').waitFor();
  assert.deepEqual(await dialog.locator('.mx-quick-periods b').allTextContents(),['$9.75','$9.75','$19.25']);
  await dialog.getByRole('button',{name:/Today.*9\.75/}).tap();
  assert.equal(await period.inputValue(),'today');
  await amount(2,'$9.75');
  await checkWidth();
  for(const [key,n,value] of [['yesterday',2,'$2.50'],['day',3,'$10.75'],['thisWeek',2,'$9.75'],
      ['lastWeek',3,'$5.50'],['thisMonth',6,'$19.25'],['lastMonth',1,'$8.00'],['thisYear',7,'$27.25'],['lastYear',1,'$16.00']]){
    await period.selectOption(key);
    await amount(n,value);
  }
  await dialog.getByRole('button',{name:/This month/}).tap();
  await dialog.getByLabel('Sort sales').selectOption('high');
  assert.equal(await rows.first().getAttribute('data-sale-id'),'8');
  await dialog.getByRole('searchbox').fill('Alex');
  await amount(1,'$9.00');
  await period.selectOption('lastWeek');
  await amount(0,'$0.00');
  await click('Clear filters');
  assert.equal(await period.inputValue(),'all');
  assert.equal(await rows.count(),8);
  await period.selectOption('lastWeek');
  await rows.first().tap();
  await click('← Back');
  assert.equal(await period.inputValue(),'lastWeek');
  await dialog.getByRole('checkbox',{name:/Since last visit/}).check();
  await click('My sales');
  assert.equal(await period.inputValue(),'lastWeek');
  await checkWidth();
  const facts=dialog.locator('.mx-report-totals dd'),bars=dialog.locator('.mx-trend-bar');
  assert.deepEqual(await facts.allTextContents(),['3','$5.50','$1.83']);
  assert.equal(await bars.count(),7);
  const value=dialog.locator('.mx-trend-value');
  assert.equal(await value.locator('b').innerText(),'$3.00 · 1 sold');
  await click('Cards sold');
  assert.equal(await value.locator('b').innerText(),'$2.50 · 2 sold');
  await bars.first().tap();
  assert.equal(await value.locator('b').innerText(),'$0.00 · 0 sold');
  await bars.nth(5).focus();
  assert.equal(await value.locator('b').innerText(),'$3.00 · 1 sold');
  await click('Remove Since last visit filter');
  await period.selectOption('day');
  assert.equal(await bars.count(),8);
  assert.deepEqual(await facts.allTextContents(),['3','$10.75','$3.58']);
  await dialog.getByLabel('Buyer',{exact:true}).selectOption('player');
  assert.deepEqual(await facts.allTextContents(),['1','$9.00','$9.00']);
  assert.equal(await value.locator('b').innerText(),'$9.00 · 1 sold');
  await period.selectOption('yesterday');
  assert.equal(await bars.count(),0);
  assert.deepEqual(await facts.allTextContents(),['0','$0.00','$0.00']);
  await checkWidth();
  await click('← Notifications');
  assert.equal(await period.inputValue(),'lastWeek');
  await amount(3,'$5.50');
  // A live sale adjusts both views without consuming the new notification.
  await period.selectOption('today');
  await click('My sales');
  await period.focus();
  book.sales.unshift(sold(10,25,'2027-03-15T15:59:00Z'));
  await page.evaluate(()=>WikiMarket.book());
  assert.equal(await period.evaluate(el=>el===document.activeElement),true);
  assert.deepEqual(await facts.allTextContents(),['3','$10.00','$3.33']);
  assert.equal(await page.locator('#auction-bell span').textContent(),'1');
  await click('← Notifications');
  await amount(3,'$10.00');
  await page.clock.setFixedTime(new Date('2027-03-16T04:00:00Z'));
  await page.evaluate(()=>WikiMarket.book());
  await amount(0,'$0.00');
  assert.equal(await page.locator('#auction-bell span').textContent(),'1');
  assert.deepEqual(trades,[]);
  assert.deepEqual(errors,[]);
});
