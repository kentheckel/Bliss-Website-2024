// node --test tests/odd-atlas-binder-sales.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

function open(){
  const storage=new Map();
  const g=vm.createContext({
    crypto:globalThis.crypto,console,structuredClone,TextEncoder,TextDecoder,
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},
    navigator:{},addEventListener(){},document:{addEventListener(){},querySelector(){return null;}}
  });
  g.window=g;
  const read=file=>readFileSync(new URL('../games/odd-atlas/'+file,import.meta.url),'utf8');
  for(const [,file] of read('index.html').matchAll(/data-game="([^"]+)"/g)){
    vm.runInContext(read(file),g,{filename:file});
    if(file==='binder-sales.js')break;
  }
  return g;
}
const g=open(), e=g.OddEngine, sales=g.WikiBinderSales;
const cards=new Map(g.ODD_CARDS.map(card=>[card.id,card]));
const decks=g.OddCatalogBrowser.collectingDecks(), fresh=JSON.stringify(e.state);
const named=name=>decks.find(d=>d.title===name);
const luna={subject:'luna',finish:'Standard',grade:100,serial:'00000000000000000001'};
const holo={...luna,finish:'Holographic',grade:50,serial:'00000000000000000002'};
const names=plan=>Array.from(plan.affected,p=>p.deck.title).sort();
function setup(...books){
  const s=JSON.parse(fresh);
  for(const d of books)s.wallet.deckHonors[d.rewardKey]={cents:e.deckPrize(d),seen:true};
  s.collection.luna={Standard:1,Holographic:0,prints:{Standard:[100]},serials:{Standard:[luna.serial]}};
  return s;
}

const twin={...luna,serial:'00000000000000000003'};
function fixture(book=named('After Dark'),extras=[twin]){
  const state=setup(book),c=state.collection.luna;
  for(const {finish,grade,serial} of extras){
    c[finish]++;
    (c.prints[finish]??=[]).push(grade);
    (c.serials[finish]??=[]).push(serial);
  }
  state.story.binderFiles={books:{[book.rewardKey]:{luna:luna.serial}},loose:extras.map(c=>c.serial)};
  return state;
}

test('An assigned print is protected by one binder, even across overlapping checklists and old receipts',()=>{
  const state=setup(named('After Dark'),named('Natural History'));
  const result=sales.plan([luna],{state});
  assert.equal(result.skipped,1);
  assert.equal(result.assigned,1);
  assert.deepEqual(names(result),['After Dark']);
  assert.equal(sales.plan([luna],{state:setup()}).skipped,1,'incomplete slots also lock their print');
  const legacy=setup();
  legacy.rewards['mastery:after-dark']={seen:true};
  assert.deepEqual(names(sales.plan([luna],{state:legacy})),['After Dark']);
  const loose=fixture(named('After Dark'),[twin,holo]);
  for(const mode of ['last','warn','all']){
    loose.story.binderSalePolicy=mode;
    const sale=sales.plan([luna,twin,holo],{state:loose});
    assert.equal(sale.assigned,1);
    assert.deepEqual(Array.from(sale.allowed),mode==='all'?[]:[twin,holo]);
  }
});

test('A pinned Atlas slot locks exactly the serial in its pocket and keeps it when unpinned',()=>{
  const state=setup(),subject='q762';
  const deck=decks.find(d=>!d.binder&&d.cards.some(c=>c.id===subject));
  const copy={...twin,subject};
  state.collection[subject]={Standard:1,Holographic:0,prints:{Standard:[copy.grade]},serials:{Standard:[copy.serial]}};
  assert.equal(sales.plan([copy],{state}).skipped,0);
  state.pinnedSets=[deck.rewardKey];
  assert.deepEqual(names(sales.plan([copy],{state})),[deck.title]);
  g.WikiFiling.write(state,g.WikiFiling.index(state));
  state.pinnedSets=[];
  assert.equal(sales.plan([copy],{state}).assigned,1);
});

