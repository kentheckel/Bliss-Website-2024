// Run against a disposable guest profile. CHROMIUM_PATH can override the browser.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const {existsSync}=require('node:fs');
const path=require('node:path');
const game=path.resolve(__dirname,'../games/odd-atlas');

test('the edition shelf, exact finish finder and interactive samples work on touch screens',async t=>{
  const browser=await (process.env.WEBKIT?webkit.launch({executablePath:webkit.executablePath()}):
    chromium.launch({executablePath:process.env.CHROMIUM_PATH}));
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,serviceWorkers:'block'});
  page.setDefaultTimeout(12000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.host!=='localhost')return r.abort();
    if(u.pathname.startsWith('/api/'))return r.fulfill({json:{guest:true}});
    const file=path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    return file.startsWith(game+path.sep)&&existsSync(file)?r.fulfill({path:file}):r.abort();
  });
  async function check(name){
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' fits the viewport');
    if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,name+'.png')});
  }
  await page.goto('http://localhost/games/odd-atlas/#binder');
  const discover=page.locator('.binder-tabs a[href="#binder/discover"]');
  const edition=id=>page.locator('.binder-tile[data-ob-set="edition:'+id+'"] .binder-open');
  await discover.tap();
  await page.locator('.edition-door').waitFor();
  await check('binder');
  await page.locator('.edition-door').tap();
  await edition('animated').waitFor();
  assert.equal(await page.locator('.binder-tile[data-ob-set^="edition:"]').count(),12);
  await check('shelf');
  await edition('animated').tap();
  const finish=page.getByLabel('Required edition');
  await finish.selectOption('snowglobe');
  assert.ok(await page.locator('.edition-gap').count()>=6);
  await check('animated');
  await page.locator('.edition-gap').filter({hasText:'Snow Globe'}).last().tap();
  await page.locator('.finder-routes').waitFor();
  assert.match(await page.locator('.edition-need').textContent(),/Snow Globe/);
  assert.match(await page.locator('[data-route-pack]').first().textContent(),/1 in .*Snow Globe/);
  assert.ok(await page.locator('.finder-art [data-press=snowglobe]').isVisible());
  await check('finder');
  // On a text-only thumbnail, touch targeting can snap the center to the
  // Wikipedia link. Use the dedicated preview badge for this journey.
  await page.getByRole('button',{name:/Preview Snow Globe in 3D/})
    .locator(':scope > span').filter({hasText:/^3D$/}).tap();
  await page.locator('.wi-body [data-press=snowglobe]').first().waitFor();
  await check('preview');
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Close card finder'}).tap();
  await page.locator('.binder-back').tap();
  await edition('wood').tap();
  await page.getByRole('button',{name:'Pin to My Binders'}).tap();
  await page.locator('[data-set-pin="edition:wood"][aria-pressed=true]').waitFor();
  await page.locator('.binder-tabs a[href="#binder"]').tap();
  await edition('wood').tap();
  await page.locator('[data-set-pin="edition:wood"]').waitFor();
  assert.ok(await page.locator('.edition-gap').count()>=20);
  await page.setViewportSize({width:820,height:1180});
  await check('pinned');
  await discover.tap();
  await edition('wood').waitFor();
  await check('tablet');
  await page.locator('.binder-tools summary').tap();
  await page.getByRole('button',{name:'Full Art gallery'}).tap();
  const gallery=page.locator('.full-art-gallery'), groupPicker=gallery.locator('label select');
  const search=gallery.locator('.photo-search'), tools=gallery.locator('.photo-tools');
  const keys=()=>gallery.locator('.full-art-grid [data-press]').evaluateAll(faces=>faces.map(face=>face.dataset.press));
  const all=await page.evaluate(()=>WikiSpecialPrints.series.get('From the article').map(row=>row.edition.key));
  await groupPicker.selectOption('From the article');
  await page.setViewportSize({width:375,height:812});
  assert.deepEqual(await keys(),all.slice(0,12));
  assert.ok(await tools.locator('.photo-prev').isDisabled());
  await tools.locator('.photo-next').tap();
  assert.deepEqual(await keys(),all.slice(12,24));
  const photoSample=gallery.locator('.full-art-grid figure').first();
  const face=photoSample.locator('.ob-card');
  const subject=await face.getAttribute('data-subject');
  await photoSample.locator('.view-compare').tap();
  assert.equal(await face.getAttribute('data-finish'),'Standard');
  assert.equal(await face.getAttribute('data-subject'),subject);
  assert.ok(await photoSample.locator('.print-odds').isHidden());
  assert.ok(await photoSample.getByRole('button',{name:/Find card · any finish/}).isVisible());
  await photoSample.locator('.view-compare').tap();
  assert.equal(await face.getAttribute('data-press'),all[12]);
  assert.ok(await photoSample.locator('.print-odds').isVisible());
  assert.ok(await photoSample.getByRole('button',{name:/Find this edition/}).isVisible());
  await gallery.locator('.full-art-grid + .photo-pager .photo-prev').tap();
  assert.deepEqual(await keys(),all.slice(0,12));
  const last=Math.ceil(all.length/12);
  await tools.locator('.photo-page').selectOption(String(last));
  assert.deepEqual(await keys(),all.slice((last-1)*12));
  assert.ok(await tools.locator('.photo-next').isDisabled());
  await search.fill('Frank Lloyd Wright');
  assert.deepEqual(await keys(),['wrighthome','wrightgale']);
  await search.fill('gale walter');
  assert.deepEqual(await keys(),['wrightgale']);
  await search.fill('wright 1889');
  assert.deepEqual(await keys(),['wrighthome']);
  // A comparison changes only that copy, even among three prints of one card.
  const trio=await page.evaluate(()=>{
    const groups=new Map();
    for(const photo of WikiArticlePhotos.filter(p=>p.key)){
      if(!groups.has(photo.id))groups.set(photo.id,[]);
      groups.get(photo.id).push(photo);
    }
    // Prefer a specific title so broad keywords in other captions don't
    // push one of the three samples onto another page.
    return [...groups].filter(([,items])=>items.length===3)
      .map(([id,items])=>({id,title:OddWorldAtlas.byId.get(id).title,views:items.map(p=>p.key)}))
      .sort((a,b)=>b.title.length-a.title.length)[0];
  });
  await search.fill(trio.title);
  const siblings=gallery.locator('.full-art-grid figure').filter({has:page.locator('[data-subject="'+trio.id+'"]')});
  const siblingKeys=()=>siblings.locator('.ob-card').evaluateAll(faces=>faces.map(face=>face.dataset.press||null));
  assert.deepEqual(await siblingKeys(),trio.views);
  const compare=siblings.nth(1).locator('.view-compare');
  await compare.tap();
  assert.deepEqual(await siblingKeys(),[trio.views[0],null,trio.views[2]]);
  await compare.tap();
  assert.deepEqual(await siblingKeys(),trio.views);
  await search.fill('no_such_photo_edition');
  assert.deepEqual(await keys(),[]);
  await tools.locator('.photo-clear').tap();
  assert.deepEqual(await keys(),all.slice(0,12));
  const choosePhotos=async id=>tools.locator('[data-views="'+id+'"]').tap();
  await choosePhotos('new');
  const newest=await page.evaluate(()=>WikiSpecialPrints.series.get('From the article')
    .filter(({edition})=>edition.collection===3).map(row=>row.edition.key));
  assert.ok(newest.length>=500);
  assert.deepEqual(await keys(),newest.slice(0,12));
  await choosePhotos('pairs');
  await search.fill('gale walter');
  assert.deepEqual(await keys(),['wrighthome','wrightgale']);
  await search.fill('');
  await choosePhotos('trios');
  const ids=await gallery.locator('.full-art-grid [data-press]').evaluateAll(faces=>faces.map(face=>face.dataset.subject));
  assert.equal(ids.length,12);
  assert.equal(new Set(ids).size,4);
  await choosePhotos('all');
  await check('gallery-photos');
  await page.setViewportSize({width:820,height:1180});
  for(const [group,count] of [['Materials',17],['Animated',20],['Paper Trail',25],['Handcrafted',25],['Into the Wild',25],['After Hours',25]]){
    await groupPicker.selectOption(group);
    assert.ok(await tools.isHidden());
    assert.equal(await page.locator('.full-art-grid [data-press]').count(),count);
    await page.locator('.full-art-grid figure').last().scrollIntoViewIfNeeded();
    await check('gallery-'+group);
  }
  // Igneous rock has two edition binders, but this sample fits only Fire & Glass.
  await page.setViewportSize({width:375,height:812});
  await groupPicker.selectOption('Materials');
  const sample=gallery.locator('figure').filter({hasText:'Obsidian Glass'}).first();
  const links=sample.locator('.atlas-binder-links a');
  assert.deepEqual(await links.allTextContents(),['Fire & Glass']);
  await sample.getByRole('button',{name:/Find this edition/}).tap();
  await page.locator('.card-finder .finder-routes').waitFor();
  assert.match(await page.locator('.edition-need').innerText(),/Full Art · Obsidian Glass/);
  assert.ok((await page.locator('[data-route-pack]').allTextContents()).every(s=>s.includes('Obsidian Glass')));
  assert.ok(await page.locator('[data-route-pack]').count()>0);
  await page.locator('.finder-close').tap();
  await links.tap();
  await page.locator('[data-set-pin="edition:kiln"]').waitFor();
  assert.equal(await page.locator('dialog[open]').count(),0);
  await page.locator('.binder-tools summary').tap();
  await page.getByRole('button',{name:'Article index'}).tap();
  await page.locator('.atlas-controls input[type=search]').fill('Igneous rock');
  await page.locator('.atlas-results button').first().tap();
  const destinations=page.locator('.atlas-browser .atlas-binder-links a');
  assert.ok(await destinations.count()>=2);
  await destinations.filter({hasText:'Amethyst Geode'}).tap();
  await page.locator('[data-set-pin="edition:gems"]').waitFor();
  assert.equal(await page.locator('dialog[open]').count(),0);

  // Market passes the raw engine to this same index. Its stale close handler
  // must not reopen the market or replace the binder's save/toast actions.
  const menu=page.locator('.collector-market-room .mx-more');
  await page.evaluate(()=>{WikiMarket.open(()=>{window.marketReturned=true;});});
  await menu.locator('summary').tap();
  await menu.getByText('Find a specific card').tap();
  await page.locator('.atlas-controls input[type=search]').fill('Igneous rock');
  await page.locator('.atlas-results button').first().tap();
  await destinations.filter({hasText:'Amethyst Geode'}).tap();
  await page.locator('dialog.collector-market-room').waitFor({state:'detached'});
  await page.locator('dialog.atlas-browser').waitFor({state:'detached'});
  assert.equal(await page.evaluate(()=>!!window.marketReturned),false);
  assert.equal(await page.locator('dialog[open]').count(),0);
  await page.locator('[data-set-pin="edition:gems"]').tap();
  await page.locator('[data-set-pin="edition:gems"][aria-pressed=true]').waitFor();
  assert.deepEqual(errors,[]);

  await t.test('Open binder from the market pack finder dismisses the entire Full Art gallery stack',async()=>{
    await page.locator('.binder-tools summary').tap();
    await page.getByRole('button',{name:'Full Art gallery'}).tap();
    await groupPicker.selectOption('From the article');
    await gallery.getByRole('button',{name:/Find this edition/}).first().tap();
    await page.locator('.card-finder .finder-market-link').tap();
    await menu.locator('summary').tap();
    await menu.getByText('Find packs for a binder').tap();
    const finder=page.getByRole('dialog',{name:'Find packs for a binder'});
    await finder.getByRole('searchbox').fill('Pocket Puzzles');
    await finder.getByRole('button',{name:'Open binder · Pocket Puzzles'}).tap();
    await page.locator('.binder-cover').getByText('Pocket Puzzles',{exact:true}).waitFor();
    assert.deepEqual(await page.locator('dialog[open]').evaluateAll(ds=>ds.map(d=>d.className)),[]);
    await page.locator('.binder-back').tap();
    assert.equal(new URL(page.url()).hash,'#binder');
  });

  await page.locator('.binder-tools summary').tap();
  await page.getByRole('button',{name:'Full Art gallery'}).tap();
  await groupPicker.selectOption('Die-cut curiosities');
  await gallery.getByRole('button',{name:/Find this edition.*Guitar Silhouette/}).tap();
  assert.equal(await page.locator('.card-finder [data-route-pack]').count(),0);
  await page.getByRole('button',{name:'Open The Lost Guitar'}).tap();
  await page.locator('.weekly-foundry-preview').waitFor();
  assert.equal(new URL(page.url()).hash,'#story/foundry');
  assert.equal(await page.locator('dialog[open]').count(),0);
  // A claimed and traded-away silhouette has only the matching market route.
  await page.evaluate(()=>{
    OddEngine.state.story.foundryGuitar='77777777777777777777zguitarcut';
    location.hash='story';
  });
  await page.locator('.weekly-foundry-preview').waitFor({state:'detached'});
  await page.evaluate(()=>{location.hash='story/foundry';});
  await page.getByRole('button',{name:'Find this card',exact:true}).tap();
  await page.locator('.card-finder .finder-market-link').waitFor();
  assert.match(await page.locator('.edition-need').innerText(),/Guitar Silhouette/);
  assert.match(await page.locator('.card-finder .finder-packs').innerText(),/already claimed/);
  assert.equal(await page.locator('.card-finder :is(.finder-earn,[data-route-pack])').count(),0);
  await page.locator('.finder-close').tap();
  await page.evaluate(()=>{location.hash='binder';});
  await page.locator('.binder-tools summary').tap();
  await page.getByRole('button',{name:'Full Art gallery'}).tap();
  await groupPicker.selectOption('luna');
  await gallery.getByRole('button',{name:/Find card · any finish/}).first().tap();
  await page.locator('.finder-sealed').first().waitFor();
  assert.equal(await page.locator('.edition-need').count(),0);
  await page.locator('.finder-sealed').first().tap();
  await page.locator('#pack-dialog[open]').waitFor();
  assert.equal(await page.locator('dialog[open]').count(),1);
  assert.deepEqual(errors,[]);
});
