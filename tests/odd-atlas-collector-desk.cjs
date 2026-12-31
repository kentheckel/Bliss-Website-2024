// Local-only journeys. The service never sees a collection, account, or backup.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const game=path.resolve(__dirname,'../games/odd-atlas'),url='http://localhost/games/odd-atlas/';
const read=file=>fs.readFileSync(path.join(game,file),'utf8');

test('The offline edition contains the complete runtime and every listed file exists',()=>{
  const shell=read('index.html');
  const worker=vm.createContext({URL,self:{registration:{scope:url},addEventListener(){}}});
  const allowed=vm.runInContext(read('sw.js')+'\nArray.from(allowed)',worker);
  for(const src of [...shell.matchAll(/(?:data-game|src|href)="(?:\.\/)?([^"]+\.(?:css|js))"/g)].map(m=>m[1]).concat('app.js')){
    assert.ok(allowed.includes(url+src),src+' is missing from the offline edition');
  }
  for(const asset of allowed){
    assert.ok(asset.startsWith(url)&&fs.existsSync(path.join(game,asset.slice(url.length)||'index.html')),asset);
  }
});

function gameContext(){
  const storage=new Map();
  const g=vm.createContext({crypto,structuredClone,console,TextEncoder,TextDecoder,
    navigator:{locks:{request:async(_,fn)=>fn()}},addEventListener(){},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
  g.window=g;
  for(const [,file] of read('index.html').matchAll(/data-game="([^"]+)"/g)){
    vm.runInContext(read(file),g,{filename:file});
    if(file==='engine.js')break;
  }
  return g;
}

test('Every ordinary subject has a draw path, each pack has seven expected draws and all checklist IDs resolve',()=>{
  const g=gameContext();
  const e=g.OddEngine,catalog=new Set(g.ODD_CARDS.map(c=>c.id)),retail=new Set(g.OddMerch.editions.map(p=>p.id));
  const reachable=new Set();
  assert.equal(catalog.size,g.ODD_CARDS.length);
  for(const pack of g.ODD_PACKS){
    const pool=e.poolFor(pack.id);
    assert.ok(pool.length>=7&&new Set(pool.map(c=>c.id)).size===pool.length,pack.id);
    let expected=0;
    for(const card of pool){
      const odds=e.pullChance(pack.id,card.id);
      assert.ok(odds>=0&&odds<=1&&catalog.has(card.id),card.id);
      expected+=odds;
      if(odds>0&&retail.has(pack.id))reachable.add(card.id);
    }
    assert.ok(Math.abs(7-expected)<1e-6,pack.id);
    assert.ok(fs.existsSync(path.join(game,pack.art)),pack.art);
  }
  for(const card of g.ODD_CARDS){
    if(e.drawable(card.id))assert.ok(reachable.has(card.id),card.title);
    if(card.source!=='catalog'&&card.image&&!/^(data:|https?:)/.test(card.image))assert.ok(fs.existsSync(path.join(game,card.image)),card.image);
  }
  for(const deck of [...g.OddCatalogBrowser.collectingDecks(),...g.OACampaignCollection.rewardDecks]){
    assert.ok(deck.cards.length&&deck.cards.every(c=>catalog.has(c.id)),deck.title);
    assert.equal(new Set(deck.cards.map(c=>c.id)).size,deck.cards.length,deck.title);
  }
});

test('The first receipt leads to the closest pinnable binder in 1,000 starter packs of each kind',async()=>{
  const g=gameContext(),e=g.OddEngine,fresh=JSON.stringify(e.state);
  vm.runInContext(read('pack-progress.js'),g);
  // Seed only subject and finish draws. This checks the real guest deal and
  // filing code against pocket counts, with no claim about human behavior.
  let seed=183745;
  g.Math=Object.assign(Object.create(Math),{random:()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/2**32;
  }});
  for(const id of ['transit','midnight'])for(let i=0;i<1000;i++){
    assert.ok(e.applySnapshot(fresh));
    const pack=await e.deal(id);
    const filing=g.WikiFiling.index(e.state);
    const books=[...new Set([...filing.bySerial.values()].map(p=>p.deck))].filter(d=>!d.campaign);
    const {rows}=g.WikiPackProgress.changes(pack.cards,{state:e.state});
    const gaps=d=>d.cards.length-filing.count(d);
    const first=rows[0].deck;
    assert.ok(books.includes(first));
    assert.equal(gaps(first),Math.min(...books.map(gaps)),id+' draw '+i);
    e.dismissOpening();
  }
});

