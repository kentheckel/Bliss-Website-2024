import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const game = new URL('../games/odd-atlas/',import.meta.url);
const read = file => readFileSync(new URL(file,game),'utf8');

function open(storage = new Map()) {
  const context = vm.createContext({
    crypto:globalThis.crypto, console, structuredClone, TextEncoder, TextDecoder,
    localStorage:{
      getItem:key=>storage.get(key)??null,
      setItem:(key,value)=>storage.set(key,value), removeItem:key=>storage.delete(key)
    },
    navigator:{locks:{request:async (_key, action)=>action()}},
    addEventListener() {}
  });
  context.window=context;
  for(const [,file] of read('index.html').matchAll(/data-game="([^"]+)"/g)) {
    vm.runInContext(read(file),context,{filename:file});
    if(file==='engine.js')break;
  }
  for(let i=1;i<=3;i++)vm.runInContext(read('campaign-act'+i+'.js'),context);
  return context;
}

test('campaign chapters have valid inputs and twelve intermediate discoveries',()=>{
  const game=open();
  assert.equal(game.OACampaignChapters.length,36);
  for(const [idx,c] of game.OACampaignChapters.entries()){
    assert.equal(c.n,idx+1);
    assert.equal(c.hints.length,3);
    assert.ok(c.steps.length);
    const triggers=c.steps.filter(s=>s.bonus);
    assert.equal(triggers.length,c.n%3===0?1:0);
    if(triggers.length)assert.notEqual(c.steps.at(-1),triggers[0]);
    for(const s of c.steps){
      assert.ok(s.prompt);
      assert.ok(typeof s.custom==='function'||s.choices?.includes(s.correct)||s.answers?.length||s.order?.length);
      if(s.order)assert.deepEqual([...s.order].sort(),[...s.items].sort());
    }
  }
});

test('all story prizes persist once per edition and preserve the ordinary pack pocket',()=>{
  const game=open(), E=game.OddEngine, C=game.OACampaignCollection;
  const startingCents=E.state.wallet.cents;
  const stock=JSON.stringify(E.state.pocket);
  for(const c of game.OACampaignChapters){
    for(const type of c.n%3===0?['discovery','clear']:['clear']){
      const prize=C.grant(c.n,type);
      assert.ok(prize?.isNew);
      assert.equal(C.grant(c.n,type).isNew,false);
      assert.equal(E.state.collection[prize.id].Archive,1);
    }
  }
  const deckCash=Object.values(E.state.wallet.deckHonors).reduce((total,honor)=>total+honor.cents,0);
  assert.equal(E.state.wallet.cents-startingCents-deckCash,630);
  assert.equal(stock,JSON.stringify(E.state.pocket));
  for(let act=1;act<=3;act++){
    const pack=E.state.story['niWrapper'+act];
    assert.equal(new Set(pack.cards.map(c=>c.id)).size,7);
  }
  assert.ok(E.parseSave(JSON.stringify(E.state)));
});


test('collecting deck prizes survive restores, acknowledgements and overlapping completions',()=>{
  const game=open(), E=game.OddEngine, decks=game.OddCatalogBrowser.collectingDecks();
  const subset=decks.filter(d=>!d.binder).sort((a,b)=>a.cards.length-b.cards.length);
  const deck=subset.find(d=>d.cards.some(c=>game.OddWorldAtlas.decksById.get(c.id)?.length>1));
  const cards=new Set(deck.cards.map(c=>c.id));
  const related=subset.find(d=>d!==deck && d.cards.some(c=>cards.has(c.id)));
  const shared=related.cards.find(c=>cards.has(c.id)).id;
  for(const d of [deck,related])assert.ok(E.setPinned(d.rewardKey,true));
  const starter=JSON.parse(JSON.stringify(E.state));
  for(const c of [...deck.cards,...related.cards])if(c.id!==shared)E.grant(c.id,'Standard');
  const before=E.state.wallet.cents;
  assert.equal(E.state.wallet.deckHonors[deck.rewardKey],undefined);
  assert.equal(E.state.wallet.deckHonors[related.rewardKey],undefined);
  const prior=new Set(Object.keys(E.state.wallet.deckHonors));
  E.grant(shared,'Standard');
  assert.ok(E.state.wallet.deckHonors[deck.rewardKey]);
  assert.equal(E.state.wallet.deckHonors[related.rewardKey],undefined,'A single physical print cannot finish both binders');
  E.grant(shared,'Standard');
  const earned=Object.entries(E.state.wallet.deckHonors).filter(([key])=>!prior.has(key));
  for(const d of [deck,related])assert.equal(E.state.wallet.deckHonors[d.rewardKey].cents,E.deckPrize(d));
  assert.equal(E.state.wallet.cents-before,earned.reduce((n,[,r])=>n+r.cents,0));
  const total=E.state.wallet.cents, seen=new Set();
  while(E.peekReward()){const r=E.peekReward();if(r.deck)seen.add(r.deck.rewardKey);assert.ok(E.dismissReward(r.key));}
  assert.ok(seen.has(deck.rewardKey)&&seen.has(related.rewardKey));
  E.grant(shared,'Standard');
  assert.equal(E.state.wallet.cents,total);
  assert.equal(E.peekReward(),null);
  assert.ok(E.applySnapshot(JSON.stringify(E.state)));
  assert.equal(E.state.wallet.cents,total);
  const old={...starter,collection:JSON.parse(JSON.stringify(E.state.collection))};
  delete old.wallet.deckHonors;
  assert.ok(E.applySnapshot(JSON.stringify(old)));
  assert.equal(E.state.wallet.deckHonors[deck.rewardKey].seen,false);
  const credited=E.state.wallet.cents;
  assert.ok(E.save());assert.equal(E.state.wallet.cents,credited);
});

test('deck rewards scale with size and top up an old receipt exactly once after a sale',()=>{
  const game=open(), E=game.OddEngine;
  for(const [size,cents] of [[6,2500],[11,2500],[12,5000],[35,5000],[36,10000],[49,10000],[50,15000],[74,15000],[75,20000]]){
    assert.equal(E.deckPrize({cards:Array(size)}),cents);
  }
  for(const deck of game.OACampaignCollection.rewardDecks)assert.equal(E.deckPrize(deck),10000);
  const deck=game.OddCatalogBrowser.collectingDecks().find(d=>d.binder && d.title==='After Dark');
  assert.match(E.deckRewardLabel(deck),/^Complete for \$50/);
  const saved=JSON.parse(JSON.stringify(E.state));
  saved.wallet.cents=50;
  saved.wallet.deckHonors={[deck.rewardKey]:{cents:100,seen:true}};
  assert.ok(E.applySnapshot(JSON.stringify(saved)));
  assert.equal(E.state.wallet.cents,4950);
  assert.ok(E.state.wallet.deckHonors[deck.rewardKey].seen);
  assert.match(E.deckRewardLabel(deck),/^Earned \$50/);
  assert.ok(E.applySnapshot(JSON.stringify(E.state)));
  assert.equal(E.state.wallet.cents,4950);
});

test('legacy queues leave unopened stock available and a purchased pack credits its original prints once',async()=>{
  for(const queue of ['batch','openAll']){
    const game=open(), E=game.OddEngine;
    const saved=JSON.parse(JSON.stringify(E.state));
    saved.wallet.cents=25000;saved.pocket.capacity=25;
    saved.pocket.stock={midnight:3,transit:0};
    if(queue==='batch')saved.pocket.batch={id:'midnight',left:2};
    else saved.pocket.openAll={midnight:3};
    assert.ok(E.applySnapshot(JSON.stringify(saved)));
    const quantity=queue==='batch'?1:20;
    assert.ok(await E.buy('transit',quantity));
    const balance=E.state.wallet.cents;
    assert.equal(await E.deal('detour'),null);
    assert.ok(!E.state.pocket[queue]);
    const pack=await E.deal('transit');
    assert.equal(pack.packType,'transit');
    assert.equal(pack.purchased,true);
    assert.equal(E.stock().stock.midnight,3);
    assert.equal(E.stock().stock.transit||0,quantity-1);
    assert.equal(E.state.packsOpened,1);
    for (const pull of pack.cards) {
      const copies=E.state.collection[pull.id];
      assert.equal(copies.purchased[pull.finish],1);
      assert.ok(copies.serials[pull.finish].includes(pull.serial));
    }
    assert.equal((await E.deal('midnight')).ticket,pack.ticket);
    assert.equal(E.stock().stock.midnight,3);
    assert.equal(E.state.wallet.cents,balance);
    assert.ok(E.parseSave(JSON.stringify(E.state)));
  }
});

test('leaving or reloading during a reveal keeps every original print and the remaining sealed packs', async()=>{
  const storage=new Map(), game=open(storage), e=game.OddEngine;
  const before=JSON.parse(JSON.stringify(e.state));
  const pack=await e.deal('midnight');
  e.tear(pack.ticket);e.extract(pack.ticket);e.flip(pack.ticket);e.next(pack.ticket);
  const saved=storage.get('odd-atlas.collection.v1');
  assert.equal(JSON.parse(saved).pending,null);
  e.dismissOpening();
  assert.equal(e.file(pack.ticket),null);
  assert.equal(storage.get('odd-atlas.collection.v1'),saved);
  const fresh=open(storage).OddEngine;
  assert.equal(fresh.opening,null);
  assert.equal(fresh.state.packsOpened,1);
  assert.equal(fresh.state.pocket.stock.midnight,before.pocket.stock.midnight-1);
  for(const card of pack.cards){
    const copies=fresh.state.collection[card.id];
    assert.deepEqual([...copies.serials[card.finish]],[card.serial]);
    assert.deepEqual([...copies.prints[card.finish]],[card.condition]);
  }
  // A legacy pending wrapper already spent its stock, but never credited its pulls.
  before.pending=pack;
  before.pocket.stock.midnight--;
  before.pocket.openAll={midnight:2,transit:1};
  storage.set('odd-atlas.collection.v1',JSON.stringify(before));
  const migrated=open(storage).OddEngine;
  assert.equal(migrated.state.packsOpened,1);
  assert.equal(migrated.state.pocket.stock.midnight,2);
  assert.equal(migrated.state.pocket.stock.transit,1);
  assert.equal(migrated.state.pocket.openAll,undefined);
  assert.equal(migrated.opening,null);
  const again=open(storage).OddEngine;
  assert.equal(again.state.packsOpened,1);
  for(const c of pack.cards) assert.deepEqual([...again.state.collection[c.id].serials[c.finish]],[c.serial]);
});

