import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import {applyPack, preparePack, rotation} from '../supabase/functions/wikitcg-live-exchange/sealed.js';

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

// Pin a real rotation for the wrapper under test, independent of the calendar today.
function servePack(game,id) {
  const epoch=Date.UTC(2027,0,1), day=86400000;
  let at=epoch, offer;
  for(let offset=0;offset<365&&!offer;offset++){
    at=epoch+offset*day;
    offer=rotation(at).find(row=>row.pack===id);
  }
  assert.ok(offer);
  game.WikiPackMarket={offer:pack=>pack===id?{...offer,left:offer.limit}:null};
  game.OddAccount={changed(){},trade:async(action,input)=>{
    assert.equal(action,'packRetail');
    const engine=game.OddEngine, save=JSON.parse(JSON.stringify(engine.state));
    save.pocket.since=at;
    const command=preparePack(save,action,input,at);
    save.wallet.cents-=command.total;
    applyPack(save,{pack:id,delta:input.qty,paid:input.qty,at});
    save.pocket.since=Date.now();
    assert.ok(engine.applySnapshot(JSON.stringify(save)));
  }};
}

test('shop rotation restricts new mounts while the existing mount continues to refill',async()=>{
  const game=open(),engine=game.OddEngine;
  servePack(game,'transit');
  assert.equal(engine.equip('detour'),false);
  assert.equal(await engine.buy('detour'),false);
  assert.equal(engine.equip('transit'),true);
  servePack(game,'midnight');
  assert.equal(engine.state.pocket.equipped,'transit');
  engine.state.pocket.since=Date.now()-600000;
  assert.ok(engine.stock().stock.transit>1);
  engine.equip('midnight');
  assert.equal(engine.equip('transit'),false);
});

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
  const starter=JSON.parse(JSON.stringify(E.state));
  for(const c of [...deck.cards,...related.cards])if(c.id!==shared)E.grant(c.id,'Standard');
  const before=E.state.wallet.cents;
  assert.equal(E.state.wallet.deckHonors[deck.rewardKey],undefined);
  assert.equal(E.state.wallet.deckHonors[related.rewardKey],undefined);
  const prior=new Set(Object.keys(E.state.wallet.deckHonors));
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
  for(const [size,cents] of [[6,2500],[11,2500],[12,5000],[35,5000],[36,10000],[74,10000],[75,20000]]){
    assert.equal(E.deckPrize({cards:Array(size)}),cents);
  }
  for(const deck of game.OACampaignCollection.rewardDecks)assert.equal(E.deckPrize(deck),10000);
  const deck=game.OddCatalogBrowser.collectingDecks().find(d=>d.binder && d.title==='After Dark');
  assert.match(E.deckRewardLabel(deck),/^Complete for \$25/);
  const saved=JSON.parse(JSON.stringify(E.state));
  saved.wallet.cents=50;
  saved.wallet.deckHonors={[deck.rewardKey]:{cents:100,seen:true}};
  assert.ok(E.applySnapshot(JSON.stringify(saved)));
  assert.equal(E.state.wallet.cents,2450);
  assert.ok(E.state.wallet.deckHonors[deck.rewardKey].seen);
  assert.match(E.deckRewardLabel(deck),/^Earned \$25/);
  assert.ok(E.applySnapshot(JSON.stringify(E.state)));
  assert.equal(E.state.wallet.cents,2450);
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
    servePack(game,'transit');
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