test('Story alternatives can protect one Atlas or campaign pocket without locking a loose original',()=>{
  const state=setup(),story=g.OACampaignCollection.rewardDecks[0],atlas=named('The Midnight Collection');
  const ordinary={...twin,subject:'pennyblack'};
  const archive={...holo,subject:'oa-c03',finish:'Archive'};
  state.collection.pennyblack={Standard:1,prints:{Standard:[100]},serials:{Standard:[twin.serial]}};
  state.collection['oa-c03']={Archive:1,prints:{Archive:[50]},serials:{Archive:[holo.serial]}};
  state.story.binderFiles={books:{[atlas.rewardKey]:{pennyblack:archive.serial}},loose:[ordinary.serial]};
  assert.deepEqual(names(sales.plan([archive],{state})),[atlas.title]);
  assert.equal(sales.plan([ordinary],{state}).skipped,0);
  state.story.binderFiles.books={[story.rewardKey]:{'oa-c03':archive.serial}};
  assert.deepEqual(names(sales.plan([archive],{state})),[story.title]);
});

test('A swap between identical copies invalidates all stale sale submissions',()=>{
  const state=fixture(),input={copies:[twin]};
  const verify=action=>sales.verify(action,input,{},JSON.stringify(state));
  const routes=['list','auction','batchList','bulk','fillOffer','bounty'];
  for(const action of routes)verify(action);
  const book=named('After Dark');
  assert.ok(g.WikiFiling.change(state,twin.serial,book,book.cards.find(c=>c.id==='luna')));
  for(const action of routes)assert.throws(()=>verify(action),/protected/);
  for(const action of ['buy','cancel','deliver','claim','showcase'])verify(action);
  input.copies=[luna];
  for(const action of routes)verify(action);
  delete state.collection.luna;
  assert.throws(()=>verify('auction'),/changed/);
});

test('Already escrowed prints are distinct from the copy still in a binder',()=>{
  const state=fixture(named('After Dark'),[]);
  const relist=lot=>sales.verify('relist',{lot:'test'},{lot},JSON.stringify(state));
  relist(twin);
  sales.verify('bounty',{copies:[twin],listed:true},null,JSON.stringify(state));
  assert.throws(()=>relist(luna),/protected/);
  state.story.binderSalePolicy='all';
  assert.throws(()=>relist(twin),/protected/);
});

test('Buyback retains the exact filed copy even after a swap between equal-grade prints',()=>{
  const book=named('After Dark'),card=book.cards.find(c=>c.id==='luna');
  const state=fixture(book);
  assert.ok(e.applySnapshot(JSON.stringify(state)));
  const order=()=>[{...g.OddExchange.offers(g.ODD_CARDS,e.state.collection,'each').find(r=>r.id==='luna'),quantity:1}];
  const quote=order();
  assert.equal(quote[0].copies[0].serial,twin.serial);
  assert.ok(e.campaignTransaction(s=>{s.story.binderSalePolicy='all';return true;}));
  assert.equal(sales.policy(e.parseSave(JSON.stringify(e.state))),'all');
  assert.equal(e.sell('each',quote),0);
  assert.ok(e.campaignTransaction(s=>{s.story.binderSalePolicy='last';return true;}));
  assert.ok(e.filePrint(twin.serial,book,card));
  assert.equal(e.sell('each',quote),0,'stale buyback should not silently substitute a different serial');
  assert.equal(e.state.collection.luna.Standard,2);
  assert.ok(e.sell('each',order())>0);
  assert.deepEqual(Array.from(e.state.collection.luna.serials.Standard),[twin.serial]);
  assert.equal(g.WikiFiling.index(e.state).slot(book,card).serial,twin.serial);
});

test('Bulk listings keep the lowest float per finish and treatment, including purchased prints',()=>{
  const foil={...holo,serial:'00000000000000000004zcollectorfoil',grade:80};
  const best={...foil,serial:'00000000000000000005zcollectorfoil',grade:30};
  const purchased={...foil,serial:'00000000000000000006zcollectorfoil',grade:90};
  const state=fixture(named('After Dark'),[twin,holo,foil,best,purchased]);
  state.collection.luna.purchased={Holographic:1};
  const extras=sales.listingPlan(cards,'extras',state);
  assert.deepEqual(structuredClone(extras.allowed),[foil,purchased,twin]);
  assert.ok(extras.redeemable.has(foil.serial));
  assert.ok(!extras.redeemable.has(purchased.serial));
  assert.equal(extras.truncated,false);
  const all=sales.listingPlan(cards,'all',state);
  assert.equal(all.assigned,1);
  assert.deepEqual(structuredClone(all.allowed),[holo,foil,best,purchased,twin]);
  const input={copies:extras.allowed.map(({subject,finish,serial})=>({subject,finish,serial,ask:150}))};
  sales.verify('batchList',input,{scope:'extras'},JSON.stringify(state));

  // Sync removed the retained foil. A plain holographic print still exists
  // but cannot replace the best foil in an extras-only listing.
  const synced=fixture(named('After Dark'),[twin,holo,foil,purchased]);
  synced.collection.luna.purchased={Holographic:1};
  const raw=JSON.stringify(synced);
  assert.throws(()=>sales.verify('batchList',input,{scope:'extras'},raw),/collection changed/);
  sales.verify('batchList',input,{scope:'all'},raw);
  sales.verify('batchList',{copies:[purchased,twin]},{scope:'extras'},raw);
});