test('a failed save leaves the wrapper and binder intact', async()=>{
  const g=open(), e=g.OddEngine;
  const before=JSON.stringify(e.state);
  g.localStorage.setItem=()=>{throw new Error('storage full');};
  assert.equal(await e.deal('midnight'),null);
  assert.equal(e.opening,null);
  assert.equal(JSON.stringify(e.state),before);
});

test('earned challenge boosters fit above the refill limit exactly once, with no extra machine output',async()=>{
  const g=open(),e=g.OddEngine;
  for(const scope of ['daily','weekly','monthly']){
    const period=e.fieldwork(scope),goal=g.OddExchange.goalsFor(scope,period).find(x=>x.deck);
    const reward=e.challengePack(goal);
    assert.ok(reward);
    e.campaignTransaction(s=>{
      s.wallet[scope][goal.key]=g.OddWorldAtlas.decks.find(d=>d.title===goal.deck).cards.slice(0,goal.n).map(c=>c.id);
      s.pocket.stock={midnight:s.pocket.capacity};s.pocket.since=Date.now();return true;
    });
    const initial=e.stock().stock[reward.id]||0,balance=e.state.wallet.cents;
    assert.equal(e.stock().full,true);
    assert.ok(await e.claimChallenge(goal.key,period.day,scope));
    assert.equal(e.stock().stock[reward.id],initial+1);
    assert.equal(e.stock().used,e.stock().limit+1);
    assert.equal(e.state.wallet.cents,balance+goal.cash);
    assert.equal(await e.gear.refill(),false);
    assert.ok(e.applySnapshot(JSON.stringify(e.state)));
    assert.equal(e.collectGoal(goal.key,period.day,scope),false);
    assert.equal(e.state.wallet.cents,balance+goal.cash);
  }
});

test('paused trays accept binder and Gazette boosters without losing provenance or replaying a claim',async()=>{
  const storage=new Map(),g=open(storage),e=g.OddEngine;
  const books=g.OddCatalogBrowser.collectingDecks().filter(d=>e.gear.qualifies(d)).slice(0,2);
  const keys=books.map(d=>d.rewardKey);
  const day=e.fieldwork().day,issue=new Date((day-1)*86400000).toISOString().slice(0,10);
  assert.ok(e.campaignTransaction(s=>{
    s.wallet.daily.packs=3;
    for(const d of books)s.wallet.deckHonors[d.rewardKey]={seen:true,cents:e.deckPrize(d)};
    s.pocket.workshop.limits=[0];
    s.pocket.stock={midnight:2};
    s.pocket.purchased={midnight:2};
    return true;
  }));
  const before=JSON.stringify(e.state.pocket.workshop);
  assert.equal(e.stock().used,0);
  assert.equal(e.stock().full,true);
  assert.equal(await e.gear.claim([keys[0],'stale']),false);
  assert.equal(e.stock().total,2);
  assert.ok(await e.gear.claim(keys));
  assert.ok(await e.claimPress(issue,day,'midnight'));
  assert.equal(e.stock().total,5);
  assert.equal(e.stock().paid,2);
  assert.equal(JSON.stringify(e.state.pocket.workshop),before);
  const fresh=open(storage).OddEngine;
  assert.equal(await fresh.gear.claim(keys[0]),false);
  assert.equal(await fresh.claimPress(issue,day,'midnight'),false);
  assert.equal(await fresh.gear.refill(),false);
  assert.equal(fresh.stock().total,5);
  const pack=await fresh.deal('midnight');
  assert.equal(pack.purchased,false);
  assert.equal(fresh.stock().paid,2);
});
test('each pack deals seven expected subjects and collection progress preserves chase odds',()=>{
  const g=open(),e=g.OddEngine,pack=g.ODD_PACKS.find(p=>p.title==='Top 25 • Issue One');
  assert.ok(Math.abs(e.poolFor(pack.id).reduce((s,c)=>s+e.pullChance(pack.id,c.id),0)-7)<1e-8);
  const focus=g.ODD_PACKS.find(p=>p.focusSet&&!p.atlas),core=e.featuredFor(focus.id).filter(c=>c.set===focus.focusSet);
  const initial=e.pullChance(focus.id,core[0].id);
  for(const c of core.slice(1))e.grant(c.id,'Standard');
  assert.equal(e.pullChance(focus.id,core[0].id),initial);
  const history=g.ODD_PACKS.find(p=>p.title==='A Century of Dictatorship');
  const subject=e.poolFor(history.id).find(c=>c.atlas?.qid==='Q352');
  assert.ok(e.pullChance(history.id,subject.id)>0 && e.pullChance(history.id,subject.id)<=1/75+1e-10);
});

test('each Pocket Series booster keeps its own pool and deals seven different subjects',async()=>{
  const g=open(),e=g.OddEngine,decks=g.OddWorldAtlas.decks.filter(d=>d.shelf==='Pocket Series');
  assert.equal(decks.length,20);
  for(const deck of decks){
    const ids=deck.cards.map(c=>c.id),pool=e.poolFor(deck.packId);
    assert.ok(ids.length>=25&&ids.length<=50);
    assert.equal(new Set(ids).size,ids.length);
    assert.ok(ids.some(id=>!pool.some(c=>c.id===id)));
    assert.equal(g.OddMerch.canonical(deck.packId).cost,75);
    e.dismissOpening();
    e.campaignTransaction(s=>{s.pocket.unlocked.push(deck.packId);s.pocket.stock={[deck.packId]:1};return true;});
    const pack=await e.deal(deck.packId);
    assert.equal(new Set(pack.cards.map(c=>c.id)).size,7);
    assert.ok(pack.cards.every(c=>pool.some(subject=>subject.id===c.id)));
    assert.ok(e.parseSave(JSON.stringify(e.state)));
  }
});

test('a new collecting deck can be saved empty, restored, and removed',()=>{
  const g=open(), e=g.OddEngine;
  const deck=g.OddCatalogBrowser.collectingDecks().find(d=>d.title==='A Century of Dictatorship');
  assert.ok(deck && !deck.binder);
  assert.equal(e.setPinned(deck.rewardKey,true),true);
  assert.equal(e.setPinned(deck.rewardKey,true),true);
  assert.deepEqual([...e.parseSave(JSON.stringify(e.state)).pinnedSets],[deck.rewardKey]);
  assert.equal(e.setPinned(deck.rewardKey,false),true);
  assert.deepEqual([...e.parseSave(JSON.stringify(e.state)).pinnedSets],[]);
});

test('My Sets includes saved catalog decks alongside original sets, newest first',()=>{
  const game=open(), engine=game.OddEngine;
  vm.runInContext(read('binder.js'),game);
  const artists=game.OddCatalogBrowser.collectingDecks().find(deck=>deck.title==='Artists at Work');
  const original=game.ODD_SETS[0];
  assert.ok(engine.setPinned(original.id,true));
  assert.ok(engine.setPinned(artists.rewardKey,true));
  const pins=()=>Array.from(game.OddBinder.setProgress(engine)).filter(row=>row.pinned);
  assert.deepEqual(pins().map(row=>row.set.id),[artists.rewardKey,original.id]);
  assert.equal(pins()[0].amount,0);
  engine.grant(artists.cards[0].id,'Standard');
  assert.equal(pins()[0].amount,1);
  assert.ok(engine.setPinned(artists.rewardKey,false));
  assert.deepEqual(pins().map(row=>row.set.id),[original.id]);
});

test('the Cube can mint wildcard printings and keeps a seasonal print after December', () => {
  const game=open(), engine=game.OddEngine, prints=game.WikiSpecialPrints;
  const cube=game.ODD_CARDS.find(card=>card.id==='cube');
  const loom=game.ODD_CARDS.find(card=>card.id==='jacquard');
  const december=new Date(2026,11,8), january=new Date(2027,0,1);
  const options=prints.pool(cube,december);
  assert.ok(options.length>=40);
  assert.ok(!options.some(print=>print.photo));
  assert.ok(game.WikiEditions.names.every(name=>options.some(print=>print.name===name)));
  assert.ok(prints.pool(loom,december).some(print=>print.name==='Punch Card'));
  assert.ok(!prints.pool(loom,december).some(print=>print.name==='Ice'));
  assert.ok(!prints.pool(cube,january).some(print=>print.name==='Christmas Lights'));
  const serial='0123456789abcdef0123';
  for(const [i,option] of options.entries()) {
    vm.runInContext('Math.random=(()=>{let first=true;return ()=>{if(first){first=false;return 0}return '+((i+.5)/options.length)+'}})()',game);
    const stamped=prints.stamp(serial,cube,'Full Art',december);
    assert.match(stamped,/^[a-z0-9]{12,36}$/);
    assert.equal(prints.edition(stamped).name,option.name);
  }
  assert.equal(prints.edition(serial),undefined);
  assert.equal(prints.stamp(serial,cube,'Standard',december),serial);
  const snapshot=JSON.parse(JSON.stringify(engine.state));
  snapshot.collection.cube={Standard:0,Holographic:0,Illustrator:0,Archive:1,'Full Art':1,prints:{Archive:[42],'Full Art':[42]},serials:{Archive:[serial],'Full Art':[serial+'zlights']},purchased:{Archive:1,'Full Art':1}};
  const restored=engine.parseSave(JSON.stringify(snapshot));
  assert.equal(prints.edition(restored.collection.cube.serials['Full Art'][0]).name,'Christmas Lights');
});

test('the original photo run keeps issued Full Art numbers, serial keys, images and binder pockets',()=>{
  const game=open(), prints=game.WikiSpecialPrints;
  const originals={
    wrighthome:'q5604',wrightgale:'q5604',viewq405:'q405',viewq111:'q111',viewq193:'q193',
    viewq2:'q2',viewq118841:'q118841',viewq351:'q351',viewq33609:'q33609',
    viewq33741:'q33741',viewq26685:'q26685',viewq7343:'q7343'
  };
  const series=prints.series.get('From the article');
  const idsByKey=new Map(series.map(({edition,subject})=>[edition.key,subject]));
  assert.equal(idsByKey.size,series.length);
  for(const [key,id] of Object.entries(originals))assert.equal(idsByKey.get(key),id,key);
  // Published in bf12ff8. The card face uses the position in the combined
  // array, including all six authored slots, even when IDs repeat.
  const digest=rows=>createHash('sha256').update(JSON.stringify(rows)).digest('hex');
  const numbers=[...game.WikiEditions.authoredFull,...game.WikiEditions.full];
  const photos=series.slice(0,412).map(({subject,edition})=>[subject,edition.key,edition.photo.file]);
  const books=prints.binders().map(b=>[b.rewardKey,b.prizeCents,b.cards.map(c=>[c.id,c.editionKeys])]);
  assert.equal(digest(numbers.slice(0,2001)),'c4b657e8988cd77d2fd860fbdb722f9ba5127b2735e7d08ff80ebc99ecc010cc','issued numbers');
  assert.equal(digest(photos),'4bb8b8a11df56ffe6db7b9c60d3e26e74b39ec2fe17a55bfd29a28f9c74222cd','original photos');
  // The second collection shipped in 2d5d9c5.
  assert.equal(digest(numbers.slice(0,2385)),'20f12be8162c6b4512b43046ebb556dda1b9ef3f344bb017196041ea01a1c780','second collection numbers');
  const published=series.slice(0,1248).map(({subject,edition})=>[subject,edition.key,edition.photo.file]);
  assert.equal(digest(published),'e6180f3267527607187bc0bc0efebfa61308d8f28af089116121c84b6660e9f8','published photos');
  assert.equal(digest(books),'98c2d929032c535e7f57df97b774ea7bfbbeaef173099ea9d792652fb7623b8c','edition binders');
});

