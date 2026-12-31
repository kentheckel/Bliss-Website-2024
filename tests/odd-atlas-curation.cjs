// Local collections and listings only. No account saves, publication or purchases.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const path = require('node:path');
const {existsSync} = require('node:fs');
const game = path.resolve(__dirname, '../games/odd-atlas');
const url = 'http://localhost/games/odd-atlas/';

function localRoute(route) {
  const u = new URL(route.request().url());
  if (u.host !== 'localhost') return route.abort();
  if (u.pathname === '/api/odd-market') {
    return route.fulfill({json:u.searchParams.get('op') === 'save' ? {guest:true} :
      {listings:[],sales:[],auctions:[],notices:[]}});
  }
  const file = path.resolve(game, u.pathname.slice('/games/odd-atlas/'.length) || 'index.html');
  return file.startsWith(game+path.sep) && existsSync(file) ? route.fulfill({path:file}) : route.abort();
}

async function fixture(t, width = 375) {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined});
  t.after(() => browser.close());
  const p = await browser.newPage({viewport:{width,height:812},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const failures = [];
  p.on('pageerror', error => failures.push(error.message));
  t.after(() => assert.deepEqual(failures, []));
  p.setDefaultTimeout(12000);
  await p.route('**/*',localRoute);
  return p;
}

test('Two private exhibits, weekly progress, exact-copy validation and one payout', async t => {
  const p = await fixture(t, 320);
  // This week asks for three finishes. Avoid dependence on the runner's date.
  await p.clock.setFixedTime(new Date('2026-12-31T12:00:00Z'));
  await p.goto(url+'#story/weekly');
  await p.locator('.case-weekly').waitFor();
  const before = await p.evaluate(() => {
    // Luna and Opal are both plain Standard. A random treatment could make Opal eligible.
    OddEngine.campaignTransaction((s,credit) => {
      credit('luna','Standard',110001);
      credit('opal','Standard',110003);
      credit('cube','Holographic');
      credit('ammonite','Full Art');
      return true;
    });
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
  await text('Weekly exhibit').click();
  const claim = p.locator('.case-weekly').getByText('Claim $12',{exact:true});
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

async function cubeExhibit(t, published = false) {
  const p = await fixture(t,320);
  await p.clock.setFixedTime(new Date('2026-12-31T12:00:00Z'));
  await p.goto(url+'#story/weekly');
  await p.locator('.case-weekly').waitFor();
  await p.evaluate(isPublic => {
    if (!OddEngine.campaignTransaction((s,credit) => {
      const copies = [110014,110028,110002,110004,110010].map((grade,i) => {
        const serial = String(i+1).repeat(20) + (i===4?'zice':'');
        credit('cube','Full Art',grade,false,serial);
        return {id:'cube',finish:'Full Art',serial,grade};
      });
      // A stale stored grade must not change the label of a held print.
      copies[0].grade=110002;
      (s.story.club??={}).books=[{name:'Rubik’s Cube',cover:'Pine',public:isPublic,items:copies.slice(0,1)}];
      return true;
    })) throw Error('Could not save Cube fixture');
    location.hash='story/gallery/0';
  },published);
  await p.locator('.ex-hero').waitFor();
  return p;
}

test('One Cube in plain, Newspaper and Ice Full Art qualifies privately and pays once', async t => {
  const p = await cubeExhibit(t);
  const text = value => p.getByText(value,{exact:true});
  const counted = p.locator('.ar-counted li');
  const cash = () => p.evaluate(() => OddEngine.state.wallet.cents);
  const before = await cash();
  assert.deepEqual(await counted.allTextContents(),['Full Art']);
  await text('Claret').click();
  assert.deepEqual(await counted.allTextContents(),['Full Art']);
  await text('Add a card').click();
  const only = p.getByRole('checkbox',{name:'Only show new finishes'});
  await only.check();
  assert.equal(await p.locator('.wf-card').count(),3);
  await p.locator('.wf-card').filter({hasText:'Newspaper'}).first().click();
  await text('Add a card').click();
  assert.equal(await only.isChecked(),true);
  assert.equal(await p.locator('.wf-card').count(),1);
  await p.locator('.wf-card').filter({hasText:'Ice'}).click();
  const expected = ['Full Art','Full Art · Newspaper','Full Art · Ice'];
  await text('Claim $12').waitFor();
  assert.deepEqual(await counted.allTextContents(),expected);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
  await text('Weekly exhibit').click();
  await text('Private · 3/3 finishes').waitFor();
  assert.deepEqual(await counted.allTextContents(),expected);
  await p.locator('.ar-entry a').first().click();
  await text('Claim $12').click();
  await text('$12 claimed this week ✓').waitFor();
  assert.equal(await cash(),before+1200);
  await text('Weekly exhibit').click();
  await p.reload();
  await p.locator('.case-weekly').waitFor();
  assert.equal(await text('Claim $12').count(),0);
  assert.equal(await cash(),before+1200);
});

test('An existing public Cube exhibit is eligible on load without edits or unpublishing', async t => {
  const p = await cubeExhibit(t,true);
  const saved = await p.evaluate(() => {
    OddEngine.campaignTransaction(s=>{
      const book=s.story.club.books[0];
      const held=s.collection.cube;
      for (const i of [2,4]) book.items.push({id:'cube',finish:'Full Art',
        serial:held.serials['Full Art'][i],grade:held.prints['Full Art'][i]});
      return true;
    });
    return OddEngine.state.story.club.books;
  });
  await p.goto(url+'#story/weekly');
  await p.reload();
  await p.getByText('Public · 3/3 finishes').waitFor();
  assert.deepEqual(await p.locator('.ar-counted li').allTextContents(),
    ['Full Art','Full Art · Newspaper','Full Art · Ice']);
  await p.getByText('Claim $12',{exact:true}).click();
  await p.getByText('$12.00 earned').waitFor();
  assert.deepEqual(await p.evaluate(()=>OddEngine.state.story.club.books),saved);
});

test('Repeating a finish adds no progress and other weeks still count topics and rarities', async t => {
  const p = await cubeExhibit(t);
  await p.evaluate(()=>{
    OddEngine.campaignTransaction(s=>{
      const book=s.story.club.books[0];
      const serials=s.collection.cube.serials['Full Art'];
      for (const i of [1,2]) book.items.push({id:'cube',finish:'Full Art',serial:serials[i]});
      return true;
    });
    location.hash='story/weekly';
  });
  await p.getByText('Private · 2/3 finishes').waitFor();
  assert.equal(await p.locator('.case-weekly button').count(),0);
  for (const [day,theme] of [['07','topics'],['14','rarities']]) {
    await p.clock.setFixedTime(new Date('2027-01-'+day+'T12:00:00Z'));
    await p.reload();
    await p.getByText('Private · 1/3 '+theme).waitFor();
  }
});

test('Editing a public exhibit stages changes until update and supports cancellation', async t => {
  const p = await cubeExhibit(t,true);
  const text = value => p.getByText(value,{exact:true});
  await p.evaluate(() => {
    Object.defineProperty(OddAccount,'signedIn',{value:true});
    WikiMarket.book=async()=>({profile:'me',profiles:{me:{name:'Local Player'}}});
    window.updates=[];
    OddAccount.syncNow=async()=>{
      updates.push(structuredClone(OddEngine.state.story.club.books));
      return true;
    };
    OddAccount.trade=async()=>({profile:'me',profiles:{me:{stats:{exhibits:updates.at(-1).filter(b=>b.public)}}}});
  });
  const saved = () => p.evaluate(()=>OddEngine.state.story.club.books.map(b=>[b.cover,b.public,b.items.length]));
  await text('Edit exhibit').click();
  await text('Ochre').click();
  await text('Cancel edits').click();
  assert.deepEqual(await saved(),[['Pine',true,1]]);
  await text('Edit exhibit').click();
  await text('Claret').click();
  await text('Add a card').click();
  await p.locator('.wf-card').filter({hasText:'Ice'}).click();
  assert.deepEqual(await saved(),[['Pine',true,1]]);
  await text('Update public exhibit').click();
  await text('Edit exhibit').waitFor();
  assert.deepEqual(await saved(),[['Claret',true,2]]);
  assert.equal(await p.evaluate(()=>updates.length),1);
  await text('Unpublish').click();
  await text('Private exhibit').waitFor();
  assert.deepEqual(await saved(),[['Claret',false,2]]);
});

test('Mystery previews the next prize, keeps guesses free and pays the displayed amount once', async t => {
  const p=await fixture(t);
  await p.clock.setFixedTime(new Date('2026-12-31T12:00:00Z'));
  await p.goto(url+'#story/mystery');
  await p.locator('.case-mystery').waitFor();
  const cash=()=>p.evaluate(()=>OddEngine.state.wallet.cents);
  const before=await cash();
  const guess=p.getByLabel('Article title');
  await guess.fill('deliberately wrong');
  await p.getByText('Identify',{exact:true}).click();
  assert.match(await p.locator('.ar-progress').innerText(),/\$6.00/);
  await p.getByRole('button',{name:/Reveal clue.*\$4.00/}).click();
  await p.reload();
  await p.locator('.case-mystery').waitFor();
  assert.match(await p.locator('.ar-progress').innerText(),/\$4.00/);
  await p.getByRole('button',{name:/Reveal clue.*\$2.00/}).click();
  assert.ok(await p.getByText('All clues shown').isDisabled());
  assert.equal(await cash(),before);
  const title=await p.evaluate(()=>{
    const pool=ODD_CARDS.filter(c=>c.fact&&c.desc&&c.image&&!c.source);
    return pool[(Math.floor(Date.now()/86400000)*17)%pool.length].title;
  });
  await guess.fill(title.toUpperCase());
  await guess.press('Enter');
  await p.getByText('$2.00 earned').waitFor();
  assert.equal(await cash(),before+200);
  await p.reload();
  await guess.fill(title);
  await guess.press('Enter');
  await p.getByText('Already collected').waitFor();
  assert.equal(await cash(),before+200);
});

test('Rabbit Holes distinguishes recorded clues from copies you currently own', async t=>{
  const p=await fixture(t);
  await p.goto(url+'#story/trails');
  await p.locator('.rh-file').first().waitFor();
  await p.evaluate(()=>{
    OddEngine.grant('balloonmail');
    const t=WikiTrails.trails[0];
    t.ids.forEach(id=>WikiTrails.mark(t,id));
  });
  await p.reload();
  await p.getByText(/Return flight.*1\/2 matched and owned/).click();
  await p.locator('.rh-slots').getByText(/Need a copy/).waitFor();
  assert.equal(await p.locator('.rh-choices').count(),0);
  await p.evaluate(()=>OddEngine.grant('pigeonpost'));
  await p.reload();
  await p.locator('.rh-dialog[open]').getByText('2/2 matched and owned').waitFor();
  await p.getByRole('button',{name:'Close',exact:true}).click();
  await p.getByText(/Return flight.*Solve final puzzle/).click();
  await p.locator('.rh-choices button').filter({hasText:/Pigeon/i}).click();
  await p.locator('.rh-plate').waitFor();
});

test('Gazette distinguishes pack progress, an available issue, a daily claim and a repeated issue',async t=>{
  const p=await fixture(t);
  await p.clock.setFixedTime(new Date('2026-12-31T12:00:00Z'));
  await p.route('**/api/odd-market?op=press',route=>route.fulfill({json:{issue:{
    publication:'2026-12-30',stories:[{id:'luna',views:100,gain:30}],active:false
  }}}));
  await p.goto(url+'#story/press');
  await p.locator('.wp-issue').getByText('0/3 packs opened today').waitFor();
  await p.evaluate(()=>OddEngine.campaignTransaction(s=>{s.wallet.daily.packs=3;return true;}));
  await p.reload();
  await p.getByText('Claim this issue’s booster').click();
  await p.locator('.wp-issue').getByText('Booster added to your pack shelf.').waitFor();
  await p.reload();
  await p.locator('.wp-issue').getByText(/claimed today/).waitFor();
  await p.clock.setFixedTime(new Date('2027-01-01T12:00:00Z'));
  await p.reload();
  await p.locator('.wp-issue').getByText(/already claimed this issue/).waitFor();
  // A repeated issue can navigate back to packs, but never claim twice.
  assert.deepEqual(await p.locator('.wp-issue button').allTextContents(),['Go to Pack Room']);
  await p.locator('.wp-issue').getByRole('button',{name:'Go to Pack Room'}).click();
  await p.locator('.shop-hero').waitFor();
  assert.equal(new URL(p.url()).hash,'#packs');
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


test('Rabbit Holes resumes ordered choices and a partial code, and honors Reset',async t=>{
  const p=await fixture(t);
  await p.goto(url+'#story/trails');
  await p.locator('.rh-file').first().waitFor();
  await p.evaluate(()=>{
    for(const trail of WikiTrails.trails.slice(1,3)){
      for(const id of trail.ids){OddEngine.grant(id);WikiTrails.mark(trail,id);}
    }
  });
  await p.reload();
  await p.getByText(/The red shadow.*Solve final puzzle/).click();
  const buttons=p.locator('.rh-choices button');
  await buttons.nth(2).click();
  await p.reload();
  await buttons.first().waitFor();
  assert.equal(await buttons.nth(2).isDisabled(),true);
  await p.locator('.rh-dialog').getByText('Reset').click();
  await p.reload();
  await buttons.first().waitFor();
  assert.equal(await buttons.nth(2).isDisabled(),false);
  for(const i of [2,1,0])await buttons.nth(i).click();
  await p.locator('.rh-plate').waitFor();
  await p.locator('.rh-close').click();
  await p.getByText(/The woven program.*Solve final puzzle/).click();
  await p.getByLabel('Three digits').fill('52');
  await p.locator('.rh-close').click();
  await p.goto(url+'#story');
  await p.locator('.ar-continue').click();
  await p.locator('.rh-dialog[open]').waitFor();
  await p.reload();
  assert.equal(await p.getByLabel('Three digits').inputValue(),'52');
});

test('Drafts survive closing a tab, stay separate, expire with daily targets and tolerate damaged storage',async t=>{
  const p=await fixture(t,320);
  await p.clock.setFixedTime(new Date('2026-12-31T12:00:00Z'));
  await p.goto(url+'#story/4');
  await p.locator('.evidence [data-id=cube]').click();
  await p.goto(url+'#story/mystery');
  await p.getByLabel('Article title').fill('part');
  await p.goto(url+'#story/foundry');
  await p.getByLabel(/Six notes/).fill('E A D');
  await p.goto(url+'#story');
  await p.locator('.ar-unfinished').getByText('Saved on this device').waitFor();
  assert.deepEqual(await p.locator('.ar-continue').evaluateAll(rows=>rows.map(a=>a.hash).sort()),
    ['#story/4','#story/foundry','#story/mystery']);
  assert.equal(await p.locator('.ar-continue').evaluateAll(rows=>rows.every(r=>r.scrollWidth<=r.clientWidth && r.getBoundingClientRect().right<=innerWidth)),true);
  await p.locator('.ar-continue[href="#story/mystery"]').click();
  assert.equal(await p.getByLabel('Article title').inputValue(),'part');
  // Reopen from the device store, without session history or live DOM.
  const copy=await p.context().storageState();
  const browser=p.context().browser();
  await p.close();
  const fresh=await browser.newPage({storageState:copy,serviceWorkers:'block'});
  fresh.setDefaultTimeout(10000);
  await fresh.route('**/*',localRoute);
  await fresh.clock.setFixedTime(new Date('2027-01-01T12:00:00Z'));
  await fresh.goto(url+'#story');
  await fresh.locator('.ar-unfinished').waitFor();
  assert.deepEqual(await fresh.locator('.ar-continue').evaluateAll(rows=>rows.map(a=>a.hash).sort()),
    ['#story/4','#story/foundry']);
  await fresh.locator('.ar-continue[href="#story/foundry"]').click();
  assert.equal(await fresh.getByLabel(/Six notes/).inputValue(),'E A D');
  await fresh.goto(url+'#story/mystery');
  assert.equal(await fresh.getByLabel('Article title').inputValue(),'');
  await fresh.goto(url+'#story/4');
  await fresh.locator('.evidence [data-id=cube][aria-pressed=true]').waitFor();
  await fresh.evaluate(()=>{
    const key=Object.keys(localStorage).find(k=>k.startsWith('odd-atlas.puzzle.v1.4:'));
    localStorage.setItem(key,'bad json');
  });
  await fresh.reload();
  await fresh.locator('.evidence [data-id=cube][aria-pressed=false]').waitFor();
});

test('Night Inventory remembers text before focus leaves the answer',async t=>{
  const p=await fixture(t);
  await p.goto(url+'#story');
  await p.locator('.ar-index').waitFor();
  await p.evaluate(()=>OddEngine.campaignTransaction(s=>{s.story.niCleared25=true;return true;}));
  await p.goto(url+'#story/campaign/26');
  await p.locator('.cw-form input').fill('oct');
  await p.reload();
  assert.equal(await p.locator('.cw-form input').inputValue(),'oct');
});
