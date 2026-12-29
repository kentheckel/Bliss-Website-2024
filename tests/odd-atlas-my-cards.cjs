// CHROMIUM_PATH=/path/to/chromium node --test tests/odd-atlas-my-cards.cjs
// Run the real account sync and trade handlers against a local, disposable collection.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {existsSync,readFileSync}=require('node:fs');
const game=path.resolve(__dirname,'../games/odd-atlas');
const url='http://localhost/games/odd-atlas/';

async function openCollection(page,standalone,tenCopies=false){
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
  await page.evaluate(tenCopies=>{
    let n=0;
    const serial=()=>String(++n).padStart(20,'0');
    const ids=[...new Set([...WikiEditions.authoredFull,...WikiEditions.full])].slice(0,75);
    ids.forEach((id,i)=>{
      OddEngine.state.collection[id]={Standard:1,Holographic:1,'Full Art':2,
        prints:{Standard:[100+i],Holographic:[800000+i],'Full Art':[200000+i,400000+i]},
        serials:{Standard:[serial()],Holographic:[serial()],'Full Art':[serial(),serial()]}};
    });
    OddEngine.state.collection.luna={Standard:1,Holographic:0,prints:{Standard:[55]},serials:{Standard:[serial()]}};
    if(tenCopies){
      // Two identically graded copies must still be independently selectable and tradable.
      OddEngine.state.collection.luna={Standard:9,Holographic:1,
        prints:{Standard:[55,55,1000,5000,72000,265000,390000,580000,810000],Holographic:[12200]},
        serials:{Standard:Array.from({length:9},serial),Holographic:[serial()]}};
    }
    OddEngine.save();
    location.hash='binder/my-cards';
  },tenCopies);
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

test('My cards exposes every physical copy and trades the one selected in the viewer',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  for(const [width,height,standalone] of [[375,812,true],[768,1024,false]]){
    await t.test(width+'px',async t=>{
      const page=await browser.newPage({viewport:{width,height},hasTouch:true,serviceWorkers:'block'});
      t.after(()=>page.close());
      page.setDefaultTimeout(8000);
      const errors=[];
      page.on('pageerror',err=>errors.push(err.message));
      const trades=await openCollection(page,standalone,true);
      const holdings=await page.evaluate(()=>OddEngine.state.collection.luna.serials);
      await page.locator('.copy-controls input').fill('Luna Moth');
      const tile=page.locator('.gallery-subject').filter({has:page.locator('[data-subject=luna]')});
      assert.equal(await tile.locator('.gallery-leaf').count(),10);
      assert.match(await tile.locator('.gallery-meta .mc-market').innerText(),/\$\d/);
      const original=await tile.locator('.copy-star').getAttribute('data-copy-star');
      await tile.locator('.gallery-fan').tap();
      const dialog=page.locator('.ob-inspector[open]'),thumbs=dialog.locator('.mc-thumb');
      const star=dialog.locator('.mc-info .copy-star'),serial=()=>star.getAttribute('data-copy-star');
      const selected=()=>thumbs.evaluateAll(nodes=>nodes.findIndex(n=>n.getAttribute('aria-pressed')==='true'));
      const next=dialog.locator('.mc-next'),prev=dialog.locator('.mc-prev');
      await star.waitFor();
      assert.equal(await serial(),original);
      assert.equal(await thumbs.count(),10);
      assert.match(await dialog.locator('.mc-info .mc-market').innerText(),/\$\d/);
      // Check before interacting. Playwright's auto-scroll on tap could otherwise hide a regression.
      for(const selector of ['.mc-next','.mc-prev','.mc-overview','.mc-spin','.mc-thumb[aria-pressed=true]','.ob-close']){
        const control=dialog.locator(selector);
        await control.waitFor();
        assert.ok(await control.evaluate(node=>{
          const {left,right,top,bottom}=node.getBoundingClientRect();
          return left>=-1&&right<=innerWidth+1&&top>=-1&&bottom<=innerHeight+1;
        }),selector+' should be reachable without scrolling');
      }
      const initial=await selected();
      assert.ok(initial>=0);
      const box=await dialog.locator('.mc-stage').boundingBox();
      const touch=await page.context().newCDPSession(page);
      const send=(type,touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints});
      const x=box.x+box.width/2,y=box.y+box.height/2;
      await send('touchStart',[{x,y}]);
      for(const distance of [25,65,110])await send('touchMove',[{x:x-distance,y}]);
      await send('touchEnd',[]);
      await thumbs.nth((initial+1)%10).and(dialog.locator('[aria-pressed=true]')).waitFor();
      const swiped=await serial();
      assert.notEqual(swiped,original);
      // On touch devices the synthetic click may land after touchEnd.
      // Wait for the bound serial, not the duration of the slide animation.
      const bound=id=>dialog.locator('.mc-info [data-copy-star="'+id+'"]').waitFor();
      await prev.tap();
      await bound(original);
      assert.equal(await serial(),original);
      await next.tap();
      await bound(swiped);
      assert.equal(await serial(),swiped);
      await star.tap();
      await star.and(dialog.locator('[aria-pressed=true]')).waitFor();
      assert.equal(await star.getAttribute('aria-pressed'),'true');
      assert.equal(await page.evaluate(id=>WikiFavorites.has(id),swiped),true);
      const serials=[];
      for(let i=0;i<10;i++){
        await thumbs.nth(i).tap();
        await thumbs.nth(i).and(dialog.locator('[aria-pressed=true]')).waitFor();
        assert.equal(await selected(),i);
        serials.push(await serial());
      }
      assert.deepEqual([...serials].sort(),Object.values(holdings).flat().sort());
      await dialog.locator('.mc-overview').tap();
      const picks=dialog.locator('.mc-sheet .mc-pick');
      await picks.first().waitFor();
      assert.equal(await picks.count(),10);
      const target=serials.findIndex(id=>id!==original&&id!==swiped&&holdings.Standard.includes(id));
      await picks.nth(target).tap();
      await picks.first().waitFor({state:'hidden'});
      assert.equal(await serial(),serials[target]);
      assert.equal(await star.getAttribute('aria-pressed'),'false');
      await dialog.getByText('List this print',{exact:true}).click();
      await page.locator('.mx-offer input').fill('19.95');
      await page.getByText('Review listing',{exact:true}).click();
      await page.getByRole('button',{name:/^List for/}).click();
      await page.waitForSelector('.collector-market-room',{state:'detached'});
      assert.deepEqual(trades,[{action:'list',subject:'luna',finish:'Standard',serial:serials[target]}]);
      assert.equal(await tile.locator('.gallery-leaf').count(),9);
      assert.deepEqual(errors,[]);
    });
  }
});