test('Tied grades keep the filed or starred copy, then completed-binder protection applies to loose spares',()=>{
  const other={...holo,serial:'00000000000000000004'};
  const state=fixture(named('After Dark'),[twin,holo,other]);
  state.story.printStars={[holo.serial]:true};
  const extras=sales.listingPlan(cards,'extras',state);
  assert.deepEqual(structuredClone(extras.allowed),[other,twin]);
  assert.ok(extras.redeemable.has(other.serial));
  assert.ok(!extras.redeemable.has(holo.serial));
  assert.deepEqual(structuredClone(sales.listingPlan(cards,'all',state).allowed),[other,twin]);
  state.story.excludePrintStars=false;
  assert.deepEqual(structuredClone(sales.listingPlan(cards,'all',state).allowed),[holo,other,twin]);
  state.story.binderSalePolicy='all';
  const protectedPlan=sales.listingPlan(cards,'all',state);
  assert.equal(protectedPlan.allowed.length,0);
  assert.equal(protectedPlan.redeemable.size,0);
  assert.equal(protectedPlan.skipped,4);
  assert.deepEqual([...new Set(names(protectedPlan))],['After Dark']);
});

test('Bulk listing skips filed serials before applying the 5,000-print limit',()=>{
  const extras=Array.from({length:5001},(_,i)=>({...luna,grade:i,serial:String(i+2).padStart(20,'0')}));
  const state=fixture(named('After Dark'),extras);
  const plan=sales.listingPlan(cards,'all',state);
  assert.equal(plan.allowed.length,5000);
  assert.equal(plan.truncated,true);
  assert.equal(plan.skipped,1);
  assert.ok(plan.allowed.every(c=>c.serial!==luna.serial));
  sales.verify('batchList',{copies:plan.allowed},null,JSON.stringify(state));
  assert.throws(()=>sales.verify('batchList',{copies:[...plan.allowed.slice(1),luna]},null,JSON.stringify(state)),/protected/);
  state.story.printStars={[extras[0].serial]:true};
  const exact=sales.listingPlan(cards,'all',state);
  assert.equal(exact.allowed.length,5000);
  assert.equal(exact.truncated,false);
  assert.equal(exact.allowed.at(-1).serial,extras.at(-1).serial);
});

test('Mastery uses individual prints, excludes traded origins and keeps claimed covers',async()=>{
  e.applySnapshot(fresh);
  vm.runInContext(readFileSync(new URL('../games/odd-atlas/mastery.js',import.meta.url),'utf8'),g);
  const M=g.WikiMastery, deck=named('After Dark · II');
  assert.equal(M.score(deck).length,5);
  g.navigator.locks={request:async (name,fn)=>fn()};
  const pulled=await e.deal(Object.keys(e.stock().stock).find(id=>e.stock().stock[id]>0));
  assert.ok(pulled.cards.every(c=>e.state.story.myPackPrints.includes(c.serial)));
  e.dismissOpening();
  const s=JSON.parse(fresh);
  s.pinnedSets=[deck.id];
  let serial=0;
  for(const card of deck.cards) {
    s.collection[card.id]={Standard:1,Holographic:0,prints:{Standard:[49999]},serials:{Standard:['p'+String(++serial).padStart(19,'0')]}};
  }
  assert.equal(M.score(deck,s).find(r=>r.key==='first').missing.length,deck.cards.length);
  assert.equal(M.score(deck,s).find(r=>r.key==='pristine').missing.length,0);
  s.collection.luna.prints.Standard[0]=50000;
  assert.equal(M.score(deck,s).find(r=>r.key==='pristine').missing.length,1);
  s.collection.luna.prints.Standard[0]=1;
  assert.ok(e.applySnapshot(JSON.stringify(s)));
  const cash=e.state.wallet.cents;
  assert.equal(M.claim(deck,'first'),false);
  assert.equal(M.claim(deck,'pristine'),true);
  assert.equal(M.claim(deck,'pristine'),false);
  assert.equal(e.state.wallet.cents,cash);
  delete e.state.collection.luna;
  assert.ok(e.applySnapshot(JSON.stringify(e.state)));
  assert.ok(M.ownedAwards(deck).includes('pristine'));
  const scores=M.score(deck);
  assert.ok(scores.find(x=>x.key==='art').total<deck.cards.length);
  assert.ok(scores.find(x=>x.key==='master').missing.some(m=>m.label==='Amber'));
  assert.equal(scores.find(x=>x.key==='mono').missing.length>0,true);
});

