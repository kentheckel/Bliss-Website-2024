import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=file=>readFileSync(new URL('../games/odd-atlas/'+file,import.meta.url),'utf8');
const january=Date.UTC(2027,0,1);
function game(storage=new Map(),now=january) {
  const context=vm.createContext({
    console,crypto,structuredClone,TextEncoder,TextDecoder,addEventListener(){},
    Date:class extends Date { static now(){return now;} },
    navigator:{locks:{request:async (_,fn)=>fn()}},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}
  });
  context.window=context;
  for(const [,file] of read('index.html').matchAll(/data-game="([^"]+)"/g)){
    vm.runInContext(read(file),context,{filename:file});
    if(file==='engine.js')break;
  }
  const {OddEngine:e,OddExchange:x,WikiSortingRoom:room}=context;
  const record=()=>e.fieldwork('monthly');
  const start=record().day,goal=room.goal('monthly',start);
  const answer=(index,right=true)=>{
    const q=room.ticket('monthly',start,index);
    const pick=right?q.answer:q.choices.find(c=>c!==q.answer);
    return room.choose(e,'monthly',start,index,pick.id);
  };
  return {e,x,room,record,start,goal,answer,local:context.localStorage};
}

test('a miss survives reload and a failed correction, while stale and failed choices never score',()=>{
  const storage=new Map();
  const {answer,record,e,room,start,local}=game(storage);
  assert.equal(room.choose(e,'monthly',start,0,'not offered'),false);
  const write=local.setItem;
  local.setItem=()=>{throw new Error('quota');};
  assert.equal(answer(0,false),false);
  assert.equal(record().sortingMissed,undefined);
  local.setItem=write;
  assert.equal(answer(0,false),'miss');
  const again=game(storage);
  assert.equal(again.record().sortingMissed,true);
  again.local.setItem=()=>{throw new Error('quota');};
  assert.equal(again.answer(0),false);
  assert.equal(again.record().sortingMissed,true);
  again.local.setItem=write;
  assert.equal(again.answer(0),'correct');
  assert.equal(answer(0),false); // A stale tab cannot score the same puzzle.
  assert.equal(record().sortingFirst,0);
  assert.equal(answer(1),'correct');
  assert.equal(record().sortingFirst,1);
  assert.equal(record().sortingMissed,undefined);
});

test('24 solved and 17 first tries require fresh extra puzzles until one succeeds',async()=>{
  const storage=new Map();
  const {answer,record,e,x,goal,start}=game(storage);
  for(let i=0;i<24;i++){
    if(i<7)assert.equal(answer(i,false),'miss');
    assert.equal(answer(i),'correct');
  }
  assert.equal(record().sorting.length,24);
  assert.equal(record().sortingFirst,17);
  assert.ok(x.progress(record(),goal)<24);
  assert.equal(await e.claimChallenge('sorting',start,'monthly'),false);
  for(let i=24;i<45;i++){
    assert.equal(answer(i,false),'miss');
    assert.equal(answer(i),'correct');
    assert.equal(answer(i),false);
  }
  assert.equal(answer(45,false),'miss');
  const next=game(storage);
  assert.equal(next.answer(45),'correct');
  assert.equal(next.record().sortingFirst,17);
  assert.equal(next.record().sortingExtra,22);
  const monthly=next.record();
  for(const task of x.goalsFor('monthly',monthly)){
    if(task.key==='sorting')continue;
    if(task.fastRequired){
      monthly.tour=task.steps.map(step=>step.path);
      monthly.tourFast=monthly.tour.slice(0,task.fastRequired);
    }else monthly[task.key]=Array.from({length:task.n},(_,i)=>String(i));
    assert.equal(x.progress(monthly,task),task.n);
  }
  assert.equal(next.e.state.wallet.monthlyPrints,undefined);
  assert.equal(next.answer(46),'correct');
  assert.match(next.e.state.wallet.monthlyPrints['202701'],/zmonth202701$/);
  assert.equal(next.record().sortingFirst,18);
  assert.equal(next.record().sorting.length,24);
  assert.equal(next.answer(47),false);
  assert.equal(x.progress(next.record(),goal),24);
  assert.ok(await next.e.claimChallenge('sorting',start,'monthly'));
  assert.equal(await next.e.claimChallenge('sorting',start,'monthly'),false);
});

test('18 first tries still need every drawer, and six corrections suffice without extras',()=>{
  const {answer,record,e,x,goal,start}=game();
  for(let i=0;i<24;i++){
    assert.equal(e.collectGoal('sorting',start,'monthly'),false);
    if(i>=18)assert.equal(answer(i,false),'miss');
    assert.equal(answer(i),'correct');
  }
  assert.equal(x.progress(record(),goal),24);
  assert.equal(record().sortingFirst,18);
  assert.equal(answer(24),false);
  assert.equal(x.valid({...e.state.wallet,monthly:{...record(),sortingFirst:25}}),false);
});

test('legacy December and daily retries remain free, future monthly clues and extras stay distinct',()=>{
  const {room,record,e,answer,goal}=game(new Map(),january-1);
  assert.equal(goal.firstTarget,0);
  assert.equal(answer(0,false),'miss');
  assert.equal(answer(0),'correct');
  assert.equal(record().sortingFirst,undefined);
  assert.equal(room.goal('daily',e.fieldwork().day+1).firstTarget,0);
  const previous={sorting:Array.from({length:24},(_,i)=>String(i))};
  assert.equal(room.progress(previous,room.goal('monthly',january/86400000)),24);
  const seen=new Set();
  for(let month=0;month<36;month++){
    const date=Date.UTC(2027,month,1)/86400000;
    for(let index=0;index<60;index++){
      const q=room.ticket('monthly',date,index);
      assert.equal(new Set(q.choices.map(c=>c.id)).size,4);
      assert.ok(!seen.has(q.clue),q.clue);
      seen.add(q.clue);
    }
  }
});