test('each new collection adds 500 different articles with up to three prints per subject',()=>{
  const game=open(), series=game.WikiSpecialPrints.series.get('From the article');
  const original=new Set(series.slice(0,412).map(row=>row.subject));
  assert.equal(original.size,411);
  const subjects=new Map();
  for(const {subject,edition} of series.slice(412)){
    assert.ok(!original.has(subject),subject);
    if(!subjects.has(subject))subjects.set(subject,[]);
    subjects.get(subject).push(edition);
  }
  assert.equal(subjects.size,1000);
  const runs=new Map();
  for(const [subject,views] of subjects){
    const number=views[0].collection;
    assert.ok(views.every(v=>v.collection===number),subject);
    if(!runs.has(number))runs.set(number,[]);
    runs.get(number).push(views.length);
    assert.equal(new Set(views.map(e=>e.name)).size,views.length,subject);
    assert.equal(new Set(views.map(e=>e.photo.caption)).size,views.length,subject);
  }
  assert.deepEqual([...runs.keys()],[2,3]);
  for(const sizes of runs.values()){
    assert.equal(sizes.length,500);
    assert.deepEqual(new Set(sizes),new Set([1,2,3]));
  }
  const full=game.WikiEditions.full, issued=new Set(full.slice(0,1995));
  assert.deepEqual([...full.slice(1995)],[...subjects.keys()].filter(id=>!issued.has(id)));
});

test('article photos can only be stamped on their own subjects',()=>{
  const game=open(), prints=game.WikiSpecialPrints;
  const declared=game.WikiArticlePhotos.filter(photo=>photo.key);
  const photos=prints.series.get('From the article');
  assert.equal(photos.length,declared.length);
  const shown=new Set(), matched=new Set();
  for(const {subject,edition,detail} of photos){
    const photo=edition.photo;
    assert.equal(edition.group,'From the article');
    assert.equal(photo.id,subject);
    assert.equal(edition.name,photo.name);
    assert.equal(edition.key,photo.key);
    assert.equal(detail,photo.caption);
    assert.ok(photo.name.trim()&&photo.caption.trim(),photo.key);
    assert.equal(game.OddWorldAtlas.byId.get(subject)?.source,'catalog',subject);
    assert.ok(game.WikiEditions.full.includes(subject),subject);
    assert.ok(!edition.challengeOnly&&!edition.month,photo.key);
    assert.equal(prints.byKey(photo.key),edition);
    shown.add(photo.key);
  }
  for(const card of game.ODD_CARDS)for(const edition of prints.pool(card)){
    if(!edition.photo)continue;
    assert.equal(edition.photo.id,card.id,edition.key+' on '+card.id);
    assert.ok(!matched.has(edition.key),edition.key);
    matched.add(edition.key);
  }
  assert.deepEqual(shown,new Set(declared.map(photo=>photo.key)));
  assert.deepEqual(matched,shown);
});

test('gallery specimens can be pulled, stamped and restored on their named subjects', () => {
  const game = open();
  vm.runInContext(read('binder.js'),game);
  const prints = game.WikiSpecialPrints;
  const packs = new Map();
  for(const pack of game.OddMerch.editions)for(const card of game.OddEngine.poolFor(pack.id)){
    if(!packs.has(card.id)&&game.OddEngine.pullChance(pack.id,card.id)>0)packs.set(card.id,pack.id);
  }
  const snapshot = JSON.parse(JSON.stringify(game.OddEngine.state));
  const serial = '0123456789abcdef0123';
  const specimens = [...prints.series.values()].flat();
  assert.equal(specimens.filter(s=>!s.edition.photo).length,147);
  assert.equal(new Set(specimens.map(s => s.edition.key)).size,specimens.length);
  const when=new Date(2027,0,10);
  vm.runInContext('Math.random=()=>rolls.shift()',game);
  for (const [index, {edition, subject}] of specimens.entries()) {
    const card = game.ODD_CARDS.find(c => c.id === subject || c.article === subject);
    assert.ok(packs.has(card.id), subject);
    const choices = prints.pool(card,when);
    if (edition.challengeOnly) {assert.ok(!choices.includes(edition)); continue;}
    const position = choices.indexOf(edition);
    assert.ok(position >= 0, edition.name + ' is unavailable for ' + subject);
    assert.ok(game.OddEngine.editionChance(packs.get(card.id),{...card,editionKeys:[edition.key]})>0,edition.key);
    game.rolls=[0,(position+.5)/choices.length];
    const prefix=index.toString(16).padStart(20,'0');
    const stamped = prints.stamp(prefix,card,'Full Art',when);
    assert.match(stamped,/^[a-z0-9]{20}z[a-z0-9]{1,15}$/);
    assert.equal(stamped,prefix+'z'+edition.key);
    assert.equal(prints.edition(stamped), edition);
    assert.equal(game.WikiPrintTreatment(card.id,'Full Art',42,stamped),edition.name);
    // One subject can have several collectible photographs at the same grade.
    const counts=snapshot.collection[card.id]??={Standard:0,Holographic:0,Illustrator:0,Archive:0,
      'Full Art':0,prints:{'Full Art':[]},serials:{'Full Art':[]}};
    counts['Full Art']++;
    counts.prints['Full Art'].push(42);
    counts.serials['Full Art'].push(stamped);
    assert.equal(prints.stamp(serial, card, 'Standard'), serial);
  }
  const restored = game.OddEngine.parseSave(JSON.stringify(snapshot));
  assert.ok(restored);
  for (const [subject, copies] of Object.entries(snapshot.collection))
    assert.deepEqual([...restored.collection[subject].serials['Full Art']],copies.serials['Full Art'],subject);
  for (const title of ['Jade Goody', 'Hugo Weaving']) {
    const card = game.ODD_CARDS.find(c => c.article === title);
    assert.equal(prints.pool(card).filter(edition => edition.group&&!edition.photo).length, 0);
  }
});

test('Wright’s portrait and both house prints keep separate images and credits after reload', async () => {
  const storage=new Map(), initial=open(storage).OddEngine;
  const state=structuredClone(initial.state);
  const standard='1'.repeat(20), home='2'.repeat(20)+'zwrighthome', gale='3'.repeat(20)+'zwrightgale';
  // Equal grades ensure that only the serial can distinguish the two views.
  state.collection.q5604={
    Standard:1,Holographic:0,Illustrator:0,Archive:0,'Full Art':2,
    prints:{Standard:[40000],'Full Art':[40000,40000]},
    serials:{Standard:[standard],'Full Art':[home,gale]}
  };
  assert.ok(initial.applySnapshot(JSON.stringify(state)));
  const game=open(storage), atlas=game.OddWorldAtlas, prints=game.WikiSpecialPrints;
  game.navigator.onLine=false;
  const saved=game.OddEngine.state.collection.q5604;
  assert.equal(saved.Standard,1);
  assert.equal(saved['Full Art'],2);
  assert.deepEqual([...saved.serials.Standard,...saved.serials['Full Art']],[standard,home,gale]);
  const wright=atlas.byId.get('q5604'), other=atlas.byId.get('q355');
  const [studio,house]=saved.serials['Full Art'].map(prints.edition);
  const portrait=atlas.localArt(wright,prints.edition(saved.serials.Standard[0]));
  assert.equal(portrait.src,'assets/atlas/q5604.jpg');
  assert.match(portrait.credit,/Al Ravenna/);
  assert.equal(portrait.license,'Public domain');
  const first=atlas.localArt(wright,studio), second=atlas.localArt(wright,house);
  assert.equal(first.src,'assets/atlas/q5604-home.jpg');
  assert.equal(first.credit,'John Delano of Hammond, Indiana');
  assert.equal(first.licenseUrl,first.url+'#Licensing');
  assert.equal(second.src,'assets/atlas/q5604-gale.jpg');
  assert.equal(second.credit,'IvoShandor');
  assert.equal(second.licenseUrl,'https://creativecommons.org/licenses/by/2.5/');
  for(const view of [studio,house]){
    assert.ok(!prints.pool(other).includes(view));
    assert.deepEqual(await atlas.art(other,view),atlas.localArt(other));
    assert.equal(atlas.localArt(atlas.byId.get('q405'),view),null);
  }
  // Switching views must never replace the subject's portrait in the art cache.
  assert.deepEqual(await atlas.art(wright,house),second);
  assert.deepEqual(await atlas.art(wright,studio),first);
  assert.deepEqual(await atlas.art(wright),portrait);
});