test('themed challenges grant exactly one sealed booster and wait for shelf space',()=>{
  const g=open(),e=g.OddEngine;
  for(const scope of ['daily','weekly','monthly']){
    const period=e.fieldwork(scope),goal=g.OddExchange.goalsFor(scope,period).find(x=>x.deck);
    const reward=e.challengePack(goal);
    assert.ok(reward);
    e.campaignTransaction(s=>{
      s.wallet[scope][goal.key]=g.OddWorldAtlas.decks.find(d=>d.title===goal.deck).cards.slice(0,goal.n).map(c=>c.id);
      s.pocket.stock={midnight:s.pocket.capacity};s.pocket.since=Date.now();return true;
    });
    assert.equal(e.collectGoal(goal.key,period.day,scope),false);
    e.campaignTransaction(s=>{s.pocket.stock.midnight--;return true});
    const initial=e.stock().stock[reward.id]||0;
    assert.ok(e.collectGoal(goal.key,period.day,scope));
    assert.equal(e.stock().stock[reward.id],initial+1);
    assert.equal(e.collectGoal(goal.key,period.day,scope),false);
  }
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

test('the Cube can mint every registered printing and keeps a seasonal print after December', () => {
  const game=open(), engine=game.OddEngine, prints=game.WikiSpecialPrints;
  const cube=game.ODD_CARDS.find(card=>card.id==='cube');
  const loom=game.ODD_CARDS.find(card=>card.id==='jacquard');
  const december=new Date(2026,11,8), january=new Date(2027,0,1);
  const options=prints.pool(cube,december);
  assert.ok(options.length>=40);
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

test('gallery specimens can be pulled, stamped and restored on their named subjects', () => {
  const game = open();
  const prints = game.WikiSpecialPrints;
  const decks = game.OddMerch.editions.flatMap(pack => game.OddEngine.poolFor(pack.id));
  const drawable = new Set(decks.map(card => card.id));
  const snapshot = JSON.parse(JSON.stringify(game.OddEngine.state));
  const serial = '0123456789abcdef0123';
  const specimens = [...prints.series.values()].flat();
  assert.equal(new Set(specimens.map(s => s.edition.key)).size, 24);
  for (const [index, {edition, subject}] of specimens.entries()) {
    const card = game.ODD_CARDS.find(c => c.id === subject || c.article === subject);
    assert.ok(drawable.has(card.id), subject);
    const choices = prints.pool(card);
    const position = choices.indexOf(edition);
    assert.ok(position >= 0, edition.name + ' is unavailable for ' + subject);
    const roll = (position + .5) / choices.length;
    vm.runInContext('Math.random=(()=>{const rolls=[0,' + roll + ']; return ()=>rolls.shift()})()', game);
    const stamped = prints.stamp(index.toString(16).padStart(20, '0'), card, 'Full Art');
    assert.equal(prints.edition(stamped), edition);
    snapshot.collection[card.id] = {Standard:0,Holographic:0,Illustrator:0,Archive:0,'Full Art':1,
      prints:{'Full Art':[42]}, serials:{'Full Art':[stamped]}};
    assert.equal(prints.stamp(serial, card, 'Standard'), serial);
  }
  const restored = game.OddEngine.parseSave(JSON.stringify(snapshot));
  assert.ok(restored);
  for (const [subject, copies] of Object.entries(snapshot.collection))
    assert.equal(restored.collection[subject].serials['Full Art'][0], copies.serials['Full Art'][0]);
  for (const title of ['Jade Goody', 'Hugo Weaving']) {
    const card = game.ODD_CARDS.find(c => c.article === title);
    assert.equal(prints.pool(card).filter(edition => edition.group).length, 0);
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
    servePack(game,pack.id);
    assert.ok(engine.equip(pack.id));
    const stock=engine.state.pocket;
    stock.since=Date.now()-pack.seconds*1000;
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
    assert.equal(engine.deckPrize(deck),deck.prizeCents);
    assert.ok(deck.cards.every(card=>retail.some(pool=>pool.has(card.id))));
    if(deck.wrappers.length>1)assert.ok(!retail.some(pool=>deck.cards.every(card=>pool.has(card.id))),deck.title);
  }
  const deck=decks.find(d=>d.title==='Light the Lamp');
  for(const card of deck.cards.slice(0,-1))assert.ok(engine.grant(card.id));
  assert.ok(!engine.state.wallet.deckHonors[deck.rewardKey]);
  const before=engine.state.wallet.cents;
  assert.ok(engine.grant(deck.cards.at(-1).id));
  assert.equal(engine.state.wallet.cents-before,deck.prizeCents);
  assert.equal(engine.state.wallet.deckHonors[deck.rewardKey].cents,deck.prizeCents);
  assert.equal(engine.peekReward().deck.rewardKey,deck.rewardKey);
  assert.ok(engine.dismissReward(engine.peekReward().key));
  engine.save();
  assert.equal(engine.parseSave(JSON.stringify(engine.state)).wallet.cents,before+deck.prizeCents);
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
    servePack(game,pack.id);
    assert.ok(engine.equip(pack.id));
    engine.state.pocket.since=Date.now()-pack.seconds*1000;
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
    assert.equal(engine.deckPrize(d),d.prizeCents);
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