async function launch(t,width=375,height=812){
  const b=await (process.env.WEBKIT?webkit.launch({executablePath:process.env.WEBKIT_PATH}):chromium.launch({executablePath:process.env.CHROMIUM_PATH}));
  const page=await b.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const errors=[];
  t.after(async()=>{await b.close();assert.deepEqual(errors,[]);});
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(13000);
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.origin!=='http://localhost')return r.abort();
    if(u.pathname.startsWith('/api/'))return r.fulfill({status:401,json:{}});
    if(!u.href.startsWith(url))return r.abort();
    const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    return file.startsWith(game+path.sep)&&fs.existsSync(file)?r.fulfill({path:file}):r.abort();
  });
  await page.goto(url);
  await page.waitForSelector('.shop-header');
  return page;
}

test('Wikipedia opens the current pull without advancing the stack or inspecting the receipt',async t=>{
  const p=await launch(t);
  // Popups make their first request through the browser context, outside the game page.
  await p.context().route('**/*',r=>new URL(r.request().url()).origin==='https://en.wikipedia.org'
    ?r.fulfill({contentType:'text/html',body:'Article'}):r.abort());
  async function read(pull,activate){
    const [tab]=await Promise.all([p.waitForEvent('popup'),activate()]);
    await tab.waitForLoadState();
    assert.equal(tab.url().split('#')[0],pull.url.split('#')[0]);
    await tab.close();
  }
  // Pick a draw with stamped Full Art, which shows a printed thumbnail in the receipt.
  await p.evaluate(()=>{Math.random=()=>.12;});
  await p.getByRole('button',{name:'Open my first pack',exact:true}).tap();
  await p.locator('#pack-dialog [data-open="top"]').tap();
  const next=p.locator('.os-action');
  await next.waitFor();
  // Keep the footers intact regardless of the random wear assigned at minting.
  const pulls=await p.evaluate(()=>OddEngine.opening.cards.map(pull=>{
    pull.condition=100;
    return {id:pull.id,url:ODD_CARDS.find(c=>c.id===pull.id).url,stamped:!!WikiSpecialPrints.edition(pull.serial)};
  }));
  await next.tap();
  await next.tap();
  const stage=p.locator('.os-stage');
  const link=stage.getByRole('link',{name:/on Wikipedia/});
  await read(pulls[0],()=>link.tap());
  assert.equal(await p.evaluate(()=>OddEngine.opening.index),0);
  await stage.tap();
  await read(pulls[1],()=>link.click());
  assert.equal(await p.evaluate(()=>OddEngine.opening.index),1);
  await p.locator('.os-previous').tap();
  await read(pulls[0],()=>link.tap());
  assert.equal(await stage.getAttribute('aria-label'),'Card 1 of 7, face up');
  for(let i=1;i<pulls.length;i++){
    await next.tap();
    await read(pulls[i],()=>link.tap());
    assert.equal(await p.evaluate(()=>OddEngine.opening.index),i);
  }
  await next.tap();
  await p.locator('.wp-gains').waitFor();
  const special=pulls.find(pull=>pull.stamped);
  assert.ok(special);
  const receipt=p.locator('.summary-row[data-inspect="'+special.id+'"]');
  await read(special,()=>receipt.getByRole('link',{name:/on Wikipedia/}).tap());
  assert.equal(await p.locator('.mc-viewer').count(),0);
  // On a 42px thumbnail the footer hit area must leave the artwork tappable.
  const box=await receipt.locator('.press-receipt-thumb').boundingBox();
  await p.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
  await p.locator('.mc-viewer .wi-model [data-subject="'+special.id+'"]').waitFor();
});