test('all 100 word editions have playable subjects, offline plates and persistent serials', () => {
  const game=open(), E=game.OddEngine, prints=game.WikiSpecialPrints;
  vm.runInContext(read('binder.js'),game);
  const groups=['Paper Trail','Handcrafted','Into the Wild','After Hours'];
  const index=new Map(game.ODD_CARDS.map(c=>[c.id,c]));
  const articles=new Map(game.ODD_CARDS.filter(c=>!c.campaignFinish).map(c=>[c.article,c]));
  const full=new Set(game.WikiEditions.full);
  const packs=new Map();
  for(const p of game.OddMerch.editions)for(const c of E.poolFor(p.id)) {
    if(!packs.has(c.id)&&E.pullChance(p.id,c.id)>0)packs.set(c.id,p.id);
  }
  const cached=vm.runInNewContext(read('sw.js')+'\nfiles',{
    URL,self:{registration:{scope:'https://example.test/game/'},addEventListener(){}}
  });
  const css=['paper','textile','wild','sky'].map(name=>{
    for(const suffix of ['.js','.css'])assert.ok(cached.includes('press-'+name+suffix));
    return read('press-'+name+'.css');
  }).join('\n');
  const state=JSON.parse(JSON.stringify(E.state));
  const when=new Date(2027,0,10), words=new Set(), names=new Set(), plates=new Set();
  const declared=new Set(), matched=new Set();
  let serialIndex=0;
  vm.runInContext('Math.random=()=>rolls.shift()',game);
  for(const group of groups) {
    const rows=prints.series.get(group);
    assert.equal(rows.length,25);
    for(const {edition,subjects} of rows){
      const {key,word,plate,name}=edition;
      assert.equal(key,'wp'+word);
      assert.match(key,/^[a-z0-9]{1,15}$/);
      assert.equal(prints.byKey(key),edition);
      assert.ok(css.includes('[data-press='+key+']'),key);
      assert.ok(plate.length>40);
      assert.doesNotMatch(plate,/<(?:script|image|foreignObject)|\b(?:href|on\w+|id)\s*=/i);
      words.add(word); names.add(name); plates.add(plate);
      const picks=subjects.map(s=>index.get(s)||articles.get(s));
      assert.ok(picks.length>=8);
      assert.equal(new Set(picks).size,picks.length);
      for(const c of [...picks,index.get('cube')]) {
        assert.ok(c&&full.has(c.id)&&packs.has(c.id),key+' '+c?.id);
        const pool=prints.pool(c,when), position=pool.indexOf(edition);
        assert.ok(position>=0,key+' '+c.id);
        const pack=packs.get(c.id);
        assert.ok(E.editionChance(pack,{...c,editionKeys:[key]})>0,key+' '+pack);
        game.rolls=[0,(position+.5)/pool.length];
        const serial=prints.stamp((++serialIndex).toString(36).padStart(20,'0'),c,'Full Art',when);
        assert.equal(prints.edition(serial),edition);
        assert.equal(game.WikiPrintTreatment(c.id,'Full Art',200000,serial),name);
        declared.add(c.id+':'+key);
        const counts=state.collection[c.id]??={Standard:0,Holographic:0,Illustrator:0,Archive:0,
          'Full Art':0,prints:{'Full Art':[]},serials:{'Full Art':[]}};
        counts['Full Art']++;
        counts.prints['Full Art'].push(200000);
        counts.serials['Full Art'].push(serial);
      }
    }
  }
  for(const set of [words,names,plates])assert.equal(set.size,100);
  for(const c of index.values())for(const edition of prints.pool(c,when)) {
    if(edition.word)matched.add(c.id+':'+edition.key);
  }
  assert.deepEqual(matched,declared);
  const restored=E.parseSave(JSON.stringify(state));
  assert.ok(restored);
  for(const [id,c] of Object.entries(state.collection)){
    assert.deepEqual([...restored.collection[id].serials['Full Art']],c.serials['Full Art']);
  }
});

test('a Desk Treasures booster files the exact Cube printing that was revealed', async () => {
  const game=open(), engine=game.OddEngine;
  vm.runInContext('Math.random=(()=>{let n=72;return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)})()',game);
  const starter=JSON.parse(JSON.stringify(engine.state));
  starter.pocket.unlocked.push('desktreasures');
  starter.pocket.stock={desktreasures:1};
  starter.packsOpened=1;
  assert.ok(engine.pullChance('desktreasures','cube')>0);
  for(let i=0;i<2500;i++) {
    assert.ok(engine.applySnapshot(JSON.stringify(starter)));
    const pack=await engine.deal('desktreasures');
    const cube=pack.cards.find(pull=>pull.id==='cube' && game.WikiSpecialPrints.edition(pull.serial));
    if(!cube)continue;
    const name=game.WikiSpecialPrints.edition(cube.serial).name;
    assert.ok(engine.applySnapshot(JSON.stringify(engine.state)));
    assert.equal(engine.opening,null);
    assert.equal(engine.file(pack.ticket),null);
    const after=engine.parseSave(JSON.stringify(engine.state));
    const saved=after.collection.cube.serials['Full Art'][0];
    assert.equal(saved,cube.serial);
    assert.equal(game.WikiSpecialPrints.edition(saved).name,name);
    return;
  }
  assert.fail('The seeded pack sequence never drew a stamped Cube');
});

test('Cabinet wrappers keep their illustrated draw pools from the shelf through filing',async()=>{
  const game=open(), engine=game.OddEngine;
  const packs=game.OddMerch.editions.filter(pack=>pack.family==='Cabinet Editions' && pack.fixedPool);
  assert.equal(packs.length,12);
  assert.equal(new Set(packs.map(pack=>pack.art)).size,packs.length);
  for(const pack of packs){
    assert.match(readFileSync(new URL('../games/odd-atlas/'+pack.art,import.meta.url)).subarray(0,12).toString('ascii'),/^RIFF....WEBP$/s);
    assert.deepEqual(engine.poolFor(pack.id),pack.articles);
    assert.equal(new Set(pack.articles).size,pack.articles.length);
    assert.ok(pack.articles.length>=25);
    assert.equal(game.OddExchange.buyPrice(pack,20),17*pack.cost);
    assert.ok(await engine.equip(pack.id));
    const stock=engine.state.pocket;
    stock.mounts[0].since=Date.now()-pack.seconds*1000;
    assert.ok(await engine.gear.refill());
    const draw=await engine.deal(pack.id);
    assert.equal(draw.packType,pack.id);
    assert.equal(new Set(draw.cards.map(c=>c.id)).size,7);
    assert.ok(draw.cards.every(c=>pack.articles.some(article=>article.id===c.id)));
    assert.ok(engine.parseSave(JSON.stringify(engine.state)));
    engine.tear(draw.ticket);engine.extract(draw.ticket);engine.flip(draw.ticket);
    for(let i=1;i<7;i++)engine.next(draw.ticket);
    assert.ok(engine.file(draw.ticket));
  }
});

test('Cabinet decks have real cross-pack checklists and pay the displayed reward once',()=>{
  const game=open(), engine=game.OddEngine;
  const decks=game.OddCatalogBrowser.collectingDecks().filter(d=>d.shelf==='Cabinet Editions' && d.wrappers);
  const retail=game.OddMerch.editions.map(p=>new Set(engine.poolFor(p.id).map(c=>c.id)));
  assert.equal(decks.length,22);
  for(const deck of decks) {
    assert.ok(!game.OddMerch.editions.some(p=>p.title===deck.title));
    assert.equal(deck.cards.length,new Set(deck.cards).size);
    assert.ok(engine.deckPrize(deck)>=deck.prizeCents);
    assert.ok(deck.cards.every(card=>retail.some(pool=>pool.has(card.id))));
    if(deck.wrappers.length>1)assert.ok(!retail.some(pool=>deck.cards.every(card=>pool.has(card.id))),deck.title);
  }
  const deck=decks.find(d=>d.title==='Light the Lamp');
  assert.equal(engine.deckPrize(deck),5000);
  assert.match(engine.deckRewardLabel(deck),/^Complete for \$50/);
  engine.setPinned(deck.rewardKey,true);
  for(const card of deck.cards.slice(0,-1))assert.ok(engine.grant(card.id));
  assert.ok(!engine.state.wallet.deckHonors[deck.rewardKey]);
  const before=engine.state.wallet.cents;
  assert.ok(engine.grant(deck.cards.at(-1).id));
  assert.equal(engine.state.wallet.cents-before,5000);
  assert.equal(engine.state.wallet.deckHonors[deck.rewardKey].cents,5000);
  assert.equal(engine.peekReward().deck.rewardKey,deck.rewardKey);
  assert.ok(engine.dismissReward(engine.peekReward().key));
  engine.save();
  assert.equal(engine.parseSave(JSON.stringify(engine.state)).wallet.cents,before+5000);
});

test('The Weird Desk keeps six illustrated pools and its all-six-wrapper finale',async()=>{
  const game=open(),engine=game.OddEngine;
  const packs=game.OddMerch.editions.filter(p=>p.family==='The Weird Desk');
  assert.equal(packs.length,6);
  const decks=game.OddCatalogBrowser.collectingDecks().filter(d=>d.shelf==='The Weird Desk');
  assert.equal(decks.length,13);
  for(const pack of packs){
    assert.equal(new Set(engine.poolFor(pack.id)).size,pack.articles.length);
    assert.ok(pack.articles.length>=20);
    const art=readFileSync(new URL('../games/odd-atlas/'+pack.art,import.meta.url),'utf8');
    assert.ok(art.includes('data:image/jpeg;base64,'));
    assert.ok(await engine.equip(pack.id));
    engine.state.pocket.mounts[0].since=Date.now()-pack.seconds*1000;
    assert.ok(await engine.gear.refill());
    const draw=await engine.deal(pack.id);
    assert.equal(new Set(draw.cards.map(c=>c.id)).size,7);
    assert.ok(draw.cards.every(c=>pack.articles.some(a=>a.id===c.id)));
    engine.tear(draw.ticket);engine.extract(draw.ticket);engine.flip(draw.ticket);
    for(let n=1;n<7;n++)engine.next(draw.ticket);
    assert.ok(engine.file(draw.ticket));
  }
  for(const d of decks){
    assert.equal(new Set(d.cards).size,d.cards.length);
    assert.ok(d.cards.every(c=>game.OddMerch.editions.some(p=>engine.pullChance(p.id,c.id)>0)));
    assert.ok(engine.deckPrize(d)>=d.prizeCents);
  }
  const finale=decks.find(d=>d.title==='Please Delete the Group Chat');
  assert.equal(finale.wrappers.length,6);
  assert.equal(finale.prizeCents,12500);
});


