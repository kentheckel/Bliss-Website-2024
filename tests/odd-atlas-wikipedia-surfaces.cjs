// Real views, isolated guest inventory. All popup traffic is intercepted locally.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {guest,readWikipedia}=require('./helpers/card-wikipedia.cjs');

test('Wikipedia in pack pool previews and owned card details',async t=>{
  const page=await guest(t);
  await page.locator('[data-pool]').tap();
  await page.locator('.shop-checklist [data-article]').first().tap();
  await readWikipedia(page.locator('.wi-gallery .wi-model .ob-card'));
  await page.keyboard.press('Escape');
  await page.locator('.wi-gallery').waitFor({state:'detached'});
  await page.keyboard.press('Escape');
  await page.evaluate(()=>{
    OddEngine.state.collection.luna={Standard:1,prints:{Standard:[0]},serials:{Standard:['1'.repeat(20)]}};
    OddBinder.inspect('luna',OddEngine,'Standard');
  });
  const face=page.locator('.ob-inspector .wi-model .ob-card');
  await readWikipedia(face,{article:'https://en.wikipedia.org/wiki/Luna_moth#Life_cycle'});
  await readWikipedia(face,{source:page.locator('.ob-inspector .ob-wiki')});
});

test('Wikipedia on the torn card samples stays usable wherever the footer survives',async t=>{
  const page=await guest(t);
  await page.locator('.mast-more summary').tap();
  await page.getByRole('button',{name:'What’s new',exact:true}).tap();
  await page.locator('summary').filter({hasText:'Half a card still counts'}).tap();
  await page.getByRole('button',{name:'Inspect four torn prints'}).tap();
  for(const id of ['cube','luna','axolotl','aurora']){
    if(id!=='cube')await page.locator('.wi-next').tap();
    const card=page.locator('.wi-model .ob-card[data-subject="'+id+'"]');
    // The Luna Moth sample shows only the top of the print.
    if(id==='luna')assert.equal(await card.locator('.ob-card-source').evaluate(a=>a.inert),true);
    else await readWikipedia(card);
  }
});

test('Wikipedia on finder cards, marketplace search results and cabinet offers',async t=>{
  const page=await guest(t);
  await page.evaluate(()=>OddCatalogBrowser.showCardRoutes(ODD_CARDS.find(c=>c.id==='luna'),OddEngine));
  await readWikipedia(page.locator('.finder-art .ob-card'));
  await page.locator('.finder-close').tap();

  const lot={subject:'cube',finish:'Full Art',serial:'1'.repeat(20)+'zwood',
    grade:400,ask:150,dealer:'Collectors Cabinet',seller:'local'};
  const exhibit={name:'Workshop',items:[{...lot,id:lot.subject}]};
  await page.route('**/api/odd-market',route=>route.fulfill({json:{
    listings:[lot],profiles:{local:{name:'Local seller',stats:{exhibits:[exhibit]}}},
    showcase:[lot],sales:[],notices:[],auctions:[]
  }}));
  await page.evaluate(()=>WikiMarket.open());
  await readWikipedia(page.locator('.mx-cabinet-print .ob-card'));
  await page.locator('.mx-cabinet-print').tap();
  await page.getByRole('button',{name:/Game dealer ·/}).tap();
  await readWikipedia(page.locator('.exhibit .ob-card'));
  await readWikipedia(page.locator('.wi-pin .ob-card'));
  await page.evaluate(()=>OddCatalogBrowser.open(OddEngine,WikiOpenShop,'index'));
  const result=page.locator('.finder-tiles button').first();
  await readWikipedia(result.locator('.ob-card'));
  await result.tap();
  await readWikipedia(page.locator('.atlas-browser .wi-trigger .ob-card'));
});

test('Wikipedia is accessible from Story Archive card details',async t=>{
  const page=await guest(t);
  await page.evaluate(()=>{
    const {id}=ODD_CARDS.find(c=>c.campaignFinish);
    OddEngine.state.collection[id]={Archive:1,prints:{Archive:[100]},serials:{Archive:['3'.repeat(20)]}};
    OACampaignCollection.inspect(id,OddEngine,'Archive');
  });
  // Story Archive prints use their own credit in the footer.
  const view=page.locator('.oc-dialog');
  await readWikipedia(view.locator('.oc-card'),{source:view.getByRole('link',{name:/Read on Wikipedia/})});
});

test('Wikipedia on the Foundry die cut, Gazette lead and Full Art gallery',async t=>{
  const page=await guest(t);
  await page.route('**/api/odd-market?op=press',route=>route.fulfill({json:{issue:{
    publication:'2026-12-31',stories:[{id:'q5604',views:100,gain:10}]
  }}}));
  await page.evaluate(()=>{location.hash='story/press';});
  await readWikipedia(page.locator('.wp-lead .ob-card'));
  await page.evaluate(()=>{location.hash='story/foundry';});
  await readWikipedia(page.locator('.weekly-foundry-preview'));
  await page.evaluate(()=>WikiDeckGallery.fullArtGallery(OddEngine));
  await readWikipedia(page.locator('.full-art-grid .ob-card').first());
  await page.locator('.full-art-gallery .photo-search').fill('Frank Lloyd Wright');
  const prints=page.locator('.full-art-grid .ob-card[data-subject=q5604]');
  assert.ok(await prints.count()>=2);
  for(const print of await prints.all())await readWikipedia(print,{article:'https://en.wikipedia.org/wiki/Frank_Lloyd_Wright'});
  await page.locator('.full-art-gallery > label select').selectOption('luna');
  await readWikipedia(page.locator('.full-art-grid .ob-card').last());
});