test('First pack, real filing, receipt destination, pin, then one missing print on a phone',async t=>{
  const p=await launch(t,320,640);
  const first=p.getByRole('button',{name:'Open my first pack',exact:true});
  assert.ok(await first.evaluate(b=>b.getBoundingClientRect().bottom<=document.querySelector('#mobile-nav').getBoundingClientRect().top));
  assert.equal(await p.locator('.desk-focus').count(),0);
  await p.evaluate(()=>{Math.random=()=>.12;});
  await first.tap();
  await p.locator('#pack-dialog [data-open="top"]').tap();
  await p.locator(".os-action").waitFor();
  const {top,title,books}=await p.evaluate(()=>{
    const e=OddEngine,filing=WikiFiling.index(e.state);
    const touched=new Set(e.opening.cards.map(c=>filing.bySerial.get(c.serial)?.deck).filter(Boolean));
    const closest=[...touched].filter(d=>!d.campaign).sort((a,b)=>
      (a.cards.length-filing.count(a))-(b.cards.length-filing.count(b))||
      filing.count(b)-filing.count(a)||a.title.localeCompare(b.title))[0];
    return {top:WikiDeckGallery.keyOf(closest),title:closest.title,books:touched.size};
  });
  const next=p.locator('.os-action[aria-disabled=false],.os-action:not([aria-disabled])');
  for(let i=0;i<8;i++)await next.tap();
  assert.equal(await next.textContent(),'See progress');
  await next.tap();
  await p.locator('.wp-gains').waitFor();
  assert.equal(await p.locator('.wp-run,#pack-dialog [data-open]').count(),0);
  assert.equal(await p.locator('.summary-row').count(),7);
  assert.equal(await p.locator('.wp-gain strong').innerText(),title);
  assert.equal(await p.locator('.desk-focus strong').innerText(),title);
  assert.equal(await p.locator('[data-viewbinder]').innerText(),'View '+title);
  assert.match(await p.locator('.wp-first-pin').innerText(),/pin it for free/i);
  assert.ok(await p.locator('.wp-gain,.wp-first-pin,[data-viewbinder],[data-another]').evaluateAll(els=>
    els.length===4 && els.every(el=>{
      const r=el.getBoundingClientRect();
      return r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    })),'first binder, pin guidance and both actions are visible without scrolling');
  await p.locator('.wp-rest summary').tap();
  await p.locator('.wp-rest .wp-gain').first().waitFor();
  assert.equal(await p.locator('.wp-gain').count(),books);
  await p.locator('.wp-rest summary').tap();
  const toggle=p.locator('[data-show-values]');
  assert.equal(await p.locator('.summary-list .mh-prices').count(),0);
  await toggle.tap();
  assert.equal(await p.locator('.summary-list .mh-prices').count(),7);
  assert.equal(await p.locator('.summary-row .oc-row-copy small').filter({hasText:/Float 0\./}).count(),7);
  await toggle.tap();
  assert.equal(await p.locator('.summary-list .mh-prices').count(),0);
  await p.locator('[data-viewbinder]').tap();
  await p.locator('.binder-cover').waitFor();
  assert.equal(new URL(p.url()).hash,'#binder/'+encodeURIComponent(top));
  await p.locator('.binder-detail [data-set-pin]').tap();
  await p.locator('#mobile-nav [data-page=packs]').tap();
  await p.locator('.desk-focus').waitFor();
  assert.equal(await p.locator('.desk-focus a').first().getAttribute('href'),'#binder/'+encodeURIComponent(top));
  assert.equal(await p.locator('.mast-ledger a').innerText(),'7 cards');
  await p.evaluate(()=>{
    const e=OddEngine, deck=OddCatalogBrowser.collectingDecks().find(d=>d.id==='after-dark');
    e.setPinned(deck.id,true);
    for(const card of deck.cards)if(card.id!=='luna')e.grant(card.id);
    window.dispatchEvent(new Event('atlas:restored'));
  });
  await p.locator('[data-desk-last]').tap();
  await p.locator('dialog.fh-dialog[open]').waitFor();
  assert.match(await p.locator('.fh-dialog').innerText(),/Luna Moth/);
  await p.locator('.fh-focus button').first().tap();
  await p.keyboard.press('Escape');
  await p.reload();
  const resume=p.locator('.fh-resume');
  await resume.waitFor();
  assert.match(await resume.innerText(),/Luna Moth/);
  assert.ok(await resume.evaluate(b=>b.getBoundingClientRect().bottom<=document.querySelector('.pack-desk').getBoundingClientRect().top));
  assert.equal(await p.locator('[data-desk-last]').isVisible(),false);
  await resume.tap();
  await p.locator('.fh-focus button').first().tap();
  await p.keyboard.press('Escape');
  await p.locator('[data-desk-last]').waitFor();
  for(const [width,height] of [[320,640],[375,812],[768,1024],[1024,768],[1366,856]]){
    await p.setViewportSize({width,height});
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'width '+width);
  }
});

