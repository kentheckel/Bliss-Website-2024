// Local collections and listings only. No account saves, publication or purchases.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const path = require('node:path');
const {existsSync} = require('node:fs');
const game = path.resolve(__dirname, '../games/odd-atlas');
const url = 'http://localhost/games/odd-atlas/';

async function fixture(t, width = 375) {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
  t.after(() => browser.close());
  const p = await browser.newPage({viewport:{width,height:812},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const failures = [];
  p.on('pageerror', error => failures.push(error.message));
  t.after(() => assert.deepEqual(failures, []));
  p.setDefaultTimeout(12000);
  await p.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.host !== 'localhost') return route.abort();
    if (u.pathname === '/api/odd-market') {
      return route.fulfill({json:u.searchParams.get('op') === 'save' ? {guest:true} :
        {listings:[],sales:[],auctions:[],notices:[]}});
    }
    const file = path.resolve(game, u.pathname.slice('/games/odd-atlas/'.length) || 'index.html');
    return file.startsWith(game+path.sep) && existsSync(file) ? route.fulfill({path:file}) : route.abort();
  });
  return p;
}

test('Two private exhibits, weekly progress, exact-copy validation and one payout', async t => {
  const p = await fixture(t, 320);
  // This week asks for three finishes. Avoid dependence on the runner's date.
  await p.clock.setFixedTime(new Date('2026-12-31T12:00:00Z'));
  await p.goto(url+'#story/weekly');
  await p.locator('.case-weekly').waitFor();
  const before = await p.evaluate(() => {
    for (const [id,finish] of [['luna','Standard'],['cube','Holographic'],['ammonite','Full Art'],['opal','Standard']]) {
      if (!OddEngine.grant(id,finish)) throw Error('Missing test print');
    }
    return OddEngine.state.wallet.cents;
  });
  await p.getByText('Create your first exhibit →').click();
  const text = value => p.getByText(value, {exact:true});
  const create = async (name,index) => {
    await p.getByLabel('Exhibit name',{exact:true}).fill(name);
    await text('Create exhibit').click();
    await p.waitForURL('**/#story/gallery/'+index);
    await p.getByRole('heading',{name,exact:true}).waitFor();
    await p.locator('.ar-goal').getByText('Three different finishes').waitFor();
  };
  await create('Ocean',0);
  await text('New exhibit').click();
  await create('One of each',1);
  for(const [term,name] of [['Luna','Luna Moth'],['Holographic','Rubik’s Cube'],['Full Art','Ammonite']]){
    await text('Add a card').click();
    const only = p.getByRole('checkbox',{name:'Only show new finishes'});
    if (term === 'Luna') await only.check();
    else {
      assert.equal(await only.isChecked(),true);
      assert.equal(await p.locator('.wf-card').filter({hasText:'Opal'}).count(),0);
    }
    await p.getByRole('searchbox').fill(term);
    await p.locator('.wf-card').filter({hasText:name}).click();
    await p.locator('.ex-view').filter({hasText:name}).waitFor();
  }
  assert.deepEqual(await p.evaluate(() => OddEngine.state.story.club.books.map(b=>[b.items.length,!!b.public])),[[0,false],[3,false]]);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),0);
  if(process.env.ARCHIVE_SHOTS) await p.screenshot({path:path.join(process.env.ARCHIVE_SHOTS,'gallery.png'),fullPage:true});
  await text('Submit exhibit →').click();
  const claim = text('Claim $12');
  await claim.waitFor();
  await p.evaluate(() => {
    const item = OddEngine.state.story.club.books[1].items[1];
    window.realSerial = item.serial;
    item.serial = 'sold';
  });
  await claim.click();
  await p.locator('.dispatch').getByText(/exhibit changed/).waitFor();
  assert.equal(await p.evaluate(() => OddEngine.state.wallet.cents),before);
  await p.evaluate(() => { OddEngine.state.story.club.books[1].items[1].serial = window.realSerial; });
  await claim.click();
  await text('$12.00 earned').waitFor();
  await p.reload();
  await p.locator('.case-weekly').waitFor();
  assert.equal(await p.locator('.case-weekly button:enabled').count(),0);
  assert.equal(await p.evaluate(() => OddEngine.state.wallet.cents),before+1200);
});

