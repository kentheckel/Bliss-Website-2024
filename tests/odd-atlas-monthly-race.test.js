import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const root = new URL('../games/odd-atlas/', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const six = ['Rome','Otter','Australia','One In The Sun','Mathematics'];
const seven = [...six,'Lima'];
function game() {
  let now = Date.UTC(2027,0,18,12);
  const storage = new Map();
  const context = vm.createContext({
    crypto, console, structuredClone, TextEncoder, TextDecoder, addEventListener() {},
    Date: class extends Date { static now() { return now; } },
    navigator: {locks:{request:async (_,fn)=>fn()}},
    localStorage: {getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}
  });
  context.window = context;
  for (const [,file] of read('index.html').matchAll(/data-game="([^"]+)"/g)) {
    vm.runInContext(read(file),context,{filename:file});
    if (file==='engine.js') break;
  }
  const {OddEngine:e,OddExchange:x,WikiChallenges:jobs,WikiRacePass:pass} = context;
  const month = () => e.fieldwork('monthly');
  const goal = x.goalsFor('monthly',month()).find(g=>g.key==='tour');
  const count = () => x.progress(month(),goal);
  const next = i => jobs.next(month(),goal,goal.steps[i]?.path);
  const finish = (i,stops,extra) => {
    const {pair,path} = goal.steps[i];
    return x.onArchive(e.state.wallet,{path,trail:[pair[0],...stops,pair[1]],...extra}).includes('tour');
  };
  return {e,x,pass,jobs,goal,month,count,next,finish,roll:()=>{now=Date.UTC(2027,1,1);month();}};
}

test('all twelve detours are required in order even with four early fast stamps', () => {
  const {goal,month,count,next,finish,e} = game();
  assert.equal(goal.steps.length,12);
  assert.equal(goal.n,16);
  assert.equal(finish(1,six),false);
  for (let i=0;i<12;i++) {
    assert.equal(next(),goal.steps[i]);
    assert.equal(finish(i,[]),false);
    assert.equal(e.collectGoal('tour',month().day,'monthly'),false);
    assert.equal(finish(i,i<6?six:seven),true);
    assert.equal(finish(i,six),false);
    assert.equal(count(),i+1+Math.min(4,i+1));
  }
  assert.equal(month().tourFast.length,4);
  assert.equal(next(),undefined);
  assert.ok(e.collectGoal('tour',month().day,'monthly'));
});

test('a slow tour allows any slower route to be improved and only four different fast routes unlock both rewards', () => {
  const {e,x,goal,month,count,next,finish,pass} = game();
  const record = month();
  for (const g of x.goalsFor('monthly',record)) {
    if (g.key!=='tour') record[g.key] = Array.from({length:g.n},(_,i)=>String(i));
  }
  const before=e.state.wallet.cents;
  for(let i=0;i<12;i++) {
    // A supplied click counter cannot override the actual seven transitions.
    assert.equal(finish(i,seven,{clicks:1}),true);
    if(i===0)assert.equal(finish(0,six),false);
  }
  assert.equal(count(),12);
  assert.equal(pass.status(month(),goal).replay,true);
  for(let i=0;i<12;i++) assert.equal(next(i),goal.steps[i]);
  for(const i of [9,4,11,0]) {
    assert.equal(e.collectGoal('tour',month().day,'monthly'),false);
    assert.equal(e.state.wallet.cents,before);
    assert.equal(e.state.wallet.monthlyPrints,undefined);
    assert.equal(finish(i,[]),false);
    assert.equal(finish(i,seven),false);
    assert.equal(next(i),goal.steps[i]);
    assert.ok(e.campaignTransaction(()=>finish(i,six),true));
    assert.ok(e.applySnapshot(JSON.stringify(e.state)));
    assert.equal(next(i),undefined);
    assert.equal(finish(i,six),false);
    assert.equal(month().tour.length,12);
  }
  assert.equal(count(),16);
  assert.match(e.state.wallet.monthlyPrints['202701'],/zmonth202701$/);
  assert.equal(next(),undefined);
  assert.equal(e.collectGoal('tour',month().day,'monthly'),true);
  assert.equal(e.collectGoal('tour',month().day,'monthly'),false);
  assert.equal(e.state.wallet.cents,before+goal.cash);
});

test('only distinct current route stamps count, and February starts fresh', () => {
  const {goal,x,month,finish,roll}=game();
  const paths=goal.steps.map(s=>s.path);
  const sample={tour:paths,tourFast:[paths[0],paths[0],paths[2],'other']};
  assert.equal(x.progress(sample,goal),14);
  assert.equal(x.progress({...sample,tour:[paths[0],paths[2]]},goal),2);
  assert.ok(finish(0,['Banana']));
  assert.equal(month().tourFast.length,1);
  roll();
  assert.equal(finish(1,six),false);
  assert.equal(month().tour,undefined);
  assert.equal(month().tourFast,undefined);
});

test('December and weekly keep their old goals, January keeps its assignments and then rotates', () => {
  const {jobs,goal,pass}=game();
  const old = (scope,start) => jobs.goals(scope,start).find(g=>g.key==='tour');
  assert.equal(old('monthly',Date.UTC(2026,11,1)/86400000).n,6);
  assert.equal(old('weekly',Date.UTC(2027,0,4)/86400000).n,3);
  assert.deepEqual(Array.from(goal.steps,s=>s.label),[
    'Ketchup → Volcano','Platypus → United Kingdom','Popcorn → California','Umbrella → Airplane',
    'Dinosaur → Africa','Ukulele → French Revolution','Cheese → Mars','Flamingo → New York City',
    'Velcro → Renaissance','Croissant → Sahara','Sloth → Internet','Lighthouse → Albert Einstein'
  ]);
  const seen=new Set();
  for(let m=0;m<624;m++) for(const {pair,rule} of pass.courses('monthly',2027*12+m)) {
    const id=pair.join('/')+'/'+rule.title;
    assert.equal(seen.has(id),false,id);
    seen.add(id);
  }
});