test('each collecting checklist needs at least twenty unique cards and three retail boosters',()=>{
  const game=open(), engine=game.OddEngine, sources=new Map(), bestOdds=new Map();
  for(const pack of game.OddMerch.editions){
    for(const card of engine.poolFor(pack.id)){
      const chance=engine.pullChance(pack.id,card.id);
      if(!chance)continue;
      if(!sources.has(card.id))sources.set(card.id,new Set());
      sources.get(card.id).add(pack.id);
      bestOdds.set(card.id,Math.max(bestOdds.get(card.id)||0,chance));
    }
  }
  const decks=[...game.OddCatalogBrowser.collectingDecks(),...game.OACampaignCollection.rewardDecks];
  const sizes=decks.map(deck=>deck.cards.length);
  for(const [low,high] of [[20,49],[50,99],[100,149],[150,200]]){
    assert.ok(sizes.filter(size=>size>=low&&size<=high).length>=10,
      'Keep a selection of collecting decks in the '+low+'–'+high+' card range');
  }
  for(const deck of decks){
    assert.ok(deck.cards.length>=20,deck.title);
    assert.equal(new Set(deck.cards.map(c=>c.id)).size,deck.cards.length,deck.title);
    const ordinary=deck.cards.filter(c=>!c.campaignFinish&&!c.campaignCompanion&&sources.has(c.id));
    assert.ok(ordinary.some(c=>bestOdds.get(c.id)<.01),deck.title+' needs a chase');
    const routes=ordinary.map(c=>sources.get(c.id)).sort((a,b)=>a.size-b.size);
    // Any pair that covers this checklist must include a source for its first card.
    for(const first of routes[0]){
      const remaining=routes.filter(set=>!set.has(first));
      assert.ok(remaining.length && ![...remaining[0]].some(second=>remaining.every(set=>set.has(second))),deck.title);
    }
  }
});

test('collector mounts preserve accrued stock, pay once, and auto-fill available pocket space after reopening',async()=>{
  const storage=new Map(),game=open(storage),e=game.OddEngine,g=e.gear;
  e.state.packsOpened=300;e.state.wallet.cents=22500;
  e.state.pocket.stock={};e.state.pocket.mounts[0].since=Date.now()-185000;e.save();
  assert.equal(await g.unlock('second'),false);
  for(const d of game.OddCatalogBrowser.collectingDecks().slice(0,5))e.state.wallet.deckHonors[d.rewardKey]={cents:e.deckPrize(d),seen:true};
  e.save();
  const stock=e.stock().total;
  assert.equal(await g.unlock('second'),true);
  assert.equal(e.stock().total,stock);
  assert.equal(await g.unlock('second'),false);
  assert.equal(e.state.wallet.cents,7500);
  assert.equal(await e.equip('midnight',1),false);
  assert.equal(await e.equip('transit',1),true);
  e.state.pocket.mounts[1].since=1;e.save();
  const restored=open(storage).OddEngine, sealed=restored.stock().total;
  assert.equal(await restored.gear.refill(),true);
  assert.equal(await restored.gear.refill(),false);
  assert.ok(restored.stock().total>sealed+1);
  assert.equal(restored.stock().total,restored.state.pocket.capacity);
  assert.equal(restored.state.pocket.mounts[0].id,'midnight');
  assert.equal(await restored.gear.unlock('third'),false);
});

test('reservation survives the following day and cannot be redeemed twice',async()=>{
  const game=open(),e=game.OddEngine,g=e.gear;let now=Date.UTC(2026,11,12,12);
  game.clock=()=>now;vm.runInContext('Date.now=clock',game);
  e.state.pocket.since=now;e.state.packsOpened=25;e.state.wallet.cents=100000;e.save();
  const a=g.pick(),starting=e.state.wallet.cents;
  assert.equal(await g.unlock('reserve'),true);
  assert.equal(await g.counter(a.pack.id,a.day,true),true);
  now+=86400000;e.state.pocket.since=now;e.save();
  const b=g.pick();
  assert.equal(await g.counter(b.pack.id,b.day,false),true);
  assert.equal(await g.counter(a.pack.id,a.day,false),true);
  assert.equal(await g.counter(a.pack.id,a.day,false),false);
  assert.equal(await g.counter(b.pack.id,b.day,false),false);
  assert.equal(e.state.wallet.cents,starting-500-a.price-b.price);
  assert.equal(g.held(e.state.pocket),null);
});

test('completed decks earn a durable foil wrapper once with the original subject odds',async()=>{
  const storage=new Map(),game=open(storage),e=game.OddEngine,g=e.gear;
  const deck=game.OddCatalogBrowser.collectingDecks().find(d=>g.qualifies(d));
  e.state.wallet.deckHonors[deck.rewardKey]={cents:e.deckPrize(deck),seen:true};e.save();
  const reward=g.booster(deck),pool=e.poolFor(reward.id);
  assert.equal(await g.claim(deck.rewardKey),true);assert.equal(await g.claim(deck.rewardKey),false);
  assert.equal(await e.buy(reward.id),false);
  for(const card of pool)assert.equal(e.pullChance(reward.id,card.id),e.pullChance(reward.collectorBase,card.id));
  const restored=open(storage).OddEngine;
  const pack=await restored.deal(reward.id);
  assert.equal(pack.cards.length,7);
  assert.equal(new Set(pack.cards.map(p=>p.id)).size,7);
  assert.equal(pack.cards.filter(c=>c.finish==='Holographic'&&c.serial.endsWith('zcollectorfoil')).length,1);
  assert.ok(restored.parseSave(JSON.stringify(restored.state)));
});

test('collector snapshots round trip through the shared cloud store without changing legacy saves',async()=>{
  const {translateSnapshot}=await import('../server/wikitcg.js');
  const e=open().OddEngine;
  const current={owner:'fixture',revision:21,snapshot:JSON.stringify(e.state)};
  const stored=translateSnapshot(current,true);
  assert.equal(JSON.parse(stored.snapshot).version,7);
  assert.equal(translateSnapshot(stored,false).snapshot,current.snapshot);
  const legacy={...current,snapshot:JSON.stringify({...e.state,version:7})};
  assert.equal(translateSnapshot(legacy,true),legacy);
  assert.equal(translateSnapshot(legacy,false),legacy);
  assert.ok(e.parseSave(legacy.snapshot));
});

test('two mounted timers auto-credit in due order, persist, and keep partial intervals',async()=>{
  const storage=new Map(),game=open(storage),e=game.OddEngine;
  const now=Date.UTC(2026,11,13,12);
  game.clock=()=>now;vm.runInContext('Date.now=clock',game);
  const ids=['midnight','transit'], b=e.state.pocket;
  const intervals=ids.map(id=>(game.ODD_PACKS.find(p=>p.id===id).seconds||60)*1000);
  b.capacity=25;
  Object.assign(b.workshop,{machines:['press','press'],trays:[[],[]],limits:[13,12]});
  b.mounts=ids.map((id,i)=>({id,since:now-intervals[i]*2-5000}));
  const before={...b.stock};e.save();
  assert.ok(await e.gear.refill());
  for(const id of ids)assert.equal(b.stock[id],before[id]+2);
  assert.ok(b.mounts.every(m=>m.since===now-5000));
  assert.equal(await e.gear.refill(),false);
  const restored=open(storage).OddEngine;
  assert.deepEqual({...restored.state.pocket.stock},{...b.stock});
});

test('third slot requires 50 distinct honors, 3000 opens and $1500 and retains old rights',async()=>{
  const game=open(),e=game.OddEngine,g=e.gear;
  e.state.packsOpened=2999;e.state.wallet.cents=165000;
  const keys=game.OddCatalogBrowser.collectingDecks().slice(0,50);
  for(const d of keys.slice(0,49))e.state.wallet.deckHonors[d.rewardKey]={cents:e.deckPrize(d),seen:true};
  e.save();assert.ok(await g.unlock('second'));assert.equal(await g.unlock('third'),false);
  const d=keys[49];
  e.state.wallet.deckHonors[d.rewardKey]={cents:e.deckPrize(d),seen:true};
  e.save();assert.equal(await g.unlock('third'),false);
  e.state.packsOpened=3000;e.save();assert.ok(await g.unlock('third'));
  assert.equal(e.state.wallet.cents,0);assert.equal(await g.unlock('third'),false);
  assert.equal(e.state.pocket.mounts.length,3);
});
test('all seven pack surprises survive save reload and retain source and serial',async()=>{
  const g=open(),e=g.OddEngine;
  const code=read('engine.js').replace('const ticket=Math.floor(Math.random()*100000);','const ticket=window.forcedEvent;');
  vm.runInContext(code,g);
  const engine=g.OddEngine;
  const names=['God Pack','Time Capsule','Misprint','Double Exposure','Golden Ticket','Factory Fresh','Lost Shipment'];
  for(const [i,name] of names.entries()){
    g.forcedEvent=i*100;
    engine.state.packsOpened=i+1;
    engine.state.pocket.stock={midnight:1};
    engine.save();
    const pack=await engine.deal('midnight');
    assert.ok(pack.event.startsWith(name),name);
    assert.equal(pack.cards.length,7);
    const restored=engine.parseSave(JSON.stringify(engine.state));
    for(const c of pack.cards){
      assert.ok(restored.collection[c.id].serials[c.finish].includes(c.serial));
      assert.equal(engine.origin(c.serial).pack,engine.gear.pack('midnight').title);
      if(i===0)assert.notEqual(c.finish,'Standard');
      if(i===5)assert.ok(c.condition<1000);
    }
    if(i===2)assert.ok(pack.cards[0].serial.endsWith('zmisprint'));
    if(i===3)assert.ok(pack.cards[0].serial.endsWith('zdouble'));
    if(i===4)assert.equal(restored.story.goldTickets,1);
    engine.dismissOpening();
  }
});

test('a purchased last binder card pays once and its ceremony survives reopening',()=>{
  const storage=new Map(),game=open(storage),engine=game.OddEngine;
  const deck=game.OddCatalogBrowser.collectingDecks().find(d=>d.binder&&d.cards.length>1);
  engine.setPinned(deck.id,true);
  for(const card of deck.cards.slice(0,-1))engine.grant(card.id);
  const snapshot=JSON.parse(JSON.stringify(engine.state));
  const holding=structuredClone(snapshot.collection[deck.cards[0].id]);
  holding.serials.Standard[0]='1234567890abcdef1234567890abcdef';
  snapshot.collection[deck.cards.at(-1).id]=holding;
  snapshot.wallet.cents=100-3;
  assert.ok(engine.applySnapshot(JSON.stringify(snapshot)));
  const expected=snapshot.wallet.cents+engine.deckPrize(deck);
  assert.equal(engine.state.wallet.cents,expected);
  const restored=open(storage).OddEngine,reward=restored.peekReward();
  assert.equal(reward.deck.rewardKey,deck.rewardKey);
  assert.ok(restored.dismissReward(reward.key));
  const reopened=open(storage).OddEngine;
  assert.equal(reopened.state.wallet.cents,expected);
  assert.equal(reopened.peekReward(),null);
});