test('Neil Armstrong needs two physical copies for Astronomy and Top 25, including after a reload',()=>{
  assert.ok(e.applySnapshot(fresh));
  const id='q1615', plan=()=>g.WikiFiling.index(e.state);
  const [a,b]=plan().targets(id).filter(t=>t.deck.binder);
  const at=t=>plan().slot(t.deck,t.card);
  assert.equal(a.card.title,'Neil Armstrong');
  assert.ok(e.grant(id));
  const first=at(a);
  assert.ok(first);
  assert.equal(at(b),undefined);
  assert.ok(e.grant(id));
  const second=at(b);
  assert.notEqual(second.serial,first.serial);
  assert.ok(e.filePrint(first.serial,b.deck,b.card,{from:first,to:second}));
  assert.ok(e.applySnapshot(JSON.stringify(e.state)));
  assert.equal(at(a).serial,second.serial);
  assert.equal(at(b).serial,first.serial);
  assert.equal(e.filePrint(first.serial,null,null,{from:first,to:null}),false,'stale dialog');
  assert.equal(e.filePrint(first.serial,a.deck,a.deck.cards.find(c=>c.id!==id)),false);
  assert.ok(e.filePrint(first.serial,null,null));
  assert.ok(e.applySnapshot(JSON.stringify(e.state)));
  assert.equal(at(b),undefined);
  assert.equal(at(a).serial,second.serial);
  assert.ok(plan().loose.has(first.serial));
  assert.ok(e.grant(id));
  assert.ok(at(b));
  assert.notEqual(at(b).serial,first.serial);
  assert.ok(plan().loose.has(first.serial));
});

for(const side of ['source','destination']){
  test('A synced '+side+' change invalidates a move even when both reviewed pockets are unchanged',()=>{
    const a=named('After Dark'),b=named('Natural History'),card=b.cards.find(c=>c.id==='luna');
    const state=setup();
    state.pinnedSets=[a.id,b.id];
    const missing=a.cards.find(c=>c.id!=='luna');
    for(const {id} of a.cards){
      if(id!=='luna'&&id!==missing.id)state.collection[id]={Standard:1,Holographic:0};
    }
    assert.ok(e.applySnapshot(JSON.stringify(state)));
    const review=()=>{
      const plan=g.WikiFiling.index(e.state);
      return {from:plan.bySerial.get(luna.serial),to:plan.slot(b,card),fromCount:plan.count(a),toCount:plan.count(b)};
    };
    const before=review();
    assert.equal(before.fromCount,a.cards.length-1);
    assert.equal(before.toCount,0);

    const synced=JSON.parse(JSON.stringify(e.state));
    const added=side==='source'?missing:b.cards.find(c=>c.id!=='luna');
    synced.collection[added.id]={Standard:1,Holographic:0};
    assert.ok(e.applySnapshot(JSON.stringify(synced)));
    const current=review();
    assert.equal(current.from.deck.rewardKey,before.from.deck.rewardKey);
    assert.equal(current.from.card.id,before.from.card.id);
    assert.equal(current.to,before.to);
    assert.equal(current.fromCount,before.fromCount+Number(side==='source'));
    assert.equal(current.toCount,before.toCount+Number(side==='destination'));
    assert.equal(e.filePrint(luna.serial,b,card,before),false);
    assert.deepEqual(review(),current);
    assert.ok(e.filePrint(luna.serial,b,card,current),'a fresh review allows the intentional move');
    assert.equal(review().to.serial,luna.serial);
  });
}