test('Article hunt uses the card finder, separates buying from previewing and rolls back failed saves', async t => {
  const p=await fixture(t);
  await p.goto(url+'#packs');
  await p.locator('[data-hunt]').click();
  await p.locator('#oh-query').fill('luna moth');
  await p.locator('.oh-result[data-subject=luna]').click();
  assert.match(await p.locator('.oh-dialog [data-route-pack=midnight]').innerText(),/1 in 111[\s\S]*\$0.25/);
  assert.equal(await p.evaluate(()=>OddHunts.recommend('luna').id),'midnight');
  assert.equal(await p.evaluate(()=>{
    const original = Storage.prototype.setItem;
    try {
      Storage.prototype.setItem=()=>{throw Error('simulated storage full');};
      return OddEngine.setHunt('luna') || !!OddEngine.state.hunt;
    } finally {Storage.prototype.setItem=original;}
  }),false);
  await p.locator('.oh-track').click();
  assert.equal(await p.evaluate(()=>OddEngine.state.hunt),'luna');
  await p.locator('.oh-dialog [data-route-pack=midnight]').click();
  await p.locator('#guide-dialog[open] [data-buy=midnight]').waitFor();
  await p.locator('#guide-dialog .store-close').click();
  await p.locator('[data-hunt]').click();
  await p.locator('.oh-goal-title').click();
  await p.locator('.oh-dialog [data-shelf-pack=midnight]').click();
  await p.getByText('Break the seal',{exact:true}).waitFor();
  assert.equal(await p.evaluate(()=>OddEngine.state.packsOpened),0);
});

test('Story binders conceal rewards and identify the boosters for ordinary cards', async t => {
  const p=await fixture(t,320);
  await p.goto(url+'#binder/campaign');
  const first=p.locator('.oc-deck').first();
  await first.waitFor();
  const {ordinary,hidden}=await p.evaluate(()=>{
    const deck=OACampaignCollection.rewardDecks[0];
    return {ordinary:deck.cards.find(c=>!c.campaignFinish&&!c.campaignCompanion).title,
      hidden:deck.cards.filter(c=>c.campaignFinish||c.campaignCompanion).map(c=>c.title)};
  });
  for(const title of hidden)assert.equal(await first.getByText(title,{exact:true}).count(),0);
  const sealed=p.locator('.oc-deck').nth(2);
  await sealed.locator('summary').click();
  assert.equal(await sealed.locator('.oc-seat').count(),0);
  assert.equal(await sealed.locator('a').getAttribute('href'),'#story/campaign/1');
  assert.equal(await first.locator('.oc-seat').filter({hasText:'Chapter 3 discovery'}).getAttribute('href'),'#story/campaign/1');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  if(process.env.ARCHIVE_SHOTS)await p.screenshot({path:path.join(process.env.ARCHIVE_SHOTS,'story.png')});
  await first.getByText(ordinary,{exact:true}).click();
  await p.locator('.card-finder[open] [data-route-pack]').first().waitFor();
  await p.locator('.finder-close').click();
  assert.equal(new URL(p.url()).hash,'#binder/campaign');
  await p.evaluate(()=>{
    for(let n=1;n<=3;n++)OACampaignCollection.grant(n,'clear',s=>{s.story['niCleared'+n]=true;});
    window.dispatchEvent(new Event('atlas:filing'));
  });
  await first.getByText('Revisit chapter 3',{exact:true}).click();
  await p.waitForURL('**/#story/campaign/3');
});