test('All copies, live market sort, and the ice print use one physical serial',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(10000);
  await openCollection(page,true,true);
  const search=page.locator('.copy-controls input'),tiles=page.locator('.gallery-subject');
  await search.fill('Luna Moth');
  await tiles.first().locator('.gallery-detail').tap();
  const grid=page.locator('.mc-sheet');
  await grid.waitFor();
  assert.equal(await grid.locator('.mc-pick').count(),10);
  assert.match(await grid.locator('.mc-quote').first().innerText(),/≈ \$/);
  assert.ok(await grid.evaluate(g=>g.scrollWidth<=g.clientWidth && g.scrollHeight<=g.clientHeight));
  await page.locator('.mc-header .ob-close').tap();
  await page.getByRole('button',{name:'All copies',exact:true}).click();
  assert.equal(await tiles.count(),10);
  assert.equal(new Set(await tiles.locator('.copy-star').evaluateAll(bs=>bs.map(b=>b.dataset.copyStar))).size,10);
  await page.getByLabel('Edition',{exact:true}).selectOption('Holographic');
  assert.equal(await tiles.count(),1);
  await tiles.first().locator('.gallery-fan').click();
  const viewer=page.locator('.mc-viewer');
  assert.equal(await viewer.locator('.mc-thumb').count(),10);
  assert.equal(await viewer.locator('.wi-model').getAttribute('data-lustre'),'foil');
  await page.keyboard.press('Escape');

  // An ice print that sold for $150 has a different guide from the other
  // identical-grade print. A sale of an unrelated finish must not set it.
  await page.evaluate(()=>location.hash='packs');
  await page.waitForSelector('.shop-header');
  const ice='12345678901234567890zice';
  await page.evaluate(ice=>{
    OddEngine.state.collection.cube={'Full Art':2,Standard:1,
      prints:{'Full Art':[500000,500000],Standard:[10]},
      serials:{'Full Art':['22345678901234567890zwood',ice],Standard:['32345678901234567890']}};
    OddEngine.save();
  },ice);
  const trade={subject:'cube',finish:'Full Art',grade:500000,sold_at:new Date().toISOString(),price:15000,serial:'42345678901234567890zice'};
  await page.route('**/api/odd-market',route=>route.fulfill({json:{
    listings:[],auctions:[],sales:[trade,{...trade,finish:'Standard',price:1,serial:'52345678901234567890'}]
  }}));
  await page.evaluate(async()=>{await WikiMarket.book();location.hash='binder/my-cards';});
  await search.fill('cube');
  await page.getByLabel('Sort by',{exact:true}).selectOption('market');
  assert.equal(await tiles.count(),3);
  assert.equal(await tiles.first().locator('.copy-star').getAttribute('data-copy-star'),ice);
  assert.match(await tiles.first().locator('.mc-market').innerText(),/\$150\.00/);
  assert.match(await tiles.first().locator('.mc-prices').innerText(),/\$5\.00/);
  await tiles.first().locator('.gallery-fan').tap();
  const model=viewer.locator('.wi-model:not(.mc-exiting)');
  assert.equal(await model.getAttribute('data-stock'),'ice');
  assert.equal(await model.locator('.wi-frost').count(),2);
  await viewer.locator('.mc-flip').tap();
  await viewer.locator('.wi-model[data-side=back]').waitFor();
  await page.emulateMedia({reducedMotion:'reduce'});
  await viewer.locator('.mc-flip').tap();
  assert.equal(await model.getAttribute('data-side'),'front');
  await viewer.locator('.mc-zoom').tap();
  await page.keyboard.press('Escape');
  assert.equal(await viewer.isVisible(),true);
  await page.keyboard.press('ArrowRight');
  assert.notEqual(await viewer.locator('.mc-info .copy-star').getAttribute('data-copy-star'),ice);
  await page.keyboard.press('ArrowLeft');
  assert.equal(await viewer.locator('.mc-info .copy-star').getAttribute('data-copy-star'),ice);
  await viewer.locator('.mc-info .mc-prices button').click();
  await page.locator('.mh-dialog .mh-chart').waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await viewer.isVisible(),true);
  assert.deepEqual(errors,[]);
});

