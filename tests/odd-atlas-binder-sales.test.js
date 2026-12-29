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

test('Unpinned, partially held and overlapping completed books are all named. Incomplete books do not block sales',()=>{
  const state=setup(named('After Dark'),named('Natural History'));
  const result=sales.plan([luna],{state});
  assert.equal(result.skipped,1);
  assert.deepEqual(names(result),['After Dark','Natural History']);
  assert.equal(sales.plan([luna],{state:setup()}).skipped,0);
  const legacy=setup();
  legacy.rewards['mastery:after-dark']={seen:true};
  assert.deepEqual(names(sales.plan([luna],{state:legacy})),['After Dark']);
  const full=setup();
  for(const c of named('After Dark').cards)full.collection[c.id]={Standard:1};
  assert.ok(names(sales.plan([luna],{state:full})).includes('After Dark'));
});

test('My Cards adds pinned Atlas decks and keeps completed ones after unpinning',()=>{
  const state=setup(), id='q762'; // Leonardo da Vinci has no original binder set.
  const deck=decks.find(d=>!d.binder && d.cards.some(c=>c.id===id));
  state.collection[id]={Standard:1};
  const shelf=()=>sales.coverage(state,{shelf:true}).get(id);
  assert.equal(shelf(),undefined);
  state.pinnedSets=[deck.rewardKey];
  const [pocket]=shelf();
  assert.equal(pocket.deck,deck);
  assert.equal(pocket.pinned,true);
  assert.equal(pocket.completed,false);
  assert.equal(pocket.count,1);
  assert.equal(sales.coverage(state).has(id),false);
  assert.equal(sales.plan([{subject:id,finish:'Standard'}],{state}).skipped,0);

  state.wallet.deckHonors[deck.rewardKey]={cents:e.deckPrize(deck),seen:true};
  assert.equal(shelf().length,1,'a pinned, completed deck has only one pocket here');
  state.pinnedSets=[];
  const [completed]=shelf();
  assert.equal(completed.pinned,false);
  assert.equal(completed.completed,true);
  assert.equal(sales.plan([{subject:id,finish:'Standard'}],{state}).skipped,1);
});

test('My Cards counts each original, Atlas and campaign pocket using its own eligible prints',()=>{
  const state=setup(), original=named('Desk Drawer'), atlas=named('The Midnight Collection');
  const story=g.OACampaignCollection.rewardDecks[0];
  state.pinnedSets=[original.id,atlas.rewardKey];
  state.collection.pennyblack={Standard:1};
  state.collection['oa-c03']={Archive:1}; // Story edition of Penny Black
  const shelf=sales.coverage(state,{shelf:true});
  const pocket=(id,deck)=>shelf.get(id).find(p=>p.deck===deck);
  assert.equal(pocket('luna',named('After Dark')).pinned,false);
  assert.equal(pocket('pennyblack',original).pinned,true);
  assert.equal(pocket('pennyblack',original).count,1);
  assert.equal(pocket('pennyblack',atlas).count,2);
  assert.equal(pocket('oa-c03',atlas).count,2);
  assert.equal(pocket('oa-c03',story).count,1);
  assert.equal(pocket('oa-c03',story).completed,false);
  assert.equal(sales.coverage(state).size,0,'incomplete binders stay outside sale protection');
});

test('All finishes count together. A bulk batch leaves the best print and respects the cap',()=>{
  const state=setup(named('After Dark'));
  state.collection.luna.Holographic=1;
  const worn={...holo,grade:888888,serial:'00000000000000000003'};
  state.collection.luna.Holographic++;
  assert.equal(sales.plan([luna],{state}).affected.size,0);
  const all=[holo,luna,worn], result=sales.plan(all,{state});
  assert.equal(result.skipped,1);
  assert.deepEqual(Array.from(result.allowed),[luna,worn]);
  assert.equal(sales.plan([luna,worn],{state}).skipped,0);
  state.story.binderSalePolicy='warn';
  assert.equal(sales.plan(all,{state,limit:2}).risk,null);
  assert.equal(sales.plan(all,{state}).allowed.length,3);
  assert.deepEqual(names(sales.plan(all,{state})),['After Dark']);
  state.story.binderSalePolicy='all';
  assert.equal(sales.plan(all,{state}).skipped,3);
});

