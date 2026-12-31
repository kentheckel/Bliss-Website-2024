// CHROMIUM_PATH=/path/to/chromium node --test tests/odd-atlas-my-cards.cjs
// Run the real account sync and trade handlers against a local, disposable collection.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {existsSync,readFileSync}=require('node:fs');
require('../games/odd-atlas/save-codec.js');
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
      const copy=input.copies[0],state=OASaveCodec.decode(JSON.parse(remote.snapshot));
      const holding=state.collection[copy.subject],index=holding.serials[copy.finish].indexOf(copy.serial);
      assert.ok(index>=0);
      holding.serials[copy.finish].splice(index,1);
      holding.prints[copy.finish].splice(index,1);
      holding[copy.finish]--;
      remote.snapshot=JSON.stringify(OASaveCodec.encode(state));
      remote.revision++;
      trades.push({action,...copy});
      return route.fulfill({json:{remote}});
    }
    const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    if(!file.startsWith(game+path.sep)||!existsSync(file))return route.abort();
    // Exercise the home-screen app's actual #main scroll container in a normal test tab.
    if(standalone&&file.endsWith('/base.css'))return route.fulfill({contentType:'text/css',
      body:readFileSync(file,'utf8').replaceAll('(display-mode: standalone)','(display-mode: browser)')});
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
    // These are loose sale fixtures except the dedicated ten-copy stack.
    OddEngine.state.story.binderFiles={books:{},loose:Object.entries(OddEngine.state.collection)
      .filter(([id])=>id!=='luna').flatMap(([,c])=>Object.values(c.serials).flat())};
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

async function swipe(touch,target,dx,dy=0){
  const box=await target.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
  const send=(type,touchPoints)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints});
  await send('touchStart',[{x,y}]);
  for(const part of [.25,.6,1])await send('touchMove',[{x:x+part*dx,y:y+part*dy}]);
  // Hold the finger still so Chromium won't consume the next tap to stop a fling.
  await target.page().waitForTimeout(150);
  await send('touchEnd',[]);
}

test('My Cards fans and the viewer stop at both ends and share the selected copy',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(8000);
  await openCollection(page,true,true);
  const touch=await page.context().newCDPSession(page);
  const fan=page.locator('.gallery-fan'),viewer=page.locator('.mc-viewer[open]'),stage=viewer.locator('.mc-stage');
  await swipe(touch,fan.first(),4,-100);
  await page.waitForFunction(()=>document.querySelector('#main').scrollTop>0);
  assert.equal(await viewer.count(),0);
  assert.match(await page.locator('.print-pager small').first().innerText(),/^1\//);
  await page.locator('.copy-controls input').fill('Luna Moth');
  await page.getByLabel('Sort by',{exact:true}).selectOption('low');
  const [first,second,last]=await page.evaluate(()=>{
    const ids=OddEngine.state.collection.luna.serials.Standard;
    return [ids[0],ids[1],ids.at(-1)];
  });
  const front=()=>page.locator('.gallery-subject .copy-star').getAttribute('data-copy-star');
  const selected=()=>viewer.locator('.mc-info .copy-star').getAttribute('data-copy-star');
  await fan.scrollIntoViewIfNeeded();
  assert.equal(await page.getByRole('button',{name:/Previous copy of/}).isDisabled(),true);
  await swipe(touch,fan,60);
  assert.equal(await front(),first);
  await swipe(touch,fan,-60);
  assert.equal(await viewer.count(),0);
  assert.equal(await front(),second,'identically graded duplicates remain distinct');
  await fan.tap();
  assert.equal(await selected(),second);
  await swipe(touch,stage,110);
  assert.equal(await selected(),first);
  assert.equal(await viewer.locator('.mc-prev').isDisabled(),true);
  assert.equal(await viewer.locator('.mc-left').isVisible(),false);
  await swipe(touch,stage,110);
  assert.equal(await selected(),first);
  await page.keyboard.press('ArrowLeft');
  assert.equal(await selected(),first);

  await viewer.locator('.mc-thumb').last().tap();
  assert.equal(await selected(),last);
  assert.equal(await viewer.locator('.mc-next').isDisabled(),true);
  assert.equal(await viewer.locator('.mc-right').isVisible(),false);
  await swipe(touch,stage,-110);
  assert.equal(await selected(),last);
  await page.keyboard.press('ArrowRight');
  assert.equal(await selected(),last);
  await viewer.locator('.ob-close').tap();
  assert.equal(await front(),last);
  assert.equal(await page.getByRole('button',{name:/Next copy of/}).isDisabled(),true);
  await swipe(touch,fan,-60);
  assert.equal(await front(),last);
  await swipe(touch,fan,60);
  assert.notEqual(await front(),last);
  assert.equal(await viewer.count(),0);
});