test('Second printings keep the original checklists, pins, receipts and rewards independent',()=>{
  const g=open(),e=g.OddEngine,books=g.OddCatalogBrowser.collectingDecks();
  const first=books.find(d=>d.id==='after-dark'),second=books.find(d=>d.id==='after-dark-ii');
  const natural=books.find(d=>d.id==='natural-history-ii');
  const mammals=books.find(d=>d.id==='mammal-diversity-ii');
  assert.equal(books.filter(d=>d.second).length,7);
  assert.equal(first.cards.length,20);
  assert.equal(second.cards.filter(c=>natural.cards.includes(c)).length,4);
  assert.ok(!mammals.cards.some(c=>c.id==='luna'));
  for(const deck of books.filter(d=>d.second))for(const c of deck.cards)
    assert.ok(g.OddMerch.editions.some(p=>e.pullChance(p.id,c.id)>0),c.title);
  e.setPinned(first.id,true);e.setPinned(second.id,true);
  for(const c of first.cards)e.grant(c.id);
  assert.equal(e.state.wallet.deckHonors[first.rewardKey].cents,5000);
  assert.equal(e.state.wallet.deckHonors[second.rewardKey],undefined);
  const saved=e.parseSave(JSON.stringify(e.state));
  assert.deepEqual([...saved.pinnedSets],[first.id,second.id]);
  for(const c of second.cards)if(!g.WikiFiling.index(e.state).slot(second,c))e.grant(c.id);
  assert.equal(e.state.wallet.deckHonors[second.rewardKey].cents,5000);
  const cash=e.state.wallet.cents;
  assert.ok(e.applySnapshot(JSON.stringify(e.state)));
  assert.equal(e.state.wallet.cents,cash);
});

test('Pack progress uses real pockets, ignores duplicates and does not spoil later cards',()=>{
  const g=open(),e=g.OddEngine,progress=g.WikiPackProgress;
  const deck=g.OddCatalogBrowser.collectingDecks().find(d=>d.id==='after-dark');
  e.setPinned(deck.id,true);
  for(const c of deck.cards)e.grant(c.id);
  const pulls=deck.cards.map(c=>({id:c.id,isNew:true,serial:e.state.collection[c.id].serials.Standard[0]}));
  const {rows,hints}=progress.changes([...pulls,{id:'luna',isNew:false}],e);
  assert.equal(hints[5].find(x=>x.deck===deck).count,6);
  assert.equal(hints[5].find(x=>x.deck===deck).total,20);
  assert.equal(hints.at(-1).length,0);
  assert.equal(rows.find(x=>x.deck===deck).gain,20);
  assert.equal(rows.find(x=>x.deck===deck).missing.length,0);
  assert.equal(hints[0][0].deck,deck);
  assert.equal(progress.changes([{id:'luna',isNew:false}],e).rows.length,0);
  assert.equal(progress.changes([pulls[0],pulls[0]],e).rows.find(x=>x.deck===deck).gain,1);
  e.grant('luna');
  const extra=progress.changes([{id:'luna',isNew:false,serial:e.state.collection.luna.serials.Standard[1]}],e);
  assert.equal(extra.rows.length,1);
  assert.notEqual(extra.rows[0].deck,deck);
});

test('Rabbit Holes retain clues and earned spreads without consuming cards or paying cash',()=>{
  const storage=new Map(),g=open(storage),e=g.OddEngine;
  vm.runInContext(read('rabbit-holes.js'),g);
  const r=g.WikiTrails;
  assert.equal(r.trails.length,5);
  for(const t of r.trails) {
    const answer=t.order?.join('|')||t.code||t.answer;
    assert.equal(t.ids.length,t.clues.length);
    assert.equal(r.mark(t,'not-a-card'),false);
    assert.ok(!r.solve(t,answer));
    for(const id of t.ids){
      assert.ok(g.OddMerch.editions.some(p=>e.pullChance(p.id,id)>0),id);
      if(!e.owned(id))assert.ok(e.grant(id));
      assert.equal(r.mark(t,id),true);
      assert.equal(r.mark(t,id),true);
    }
    const prints=JSON.stringify(e.state.collection),cash=e.state.wallet.cents;
    assert.equal(r.solve(t,'wrong'),false);
    assert.equal(r.solve(t,answer),true);
    assert.equal(r.solve(t,answer),true);
    assert.equal(JSON.stringify(e.state.collection),prints);
    assert.equal(e.state.wallet.cents,cash);
  }
  const pages=open(storage).OddEngine.state.story.trails;
  assert.equal(Object.keys(pages).length,5);
  assert.ok(Object.values(pages).every(p=>p.solved));
});

test('portrait boosters, collector foils and all surprise events stay on their approved lists',async()=>{
  const g=open();
  const code=read('engine.js').replace('const ticket=Math.floor(Math.random()*100000);','const ticket=window.forcedEvent;');
  vm.runInContext(code,g);
  const engine=g.OddEngine, shelves=g.OddCatalogBrowser.collectingDecks();
  const art=new Set();
  for(const [title,...names] of [
  [
    "Women of Science",
    "Marie Curie",
    "Rosalind Franklin",
    "Ada Lovelace",
    "Lise Meitner",
    "Barbara McClintock",
    "Emmy Noether",
    "Dorothy Hodgkin",
    "Vera Rubin",
    "Rachel Carson",
    "Caroline Herschel",
    "Hypatia",
    "Margaret Mead",
    "Grace Hopper",
    "Marie Tharp",
    "Ada Yonath",
    "Chien-Shiung Wu",
    "Jocelyn Bell Burnell",
    "Tu Youyou",
    "Mary Anning",
    "Katherine Johnson",
    "Jane Goodall",
    "Henrietta Swan Leavitt"
  ],
  [
    "Women Who Changed the World",
    "Rosa Parks",
    "Harriet Tubman",
    "Sojourner Truth",
    "Eleanor Roosevelt",
    "Malala Yousafzai",
    "Wangari Maathai",
    "Florence Nightingale",
    "Emmeline Pankhurst",
    "Susan B. Anthony",
    "Mary Wollstonecraft",
    "Simone de Beauvoir",
    "Frida Kahlo",
    "Anne Frank",
    "Maya Angelou",
    "Helen Keller",
    "Mother Teresa",
    "Clara Barton",
    "Ida B. Wells",
    "Harriet Beecher Stowe",
    "Jane Addams",
    "Rigoberta Menchú",
    "Audre Lorde",
    "Greta Thunberg",
    "Toni Morrison"
  ],
  [
    "Queens & Empresses",
    "Cleopatra",
    "Hatshepsut",
    "Elizabeth I",
    "Queen Victoria",
    "Catherine the Great",
    "Wu Zetian",
    "Isabella I of Castile",
    "Maria Theresa",
    "Mary, Queen of Scots",
    "Elizabeth II",
    "Anne, Queen of Great Britain",
    "Mary I of England",
    "Eleanor of Aquitaine",
    "Empress Dowager Cixi",
    "Nefertiti",
    "Boudica",
    "Zenobia",
    "Liliʻuokalani",
    "Nzinga of Ndongo and Matamba",
    "Tamar of Georgia",
    "Empress Matilda"
  ],
  [
    "Women of Rock",
    "Sister Rosetta Tharpe",
    "Joan Jett",
    "Stevie Nicks",
    "Janis Joplin",
    "Tina Turner",
    "Patti Smith",
    "Debbie Harry",
    "Chrissie Hynde",
    "Ann Wilson",
    "Nancy Wilson (rock musician)",
    "Pat Benatar",
    "Suzi Quatro",
    "Kim Gordon",
    "PJ Harvey",
    "Shirley Manson",
    "Dolores O'Riordan",
    "Alanis Morissette",
    "Hayley Williams",
    "Courtney Love",
    "Kathleen Hanna",
    "Karen O",
    "St. Vincent (musician)",
    "Bonnie Raitt"
  ],
  [
    "Female Sporting Legends",
    "Serena Williams",
    "Venus Williams",
    "Simone Biles",
    "Billie Jean King",
    "Martina Navratilova",
    "Steffi Graf",
    "Mia Hamm",
    "Marta (footballer)",
    "Wilma Rudolph",
    "Allyson Felix",
    "Florence Griffith Joyner",
    "Jackie Joyner-Kersee",
    "Katie Ledecky",
    "Nadia Comăneci",
    "Lindsey Vonn",
    "Mikaela Shiffrin",
    "Naomi Osaka",
    "Lisa Leslie",
    "Diana Taurasi",
    "Sue Bird",
    "Babe Didrikson Zaharias",
    "Chris Evert",
    "Cathy Freeman",
    "Yuna Kim",
    "Megan Rapinoe"
  ],
  [
    "Women Behind the Camera",
    "Alice Guy-Blaché",
    "Lois Weber",
    "Agnès Varda",
    "Kathryn Bigelow",
    "Jane Campion",
    "Sofia Coppola",
    "Greta Gerwig",
    "Ava DuVernay",
    "Chloé Zhao",
    "Mira Nair",
    "Patty Jenkins",
    "Lina Wertmüller",
    "Julie Dash",
    "Lulu Wang (filmmaker)",
    "Céline Sciamma",
    "Sarah Polley",
    "Lynne Ramsay",
    "Claire Denis",
    "Thelma Schoonmaker",
    "Rachel Morrison",
    "Autumn Durald Arkapaw",
    "Ida Lupino"
  ],
  [
    "Unsung Inventors",
    "Mary Anderson (inventor)",
    "Josephine Cochrane",
    "Margaret E. Knight",
    "Stephanie Kwolek",
    "Hedy Lamarr",
    "Patricia Bath",
    "Marie Van Brittan Brown",
    "Mary Kenner",
    "Melitta Bentz",
    "Marion Donovan",
    "Bette Nesmith Graham",
    "Ruth Handler",
    "Caresse Crosby",
    "Sarah E. Goode",
    "Maria Beasley",
    "Gladys West",
    "Radia Perlman",
    "Lynn Conway",
    "Erna Schneider Hoover",
    "Valerie Thomas",
    "Beulah Louise Henry"
  ],
  [
    "Women Who Went First",
    "Amelia Earhart",
    "Valentina Tereshkova",
    "Sally Ride",
    "Mae Jemison",
    "Junko Tabei",
    "Jeannette Rankin",
    "Sandra Day O'Connor",
    "Shirley Chisholm",
    "Kamala Harris",
    "Vigdís Finnbogadóttir",
    "Sirimavo Bandaranaike",
    "Indira Gandhi",
    "Margaret Thatcher",
    "Ellen Johnson Sirleaf",
    "Elizabeth Blackwell",
    "Bessie Coleman",
    "Jacqueline Cochran",
    "Gertrude Ederle",
    "Hattie McDaniel",
    "Edith Wharton",
    "Selma Lagerlöf",
    "Gwendolyn Brooks",
    "Aretha Franklin",
    "Eileen Collins"
  ]
]){
    const pack=g.OddMerch.editions.find(p=>p.title===title);
    const deck=shelves.find(d=>d.title===title);
    assert.equal(deck.cards.length,names.length+2);
    assert.deepEqual(Array.from(engine.poolFor(pack.id),c=>c.article),names);
    assert.equal(g.WikiPortraitCovers.get(title),pack.art);
    assert.ok(read('sw.js').includes(pack.art));
    art.add(pack.art);
    for(let i=0;i<8;i++){
      const id=i===7?'ce-'+pack.id:pack.id;
      g.forcedEvent=i*100;
      engine.state.packsOpened++;
      const bag=engine.state.pocket;
      if(!bag.unlocked.includes(id))bag.unlocked.push(id);
      bag.stock={[id]:1};
      engine.save();
      const opened=await engine.deal(id);
      assert.equal(new Set(opened.cards.map(c=>c.id)).size,7);
      for(const c of opened.cards)assert.ok(names.includes(g.OddWorldAtlas.byId.get(c.id).article));
      assert.ok(engine.parseSave(JSON.stringify(engine.state)));
      engine.dismissOpening();
    }
  }
  assert.equal(art.size,8);
});

