import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const root = new URL('../games/odd-atlas/', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const day = 86400000;

function game() {
  let now = Date.UTC(2024, 0, 1, 12); // Monday, first day of the month
  const storage = new Map();
  const context = vm.createContext({
    crypto, console, structuredClone, TextEncoder, TextDecoder, addEventListener() {},
    Date: class extends Date { static now() { return now; } },
    navigator: {locks: {request: async (_, fn) => fn()}},
    localStorage: {getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v)}
  });
  context.window = context;
  for (const [,file] of read('index.html').matchAll(/data-game="([^"]+)"/g)) {
    vm.runInContext(read(file), context, {filename:file});
    if (file === 'engine.js') break;
  }
  const {OddEngine:e, OddExchange:x} = context;
  const goal = (scope,key) => x.goalsFor(scope,e.fieldwork(scope)).find(g => g.key === key);
  const count = (scope,key) => x.progress(e.fieldwork(scope),goal(scope,key));
  const visit = (path,details) => x.onArchive(e.state.wallet,{path,...details});
  const advance = days => { now += days*day; e.fieldwork(); };
  return {e,x,goal,count,visit,advance,sorting:context.WikiSortingRoom,storage:context.localStorage,catalog:context.OddCatalogBrowser};
}

test('boards rotate by period and every card hunt has distinct, accessible articles', () => {
  const {e,x,advance,catalog} = game();
  const binders = catalog.collectingDecks();
  const previous = new Map(), themes = new Set();
  for (let i=0; i<370; i++, advance(1)) {
    for (const scope of x.cadences) {
      const period = e.fieldwork(scope), goals = x.goalsFor(scope,period);
      const board = JSON.stringify(goals), last = previous.get(scope);
      if (last) assert.equal(last.board === board, last.start === period.day);
      previous.set(scope,{start:period.day,board});
      assert.equal(new Set(goals.map(g => g.key)).size, goals.length);
      const hunt = goals.find(g => g.deck);
      assert.equal(new Set(hunt.steps.map(s => s.id)).size, hunt.n);
      const deck = binders.find(d => d.title === hunt.deck);
      assert.ok(hunt.steps.every(s => deck.cards.some(c=>c.atlas && c.id===s.id && c.article===s.label)));
      assert.ok(e.challengePack(hunt));
      themes.add(hunt.deck);
    }
  }
  assert.equal(themes.size,30);
});

test('routine filing and unrelated inspections do not advance the board, while Gazette packs still count', () => {
  const {e,x,goal,count,advance} = game();
  const wallet = e.state.wallet;
  for (let i=0; i<50; i++) {
    x.onFile(wallet,'midnight',[{id:'luna',set:'sky',rarity:'Rare'}]);
    x.onInspect(wallet,'luna');
  }
  assert.equal(wallet.daily.packs,50);
  for (const scope of x.cadences) {
    assert.ok(x.goalsFor(scope,wallet[scope]).every(g => !x.progress(wallet[scope],g)));
  }
  for (const scope of x.cadences) {
    // A single inspection can also match the next card on another board.
    advance(32);
    const hunt = goal(scope,'readingList');
    e.inspected(hunt.steps.at(-1).id);
    assert.equal(count(scope,hunt.key),0);
    for (const step of hunt.steps) {
      e.inspected(step.id);
      e.inspected(step.id);
    }
    assert.equal(count(scope,hunt.key),hunt.n);
  }
});

test('case files count in sequence, and a remix needs the extra action even on a replay', () => {
  const {goal,count,visit,advance} = game();
  for (const [scope,key] of [['weekly','caseChain'],['daily','doubleBill']]) {
    if (scope === 'daily') advance(1);
    const {steps} = goal(scope,key);
    visit(steps.at(-1).path);
    assert.equal(count(scope,key),0);
    steps.forEach(({path},i) => {
      visit(path);
      visit(path);
      assert.equal(count(scope,key),i+1);
    });
  }
  for (let i=0; i<6 && goal('daily','remix').steps[0].path !== '1'; i++) advance(1);
  visit('1',{swaps:7,light:70});
  assert.equal(count('daily','remix'),0);
  visit('1',{swaps:6,light:71});
  assert.equal(count('daily','remix'),1);
});

test('races require the assigned course, route order and intermediate stops satisfying the rule', () => {
  const {e,goal,count,visit} = game();
  const stops = ['Rome','Paris','Oxford','Otter','Alaska','House of the Sun','Lima','Mathematics'];
  for (const [scope,key] of [['daily','stunt'],['weekly','stunt'],['weekly','tour'],['monthly','tour']]) {
    const {steps} = goal(scope,key);
    visit(steps[1]?.path || 'duel',{trail:['Start',...stops,'End']});
    assert.equal(count(scope,key),0);
    steps.forEach(({path,pair = ['Start','End'],rule},i) => {
      if (rule) {
        visit(path,{trail:pair});
        assert.equal(count(scope,key),i);
      }
      const trail = [pair[0],...stops,pair[1]];
      visit(path,{trail});
      visit(path,{trail});
      assert.equal(count(scope,key),i+1);
    });
  }
  assert.ok(!JSON.stringify(e.state.wallet).includes('Mathematics'));
  assert.ok(e.parseSave(JSON.stringify(e.state)));
});