test('Binder ribbons show the last eligible print across filters and refresh on the same tile',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(6500);
  const trades=await openCollection(page,true,true);
  const search=page.locator('.copy-controls input');
  await search.fill('Luna Moth');
  await page.getByRole('button',{name:'All copies',exact:true}).tap();
  const ribbon=page.locator('.mc-bookmark'),books=page.locator('.mc-books[open]');
  assert.equal(await ribbon.count(),10);
  await page.getByLabel('Edition',{exact:true}).selectOption('Holographic');
  assert.equal(await ribbon.count(),1);
  assert.equal(await ribbon.innerText(),'Binder');
  await ribbon.tap();
  assert.match(await books.innerText(),/After Dark/);
  assert.equal(await books.locator('li.mc-last,li .mc-last').count(),0);
  await books.getByRole('button',{name:'Close binders'}).tap();

  // A sync removes the nine hidden Standard copies. The remaining edition
  // must visibly warn before opening the listing flow.
  await page.evaluate(()=>{
    const s=OddEngine.state, c=s.collection.luna;
    c.Standard=0;c.prints.Standard=[];c.serials.Standard=[];
    s.pinnedSets=['after-dark'];
    OddBinder.render(document.querySelector('#main'),OddEngine);
  });
  assert.equal(await ribbon.innerText(),'Last copy');
  await ribbon.tap();
  assert.match(await books.locator('li').first().innerText(),/After Dark\s+Pinned\s+Last copy/);
  await page.keyboard.press('Escape');
  await page.locator('.gallery-fan').tap();
  const detail=page.locator('.mc-book-link.mc-last');
  assert.match(await detail.innerText(),/Last copy in \d+ binders/);
  await detail.tap();
  await books.getByRole('button',{name:'Close binders'}).tap();
  assert.equal(await page.locator('.mc-viewer[open]').count(),1);
  await page.keyboard.press('Escape');

  // No new serial or price. A pin alone should add and remove a badge.
  await page.getByLabel('Edition',{exact:true}).selectOption('');
  await page.evaluate(()=>{
    OddEngine.state.collection.q762={Standard:1,prints:{Standard:[250]},serials:{Standard:['99999999999999999999']}};
    OddBinder.render(document.querySelector('#main'),OddEngine);
  });
  await search.fill('Leonardo da Vinci');
  const tile=page.locator('.gallery-subject').filter({has:page.locator('[data-subject=q762]')});
  assert.equal(await tile.count(),1);
  assert.equal(await tile.locator('.mc-bookmark').count(),0);
  const pin=on=>page.evaluate(on=>{
    const d=OddCatalogBrowser.collectingDecks().find(d=>!d.binder && d.cards.some(c=>c.id==='q762'));
    OddEngine.state.pinnedSets=on?[d.rewardKey]:[];
    OddBinder.render(document.querySelector('#main'),OddEngine);
  },on);
  await pin(true);
  assert.equal(await tile.locator('.mc-bookmark').innerText(),'Last copy');
  await pin(false);
  assert.equal(await tile.locator('.mc-bookmark').count(),0);
  assert.deepEqual(trades,[]);
});
