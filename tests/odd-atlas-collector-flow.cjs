// CHROMIUM_PATH=/path/to/chromium node --test tests/odd-atlas-collector-flow.cjs
// Every request is fulfilled locally. The guest never contacts the live market.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {existsSync}=require('node:fs');
const game=path.resolve(__dirname,'../games/odd-atlas');
const root='http://localhost/games/odd-atlas/';

async function guest(t){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,isMobile:true,
    reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(15000);
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  t.after(async()=>{await browser.close();assert.deepEqual(errors,[]);});
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.host!=='localhost')return r.abort();
    if(u.pathname.startsWith('/api/'))return r.fulfill({status:401,json:{}});
    const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    return file.startsWith(game+path.sep)&&existsSync(file)?r.fulfill({path:file}):r.abort();
  });
  await page.goto(root+'#binder/my-cards');
  await page.locator('.mc-empty').waitFor();
  return page;
}

test('The first pack, pool odds and 3D samples work without consuming a pack',async t=>{
  const page=await guest(t);
  assert.equal(await page.locator('.copy-controls:visible,.mc-views:visible,.gallery-nav button:visible').count(),0);
  const before=await page.evaluate(()=>OddEngine.stock().total);
  await page.getByRole('button',{name:'Open a pack',exact:true}).tap();
  await page.locator('.pack-dlg[open] [data-close]').tap();
  await page.locator('[data-pool]').tap();
  const row=page.locator('.shop-checklist [data-article]').first();
  const id=await row.getAttribute('data-article');
  const expected=await page.evaluate(id=>{
    const pack=document.querySelector('.shop-order [data-open]').dataset.open;
    const chance=OddEngine.pullChance(pack,id);
    return {title:ODD_CARDS.find(c=>c.id===id).title,
      odds:new Intl.NumberFormat(undefined,{style:'percent',maximumSignificantDigits:3}).format(chance)};
  },id);
  assert.ok((await row.innerText()).includes(expected.odds));
  await page.getByLabel('Search this pack').fill(expected.title);
  await page.getByLabel('Missing only').check();
  await row.tap();
  await page.locator('.wi-body').first().waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>OddEngine.stock().total),before);
  assert.equal(await page.evaluate(()=>Object.keys(OddEngine.state.collection).length),0);
});

test('Print filters, binder shortcuts and checkout prices use the selected print',async t=>{
  const page=await guest(t);
  const [filed,extra,wood]=await page.evaluate(()=>{
    const e=OddEngine,s=e.state;
    const ids=['1'.repeat(20),'2'.repeat(20),'3'.repeat(20)+'zwood'];
    s.collection.cube={Standard:2,Holographic:0,'Full Art':1,
      prints:{Standard:[500000,500000],'Full Art':[700000]},serials:{Standard:ids.slice(0,2),'Full Art':[ids[2]]}};
    s.story.binderFiles={books:{'set:desk-drawer':{cube:ids[0]}},loose:ids.slice(1)};
    s.story.printStars={[ids[1]]:true};
    s.pinnedSets=['desk-drawer'];
    if(!e.save())throw Error('Fixture could not be saved');
    window.dispatchEvent(new Event('atlas:filing'));
    return ids;
  });
  const status=page.getByLabel('Copy status'),edition=page.getByLabel('Edition',{exact:true});
  const serials=()=>page.locator('.gallery-subject .copy-star').evaluateAll(items=>items.map(b=>b.dataset.copyStar));
  await page.getByRole('button',{name:'All copies',exact:true}).tap();
  await status.selectOption('loose');
  assert.deepEqual((await serials()).sort(),[extra,wood]);
  await edition.selectOption('style:Woodcut');
  assert.deepEqual(await serials(),[wood]);
  await page.getByLabel('Search my cards').fill('rubiks cube #'+wood);
  assert.deepEqual(await serials(),[wood]);
  await page.getByRole('button',{name:'Clear filters'}).tap();
  await status.selectOption('favorites');
  assert.deepEqual(await serials(),[extra]);
  await page.locator('.gallery-subject .gallery-fan').tap();
  const viewer=page.locator('.mc-viewer[open]');
  await viewer.locator('.mc-protected').waitFor();
  assert.equal(await viewer.locator('.mc-list').count(),0);
  await viewer.locator('.mc-info .copy-star').tap();
  await viewer.locator('.mc-list').waitFor();
  await viewer.locator('.ob-close').tap();
  assert.deepEqual(await serials(),[]);
  await status.selectOption('filed');
  assert.deepEqual(await serials(),[filed]);
  await page.locator('.mc-home').tap();
  await page.locator('[data-pocket="cube"][data-serial="'+filed+'"]').waitFor();
  await page.locator('.cabinet-routes summary').tap();
  const routes=page.locator('.cabinet-route-list');
  await routes.waitFor();
  const best=await page.evaluate(()=>{
    const d=OddCatalogBrowser.collectingDecks().find(d=>d.id==='desk-drawer'),filing=WikiFiling.index();
    const [row]=OddCatalogBrowser.retailOptions(d.cards.filter(c=>!filing.slot(d,c)),OddEngine);
    return [row.pack.title,row.lock||OddExchange.cash(OddExchange.buyPrice(row.pack))];
  });
  for(const word of best)assert.ok((await routes.locator('button').first().innerText()).includes(word));
  assert.doesNotMatch(await routes.innerText(),/NaN|undefined/);
});