test('Story alternatives count for atlas checklists and ordinary campaign seats stay protected',()=>{
  const alternate=g.ODD_CARDS.find(c=>c.canonicalId && c.id!==c.canonicalId &&
    decks.some(d=>!d.binder&&d.cards.some(a=>a.id===c.canonicalId)));
  const deck=decks.find(d=>!d.binder&&d.cards.some(c=>c.id===alternate.canonicalId));
  const state=setup(deck), ordinary={subject:alternate.canonicalId,finish:'Standard'};
  state.collection[ordinary.subject]={Standard:1};
  assert.equal(sales.plan([ordinary],{state}).skipped,1);
  state.collection[alternate.id]={Archive:1};
  assert.equal(sales.plan([ordinary],{state}).skipped,0);
  const story=g.OACampaignCollection.rewardDecks[0], companion=story.cards.find(c=>!c.campaignFinish);
  const campaign=setup(story);
  campaign.collection[companion.id]={Standard:1};
  assert.deepEqual(names(sales.plan([{subject:companion.id}],{state:campaign})),[story.title]);
});

test('Warn only requires acknowledgment of the same pockets after synchronization',()=>{
  const state=setup(named('After Dark')), input={copies:[luna]};
  const verify=(op,reviewed)=>sales.verify(op,input,reviewed,JSON.stringify(state));
  for(const action of ['list','batchList','auction','fillOffer','bounty','bulk'])assert.throws(()=>verify(action),/protection changed/);
  state.story.binderSalePolicy='warn';
  assert.throws(()=>verify('list'),/review/i);
  const {risk}=sales.plan([luna],{state});
  assert.ok(risk);
  verify('auction',{risk});
  verify('batchList',{risk});
  state.wallet.deckHonors[named('Natural History').rewardKey]={cents:20,seen:true};
  assert.throws(()=>verify('auction',{risk}),/review/i);
  state.story.binderSalePolicy='all';
  assert.throws(()=>verify('list',{risk}),/review/i);
  for(const action of ['buy','cancel','deliver','claim','showcase'])verify(action);
});

test('An escrowed copy is counted once for a bounty or auction relist',()=>{
  const state=setup(named('After Dark'));
  const verify=()=>sales.verify('relist',{lot:'test'},{lot:luna},JSON.stringify(state));
  verify();
  delete state.collection.luna;
  assert.throws(verify,/review/i);
  assert.throws(()=>sales.verify('bounty',{copies:[luna],listed:true},null,JSON.stringify(state)),/review/i);
  assert.deepEqual(names(sales.plan([luna],{state,listed:true})),['After Dark']);
});

test('The saved exclusion blocks guest buyback of duplicates even with a stale quote',()=>{
  const state=setup(named('After Dark')), c=state.collection.luna;
  c.Standard=2;
  c.prints.Standard.push(704);
  c.serials.Standard.push('00000000000000000004');
  assert.ok(e.applySnapshot(JSON.stringify(state)));
  const row=g.OddExchange.offers(g.ODD_CARDS,e.state.collection,'each').find(r=>r.id==='luna');
  const order=[{...row,quantity:1}];
  assert.ok(e.campaignTransaction(s=>{s.story.binderSalePolicy='all';return true;}));
  assert.equal(sales.policy(e.parseSave(JSON.stringify(e.state))),'all');
  assert.equal(e.sell('each',order),0);
  assert.equal(e.state.collection.luna.Standard,2);
  assert.ok(e.campaignTransaction(s=>{s.story.binderSalePolicy='last';return true;}));
  assert.ok(e.sell('each',order)>0);
  assert.equal(e.state.collection.luna.Standard,1);
});

test('A full 5,000-print batch only warns about copies in this submission',()=>{
  const state=setup(named('After Dark'));
  const copies=Array.from({length:5001},(_,i)=>({...luna,grade:5000-i,serial:String(i+1).padStart(20,'0')}));
  state.collection.luna.Standard=copies.length;
  const plan=sales.plan(copies,{state,limit:5000});
  assert.equal(plan.allowed.length,5000);
  assert.equal(plan.skipped,1);
  assert.ok(plan.allowed.every(c=>c.grade>0));
  sales.verify('batchList',{copies:plan.allowed},{risk:null},JSON.stringify(state));
  state.story.binderSalePolicy='warn';
  assert.equal(sales.plan(copies,{state,limit:5000}).risk,null);
  state.collection.luna.Standard=5000;
  assert.ok(sales.plan(copies.slice(0,5000),{state,limit:5000}).risk);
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
  for(const card of deck.cards) {
    s.collection[card.id]={Standard:1,Holographic:0,prints:{Standard:[49999]},serials:{Standard:['p'+String(card.number).padStart(19,'0')]}};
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