test('The current device TXT loads for review, rejects bad data and restores only after confirmation',async t=>{
  const p=await launch(t);
  await p.evaluate(()=>{OddEngine.grant('luna');OddEngine.save();});
  await p.locator('#backup').tap();
  await p.getByText('Optional backups and restore',{exact:true}).tap();
  const [download]=await Promise.all([p.waitForEvent('download'),p.locator('#download-code').tap()]);
  const buffer=fs.readFileSync(await download.path());
  const input=p.locator('#save-file'),confirm=p.locator('#restore-code');
  const upload=buffer=>input.setInputFiles({name:'collection.txt',mimeType:'text/plain',buffer});
  await upload(Buffer.from('ODDATLAS9.bad_payload'));
  await p.locator('#save-msg').filter({hasText:'unchanged'}).waitFor();
  assert.equal(await p.locator('#save-code').inputValue(),'');
  await p.evaluate(()=>OddEngine.grant('cube'));
  await upload(buffer);
  await p.locator('#save-msg').filter({hasText:'Backup ready'}).waitFor();
  assert.equal(await p.locator('#save-code').inputValue(),buffer.toString());
  await confirm.tap();
  assert.equal(await p.evaluate(()=>OddEngine.owned('cube')),true);
  await confirm.tap();
  await p.waitForSelector('#guide-dialog',{state:'hidden'});
  await p.reload();
  await p.waitForSelector('.shop-header');
  assert.deepEqual(await p.evaluate(()=>[OddEngine.owned('luna'),OddEngine.owned('cube')]),[true,false]);
  const held=await p.evaluate(()=>{
    const e=OddEngine,backup=e.exportSave();
    e.grant('cube');
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=()=>{throw Error('Device full');};
    try{return [e.importSave(backup),e.owned('cube'),e.importSave(backup),e.owned('cube')];}
    finally{Storage.prototype.setItem=write;}
  });
  assert.deepEqual(held,[false,true,false,true]);
});

test('The closest pinned binder offers sealed previews and shop prices, without spending a pack',async t=>{
  const p=await launch(t);
  await p.locator('#auction-bell').tap();
  const alerts=p.locator('dialog[open]').filter({hasText:'Sign in to see notifications'});
  await alerts.waitFor();
  assert.doesNotMatch(await alerts.innerText(),/could not load/i);
  await p.keyboard.press('Escape');
  const before=await p.evaluate(()=>{
    OddEngine.setPinned('after-dark',true);
    window.dispatchEvent(new Event('atlas:restored'));
    return OddEngine.stock().total;
  });
  await p.locator('[data-desk-packs]').tap();
  const picker=p.locator('.atlas-browser[open]');
  assert.match(await picker.innerText(),/After Dark/);
  const retail=picker.locator('[data-route-pack="midnight"]');
  const price=await p.evaluate(()=>OddExchange.cash(OddExchange.buyPrice(OddMerch.editions.find(x=>x.id==='midnight'))));
  assert.ok((await retail.textContent()).includes(price));
  const pack=picker.locator('[data-shelf-pack="midnight"]');
  assert.match(await pack.innerText(),/Preview/);
  await pack.tap();
  await p.locator('#pack-dialog [data-open="top"]').waitFor();
  await p.locator('#pack-dialog [data-close]').tap();
  assert.deepEqual(await p.evaluate(()=>[OddEngine.stock().total,OddEngine.state.packsOpened]),[before,0]);
});

test('A two-pack receipt switches between the actual seven serials without consuming the preview',async t=>{
  const p=await launch(t,375,812);
  const stock=await p.evaluate(()=>{Math.random=()=>.12;return OddEngine.stock().total;});
  await p.getByRole('button',{name:'Open my first pack',exact:true}).tap();
  const packs=[];
  for(let pack=0;pack<2;pack++){
    await p.locator('#pack-dialog [data-open="top"]').tap();
    await p.locator('.os-action').waitFor();
    packs.push(await p.evaluate(()=>OddEngine.opening.cards.map(c=>c.serial)));
    for(let i=0;i<9;i++)await p.locator('.os-action[aria-disabled=false],.os-action:not([aria-disabled])').tap();
    if(pack===0){
      await p.locator('[data-another]').tap();
      await p.locator('#pack-dialog [data-open="top"]').waitFor();
      assert.deepEqual(await p.evaluate(()=>[OddEngine.stock().total,OddEngine.state.packsOpened]),[stock-1,1]);
    }
    await p.locator('.wp-run').waitFor();
  }
  await p.locator('.wp-run').tap();
  assert.equal(await p.locator('.wp-first-pin').count(),0);
  const select=p.getByLabel('Review opened pack');
  await select.waitFor();
  const readSerials=()=>p.locator('.summary-row').evaluateAll(rows=>rows.map(row=>row.dataset.printSerial));
  assert.deepEqual(await readSerials(),packs[1]);
  assert.notDeepEqual(packs[0],packs[1]);
  await select.selectOption('0');
  assert.deepEqual(await readSerials(),packs[0]);
  await select.selectOption('1');
  assert.deepEqual(await readSerials(),packs[1]);
  assert.deepEqual(await p.evaluate(()=>[OddEngine.stock().total,OddEngine.state.packsOpened]),[stock-2,2]);
});