test('Dragging a fan consumes the click and leaves wheel, keyboard and tap navigation available',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(8000);
  await openCollection(page,false,true);
  await page.locator('.copy-controls input').fill('Luna Moth');
  const fan=page.locator('.gallery-fan'),caption=page.locator('.print-pager small');
  const box=await fan.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x-70,y,{steps:4});
  await page.mouse.up();
  assert.equal(await page.locator('.mc-viewer').count(),0);
  assert.match(await caption.innerText(),/^2\/10/);
  await page.mouse.wheel(80,0);
  await caption.filter({hasText:'3/10'}).waitFor();
  await fan.press('ArrowLeft');
  assert.match(await caption.innerText(),/^2\/10/);
  await page.getByRole('button',{name:/Previous copy of/}).click();
  assert.equal(await fan.evaluate(el=>el===document.activeElement),true);
  await page.keyboard.press('ArrowRight');
  await fan.click();
  assert.equal(await page.locator('.mc-index').textContent(),'Copy 2 / 10');
  await page.locator('.mc-prev').click();
  assert.equal(await page.locator('.mc-next').evaluate(el=>el===document.activeElement),true);
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('.mc-index').textContent(),'Copy 2 / 10');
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
      assert.equal(initial,0);
      const touch=await page.context().newCDPSession(page);
      await swipe(touch,dialog.locator('.mc-stage'),-110);
      await thumbs.nth(initial+1).and(dialog.locator('[aria-pressed=true]')).waitFor();
      const swiped=await serial();
      assert.notEqual(swiped,original);
      // A swipe can suppress an immediate synthetic tap. Let the outgoing
      // card leave, then check the exact serial after each navigation.
      await dialog.locator('.mc-exiting').waitFor({state:'detached'});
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
      const filed=await picks.evaluateAll(nodes=>nodes.map(n=>n.classList.contains('is-filed')));
      const target=serials.findIndex((id,i)=>id!==original&&id!==swiped&&holdings.Standard.includes(id)&&!filed[i]);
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
    OddEngine.state.collection.cube={'Full Art':2,Standard:1,Holographic:0,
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

test('Each ribbon follows its own serial through a binder swap, removal and refiling',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(8500);
  const trades=await openCollection(page,true,true);
  await page.locator('.copy-controls input').fill('Luna Moth');
  const stack=page.locator('.gallery-subject'), ribbon=stack.locator('.mc-bookmark');
  const assignment=()=>page.evaluate(()=>Object.fromEntries([...WikiFiling.index(OddEngine.state).bySerial]
    .filter(([,p])=>p.subject==='luna').map(([id,p])=>[id,p.deck.title])));
  const before=await assignment();
  assert.equal(Object.keys(before).length,7);
  const first=await ribbon.getAttribute('data-serial');
  assert.equal(await stack.locator('.mc-home').innerText(),before[first]);
  await stack.getByRole('button',{name:/Next copy/}).tap();
  const second=await ribbon.getAttribute('data-serial');
  assert.notEqual(second,first);
  assert.equal(await stack.locator('.mc-home').innerText(),before[second]);
  await ribbon.tap();
  const dialog=page.locator('.fd-dialog[open]');
  await dialog.locator('.fd-copy[data-serial="'+first+'"]').tap();
  await dialog.locator('.fd-apply').tap();
  const after=await assignment();
  assert.deepEqual(after,{...before,[first]:before[second],[second]:before[first]});
  assert.equal(await stack.locator('.mc-home').innerText(),before[first]);
  await stack.locator('.gallery-fan').tap();
  const viewer=page.locator('.mc-viewer'),link=viewer.locator('.mc-book-link');
  assert.equal(await link.getAttribute('data-serial'),second);
  assert.equal(await viewer.locator('.mc-list').count(),0);
  await link.tap();
  await dialog.locator('.fd-remove').tap();
  await dialog.locator('.fd-apply').tap();
  assert.equal((await assignment())[second],undefined);
  assert.match(await link.innerText(),/Loose/);
  assert.equal(await viewer.locator('.mc-list').count(),1);
  await viewer.locator('.ob-close').tap();
  await page.getByRole('button',{name:'All copies',exact:true}).tap();
  assert.equal(await ribbon.count(),10);
  assert.equal(await page.locator('.mc-bookmark.mc-filed').count(),6);
  const loose=page.locator('.mc-bookmark[data-serial="'+second+'"]');
  assert.equal(await loose.innerText(),'Loose');
  await loose.tap();
  await dialog.locator('.fd-target').filter({hasText:before[first]}).first().tap();
  await dialog.locator('.fd-apply').tap();
  assert.deepEqual(await assignment(),after);
  assert.equal(await loose.innerText(),'Filed');
  assert.deepEqual(trades,[]);
});