test('Old duplicate notebook selections import once and preserve prior rewards even with an empty pocket',()=>{
  const a=named('After Dark'),b=named('Natural History');
  const state=setup(a,b);
  delete state.story.binderFiles;
  state.story.sleeves={[b.rewardKey]:{luna:luna.serial},[a.rewardKey]:{luna:luna.serial}};
  assert.ok(e.applySnapshot(JSON.stringify(state)));
  const current=()=>g.WikiFiling.index(e.state);
  assert.equal(current().count(a)+current().count(b),1);
  assert.equal(current().bySerial.get(luna.serial).deck.rewardKey,b.rewardKey);
  const cash=e.state.wallet.cents;
  assert.ok(e.filePrint(luna.serial,a,a.cards.find(c=>c.id==='luna')));
  assert.ok(e.applySnapshot(JSON.stringify(e.state)));
  assert.equal(current().count(b),0);
  assert.equal(current().count(a),1);
  for(const deck of [a,b])assert.equal(e.state.wallet.deckHonors[deck.rewardKey].cents,e.deckPrize(deck));
  assert.equal(e.state.wallet.cents,cash);
});

test('A failed swap leaves both previous locations intact',()=>{
  const book=named('After Dark'),state=fixture(book);
  assert.ok(e.applySnapshot(JSON.stringify(state)));
  const set=g.localStorage.setItem;
  try{
    g.localStorage.setItem=()=>{throw Error('storage disabled');};
    assert.equal(e.filePrint(twin.serial,book,book.cards.find(c=>c.id==='luna')),false);
  }finally{g.localStorage.setItem=set;}
  const plan=g.WikiFiling.index(e.state);
  assert.equal(plan.bySerial.get(luna.serial).deck.rewardKey,book.rewardKey);
  assert.ok(plan.loose.has(twin.serial));
});

test('Exchange checks the saved binder even for a client that sends a protected print directly',async()=>{
  const {stripTypeScriptTypes}=await import('node:module');
  const source=readFileSync(new URL('../supabase/functions/wikitcg-live-exchange/index.ts',import.meta.url),'utf8');
  const code=source.slice(source.indexOf('function reject('),source.indexOf('function apply('));
  const validate=vm.runInNewContext(stripTypeScriptTypes(code)+'\nvalidate',{
    base:new Map([['luna',1]]),factors:{Standard:1},isPackAction:()=>false
  });
  const state=fixture();
  const listed={...luna,ask:10},spare={...twin,ask:10};
  for(const action of ['list','auction','bulk']){
    assert.throws(()=>validate(state,action,{ask:10,copies:[listed]}),/remove this print/);
  }
  const batch=validate(state,'batchList',{copies:[listed,spare]});
  assert.deepEqual(Array.from(batch.copies,c=>c.serial),[twin.serial]);
  assert.equal(validate(state,'list',{ask:10,copies:[spare]}).copies[0].serial,twin.serial);
  delete state.story.binderFiles;
  assert.equal(validate(state,'list',{ask:10,copies:[listed]}).copies[0].serial,luna.serial);
});

test('Discover projects one available print per pocket and respects deliberate removals',()=>{
  const state=setup();
  const id='q762',deck=decks.find(d=>!d.binder&&d.cards.some(c=>c.id===id));
  const prints=[luna.serial,twin.serial];
  delete state.collection.luna;
  state.collection[id]={Standard:2,Holographic:0,prints:{Standard:[1,2]},serials:{Standard:prints}};
  state.story.binderFiles={books:{},loose:[...prints]};
  assert.equal(g.WikiFiling.index(state).readyOnPin(deck),0);
  state.story.binderFiles.loose=[];
  const before=JSON.stringify(state);
  const filing=g.WikiFiling.index(state),ready=filing.readyOnPin(deck);
  assert.equal(ready,1);
  assert.equal(JSON.stringify(state),before);
  state.pinnedSets=[deck.rewardKey];
  const pinned=g.WikiFiling.index(state);
  assert.equal(pinned.count(deck),filing.count(deck)+ready);
  assert.equal(pinned.readyOnPin(deck),0);
});

test('A favorite added after review stops a stale sale before submission',()=>{
  const state=fixture(),input={copies:[twin]};
  state.story.printStars={[twin.serial]:true};
  for(const action of ['list','auction','batchList','bulk','fillOffer','bounty']){
    assert.throws(()=>sales.verify(action,input,null,JSON.stringify(state)),/favorite is protected/);
  }
  state.story.excludePrintStars=false;
  sales.verify('list',input,null,JSON.stringify(state));
});
