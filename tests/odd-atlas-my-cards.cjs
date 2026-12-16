// CHROMIUM_PATH=/path/to/chromium node --test tests/odd-atlas-my-cards.cjs
// Run the real account sync and trade handlers against a local, disposable collection.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {existsSync,readFileSync}=require('node:fs');
const game=path.resolve(__dirname,'../games/odd-atlas');
const url='http://localhost/games/odd-atlas/';

async function openCollection(page,standalone){
  const trades=[],remote={owner:'gallery-test',revision:0,snapshot:null};
  const market={profile:'test',profiles:{test:{name:'Collector'}},listings:[],sales:[],notices:[],auctions:[]};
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
      if(req.method()==='GET')return route.fulfill({json:market});
      const {action,input}=req.postDataJSON();
      if(action==='interest')return route.fulfill({json:{count:1}});
      if(!['list','auction'].includes(action))return route.abort();
      const copy=input.copies[0],state=JSON.parse(remote.snapshot);
      const holding=state.collection[copy.subject],index=holding.serials[copy.finish].indexOf(copy.serial);
      assert.ok(index>=0);
      holding.serials[copy.finish].splice(index,1);
      holding.prints[copy.finish].splice(index,1);
      holding[copy.finish]--;
      remote.snapshot=JSON.stringify(state);
      remote.revision++;
      trades.push({action,...copy});
      return route.fulfill({json:{remote}});
    }
    const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    if(!file.startsWith(game+path.sep)||!existsSync(file))return route.abort();
    // Exercise the home-screen app's actual #main scroll container in a normal test tab.
    if(standalone&&file.endsWith('/base.css'))return route.fulfill({contentType:'text/css',
      body:readFileSync(file,'utf8').replaceAll('(display-mode: standalone) and ','')});
    return route.fulfill({path:file});
  });
  await page.goto(url);
  await page.waitForSelector('.shop-header',{timeout:20000});
  await page.evaluate(()=>{
    let n=0;
    const serial=()=>String(++n).padStart(20,'0');
    const ids=[...new Set([...WikiEditions.authoredFull,...WikiEditions.full])].slice(0,75);
    ids.forEach((id,i)=>{
      OddEngine.state.collection[id]={Standard:1,Holographic:1,'Full Art':2,
        prints:{Standard:[100+i],Holographic:[800000+i],'Full Art':[200000+i,400000+i]},
        serials:{Standard:[serial()],Holographic:[serial()],'Full Art':[serial(),serial()]}};
    });
    OddEngine.state.collection.luna={Standard:1,Holographic:0,prints:{Standard:[55]},serials:{Standard:[serial()]}};
    OddEngine.save();
    location.hash='binder/my-cards';
  });
  await page.waitForSelector('.gallery-subject');
  return trades;
}