test('Deck pockets keep prices intact and sales history tappable at phone and tablet widths',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(10000);
  await openCollection(page,true,true);
  await page.evaluate(()=>{location.hash='decks/'+encodeURIComponent('set:after-dark');});
  const prices=page.locator('.binder-detail [data-pocket="luna"] .mc-prices');
  const history=prices.getByRole('button',{name:/Last sold/});
  await history.getByText('No sales',{exact:true}).waitFor();
  async function checkPrices(width){
    await page.setViewportSize({width,height:812});
    const issues=await prices.evaluate(row=>{
      const issues=[];
      for(const text of row.querySelectorAll('small,strong')){
        const range=document.createRange();
        range.selectNodeContents(text);
        const box=range.getBoundingClientRect(),cell=text.parentElement.getBoundingClientRect();
        if(box.left<cell.left-1 || box.right>cell.right+1 || box.top<cell.top-1 || box.bottom>cell.bottom+1 ||
           box.height>1.5*parseFloat(getComputedStyle(text).lineHeight))issues.push(text.textContent);
      }
      return issues;
    });
    assert.deepEqual(issues,[],'Clipped or split price text at '+width+'px');
    assert.ok((await history.boundingBox()).height>=44);
  }
  await checkPrices(375);
  await history.tap();
  await page.locator('.mh-dialog[open]').getByRole('button',{name:'Close'}).tap();
  // A high sale can move the amount to a new line, but must never split digits.
  await page.evaluate(()=>{
    const sale={subject:'luna',finish:'Standard',grade:55,serial:'12345678901234567890',
      sold_at:new Date().toISOString(),price:10000000};
    window.dispatchEvent(new CustomEvent('atlas:market',{detail:{sales:[sale],listings:[]}}));
  });
  assert.equal(await history.locator('strong').innerText(),'$100000.00');
  for(const width of [320,375,430,768])await checkPrices(width);
  // Longer fallback labels need new row heights after rotating to a narrow screen.
  await prices.evaluate(row=>{
    const [market,buyback,last]=row.querySelectorAll('strong');
    market.textContent='Protected';
    row.querySelector('.mc-basis').textContent='Off market';
    buyback.textContent='No buyback';
    last.textContent='Unavailable';
  });
  await checkPrices(375);
  await checkPrices(320);
});