test('a classic race crossing Monday cannot score an unseen weekly rule', () => {
  const {e,visit,count,advance} = game();
  const starts = Object.fromEntries(['daily','weekly','monthly'].map(scope=>[scope,e.fieldwork(scope).day]));
  advance(7);
  const trail = ['Banana','Rome','Paris','Oxford','Otter','Alaska','House of the Sun','Lima','Mathematics','Jet ski'];
  visit('3',{trail,starts});
  assert.equal(count('weekly','stunt'),0);
  visit('3',{trail});
  assert.equal(count('weekly','stunt'),1);
});

test('Lost & Found and Mystery must coincide, count once per day and reset independently', () => {
  const {e,count,visit,advance} = game();
  visit('mystery');
  advance(1);
  visit('lost-found');
  assert.equal(count('monthly','nightShift'),0);
  for (let i=1; i<=7; i++) {
    if (i>1) advance(1);
    for (const path of ['mystery','lost-found','mystery','lost-found']) visit(path);
    assert.equal(count('monthly','nightShift'),i);
    assert.equal(count('weekly','returns'),i===7 ? 1 : Math.min(i,3));
    assert.ok(e.applySnapshot(JSON.stringify(e.state)));
  }
  advance(24);
  assert.equal(count('monthly','nightShift'),0);
  assert.equal(count('daily','lostFound'),0);
  advance(-1);
  assert.equal(count('monthly','nightShift'),0);
});

test('failed writes roll back progress and prizes, and a successful claim survives reload just once', async () => {
  const {e,goal,count,storage,advance} = game();
  const hunt = goal('daily','readingList'), date = e.fieldwork().day;
  const claim = () => e.claimChallenge(hunt.key,date,'daily');
  const write = storage.setItem;
  storage.setItem = () => { throw new Error('full'); };
  e.inspected(hunt.steps[0].id);
  assert.equal(count('daily',hunt.key),0);
  storage.setItem = write;
  for (const step of hunt.steps) e.inspected(step.id);
  const before = JSON.stringify(e.state);
  storage.setItem = () => { throw new Error('full'); };
  assert.equal(await claim(),false);
  assert.equal(JSON.stringify(e.state),before);
  storage.setItem = write;
  assert.ok(await claim());
  assert.ok(e.applySnapshot(JSON.stringify(e.state)));
  assert.equal(await claim(),false);
  assert.equal(e.state.wallet.cents,JSON.parse(before).wallet.cents+hunt.cash);
  advance(1);
  for (const step of goal('daily',hunt.key).steps) e.inspected(step.id);
  assert.equal(await claim(),false);
});

test('upgrade keeps earned unpaid goals until reset without unlocking more retired tasks', () => {
  const {e,x,goal,count,advance} = game();
  const old = structuredClone(e.state);
  for (const scope of x.cadences) delete old.wallet[scope].legacyRewards;
  Object.assign(old.wallet.daily,{seen:['luna','amber','aurora'],packs:2,claimed:['packs']});
  old.wallet.weekly.filedSubjects = Array.from({length:40},(_,i) => 'card'+i);
  old.wallet.monthly.rarities = ['Common','Uncommon','Rare','Mythic'];
  assert.ok(e.applySnapshot(JSON.stringify(old)));
  assert.ok(goal('daily','seen'));
  assert.ok(goal('weekly','filedSubjects'));
  assert.equal(goal('daily','packs'),undefined);
  assert.equal(goal('monthly','rarities'),undefined);
  assert.equal(count('daily','readingList'),0);
  // Even if an older tab files the missing rarity, the old board stays frozen.
  const resumed = structuredClone(e.state);
  resumed.wallet.monthly.rarities.push('Special');
  assert.ok(e.applySnapshot(JSON.stringify(resumed)));
  assert.equal(goal('monthly','rarities'),undefined);
  const date = e.fieldwork().day;
  assert.ok(e.collectGoal('seen',date));
  assert.equal(e.collectGoal('seen',date),false);
  advance(1);
  x.onFile(e.state.wallet);
  assert.equal(goal('daily','seen'),undefined);
  assert.equal(goal('daily','packs'),undefined);
  assert.ok(goal('weekly','filedSubjects'));
  const invalid = structuredClone(e.state);
  invalid.wallet.weekly.returns = ['1','1','1'];
  assert.equal(e.parseSave(JSON.stringify(invalid)),null);
});