test('weekly release adds two valid pools without changing the old counter schedule',async()=>{
  const game=open(), E=game.OddEngine, merch=game.OddMerch;
  const newPacks=merch.editions.filter(p=>p.weeklyIssue);
  assert.equal(newPacks.length,2);
  for(const p of newPacks){
    assert.ok(p.fixedPool);
    const pool=E.poolFor(p.id);
    assert.ok(pool.length>7);
    assert.equal(new Set(pool.map(c=>c.id)).size,pool.length);
    assert.equal(pool.filter(c=>c.campaignFinish).length,0);
    assert.match(read(p.art),/<svg/);
    assert.ok(Math.abs(pool.reduce((n,c)=>n+E.pullChance(p.id,c.id),0)-7)<1e-7);
    const s=JSON.parse(JSON.stringify(E.state));
    s.pocket.unlocked.push(p.id);
    s.pocket.stock={[p.id]:1};
    assert.ok(E.applySnapshot(JSON.stringify(s)));
    const opened=await E.deal(p.id);
    assert.equal(new Set(opened.cards.map(c=>c.id)).size,7);
    assert.ok(opened.cards.every(c=>pool.some(v=>v.id===c.id)));
    assert.ok(E.parseSave(JSON.stringify(E.state)));
  }
  const old=merch.editions.filter(p=>p.atlas&&p.cost>0&&!p.weeklyIssue&&!p.folio).sort((a,b)=>a.id.localeCompare(b.id));
  for(const d of [20000,20001,20002,20815])assert.equal(E.gear.pick(d).pack.id,old[d%old.length].id);
});
test('the Foundry silhouette is a once-only, serial-stamped challenge reward',async()=>{
  const game=open(), E=game.OddEngine, P=game.WikiSpecialPrints;
  const guitar=game.ODD_CARDS.find(c=>c.article==='Guitar');
  const apple=game.ODD_CARDS.find(c=>c.article==='Apple');
  assert.ok(!P.pool(guitar).some(p=>p.key==='guitarcut'));
  assert.ok(!P.pool(game.ODD_CARDS.find(c=>c.id==='cube')).some(p=>p.key==='guitarcut'));
  assert.ok(P.pool(apple).some(p=>p.key==='applecut'));
  assert.equal(await E.claimFoundry('wrong'),false);
  const serial=await E.claimFoundry('E A D G B E');
  assert.match(serial,/^[0-9a-f]{20}zguitarcut$/);
  assert.equal(P.edition(serial).name,'Guitar Silhouette');
  assert.equal(E.state.collection[guitar.id]['Full Art'],1);
  assert.equal(await E.claimFoundry('EADGBE'),false);
  assert.ok(E.applySnapshot(JSON.stringify(E.state)));
  assert.equal(E.state.story.foundryGuitar,serial);
  assert.equal(await E.claimFoundry('EADGBE'),false);
});

test('Bounties use current pockets and the best retail odds, with no cuts to published rewards',()=>{
  const g=open(), e=g.OddEngine, decks=g.OddCatalogBrowser.collectingDecks();
  const odds=new Map();
  for(const pack of g.OddMerch.editions){
    for(const card of e.poolFor(pack.id)){
      const chance=e.pullChance(pack.id,card.id);
      odds.set(card.id,Math.max(odds.get(card.id)||0,chance));
    }
  }
  let raised=0;
  for(const deck of decks){
    const size=deck.originalSize;
    const previous=deck.prizeCents ?? (size<12?2500:size<36?5000:size<75?10000:20000);
    const amount=e.deckPrize(deck);
    if(deck.edition){
      assert.equal(amount,deck.prizeCents);
      assert.ok(amount>=75000 && amount<=1000000,deck.title);
    }else assert.ok(amount>=previous && amount<=20000,deck.title);
    if(amount>previous) raised++;
    const actual=deck.cards.map(c=>odds.get(c.id)).filter(p=>p>0 && p<.01).length;
    assert.equal(e.deckDifficulty(deck).underOne,actual,deck.title);
    if(actual>=3)assert.ok(amount>=10000,deck.title);
    if(actual>=10 && !deck.edition)assert.equal(amount,20000,deck.title);
  }
  assert.ok(raised>0);
  const named=title=>decks.find(d=>d.title===title);
  assert.equal(e.deckPrize(named('One More Turn')),5000);
  assert.equal(e.deckPrize(named('Natural History')),15000);
  assert.equal(e.deckPrize(named('Marsupials & Monotremes')),20000);
  assert.equal(e.deckPrize(named('Please Delete the Group Chat')),12500);
  assert.equal(e.deckPrize({cards:named('After Dark').cards,originalSize:6}),5000);
  assert.equal(e.deckPrize({cards:Array(20).fill({id:'unavailable'})}),5000);
});

test('Old bounties receive the difference once. Filling a gap brings back only the ceremony',()=>{
  const storage=new Map(),g=open(storage),e=g.OddEngine;
  const deck=g.OddCatalogBrowser.collectingDecks().find(d=>d.id==='natural-history');
  const key=deck.rewardKey;
  const snapshot=JSON.parse(JSON.stringify(e.state));
  snapshot.pinnedSets=[deck.id];
  snapshot.wallet.cents=789;
  snapshot.wallet.deckHonors={[key]:{cents:2500,seen:true,booster:true}};
  assert.ok(e.applySnapshot(JSON.stringify(snapshot)));
  assert.equal(e.state.wallet.cents,13289);
  assert.equal(e.state.wallet.deckHonors[key].booster,true);
  assert.equal(e.peekReward(),null);
  for(const c of deck.cards)assert.ok(e.grant(c.id));
  const ready=e.peekReward();
  assert.ok(ready.refilled);
  assert.equal(ready.cents,0);
  assert.equal(ready.deck.rewardKey,key);
  assert.equal(e.state.wallet.cents,13289);
  const again=open(storage).OddEngine;
  assert.equal(again.peekReward().key,ready.key);
  assert.equal(again.dismissReward(ready.key,r=>r.deck?.rewardKey!==key),false);
  assert.ok(again.dismissReward(ready.key,r=>r.deck?.rewardKey===key));
  assert.ok(again.save());
  assert.equal(again.peekReward(r=>r.deck?.rewardKey===key),null);
  assert.equal(again.state.wallet.cents,13289);
  assert.equal(again.state.wallet.deckHonors[key].booster,true);
});

test('A full-to-full swap cannot replay a ceremony, but an empty pocket can be filled again',()=>{
  const g=open(),e=g.OddEngine;
  const deck=g.OddCatalogBrowser.collectingDecks().find(d=>d.id==='after-dark');
  assert.ok(e.setPinned(deck.id,true));
  for(const c of deck.cards)e.grant(c.id);
  const reward=e.peekReward(),total=e.state.wallet.cents;
  assert.equal(reward.deck.rewardKey,deck.rewardKey);
  assert.ok(e.dismissReward(reward.key));
  const card=deck.cards[0];
  e.grant(card.id);
  const spare=e.state.collection[card.id].serials.Standard.at(-1);
  assert.ok(e.filePrint(spare,deck,card));
  assert.equal(e.peekReward(),null);
  assert.ok(e.filePrint(spare,null,null));
  assert.equal(e.peekReward(),null);
  assert.ok(e.filePrint(spare,deck,card));
  assert.equal(e.peekReward().refilled,true);
  assert.ok(e.dismissReward(e.peekReward().key));
  assert.ok(e.applySnapshot(JSON.stringify(e.state)));
  assert.equal(e.peekReward(),null);
  assert.equal(e.state.wallet.cents,total);
});

test('every edition binder has obtainable stamps, rejects a plain Full Art and pays exactly once',()=>{
  const game=open(), E=game.OddEngine, F=game.WikiFiling, press=game.WikiSpecialPrints;
  const books=game.OddCatalogBrowser.collectingDecks().filter(d=>d.edition);
  assert.equal(books.length,12);
  assert.equal(books.reduce((sum,d)=>sum+E.deckPrize(d),0),2450000);
  const base=JSON.stringify(E.state);
  for(const deck of books){
    const state=JSON.parse(base);
    state.pinnedSets=[deck.rewardKey];
    assert.equal(new Set(deck.cards.map(c=>c.id)).size,deck.cards.length);
    const last=deck.cards.at(-1);
    for(const [i,c] of deck.cards.entries()){
      const pool=press.pool(c);
      assert.ok(c.editionKeys.length&&c.editionKeys.every(k=>pool.some(p=>p.key===k)),c.article);
      assert.ok(game.OddMerch.editions.some(p=>E.editionChance(p.id,c)>0),c.article);
      const stamp=String(i+1).padStart(20,'0')+(c===last?'':'z'+c.editionKeys[0]);
      state.collection[c.id]={Standard:0,Holographic:0,Archive:0,Illustrator:0,'Full Art':1,
        prints:{'Full Art':[42]},serials:{'Full Art':[stamp]}};
    }
    const wrong=state.collection[last.id].serials['Full Art'][0];
    state.story.binderFiles={books:{[deck.rewardKey]:{[last.id]:wrong}},loose:[]};
    assert.ok(E.applySnapshot(JSON.stringify(state)),deck.title);
    assert.equal(F.index().count(deck),deck.cards.length-1,deck.title);
    assert.equal(E.filePrint(wrong,deck,last),false);
    assert.equal(E.state.wallet.deckHonors[deck.rewardKey],undefined);
    const before=E.state.wallet.cents;
    const right=wrong+'z'+last.editionKeys[0];
    state.collection[last.id].serials['Full Art'][0]=right;
    assert.ok(E.applySnapshot(JSON.stringify(state),{serial:right,key:deck.rewardKey,id:last.id}));
    assert.equal(F.index().count(deck),deck.cards.length);
    const isBook=r=>r.deck?.rewardKey===deck.rewardKey;
    const reward=E.peekReward(isBook);
    assert.equal(reward?.cents,deck.prizeCents,deck.title);
    assert.equal(E.state.wallet.cents-before,deck.prizeCents);
    assert.ok(E.dismissReward(reward.key,isBook));
    assert.ok(E.applySnapshot(JSON.stringify(E.state)));
    assert.equal(E.peekReward(isBook),null);
    assert.ok(E.filePrint(right,null,null));
    assert.equal(F.index().count(deck),deck.cards.length-1);
    assert.ok(E.filePrint(right,deck,last));
    assert.equal(F.index().count(deck),deck.cards.length);
    assert.equal(E.state.wallet.cents,before+deck.prizeCents);
    assert.equal(E.peekReward(isBook)?.cents,0);
  }
});

