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
  return {e,x,goal,count,visit,advance,jobs:context.WikiChallenges,sorting:context.WikiSortingRoom,monthly:context.WikiMonthly,prints:context.WikiSpecialPrints,cards:context.ODD_CARDS,storage:context.localStorage,catalog:context.OddCatalogBrowser};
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
test('a year of rotating evidence puzzles with unique draws between rotations, four choices and attainable quick wins', () => {
  const {e,x,goal,advance,visit,count,sorting}=game();
  advance(first-e.fieldwork().day);
  const answers=new Set(), quick=new Set(), modes=new Set();
  for (let i=0;i<365;i++,advance(1)) {
    const ticket=sorting.ticket('daily',first+i);
    const {answer,choices}=ticket;
    answers.add(ticket.clue);modes.add(ticket.title);
    assert.equal(choices.length,4);
    assert.equal(new Set(choices.map(c=>c.article)).size,4);
    assert.equal(ticket.title,goal('daily','sorting').title);
    assert.ok(choices.includes(answer));
    assert.ok(ticket.reason.length>20 && ticket.prompt && ticket.clue);
    assert.ok(!/vowels? stolen/i.test(ticket.prompt));
    assert.equal(x.goalsFor('daily',e.fieldwork()).length,7);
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
  assert.ok(modes.size>=40);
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
    answers.add(sorting.ticket('monthly',first,i).clue);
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

function fillMonth(x,record,except) {
  for(const g of x.goalsFor('monthly',record)){
    const length=(g.fastRequired?g.steps.length:g.n)-Number(except===g.key);
    record[g.key]=Array.from({length},(_,i)=>g.key==='nightShift'?String(record.day+i):
      g.steps?.[i].id || g.steps?.[i].path || String(i));
    if(g.fastRequired)record.tourFast=record.tour.slice(0,g.fastRequired);
    if(g.firstTarget)record.sortingFirst=g.firstTarget;
  }
}

test('each of the five final actions stamps one January card before any cash claims', () => {
  for(const key of ['sorting','tour','remixRun','readingList','nightShift']){
    const {advance,e,x,goal,visit,sorting,jobs}=game();
    advance(first+15-e.fieldwork().day);
    const record=e.fieldwork('monthly');
    fillMonth(x,record,key);
    const last=goal('monthly',key).steps?.at(-1);
    assert.equal(e.state.wallet.monthlyPrints,undefined);
    if(key==='sorting')assert.ok(sorting.solve(e,'monthly',first,23,sorting.ticket('monthly',first,23).answer.id));
    if(key==='readingList')assert.ok(jobs.answerHunt(e,first,11,last.id));
    if(key==='tour')assert.ok(e.campaignTransaction(()=>visit(last.path,{trail:[last.pair[0],
      'Rome','Paris','Oxford','Otter','Alaska','House of the Sun','Lima','Mathematics',last.pair[1]]}),true));
    if(key==='remixRun'){
      const attempt={picks:'cube,lavalamp,slinky'};
      assert.ok(last.met(attempt),last.title);
      e.campaignTransaction(()=>visit(last.path,attempt),true);
    }
    if(key==='nightShift'){
      e.campaignTransaction(()=>visit('mystery'),true);
      assert.equal(e.state.wallet.monthlyPrints,undefined);
      e.campaignTransaction(()=>visit('lost-found'),true);
    }
    const serial=e.state.wallet.monthlyPrints?.['202701'];
    assert.match(serial,/^[0-9a-f]{20}zmonth202701$/,key);
    assert.equal(e.state.wallet.monthly.claimed.length,0);
    assert.equal(e.state.collection.aurora['Full Art'],1);
    assert.ok(e.collectGoal(key,first,'monthly'));
    assert.ok(e.applySnapshot(JSON.stringify(e.state)));
    assert.equal(e.state.wallet.monthlyPrints['202701'],serial);
    assert.ok(e.campaignTransaction(()=>true,true));
    advance(16);
    assert.equal(e.fieldwork('monthly').day,first+31);
    assert.equal(e.state.collection.aurora['Full Art'],1);
    assert.equal(e.state.collection.aurora.serials['Full Art'][0],serial);
  }
});

test('a failed save restores the hunt, trophy and receipt, and late progress never issues a prior month', () => {
  const {advance,e,x,goal,storage,jobs}=game();
  advance(first+30-e.fieldwork().day);
  const record=e.fieldwork('monthly');
  fillMonth(x,record);
  const article=x.goalsFor('monthly',record).find(g=>g.key==='readingList').steps.at(-1).id;
  record.readingList.pop();
  const before=JSON.stringify(e.state), write=storage.setItem;
  storage.setItem=()=>{throw new Error('quota');};
  assert.equal(jobs.answerHunt(e,first,11,article),false);
  assert.equal(JSON.stringify(e.state),before);
  storage.setItem=write;
  advance(15);
  assert.equal(jobs.answerHunt(e,first,11,article),false);
  assert.equal(e.state.wallet.monthlyPrints,undefined);
  assert.equal(e.state.collection.aurora?.['Full Art']||0,0);
  // A previous client can save a complete current month without a receipt.
  const feb=e.fieldwork('monthly');
  fillMonth(x,feb);
  e.fieldwork('monthly');
  assert.match(e.state.wallet.monthlyPrints['202702'],/zmonth202702$/);
  const corrupt=structuredClone(e.state);
  corrupt.wallet.monthlyPrints['202702']='0123456789abcdef0123zmonth202701';
  assert.equal(e.parseSave(JSON.stringify(corrupt)),null);
});

test('three years of monthly awards survive together and none enter a retail stamp pool', () => {
  const {advance,e,x,monthly,prints,cards}=game();
  const titles=new Set();
  for(let month=0;month<36;month++){
    const date=new Date(Date.UTC(2027,month,18));
    advance(date.getTime()/day-e.fieldwork().day);
    const period=e.fieldwork('monthly');
    const code=date.toISOString().slice(0,7).replace('-','');
    const issue=monthly.edition(code);
    titles.add(issue.title);
    assert.ok(!e.state.wallet.monthlyPrints?.[code]);
    fillMonth(x,period);
    e.fieldwork('monthly');
    const copy=monthly.copyOf(e.state,issue);
    assert.equal(copy.subject,issue.subject);
    assert.equal(prints.edition(copy.serial).code,code);
    assert.equal(prints.byKey(issue.key).title,issue.title);
    for(const id of [issue.subject,'cube']){
      assert.ok(!prints.pool(cards.find(c=>c.id===id),date).some(edition=>edition.monthly));
    }
    assert.ok(e.applySnapshot(JSON.stringify(e.state)),code);
    assert.equal(Object.keys(e.state.wallet.monthlyPrints).length,month+1);
  }
  assert.equal(titles.size,36);
  for(const [code,serial] of Object.entries(e.state.wallet.monthlyPrints)){
    assert.equal(monthly.copyOf(e.state,monthly.edition(code)).serial,serial);
  }
});

test('January requires 15 distinct paired days before the last gem and the shift payment',()=>{
  const {advance,e,x,count,visit}=game();
  advance(first-e.fieldwork().day);
  fillMonth(x,e.fieldwork('monthly'),'nightShift');
  e.state.wallet.monthly.nightShift=[];
  visit('lost-found');
  advance(1);
  visit('mystery');
  assert.equal(count('monthly','nightShift'),0);
  for(let i=1;i<=15;i++){
    if(i>1)advance(2);
    for(const path of i%2 ? ['lost-found','mystery'] : ['mystery','lost-found']){
      assert.ok(e.campaignTransaction(()=>visit(path),true));
    }
    visit('lost-found'); visit('mystery');
    assert.equal(count('monthly','nightShift'),i);
    if(i<15){
      assert.equal(e.collectGoal('nightShift',first,'monthly'),false);
      assert.equal(e.state.wallet.monthlyPrints,undefined);
    }
    assert.ok(e.applySnapshot(JSON.stringify(e.state)));
  }
  assert.ok(e.state.wallet.monthlyPrints['202701']);
  assert.ok(e.collectGoal('nightShift',first,'monthly'));
  assert.equal(e.state.wallet.cents,950);
  advance(2);
  assert.equal(count('monthly','nightShift'),0);
});

test('monthly riddles ignore routine browsing and reject wrong, repeated, stale and out-of-order guesses',()=>{
  const {advance,e,goal,count,jobs}=game();
  advance(first-e.fieldwork().day);
  const hunt=goal('monthly','readingList');
  for(const step of hunt.steps)e.inspected(step.id);
  assert.equal(count('monthly','readingList'),0);
  for(const [i,step] of hunt.steps.entries()){
    const submit=(index,card)=>jobs.answerHunt(e,first,index,card.id);
    assert.equal(submit(i,hunt.steps[(i+1)%12]),false);
    assert.equal(submit(i+1,step),false);
    assert.ok(submit(i,step));
    assert.equal(submit(i,step),false);
    assert.equal(count('monthly','readingList'),i+1);
    assert.ok(e.applySnapshot(JSON.stringify(e.state)));
  }
  assert.equal(e.challengePack(hunt).title,'Flight Hardware');
  advance(31);
  assert.equal(jobs.answerHunt(e,first,0,hunt.steps[0].id),false);
  assert.equal(count('monthly','readingList'),0);
});

test('long-term boards keep the same five thresholds and payouts with distinct assignments',()=>{
  const {jobs,monthly}=game();
  const sets=Array.from({length:4},()=>new Set());
  for(let i=0;i<120;i++){
    const date=new Date(Date.UTC(2027,i,1));
    const tasks=jobs.goals('monthly',date.getTime()/day);
    const [drawers,race,cases,shift,hunt]=tasks;
    assert.equal(tasks.length,5);
    assert.equal(tasks.reduce((total,t)=>total+t.cash,0),7600);
    assert.equal(drawers.n,24);assert.equal(drawers.firstTarget,18);
    assert.equal(race.steps.length,12);assert.equal(race.fastRequired,4);assert.equal(race.clickLimit,6);
    assert.equal(shift.n,15);assert.equal(hunt.n,12);
    assert.equal(new Set(hunt.steps.map(s=>s.deck)).size,12);
    assert.equal(new Set(cases.steps.map(s=>s.title)).size,12);
    for(const part of [cases.steps.slice(0,6),cases.steps.slice(6)])assert.equal(new Set(part.map(s=>s.path)).size,6);
    const edition=monthly.edition(date.toISOString().slice(0,7).replace('-',''));
    const signatures=[race.steps.map(s=>[s.label,s.rule.title]),cases.steps.map(s=>s.title),hunt.steps.map(s=>s.id),[edition.subject,edition.title,edition.tint]];
    signatures.forEach((values,j)=>{
      const id=JSON.stringify(values);
      assert.ok(!sets[j].has(id),'repeated set '+j+' in '+edition.label);
      sets[j].add(id);
    });
  }
});
