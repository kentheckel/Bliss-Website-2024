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

async function open(page,book,remote,trades){
  await page.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.host!=='localhost')return route.abort();
    if(u.pathname==='/api/odd-market'){
      if(u.searchParams.get('op')==='save'){
        if(req.method()==='PUT'){
          remote.snapshot=req.postDataJSON().snapshot;
          remote.revision++;
        }
        return route.fulfill({json:remote});
      }
      if(req.method()==='GET')return route.fulfill({json:book});
      const {action,input}=req.postDataJSON();
      trades.push({action,input});
      if(action==='seen'){
        for(const n of book.notices)if(n.id<=input.until)n.seen=true;
      }else if(action==='claim'){
        const state=JSON.parse(remote.snapshot);
        state.wallet.cents+=book.proceeds;
        book.proceeds=0;
        remote.snapshot=JSON.stringify(state);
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
      assert.deepEqual(trades,[]);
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
      assert.deepEqual(trades,[{action:'seen',input:{until:22}}]);
      assert.equal(await badge.innerText(),'1');
      assert.equal(await button('Mark all read').count(),0);
      book.sales.unshift(sale(505));
      await page.evaluate(async()=>{await WikiMarket.book();});
      await inbox.getByText('1 new · $0.25').waitFor();
      assert.equal(await badge.innerText(),'2');
      await button('Collect $0.75').tap();
      assert.equal(trades.length,1);
      await button('Collect $0.75').tap();
      await inbox.getByText('Proceeds added to your game balance.').waitFor();
      assert.equal(trades[1].action,'claim');
      assert.equal(await button('Collect $0.75').count(),0);
      assert.equal(await badge.innerText(),'2');
      assert.deepEqual(errors,[]);
    });
  }
});