test('Cube targeting follows the newest unfilled pin, without changing subject or Full Art rates',()=>{
  const game=open(),E=game.OddEngine,press=game.WikiSpecialPrints;
  const books=game.OddCatalogBrowser.collectingDecks().filter(d=>d.edition);
  const cube=id=>books.find(d=>d.id===id).cards.find(c=>c.id==='cube');
  const wood=cube('wood'),ice=cube('ice'),animated=cube('animated');
  assert.equal(animated.editionKeys.length,20);
  const pack='desktreasures',raw=E.pullChance(pack,'cube'),chance=c=>E.editionChance(pack,c);
  const ordinary=chance(wood);
  assert.ok(ordinary>0&&ordinary<raw);
  assert.ok(E.setPinned('edition:wood',true));
  const focused=chance(wood);
  assert.ok(focused>20*ordinary&&focused<raw);
  assert.ok(E.setPinned('edition:ice',true));
  assert.equal(chance(ice),focused);
  assert.equal(chance(wood),ordinary/2);
  const serial='0123456789abcdef0123';
  vm.runInContext('Math.random=()=>0',game);
  assert.equal(press.stamp(serial,ice,'Full Art',undefined,ice.editionKeys),serial+'zice');
  assert.equal(press.stamp(serial,ice,'Standard',undefined,ice.editionKeys),serial);
  vm.runInContext('Math.random=()=>0.9',game);
  assert.equal(press.stamp(serial,ice,'Full Art',undefined,ice.editionKeys),serial);
  const save=JSON.parse(JSON.stringify(E.state));
  save.collection.cube={Standard:0,Holographic:0,Archive:0,Illustrator:0,'Full Art':1,
    prints:{'Full Art':[8]},serials:{'Full Art':[serial+'zice']}};
  assert.ok(E.applySnapshot(JSON.stringify(save)));
  assert.equal(chance(wood),focused);
  assert.equal(E.pullChance(pack,'cube'),raw);
});

test('A failed completion write never leaves a paid receipt or announces a reward',()=>{
  const storage=new Map(),g=open(storage),e=g.OddEngine;
  const deck=g.OddCatalogBrowser.collectingDecks().find(d=>d.id==='after-dark');
  assert.ok(e.setPinned(deck.id,true));
  for(const card of deck.cards.slice(0,-1))assert.ok(e.grant(card.id));
  const before=e.state.wallet.cents, last=deck.cards.at(-1);
  const original=g.localStorage.setItem;
  g.localStorage.setItem=()=>{throw Error('device storage full');};
  assert.equal(e.grant(last.id),false);
  assert.equal(e.state.wallet.cents,before);
  assert.equal(e.state.wallet.deckHonors[deck.rewardKey],undefined);
  assert.equal(e.peekReward(),null);
  g.localStorage.setItem=original;
  assert.ok(e.grant(last.id));
  const reward=e.peekReward(r=>r.deck?.rewardKey===deck.rewardKey);
  assert.equal(reward.cents,e.deckPrize(deck));
  assert.equal(reward.paidCents,e.deckPrize(deck));
  assert.equal(e.state.wallet.cents,before+reward.cents);
  const restored=open(storage).OddEngine;
  assert.equal(restored.state.wallet.cents,e.state.wallet.cents);
  assert.equal(restored.peekReward(r=>r.deck?.rewardKey===deck.rewardKey).cents,reward.cents);
});
test('An unseen archive seal with an already-paid binder displays the existing cash receipt',()=>{
  const g=open(),e=g.OddEngine;
  const deck=g.OddCatalogBrowser.collectingDecks().find(d=>d.id==='after-dark');
  assert.ok(e.setPinned(deck.id,true));
  for(const c of deck.cards)assert.ok(e.grant(c.id));
  const seal=e.state.rewards['mastery:'+deck.id];
  assert.ok(seal && !seal.seen);
  e.state.wallet.deckHonors[deck.rewardKey].seen=true;
  assert.ok(e.save());
  const total=e.state.wallet.cents;
  const reward=e.peekReward(r=>r.deck?.rewardKey===deck.rewardKey);
  assert.equal(reward.previouslyPaid,true);
  assert.equal(reward.cents,0);
  assert.equal(reward.paidCents,e.deckPrize(deck));
  assert.ok(e.dismissReward(reward.key));
  assert.equal(e.state.wallet.cents,total);
  assert.equal(e.peekReward(r=>r.deck?.rewardKey===deck.rewardKey),null);
});

test('Workshop migrates every former tier without losing packs, purchases or active clocks',async()=>{
  const game=open(),e=game.OddEngine;
  const old=JSON.parse(JSON.stringify(e.state));
  old.version=8;
  const b=old.pocket;
  delete b.workshop;
  b.mounts.push({id:'transit',since:100},null);
  b.purchased={midnight:2};
  for(const [i,size] of [10,15,25,50,100,250,500,1000].entries()){
    b.capacity=size;b.stock={midnight:size};
    const save=e.parseSave(JSON.stringify(old)),p=save.pocket;
    assert.equal(p.capacity,[5,8,10,15,18,20,22,25][i]);
    assert.equal(p.mounts.length,3);
    assert.equal(p.mounts[1].since,100);
    assert.equal(p.stock.midnight,size);
    assert.equal(p.purchased.midnight,2);
    assert.ok(e.parseSave(JSON.stringify(save)));
  }
  delete b.mounts;
  assert.equal(e.parseSave(JSON.stringify(old)).pocket.mounts.length,1);
  e.state.wallet.cents=500000;e.state.packsOpened=14999;e.save();
  while(await e.upgrade()){}
  assert.equal(e.state.pocket.capacity,22);
  e.state.packsOpened++;e.save();assert.ok(await e.upgrade());
  assert.equal(e.state.pocket.capacity,25);
  assert.equal(await e.upgrade(),false);
});

test('Paid boxes do not block free refills and never acquire the machine bonus',async()=>{
  const storage=new Map(),game=open(storage),e=game.OddEngine;
  e.state.wallet.cents=100000;e.state.packsOpened=500;e.save();
  assert.ok(await e.gear.build('foil',0));assert.equal(await e.gear.build('foil',0),false);
  assert.ok(await e.gear.install(0,'foil','midnight'));
  e.state.pocket.mounts[0].since=1;
  assert.ok(await e.gear.refill());
  assert.ok(e.stock().full);
  assert.ok(await e.buy('midnight',20));
  const restored=open(storage).OddEngine;
  assert.equal(restored.stock().paid,20);
  assert.equal(restored.stock().used,5);
  assert.equal(restored.stock().total,25);
  const draw=await restored.deal('midnight');
  assert.equal(draw.purchased,false);
  assert.equal(restored.state.pocket.workshop.trays[0].length,0);
  assert.equal(restored.stock().paid,20);
  assert.ok(await restored.gear.allocate([0]));
  assert.equal(await restored.gear.refill(),false);
  assert.equal(await restored.gear.allocate([6]),false);
  assert.ok(restored.parseSave(JSON.stringify(restored.state)));
});

test('Machine output, mastery, research targets and fuel respect tray limits',async()=>{
  const game=open(),e=game.OddEngine,g=e.gear;
  e.state.wallet.cents=1000000;e.state.packsOpened=5000;e.save();
  vm.runInContext(read('binder.js'),game);
  assert.ok(g.research('set:after-dark').length);
  for(const k of ['press','time','foil','travel','observatory','research','foundry']){
    if(k!=='press')assert.ok(await g.build(k,0),k);
    assert.ok(await g.install(0,k,'midnight','set:after-dark'));
    const b=e.state.pocket;
    b.stock={};b.workshop.trays=[[]];
    if(k==='foundry'){
      assert.equal(await g.refill(),false);
      e.campaignTransaction((s,credit)=>{for(let j=0;j<160;j++)credit('luna','Standard');return true;});
      const originalCount=e.state.collection.luna.Standard;
      const rows=g.candidates();assert.equal(rows.length,10);
      const ids=rows.map(r=>r.serial);
      e.state.story.printStars={[ids[0]]:true};e.save();
      assert.equal(await g.recycle(ids),false);
      const safe=g.candidates().map(r=>r.serial);
      assert.ok(!safe.includes(ids[0]));
      assert.ok(await g.recycle(safe));
      assert.equal(e.state.collection.luna.Standard,originalCount-10);
      assert.equal(await g.recycle(safe),false);
    }
    e.state.pocket.mounts[0].since=Date.now()-g.interval(e.state.pocket,0)-1;
    // Earlier random pulls may already have filled one of the target pockets.
    const matches=k==='research'?g.research('set:after-dark'):[];
    e.save();assert.ok(await g.refill(),k);
    const w=e.state.pocket.workshop;
    assert.equal(w.xp[k],1);
    assert.equal(w.trays[0].length,1);
    const item=w.trays[0][0];
    assert.equal(item.kind,k);assert.ok(g.pack(item.id));
    if(k==='research')assert.ok(matches.slice(0,4).some(p=>p.id===item.id));
    if(k==='foundry')assert.equal(w.fuel,0);
    assert.ok(e.parseSave(JSON.stringify(e.state)));
    const draw=await e.deal(item.id);
    assert.equal(draw.cards.length,7);
    if(k==='observatory')assert.ok(draw.cards.some(c=>c.finish!=='Standard'));
    if(k==='travel')assert.ok(w.stamps[item.id]);
    e.dismissOpening();
  }
});