test('Wikipedia in the masthead, subtitle and footer of a card without artwork',async t=>{
  const page=await guest(t);
  await page.route('**/*',route=>route.request().resourceType()==='image'?route.abort():route.fallback());
  await page.evaluate(()=>{
    const copy={subject:'q5604',finish:'Standard',preview:true};
    WikiInspectCard.open([copy],copy);
  });
  const face=page.locator('.wi-model .ob-card');
  await face.locator('.ob-entry').waitFor();
  for(const selector of ['.entry-mast a','.entry-subtitle a','.ob-card-source']){
    await readWikipedia(face,{source:face.locator(selector),article:'https://en.wikipedia.org/wiki/Frank_Lloyd_Wright'});
  }
});

test('Wikipedia on museum, copy comparison, and bulk sell cards',async t=>{
  const page=await guest(t);
  await page.evaluate(()=>{
    const s=OddEngine.state,serials=['1'.repeat(20),'2'.repeat(20)];
    s.collection.luna={Standard:2,Holographic:0,prints:{Standard:[0,100]},serials:{Standard:serials}};
    s.story.binderFiles={loose:serials,books:{}};
    location.hash='story/museum';
  });
  await page.locator('.mu-frame').first().tap();
  const choice=page.locator('.mu-option').first();
  await readWikipedia(choice.locator('.ob-card'));
  await choice.tap();
  await readWikipedia(page.locator('.mu-frame .ob-card'));
  await page.evaluate(()=>WikiMuseum.compare('luna','1'.repeat(20),()=>true));
  await readWikipedia(page.locator('.mu-option:disabled .ob-card'));
  await readWikipedia(page.locator('.mu-option:enabled .ob-card'));
  await page.keyboard.press('Escape');
  await page.evaluate(()=>OddCounter.open('sale'));
  await readWikipedia(page.locator('.desk-stack .ob-card').first());
});

async function night(t){
  const page=await guest(t);
  await page.clock.setFixedTime(new Date('2026-12-31T12:00:00Z'));
  await page.evaluate(()=>{
    const s=OddEngine.state;
    s.wallet.cents=10000;
    s.story.redLink={found:true,trust:12};
    // The second pocket of the current Estate Sale edition takes a polar bear.
    const serials=['1'.repeat(20),'2'.repeat(20)];
    s.collection.q33609={Standard:2,Holographic:0,prints:{Standard:[0,855000]},serials:{Standard:serials}};
    s.story.binderFiles={loose:serials,books:{}};
  });
  return page;
}

test('Wikipedia on Night Clerk stock, the fourth print, Wanted rewards and the monthly issue',async t=>{
  const page=await night(t);
  await page.evaluate(()=>WikiNight.open('singles'));
  await readWikipedia(page.locator('.nr-lot .nr-print .ob-card').first());
  await page.locator('.nf-slip').tap();
  await readWikipedia(page.locator('.nf-fourth .ob-card'));
  await page.evaluate(()=>WikiNight.open('bounties'));
  await readWikipedia(page.locator('.nr-prize .ob-card').first());
  await readWikipedia(page.locator('.nw-slot .ob-card').first());
  await page.evaluate(()=>WikiNight.open('club'));
  await readWikipedia(page.locator('.ncl-art .ob-card').first());
  await page.locator('.ncl-tab').filter({hasText:'Auction'}).tap();
  await readWikipedia(page.locator('.ncl-art .ob-card').first());
});

test('Wikipedia on a numbered weekly proof before entry',async t=>{
  const page=await night(t);
  const opens=Date.UTC(2027,0,1),day=86400000;
  await page.route('**/api/odd-market?op=twelveStatus',route=>route.fulfill({json:{
    issue:1,subject:'q48584',finish:'Full Art',grade:12,price:1200,opens,firstOpens:opens,
    closes:opens+2*day,ends:opens+7*day,now:opens,until:opens+2*day,
    entered:false,entrants:14,issued:0,phase:'entry',purchased:false
  }}));
  await page.evaluate(()=>WikiNight.open('twelve'));
  await readWikipedia(page.locator('.nt-proof .ob-card'));
});

test('Wikipedia in Night binder grids, pockets, copy choices and page spreads',async t=>{
  const page=await night(t);
  await page.evaluate(()=>WikiNightBooks.open('estate'));
  const first=page.locator('.nk-books [data-pocket="0"]');
  await readWikipedia(first.locator('.ob-card'));
  await page.locator('.nk-preview .nk-primary').tap();
  await first.locator('.mc-slot-action').tap();
  await readWikipedia(page.locator('.nk-show .ob-card'));
  await page.locator('.nk-books .nk-back').last().tap();
  await page.locator('.nk-books .hunt-card[data-slot="1"]').tap();
  await readWikipedia(page.locator('.nk-thumb .ob-card').first());
  await page.locator('.nk-books .nk-back').last().tap();
  await page.getByRole('button',{name:'Flip through pages'}).tap();
  await readWikipedia(page.locator('.nk-slot .ob-card').first());
});

test('Wikipedia on all seven Night receipt prints leaves the receipt intact',async t=>{
  const page=await night(t);
  await page.evaluate(()=>{
    const cards=['cube','luna','slinky','firefly','opal','aurora','moai'].map((id,i)=>({
      id,finish:'Standard',serial:String(i).repeat(20),condition:100
    }));
    OddEngine.state.story.redLink.packs={rejects:{week:0,cards}};
    WikiNight.open('packs');
  });
  await page.locator('.np-row').filter({hasText:'Factory Rejects'}).tap();
  const cards=page.locator('.np-print .ob-card');
  assert.equal(await cards.count(),7);
  for(const card of await cards.all())await readWikipedia(card);
});