test('A prior collection, eighth invitation and empty shelf still yield one receipt for seven prints',async t=>{
  const p=await launch(t,768,1024);
  await p.evaluate(()=>{
    Math.random=()=>.12;
    const e=OddEngine;
    e.grant('luna');
    e.state.pocket.stock={midnight:0,transit:1};
    e.state.pocket.workshop.limits.fill(0);
    // Exercise the extra reveal without modifying the real discovery schedule.
    e.state.story.nightPost={seed:0,draws:2,first:Math.floor(Date.now()/86400000),limit:15};
    e.save();
    window.dispatchEvent(new Event('atlas:restored'));
  });
  await p.locator('.shop-order [data-open]').tap();
  await p.locator('#pack-dialog [data-open="top"]').tap();
  const next=p.locator('.os-action[aria-disabled=false],.os-action:not([aria-disabled])');
  for(let i=0;i<9;i++)await next.tap();
  assert.equal(await next.textContent(),'Flip invitation');
  await next.tap();
  assert.equal(await next.textContent(),'See progress');
  await next.tap();
  await p.locator('.wp-gains').waitFor();
  assert.equal(await p.locator('.summary-row').count(),7);
  assert.equal(await p.locator('[data-another]').textContent(),'Back to packs');
  await p.locator('[data-another]').tap();
  await p.locator('#pack-dialog').waitFor({state:'hidden'});
  assert.equal(await p.locator('.mast-ledger a').innerText(),'8 cards');
  assert.deepEqual(await p.evaluate(()=>[OddEngine.owned('luna'),OddEngine.stock().total,OddEngine.state.packsOpened]),[true,0,1]);
});

test('one collection links to My Cards and subject searches reach packs, binders and articles',async t=>{
  const page=await launch(t,375,812);
  const checkLabels=async()=>{
    const text=await page.evaluate(()=>[document.body.innerText,...Array.from(
      document.querySelectorAll('[title],[aria-label],[alt],optgroup'),
      n=>[n.title,n.getAttribute('aria-label'),n.alt,n.label].join(' '))].join(' '));
    assert.doesNotMatch(text,/open stacks/i);
  };
  const count=page.locator('.desk-totals a');
  assert.equal(await page.locator('.desk-totals :is(a,button)').count(),1);
  assert.equal(await count.getAttribute('href'),'#binder/my-cards');
  assert.match(await count.getAttribute('aria-label'),/0 of 22,758 articles collected/);
  await checkLabels();
  await page.locator('.mast-shop').tap();
  await checkLabels();
  await page.locator('[data-topic]').selectOption('Science');
  const search=page.locator('[data-search]');
  await search.fill('The Deep Sky');
  assert.equal(await page.locator('[data-listing] [data-product]').count(),5);
  await search.fill('Big Crunch');
  await page.locator('[data-listing] [data-product="folio-beyond-the-milky-way"]').tap();
  assert.equal(await page.locator('.market-info small').first().textContent(),'Science');
  await checkLabels();
  await page.locator('.store-close').tap();
  await page.goto(url+'#binder/discover');
  await page.getByLabel('Binder category').selectOption('Science');
  await page.locator('.deck-tools input').fill('The Deep Sky');
  assert.equal(await page.locator('.binder-grid .binder-open').count(),6);
  await page.locator('.deck-tools input').fill('Big Crunch');
  assert.equal(await page.locator('.binder-grid .binder-open').count(),2);
  await checkLabels();
  await page.locator('.binder-more summary').tap();
  await page.getByRole('button',{name:'Article index'}).tap();
  await page.getByLabel('Subject shelf').selectOption('Science');
  await page.locator('.atlas-controls input[type=search]').fill('Big Crunch');
  await page.locator('.atlas-results button').tap();
  assert.match(await page.locator('dialog[open]').innerText(),/Science · Astronomy/);
  await checkLabels();
  const name='Beyond the Milky Way · Fieldbook';
  await page.goto(url+'#binder/discover/'+encodeURIComponent('atlas:Open Stacks/'+name));
  await page.reload();
  await page.getByText(name,{exact:true}).first().waitFor();
  await checkLabels();
  assert.match(await page.locator('#main').innerText(),/SCIENCE/i);
});
