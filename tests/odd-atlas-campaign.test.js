import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const game = new URL('../games/odd-atlas/',import.meta.url);
const read = file => readFileSync(new URL(file,game),'utf8');

function open() {
  const storage = new Map();
  const context = vm.createContext({
    crypto:globalThis.crypto, console, structuredClone, TextEncoder, TextDecoder,
    localStorage:{
      getItem:key=>storage.get(key)??null,
      setItem:(key,value)=>storage.set(key,value), removeItem:key=>storage.delete(key)
    },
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
  const deck=game.OddCatalogBrowser.collectingDecks().find(d=>d.binder && d.cards.length===6);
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

test('a purchased wrapper opens directly with an idle queue and cannot replace a live pack',async()=>{
  for(const queue of ['batch','openAll']){
    const game=open(), E=game.OddEngine;
    game.navigator={locks:{request:async(_key,action)=>action()}};
    const saved=JSON.parse(JSON.stringify(E.state));
    saved.wallet.cents=25000;saved.pocket.capacity=25;
    saved.pocket.stock={midnight:3,transit:0};
    if(queue==='batch')saved.pocket.batch={id:'midnight',left:2};
    else saved.pocket.openAll={midnight:3};
    assert.ok(E.applySnapshot(JSON.stringify(saved)));
    const quantity=queue==='batch'?1:20;
    assert.ok(await E.buy('transit',quantity));
    const balance=E.state.wallet.cents;
    assert.equal(E.deal('detour',1,true),null);
    assert.ok(E.state.pocket[queue]);
    const pack=E.deal('transit',1,true);
    assert.equal(pack.packType,'transit');
    assert.equal(pack.purchased,true);
    assert.equal(E.stock().stock.midnight,3);
    assert.equal(E.stock().stock.transit||0,quantity-1);
    assert.ok(!E.state.pocket[queue]);
    assert.equal(E.deal('midnight',1,true).ticket,pack.ticket);
    assert.equal(E.stock().stock.midnight,3);
    assert.equal(E.state.wallet.cents,balance);
    assert.ok(E.parseSave(JSON.stringify(E.state)));
  }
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

test('each Pocket Series booster matches its deck and deals seven different subjects',()=>{
  const g=open(),e=g.OddEngine,decks=g.OddWorldAtlas.decks.filter(d=>d.shelf==='Pocket Series');
  assert.equal(decks.length,20);
  for(const deck of decks){
    const ids=deck.cards.map(c=>c.id),pool=e.poolFor(deck.packId);
    assert.ok(ids.length>=25&&ids.length<=50);
    assert.equal(new Set(ids).size,ids.length);
    assert.deepEqual(pool.map(c=>c.id),ids);
    assert.equal(g.OddMerch.canonical(deck.packId).cost,75);
    e.campaignTransaction(s=>{s.pending=null;s.pocket.unlocked.push(deck.packId);s.pocket.stock={[deck.packId]:1};return true;});
    const pack=e.deal(deck.packId,1,true);
    assert.equal(new Set(pack.cards.map(c=>c.id)).size,7);
    assert.ok(pack.cards.every(c=>ids.includes(c.id)));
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