test('Binder previews name both homes, preserve swaps and require consent for a new gap in a full binder',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  const trades=await openCollection(page,true,true);
  const {first,second,spare}=await page.evaluate(()=>{
    const s=OddEngine.state, decks=OddCatalogBrowser.collectingDecks();
    const night=decks.find(d=>d.id==='after-dark'), big=decks.find(d=>d.title==='Animals');
    const [first,second,spare]=s.collection.luna.serials.Standard;
    const books={[night.rewardKey]:{luna:first},[big.rewardKey]:{luna:second}};
    s.collection={luna:{Standard:3,Holographic:0,prints:{Standard:[55,55,1000]},serials:{Standard:[first,second,spare]}}};
    let n=800;
    for(const {id} of night.cards)if(id!=='luna'){
      const serial=String(++n).padStart(20,'0');
      books[night.rewardKey][id]=serial;
      s.collection[id]={Standard:1,Holographic:0,prints:{Standard:[100]},serials:{Standard:[serial]}};
    }
    s.story.binderFiles={books,loose:[spare]};
    s.pinnedSets=[night.id,'natural-history'];
    OddEngine.save();
    for(const reward of [...Object.values(s.rewards),...Object.values(s.wallet.deckHonors)])reward.seen=true;
    OddEngine.save();
    location.hash='binder/natural-history';
    return {first,second,spare};
  });
  const dialog=page.locator('.fd-dialog[open]'),apply=dialog.locator('.fd-apply'),allow=dialog.locator('.fd-consent input');
  const row=serial=>dialog.locator('.fd-copy[data-serial="'+serial+'"]');
  const homes=()=>page.evaluate(()=>Object.fromEntries([...WikiFiling.index().bySerial].filter(([,p])=>p.subject==='luna')
    .map(([id,p])=>[id,p.deck.title])));
  const openSlot=page.locator('[data-pocket="luna"] .ob-card-back');
  assert.equal(await page.locator('[data-pocket="luna"] button').count(),1);
  await openSlot.tap();
  const finder=page.locator('.card-finder[open]');
  const owned=finder.locator('.finder-owned');
  assert.match(await owned.innerText(),/1 loose · 2 filed · 1 in complete binders/);
  await finder.getByText('No copies listed').waitFor();
  assert.ok(await finder.locator('[data-route-pack="midnight"]').isVisible());
  await owned.tap();
  await dialog.locator('.fd-close').tap();
  assert.ok(await finder.isVisible(),'canceling a move keeps the market and packs available');
  await owned.tap();
  assert.deepEqual(await dialog.locator('.fd-copy').evaluateAll(rows=>rows.map(r=>r.dataset.serial)),[spare,second,first]);
  assert.match(await row(first).innerText(),/Complete/);
  assert.match(await row(second).innerText(),/1\/175/);
  await row(first).tap();
  assert.match(await dialog.locator('.fd-from').innerText(),/After Dark[\s\S]+20\/20 → 19\/20[\s\S]+Empty slot/);
  assert.match(await dialog.locator('.fd-to').innerText(),/Natural History[\s\S]+0\/20 → 1\/20/);
  assert.equal(await dialog.locator('.fd-to .fd-art').getAttribute('data-print'),first);
  assert.equal(await dialog.locator('.fd-to .fd-sleeve').evaluate(el=>getComputedStyle(el).animationName),'fd-transfer');
  assert.equal(await apply.isDisabled(),true);
  await allow.check();
  assert.equal(await apply.isEnabled(),true);
  await row(spare).tap();
  assert.equal(await allow.isVisible(),false);
  assert.equal(await apply.innerText(),'File copy');
  await row(first).tap();
  assert.equal(await allow.isChecked(),false,'a previous consent cannot carry over');
  assert.equal(await apply.isDisabled(),true);
  await row(second).tap();
  assert.equal(await allow.isVisible(),false);
  assert.match(await dialog.locator('.fd-from').innerText(),/1\/175 → 0\/175/);
  assert.deepEqual(await homes(),{[first]:'After Dark',[second]:'Animals'},'preview is read only');
  await apply.tap();
  assert.equal(await finder.count(),0,'a successful move returns to the binder');
  assert.deepEqual(await homes(),{[first]:'After Dark',[second]:'Natural History'});

  await page.setViewportSize({width:768,height:1024});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('[data-pocket="luna"] .mc-slot-action').tap();
  await row(first).tap();
  assert.equal(await allow.isVisible(),false,'swapping prints keeps both pockets filled');
  assert.match(await dialog.locator('.fd-from').innerText(),/Stays complete/);
  assert.equal(await dialog.locator('.fd-from .fd-art').getAttribute('data-print'),second);
  assert.equal(await dialog.locator('.fd-to .fd-art').getAttribute('data-print'),first);
  assert.equal(await dialog.locator('.fd-to .fd-sleeve').evaluate(el=>getComputedStyle(el).animationName),'none');
  await apply.tap();
  assert.deepEqual(await homes(),{[second]:'After Dark',[first]:'Natural History'});

  await page.evaluate(()=>{location.hash='binder/my-cards';});
  await page.locator('.copy-controls input').fill('Luna Moth');
  await page.getByRole('button',{name:'All copies',exact:true}).tap();
  const full=page.locator('.mc-bookmark[data-serial="'+second+'"]');
  assert.equal(await full.innerText(),'Complete');
  await full.tap();
  await page.setViewportSize({width:320,height:568});
  await dialog.locator('.fd-move').tap();
  await dialog.locator('.fd-target').filter({hasText:'Animals'}).first().tap();
  assert.equal(await apply.isDisabled(),true);
  assert.ok(await apply.evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight),'short phone shows the action');
  await allow.check();
  await dialog.locator('.fd-remove').tap();
  assert.equal(await apply.isDisabled(),true,'changing mode resets consent');
  await dialog.locator('.fd-close').tap();
  assert.deepEqual(await homes(),{[second]:'After Dark',[first]:'Natural History'});
  await full.tap();
  await dialog.locator('.fd-remove').tap();
  await allow.check();
  await apply.tap();
  assert.deepEqual(await homes(),{[first]:'Natural History'});
  assert.equal(await full.innerText(),'Loose');
  assert.deepEqual(errors,[]);
  assert.deepEqual(trades,[]);
});