test('My cards retains whole fans, loads early and resumes after listing',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  for(const [width,height,standalone] of [[375,812,true],[768,1024,false],[1366,856,false]]){
    await t.test(width+'px',async t=>{
      const page=await browser.newPage({viewport:{width,height},hasTouch:width<=1024,serviceWorkers:'block'});
      t.after(()=>page.close());
      const errors=[];
      page.on('pageerror',err=>errors.push(err.message));
      page.setDefaultTimeout(8000);
      const trades=await openCollection(page,standalone);
      const tiles=page.locator('.gallery-subject'),sort=page.getByLabel('Sort by',{exact:true});
      const finish=page.getByLabel('Edition',{exact:true}),search=page.locator('.copy-controls input');
      const front='.gallery-leaf:last-child .ob-card';
      const firstFinish=()=>tiles.first().locator(front).getAttribute('data-finish');
      assert.equal(await page.locator('.copy-demo,.copy-page button:text("Show more cards")').count(),0);
      assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('#main')).overflowY==='auto'),standalone);
      // Lowest float puts the single Luna Moth alongside cards with copy controls.
      await sort.selectOption('low');
      assert.equal(await tiles.first().locator('.gallery-single').count(),1);
      assert.equal(await tiles.nth(1).locator('.print-pager').count(),1);
      const sizes=await tiles.evaluateAll(cards=>cards.map(card=>{
        const box=card.getBoundingClientRect();
        return {height:box.height,actions:card.querySelector('.gallery-tools').getBoundingClientRect().top-box.top};
      }));
      for(const size of sizes){
        assert.ok(Math.abs(size.height-sizes[0].height)<1,'Card boxes should have equal heights');
        assert.ok(Math.abs(size.actions-sizes[0].actions)<1,'Card actions should line up');
      }
      await sort.selectOption('high');
      assert.equal(await firstFinish(),'Holographic');
      await finish.selectOption('Standard');
      assert.equal(await firstFinish(),'Standard');
      await finish.selectOption('Full Art');
      await search.fill('full art');
      assert.equal(await tiles.count(),18);
      assert.equal(await firstFinish(),'Full Art');
      assert.equal(await tiles.first().locator('.gallery-count').innerText(),'2 Full Art · 4 copies total');
      assert.match(await tiles.first().locator('.print-pager span').innerText(),/0\.400074/);
      for(const edition of ['Holographic','Standard'])assert.equal(await tiles.first().locator('[data-finish="'+edition+'"]').count(),1);
      const next=tiles.first().getByRole('button',{name:/Next copy/});
      await next.click();
      assert.match(await tiles.first().locator('.print-pager span').innerText(),/0\.200074/);
      await next.click();
      assert.equal(await firstFinish(),'Holographic');
      for(const count of [36,54]){
        await page.evaluate(standalone=>{
          const box=standalone?document.querySelector('#main'):document.scrollingElement;
          box.scrollTo({top:box.scrollHeight-box.clientHeight-500,behavior:'instant'});
        },standalone);
        await page.waitForFunction(count=>document.querySelectorAll('.gallery-subject').length===count,count);
      }
      const item=tiles.nth(39),fan=item.locator('.gallery-fan');
      await fan.evaluate(el=>el.scrollIntoView({behavior:'instant',block:'center'}));
      await item.getByRole('button',{name:/Next copy/}).click();
      const id=await item.locator(front).getAttribute('data-subject');
      const top=async ()=>(await item.boundingBox()).y;
      for(const action of ['list','auction']){
        const y=await top(),serial=await item.locator('.copy-star').getAttribute('data-copy-star');
        await fan.click();
        await page.getByText('List this print',{exact:true}).click();
        await page.locator('.mx-offer select').selectOption(action);
        await page.locator('.mx-offer input').fill('19.95');
        await page.getByText('Review listing',{exact:true}).click();
        await page.getByRole('button',{name:/^(List for|Start auction at)/}).click();
        await page.waitForSelector('.collector-market-room',{state:'detached'});
        assert.deepEqual(trades.at(-1),{action,subject:id,finish:'Full Art',serial});
        assert.equal(await search.inputValue(),'full art');
        assert.equal(await sort.inputValue(),'high');
        assert.equal(await finish.inputValue(),'Full Art');
        const after=await top();
        assert.ok(Math.abs(after-y)<3,'slot moved from '+y+' to '+after);
        assert.equal(await fan.evaluate(el=>el===document.activeElement),true);
        assert.equal(await tiles.count(),54);
        if(action==='list'){
          assert.equal(await item.locator('.gallery-count').innerText(),'1 Full Art · 3 copies total');
          assert.notEqual(await item.locator('.copy-star').getAttribute('data-copy-star'),serial);
        }else assert.equal(await tiles.locator('[data-subject="'+id+'"]').count(),0);
      }
      for(const count of [72,74]){
        await tiles.last().evaluate(el=>el.scrollIntoView({behavior:'instant',block:'end'}));
        await page.waitForFunction(count=>document.querySelectorAll('.gallery-subject').length===count,count);
      }
      const subjects=await tiles.locator(front).evaluateAll(cards=>cards.map(c=>c.dataset.subject));
      assert.equal(new Set(subjects).size,74);
      assert.ok(!subjects.includes('luna'));
      await search.fill('nothing matches this');
      assert.equal(await tiles.count(),0);
      await search.clear();
      assert.equal(await tiles.count(),18);
      // The separate Marketplace → Sell grid should also stay on the loaded page.
      await page.evaluate(()=>WikiMarket.open());
      await page.locator('.collector-market-room [data-mode=list]').click();
      const room=page.locator('.collector-market-room');
      await room.getByText('Show more cards',{exact:true}).click();
      const sellerCard=room.locator('.mx-cover').nth(31);
      await sellerCard.evaluate(el=>el.scrollIntoView({behavior:'instant',block:'center'}));
      const sellerY=(await sellerCard.boundingBox()).y;
      await sellerCard.click();
      await room.locator('.mx-print-choice').waitFor();
      await room.locator('.mx-cover').first().click();
      await room.getByText('Review listing',{exact:true}).click();
      await room.getByRole('button',{name:/^List for/}).click();
      await room.locator('.mx-status').getByText(/^Listed /).waitFor();
      assert.equal(await room.locator('.mx-cover').count(),48);
      assert.ok(Math.abs((await sellerCard.boundingBox()).y-sellerY)<3);
      assert.equal(await sellerCard.evaluate(el=>el===document.activeElement),true);
      assert.deepEqual(errors,[]);
    });
  }
});