test('All twelve act companions can move from a completed binder without cloning the print or losing the reward', async t => {
  const p=await fixture(t);
  await p.goto(url+'#binder/campaign');
  await p.locator('.oc-decks').waitFor();
  const data=await p.evaluate(()=>{
    const e=OddEngine, c=OACampaignCollection;
    e.setPinned('oa-field-companions',true);
    e.setPinned('oa-story-archive',true);
    for(const act of [1,2,3])c.grant(act*12,'clear',s=>{s.story['niCleared'+act*12]=true;});
    window.dispatchEvent(new Event('atlas:filing'));
    return c.rewardDecks.flatMap(deck=>deck.cards.filter(card=>card.campaignCompanion).map(card=>({title:card.title,act:card.campaignAct})));
  });
  assert.deepEqual(data.map(d=>d.act),[1,1,1,1,2,2,2,2,3,3,3,3]);
  for(const entry of data)assert.equal(await p.locator('.oc-seats').getByText(entry.title,{exact:true}).count(),0);
  await p.locator('.oc-seats').getByText('Open Act 1 pack',{exact:true}).first().click();
  await p.locator('.oc-pack-surface').waitFor();
  await p.getByText('← Story collection',{exact:true}).click();
  const {serial,reward,balance}=await p.evaluate(()=>{
    const e=OddEngine,c=OACampaignCollection;
    for(const a of [1,2,3]){
      for(const op of ['tear','extract','flip'])if(!c.advancePack(a,op,0))throw Error(op);
      for(let j=0;j<6;j++)if(!c.advancePack(a,'next',j))throw Error('discard');
      if(!c.filePack(a))throw Error('file');
    }
    const book=OddCatalogBrowser.collectingDecks().find(d=>d.id==='oa-field-companions');
    for(const card of book.cards)if(!e.owned(card.id))e.grant(card.id);
    const files=WikiFiling.index();
    if(files.count(book)!==book.cards.length)throw Error('Companions binder incomplete');
    for(const deck of c.rewardDecks)for(const card of deck.cards.filter(c=>c.campaignCompanion)){
      const copies=files.candidates(deck,card);
      if(copies.length!==1||files.bySerial.get(copies[0].serial)?.deck!==book)throw Error('Wrong print for '+card.title);
    }
    while(e.peekReward())if(!e.dismissReward(e.peekReward().key))throw Error('Receipt');
    window.dispatchEvent(new Event('atlas:filing'));
    return {serial:files.slot(book,book.cards[0]).serial,reward:e.state.wallet.deckHonors[book.rewardKey].cents,balance:e.state.wallet.cents};
  });
  assert.ok(reward>0);
  const inCompanions=await p.locator('.oc-seat').filter({hasText:'Filed in Field Companions'}).locator('span').allTextContents();
  for(const entry of data)assert.ok(inCompanions.includes(entry.title));
  assert.equal(await p.locator('.oc-seat').filter({hasText:'Filed in Story Archive'}).count(),3);
  const seat=p.locator('.oc-deck').first().locator('.oc-seat').filter({hasText:data[0].title});
  await seat.click();
  await p.locator('.fd-copy').click();
  assert.equal(await p.locator('.fd-apply').isDisabled(),true);
  await p.locator('.fd-consent input').check();
  await p.locator('.fd-apply').click();
  await p.reload();
  await p.locator('.oc-decks').waitFor();
  assert.equal(await seat.getAttribute('data-serial'),serial);
  assert.deepEqual(await p.evaluate(()=>{
    const e=OddEngine,files=WikiFiling.index(),book=OddCatalogBrowser.collectingDecks().find(d=>d.id==='oa-field-companions');
    return [files.count(book),e.state.wallet.deckHonors[book.rewardKey].cents,e.state.wallet.cents,files.slot(book,book.cards[0])||null];
  }),[19,reward,balance,null]);
});

test('Return to Sender restores a missed finale delivery without replaying or paying twice',async t=>{
  const p=await fixture(t);
  await p.goto(url+'#story/original/3');
  await p.locator('.sp-expansion').waitFor();
  const cents=await p.evaluate(()=>{
    const e=OddEngine;
    if(e.state.collection.palimpsest?.Archive)throw Error('Premature reward');
    e.campaignTransaction(s=>{s.story.transit={furthest:5,room:4,pages:{4:{solved:true}}};return true;});
    return e.state.wallet.cents;
  });
  for(let i=0;i<2;i++){
    await p.reload();
    await p.locator('.sp-expansion').waitFor();
    assert.deepEqual(await p.evaluate(()=>[OddEngine.state.collection.palimpsest?.Archive,
      OddEngine.state.rewards['story:transit:palimpsest']?.id,OddEngine.state.wallet.cents]),[1,'palimpsest',cents]);
  }
});