test('Recent pulls follow exact pack serial order across duplicate subjects, reload and paging',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(10000);
  await openCollection(page,true,true);
  await page.evaluate(()=>location.hash='packs');
  await page.waitForSelector('.shop-header');
  const expected=await page.evaluate(async()=>{
    const e=OddEngine;
    e.state.pocket.stock.midnight=3;
    e.save();
    const opened=[];
    for(let i=0;i<3;i++){
      const pack=await e.deal('midnight');
      if(!pack)throw Error('Test pack was not available');
      opened.push(...pack.cards.map(c=>({serial:c.serial,subject:c.id,finish:c.finish})));
      e.dismissOpening();
    }
    location.hash='binder/my-cards';
    return opened.reverse();
  });
  const sort=page.getByLabel('Sort by',{exact:true}),tiles=page.locator('.gallery-subject');
  const serials=()=>tiles.locator('.copy-star').evaluateAll(bs=>bs.map(b=>b.dataset.copyStar));
  await sort.selectOption('recent');
  assert.equal(await page.getByRole('button',{name:'All copies',exact:true}).getAttribute('aria-pressed'),'true');
  await tiles.last().evaluate(el=>el.scrollIntoView({block:'end',behavior:'instant'}));
  await page.waitForFunction(()=>document.querySelectorAll('.gallery-subject').length>=36);
  assert.deepEqual((await serials()).slice(0,21),expected.map(c=>c.serial));
  assert.equal(new Set(await serials()).size,(await serials()).length);

  // Switching to stacks shows the newest exact print in each subject first.
  await page.getByRole('button',{name:'Stacks',exact:true}).click();
  const subjects=[...new Set(expected.map(c=>c.subject))];
  const newest=subjects.map(id=>expected.find(c=>c.subject===id).serial);
  assert.deepEqual((await serials()).slice(0,Math.min(18,newest.length)),newest.slice(0,18));
  await page.getByRole('button',{name:'All copies',exact:true}).click();
  const edition=expected[0].finish;
  await page.getByLabel('Edition',{exact:true}).selectOption(edition);
  const matching=expected.filter(c=>c.finish===edition).map(c=>c.serial);
  assert.deepEqual((await serials()).slice(0,Math.min(18,matching.length)),matching.slice(0,18));

  await page.reload();
  await tiles.first().waitFor();
  assert.equal(await sort.inputValue(),'recent');
  assert.equal(await page.getByRole('button',{name:'All copies',exact:true}).getAttribute('aria-pressed'),'true');
  assert.deepEqual((await serials()).slice(0,18),expected.slice(0,18).map(c=>c.serial));
});
