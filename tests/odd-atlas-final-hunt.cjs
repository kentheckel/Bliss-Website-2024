// Real binder rules and pack pools, in memory only. No account or network.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(__dirname+'/../games/odd-atlas/'+f,'utf8');
function game(){
  const disk=new Map();
  const g=vm.createContext({crypto,structuredClone,console,TextEncoder,TextDecoder,
    navigator:{},addEventListener(){},localStorage:{getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)}});
  g.window=g;
  for(const [,file] of read('index.html').matchAll(/data-game="([^"]+)"/g)){
    vm.runInContext(read(file),g,{filename:file});
    if(file==='engine.js')break;
  }
  vm.runInContext(read('final-hunt.js'),g);
  return g;
}
function add(state,id,serial,finish='Standard'){
  const row=state.collection[id]??={prints:{},serials:{}};
  (row.prints[finish]??=[]).push(120000);
  (row.serials[finish]??=[]).push(serial);
  row[finish]=row.serials[finish].length;
}
const serial=n=>String(n).padStart(20,'0');
test('Tracking the same subject across binders preserves saved placements and loose choices',()=>{
  const {OddCatalogBrowser,WikiFiling,OddEngine,WikiFinalHunt}=game();
  const decks=OddCatalogBrowser.collectingDecks(),a=decks.find(d=>d.id==='after-dark'),b=decks.find(d=>d.id==='natural-history');
  const state=OddEngine.state,id='luna',card=b.cards.find(c=>c.id===id);
  const books={},loose=[serial(99)];
  state.pinnedSets=[a.id,b.id];
  state.story.binderFiles={books,loose};
  let i=0;
  for(const deck of [a,b]){
    const slots=books[deck.rewardKey]={};
    for(const c of deck.cards){
      if(deck===b&&c===card)continue;
      slots[c.id]=serial(++i);add(state,c.id,slots[c.id]);
    }
  }
  add(state,id,loose[0]);
  const goal={key:b.rewardKey,id};
  state.story.finalHunt=goal;
  state.story.huntAlerts=[{...goal,cents:115}];
  const before=WikiFiling.index();
  assert(WikiFinalHunt.final(b,card,before));
  assert(!before.bySerial.has(loose[0]));
  const original=before.slot(a,card).serial;
  add(state,id,serial(100));
  const after=WikiFiling.index();
  assert.equal(after.slot(a,card).serial,original);
  assert.equal(after.slot(b,card).serial,serial(100));
  assert(!after.bySerial.has(loose[0]));
  WikiFiling.write(state,after);
  assert.equal(state.story.finalHunt,undefined);
  assert.equal(state.story.huntAlerts,undefined);
});
test('Tracked pocket wins the next unassigned copy, explicit checkout still wins over tracking',()=>{
  const {OddCatalogBrowser,OddEngine,WikiFiling}=game();
  const [a,b]=['after-dark','natural-history'].map(id=>OddCatalogBrowser.collectingDecks().find(d=>d.id===id));
  const s=OddEngine.state;
  s.pinnedSets=[a.id,b.id];
  const slots={};
  for(const [i,c] of b.cards.entries())if(c.id!=='luna'){
    slots[c.id]=serial(i+1);add(s,c.id,slots[c.id]);
  }
  s.story.binderFiles={books:{[b.rewardKey]:slots}};
  s.story.finalHunt={key:b.rewardKey,id:'luna'};
  const print=serial(100);
  add(s,'luna',print);
  assert.equal(WikiFiling.index().bySerial.get(print).deck,b);
  assert.equal(WikiFiling.index(s,{key:a.rewardKey,id:'luna',serial:print}).bySerial.get(print).deck,a);
});
test('Edition alerts require a matching live listing and never include my own listing',()=>{
  const {OddCatalogBrowser,OddEngine,WikiFinalHunt,WikiFiling}=game();
  const deck=OddCatalogBrowser.collectingDecks().find(d=>d.rewardKey==='edition:wood');
  const state=OddEngine.state,card=deck.cards[0];
  const goal={key:deck.rewardKey,id:card.id};
  const slots={};
  deck.cards.slice(1).forEach((c,i)=>{
    slots[c.id]=serial(i+10)+'z'+c.editionKeys[0];
    add(state,c.id,slots[c.id],'Full Art');
  });
  state.story.binderFiles={books:{[goal.key]:slots}};
  state.story.finalHunt=goal;
  state.story.huntAlerts=[{...goal,cents:190}];
  const base={subject:card.id,finish:'Full Art',serial:serial(1)+'z'+card.editionKeys[0],ask:190};
  const listings=[{...base,ask:1,mine:true},{...base,ask:10,finish:'Standard'},
    {...base,ask:13,expires_at:'2020-01-01'},{...base,ask:14,serial:serial(2)},{...base,ask:191}];
  assert.equal(WikiFinalHunt.alerts({listings}).length,0);
  listings.push(base);
  assert.equal(WikiFinalHunt.alerts({listings})[0].offer,base);
  add(state,card.id,serial(3),'Full Art');
  assert(WikiFinalHunt.final(deck,card,WikiFiling.index()));
  add(state,card.id,base.serial,'Full Art');
  const filing=WikiFiling.index();
  assert.equal(filing.slot(deck,card).serial,base.serial);
  WikiFiling.write(state,filing);
  assert.equal(WikiFinalHunt.alerts({listings}).length,0);
});