test('Reading lists preserve legacy articles, handle a lost copy and reject stale edits',async t=>{
  const page=await guest(t);
  const baseline=await page.evaluate(()=>{
    const e=OddEngine;
    e.grant('luna');e.grant('cube');
    e.state.story.decks=[{name:'My old binder',cards:['luna','aurora']}];
    e.save();location.hash='binder';
    return JSON.stringify(e.state.story.binderFiles);
  });
  const open=async()=>{
    await page.locator('.binder-more summary').tap();
    await page.getByRole('button',{name:'Reading lists'}).tap();
  };
  await open();
  const dlg=page.locator('.decks-dlg');
  const action=name=>dlg.getByRole('button',{name,exact:true}).tap();
  await dlg.getByText('My old binder',{exact:false}).first().tap();
  await dlg.getByText('Find a copy',{exact:true}).waitFor();
  await action('Remove Aurora');
  await action('Add articles');
  await action('Add Rubik’s Cube');
  await action('View list');
  await dlg.locator('.reading-article').first().tap();
  await page.locator('.ob-inspector[open] .ob-close').tap();
  await dlg.locator('summary').tap();
  await dlg.getByLabel('List name').fill('Reference');
  await action('Rename');
  await page.reload();
  await open();
  await dlg.getByText('Reference',{exact:false}).first().tap();
  assert.equal(await dlg.locator('.reading-article').count(),2);
  await page.evaluate(()=>OddEngine.campaignTransaction(s=>{s.story.decks[0].name='Updated elsewhere';return true;},true));
  await action('Remove Luna Moth');
  await dlg.getByText(/List not saved/).waitFor();
  assert.deepEqual(await page.evaluate(()=>OddEngine.state.story.decks),[{name:'Updated elsewhere',cards:['luna','cube']}]);
  await action('Reload lists');
  await dlg.getByText('Updated elsewhere',{exact:false}).first().tap();
  await dlg.locator('summary').tap();
  await action('Delete list');
  await action('Confirm deletion');
  assert.deepEqual(await page.evaluate(()=>OddEngine.state.story.decks),[]);
  assert.equal(await page.evaluate(()=>JSON.stringify(OddEngine.state.story.binderFiles)),baseline);
});

test('Reward pockets lead to real stories, act packs or checklist rewards and protect unique prints',async t=>{
  const page=await guest(t);
  const finder=page.locator('dialog.card-finder[open]');
  const open=async(deck,id)=>{
    await page.evaluate(key=>location.hash='binder/'+key,deck);
    await page.locator('[data-pocket="'+id+'"] .ob-card-back').tap();
    await finder.waitFor();
  };
  const follow=async hash=>{
    assert.equal(await finder.locator('.finder-market').count(),0);
    assert.equal(await finder.locator('.finder-booster').count(),0);
    await finder.locator('.finder-earn').tap();
    await page.waitForURL('**/#'+hash);
    assert.equal(await page.locator('dialog.atlas-browser[open]').count(),0);
  };
  await open('special-collections','planisphere');
  await follow('binder/after-dark');
  await page.locator('[data-pocket="luna"]').waitFor();
  await open('special-collections','magiclantern');
  await follow('story/original/1');
  await open('oa-story-archive','oa-c01');
  await follow('story/campaign/1');
  await open('oa-field-companions','q580890');
  await finder.locator('.finder-market').waitFor();
  assert.match(await finder.locator('.finder-packs').innerText(),/Act 1 pack/);
  await finder.locator('.finder-earn').tap();
  await page.waitForURL('**/#story/campaign/1');
  const coverage=await page.evaluate(()=>{
    const cards=OddCatalogBrowser.collectingDecks().flatMap(d=>d.cards);
    const gaps=cards.filter(c=>OddCatalogBrowser.earnedOnly(c));
    return {count:gaps.length,broken:gaps.filter(c=>!OddCatalogBrowser.earnRoute(c,OddEngine).querySelector('.finder-earn')).map(c=>c.id)};
  });
  assert.ok(coverage.count>=84);
  assert.deepEqual(coverage.broken,[]);
  const followup=await page.evaluate(()=>{
    const c=ODD_CARDS.find(c=>c.id==='q580890'),s=OddEngine.state.story;
    const panel=()=>OddCatalogBrowser.earnRoute(c,OddEngine);
    s.niWrapper1={filed:false};
    const ready=panel().querySelector('.finder-earn')?.textContent;
    s.niWrapper1.filed=true;
    const filed=panel();
    delete s.niWrapper1;
    const once=OddCatalogBrowser.earnRoute(ODD_CARDS.find(c=>c.id==='magiclantern'),{owned:()=>true});
    return {ready,replacement:filed.textContent,repeat:!!filed.querySelector('.finder-earn'),owned:once.textContent};
  });
  assert.equal(followup.ready,'View story packs');
  assert.match(followup.replacement,/Check the market/);
  assert.equal(followup.repeat,false);
  assert.match(followup.owned,/one pocket at a time/);
});

test('The first pin action stays visible before the year-end shelf on a small phone',async t=>{
  const page=await guest(t);
  await page.setViewportSize({width:320,height:640});
  await page.clock.setFixedTime(new Date('2026-12-31T12:00:00-05:00'));
  await page.evaluate(()=>location.hash='binder');
  const find=page.locator('.binder-welcome a');
  await find.waitFor();
  assert.equal(await page.locator('.year-end-spotlight a').count(),5);
  const target=await find.boundingBox();
  const spotlight=await page.locator('.year-end-spotlight').boundingBox();
  assert.ok(target.y+target.height<spotlight.y);
  assert.ok(await find.evaluate(link=>{
    const r=link.getBoundingClientRect();
    return link.contains(document.elementFromPoint(r.x+5,r.bottom-3));
  }));
  await find.tap();
  await page.locator('.deck-tools').waitFor();
  assert.equal(await page.locator('.year-end-spotlight a').count(),5);
});
