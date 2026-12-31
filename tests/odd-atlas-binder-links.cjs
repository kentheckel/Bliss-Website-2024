// node --test tests/odd-atlas-binder-links.cjs (or set WEBKIT=1)
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {guest,readWikipedia}=require('./helpers/card-wikipedia.cjs');
const moth='https://en.wikipedia.org/wiki/Luna_moth';
const section=moth+'#Life_cycle';

test('Wikipedia in binders, notebooks and My Cards leaves the selected print alone',async t=>{
  const page=await guest(t);
  const first='1'.repeat(20),second='2'.repeat(20);
  await page.evaluate(({first,second})=>{
    // The standard copy links to a specific section. The alternate illustration
    // points to the article itself, so a stale link after a swipe will fail.
    const s=OddEngine.state,deck=OddCatalogBrowser.collectingDecks().find(d=>d.id==='after-dark');
    s.collection.luna={Standard:1,Holographic:0,Illustrator:1,Archive:0,'Full Art':0,prints:{Standard:[0],Illustrator:[200]},
      serials:{Standard:[first],Illustrator:[second]}};
    s.story.binderFiles={books:{[deck.rewardKey]:{luna:first}},loose:[second]};
    s.wallet.deckHonors={[deck.rewardKey]:{cents:OddEngine.deckPrize(deck),seen:true}};
    if(!OddEngine.save())throw Error('Could not seed the two Luna Moth prints');
    location.hash='binder/after-dark';
  },{first,second});

  const read=(selector,article,mouse=false)=>readWikipedia(page.locator(selector+' .ob-card'),{article,mouse});
  async function drag(surface,dx){
    const box=await surface.boundingBox(),x=box.x+box.width/2,y=box.y+box.height/2;
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+dx,y,{steps:4});
    await page.mouse.up();
  }

  await read('[data-pocket=luna]',section);
  assert.equal(await page.locator('dialog[open]').count(),0);
  await page.locator('[data-pocket=luna] .mc-slot-action').tap();
  await read('.fd-current',section);
  await read('.fd-copy',moth);
  assert.equal(await page.locator('.fd-apply').isDisabled(),true);
  await page.locator('.fd-copy').tap();
  await read('.fd-from .fd-sleeve',section);
  await read('.fd-to .fd-sleeve',moth);
  assert.equal(await page.locator('.fd-copy').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('.wi-gallery').count(),0);
  await page.locator('.fd-close').tap();
  await page.getByRole('button',{name:'Open notebook'}).tap();
  // Page turns and fan swipes suppress the click produced by the drag.
  // That suppression must not eat the next tap on Wikipedia.
  await drag(page.locator('.nb-book'),-120);
  assert.equal(await page.locator('.nb-jump').inputValue(),'1');
  await drag(page.locator('.nb-book'),120);
  await readWikipedia(page.locator('.nb-grid [data-subject=luna]'),{article:section});
  await readWikipedia(page.locator('.nb-reference [data-subject=firefly]'),{article:'https://en.wikipedia.org/wiki/Firefly'});
  assert.equal(await page.locator('.nb-jump').inputValue(),'0');
  assert.equal(await page.locator('.ob-inspector,.fd-dialog').count(),0);
  // In a narrow two-page spread, Choose copy must leave the footer clear.
  await page.setViewportSize({width:667,height:375});
  await page.locator('.nb-book[data-spread="2"] .nb-swap').first().waitFor();
  await readWikipedia(page.locator('.nb-grid [data-subject=luna]'),{article:section});
  assert.equal(await page.locator('.fd-dialog').count(),0);
  await page.locator('.nb-close').tap();

  await page.setViewportSize({width:375,height:812});
  await page.evaluate(()=>{location.hash='binder/my-cards';});
  await page.getByLabel('Sort by',{exact:true}).selectOption('low');
  const fan=page.locator('.gallery-fan'),front='.gallery-leaf:last-child';
  await read(front,section);
  await drag(fan,-70);
  await read(front,moth,true);
  assert.equal(await page.locator('.gallery-subject .copy-star').getAttribute('data-copy-star'),second);
  assert.equal(await page.locator('.ob-inspector').count(),0);
  await fan.tap();
  await read('.mc-thumb[data-index="0"]',section);
  assert.equal(await page.locator('.mc-thumb[aria-pressed=true]').getAttribute('data-index'),'1');
  await page.locator('.mc-overview').tap();
  await read('.mc-pick[data-index="0"]',section);
  assert.equal(await page.locator('.mc-sheet').isVisible(),true);
  assert.equal(await page.locator('.mc-pick[aria-pressed=true]').getAttribute('data-index'),'1');
  // The artwork must still be a selection target on the smallest thumbnails.
  await page.locator('.mc-pick[data-index="1"]').tap();
  await page.locator('.mc-thumb[data-index="0"]').tap();
  assert.equal(await page.locator('.mc-info .copy-star').getAttribute('data-copy-star'),first);
});