const first = Date.UTC(2027,0,1)/day;
test('a year of short daily puzzles with distinct answers, four choices and attainable quick wins', () => {
  const {e,x,goal,advance,visit,count,sorting}=game();
  advance(first-e.fieldwork().day);
  const answers=new Set(), quick=new Set(), modes=new Set();
  for (let i=0;i<365;i++,advance(1)) {
    const ticket=sorting.ticket('daily',first+i);
    const {answer,choices}=ticket;
    answers.add(answer.id);modes.add(ticket.title);
    assert.equal(choices.length,4);
    assert.equal(new Set(choices.map(c=>c.article)).size,4);
    assert.equal(ticket.title,goal('daily','sorting').title);
    assert.ok(choices.includes(answer));
    assert.ok(choices.every(c=>ticket.explain(c).includes(c.article)));
    if(ticket.ranking){
      assert.ok(choices.every(c=>c.readershipPeriod===answer.readershipPeriod));
      const values=choices.map(c=>c.readership);
      assert.equal(answer.readership,ticket.prompt.includes('most')?Math.max(...values):Math.min(...values));
      assert.equal(values.filter(v=>v===answer.readership).length,1);
    }
    assert.ok(x.goalsFor('daily',e.fieldwork()).length===6);
    const q=goal('daily','quick');
    if(!q){assert.ok(goal('daily','doubleBill'));continue;}
    quick.add(q.title);
    visit('duel');
    assert.equal(count('daily','quick'),0);
    if(q.path==='packs') x.onFile(e.state.wallet);
    else visit(q.anyCase?'6':q.path);
    assert.equal(count('daily','quick'),1);
  }
  assert.equal(quick.size,4);
  assert.equal(modes.size,4);
  assert.equal(answers.size,365);
});
test('sorting progress handles wrong choices, stale tickets, failed writes and duplicate claims', async () => {
  const {e,goal,advance,count,sorting,storage}=game();
  advance(first-e.fieldwork().day);
  const daily=sorting.ticket('daily',first);
  const solve=(i,id)=>sorting.solve(e,'monthly',first,i,id);
  assert.equal(sorting.solve(e,'daily',first,0,daily.choices.find(c=>c!==daily.answer).id),false);
  assert.equal(count('daily','sorting'),0);
  assert.ok(sorting.solve(e,'daily',first,0,daily.answer.id));
  assert.equal(count('monthly','sorting'),0);
  const write=storage.setItem;
  storage.setItem=()=>{throw new Error('full');};
  assert.equal(solve(0,sorting.ticket('monthly',first).answer.id),false);
  assert.equal(count('monthly','sorting'),0);
  storage.setItem=write;
  const answers=new Set();
  for(let i=0;i<24;i++){
    const {answer}=sorting.ticket('monthly',first,i);
    answers.add(answer.id);
    assert.ok(solve(i,answer.id));
    assert.equal(solve(i,answer.id),false);
    assert.ok(e.applySnapshot(JSON.stringify(e.state)));
    assert.equal(count('monthly','sorting'),i+1);
  }
  assert.equal(answers.size,24);
  const reward=goal('monthly','sorting').cash;
  const before=e.state.wallet.cents;
  assert.ok(await e.claimChallenge('sorting',first,'monthly'));
  assert.equal(await e.claimChallenge('sorting',first,'monthly'),false);
  assert.equal(e.state.wallet.cents,before+reward);
  advance(31);
  assert.equal(count('monthly','sorting'),0);
  assert.equal(solve(0,sorting.ticket('monthly',first).answer.id),false);
});
test('January expands both monthly circuits without extending or reordering December receipts', () => {
  const {e,goal,count,advance,visit}=game();
  advance(first-e.fieldwork().day-1);
  for (const key of ['tour','remixRun'])assert.equal(goal('monthly',key).n,6);
  assert.equal(goal('daily','remix').title,'Gone in thirteen');
  advance(1);
  const stops=['Rome','Paris','Oxford','Otter','Alaska','House of the Sun','Lima','Mathematics'];
  for (const step of goal('monthly','tour').steps) {
    visit(step.path,{trail:[step.pair[0],...stops,step.pair[1]]});
  }
  assert.equal(count('monthly','tour'),12);
  const options={
    1:[{swaps:6,light:68},{swaps:8,light:73},{light:71}],
    2:['210','102','202','111'].map(radio=>({radio})),
    4:['lavalamp,slinky,cube','slinky,lavalamp,cube','cube,lavalamp,slinky','cube,slinky,lavalamp'].map(picks=>({picks})),
    5:['inbox,cache,restore','restore,inbox,cache','inbox,restore,cache','cache,restore,inbox'].map(desktop=>({desktop})),
    6:[13,15,17].map(moves=>({moves})),7:['210','','2','010'].map(letters=>({letters}))
  };
  const {steps}=goal('monthly','remixRun');
  assert.equal(new Set(steps.map(s=>s.title)).size,12);
  for(const [i,s] of steps.entries()){
    visit(s.path,options[s.path].find(s.met));
    assert.equal(count('monthly','remixRun'),i+1);
    assert.ok(e.applySnapshot(JSON.stringify(e.state)));
  }
  assert.equal(count('monthly','remixRun'),12);
});
