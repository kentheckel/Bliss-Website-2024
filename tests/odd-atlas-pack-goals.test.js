import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const root = new URL('../games/odd-atlas/', import.meta.url);
const read = file => readFileSync(new URL(file,root),'utf8');
const launch = Date.UTC(2026,11,31);
function game(offset=0) {
  const store = new Map();
  const context = vm.createContext({
    crypto, console, structuredClone, TextEncoder, TextDecoder, addEventListener() {},
    Date: class extends Date { static now() { return launch+offset*86400000; } },
    localStorage: {getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},
    navigator: {locks: {request: async (_,fn)=>fn()}}
  });
  context.window=context;
  for(const [,file] of read('index.html').matchAll(/data-game="([^"]+)"/g)){
    vm.runInContext(read(file),context,{filename:file});
    if(file==='engine.js')break;
  }
  const {OddEngine:e,OddExchange:x}=context;
  const board=()=>x.today(e.fieldwork());
  const goal=()=>board().find(g=>g.path==='packs');
  const count=()=>x.progress(e.fieldwork(),goal());
  return {e,x,board,goal,count,next:()=>{offset++;e.fieldwork();},storage:context.localStorage};
}

test('one collection task every day, alternating with Sorting Room and independent of quick wins',()=>{
  const {board,goal,next}=game();
  const targets=new Set();
  for(let i=0;i<56;i++,next()){
    const active=board();
    assert.equal(active.length,7);
    assert.equal(active.filter(g=>g.path==='packs').length,1);
    assert.equal(active[i%2],goal());
    assert.equal(active[1-i%2].key,'sorting');
    assert.ok(goal().cash>0);
    if(goal().key==='openPacks')targets.add(goal().n);
  }
  assert.deepEqual(targets,new Set([10,15,20,30]));
});

test('December 31 counts earlier openings without replacing old prizes or paying twice',async()=>{
  const {e,goal,count,next,storage}=game();
  const original=structuredClone(e.state);
  delete original.wallet.daily.legacyRewards;
  Object.assign(original.wallet.daily,{packs:29,claimed:['packs','sorting'],sorting:['0']});
  assert.ok(e.applySnapshot(JSON.stringify(original)));
  const {key,n,cash}=goal(), date=e.fieldwork().day;
  assert.equal(n,30);
  assert.equal(cash,150);
  assert.equal(count(),29);
  const claim=()=>e.claimChallenge(key,date,'daily');
  assert.equal(await claim(),false);
  const write=storage.setItem;
  storage.setItem=()=>{throw new Error('full');};
  assert.equal(await e.deal('midnight'),null);
  assert.equal(count(),29);
  storage.setItem=write;
  const opened=await e.deal('midnight');
  assert.ok(opened);
  assert.equal(await e.deal('midnight'),opened);
  assert.equal(count(),30);
  const balance=e.state.wallet.cents;
  assert.ok(await claim());
  assert.ok(e.applySnapshot(JSON.stringify(e.state)));
  assert.equal(await claim(),false);
  assert.equal(e.state.wallet.cents,balance+150);
  assert.deepEqual([...e.fieldwork().claimed],['packs','sorting',key]);
  next();
  assert.equal(e.fieldwork().packs,0);
  assert.equal(await claim(),false);
});

test('the same pack type counts only once, even with different pulls',async()=>{
  const {e,x,goal,count}=game(1);
  assert.equal(goal().key,'packStyles');
  for(const type of ['midnight','midnight','transit']){
    assert.ok(await e.deal(type));
    e.dismissOpening();
  }
  assert.equal(count(),2);
  assert.equal(e.fieldwork().packs,3);
  x.onFile(e.state.wallet,'oa-campaign-1');
  assert.equal(count(),goal().n);
  assert.ok(e.collectGoal(goal().key,e.fieldwork().day));
});

test('foil days count different Holographic subjects from packs and cap saved progress',async()=>{
  const {e,x,goal,count}=game(3);
  assert.equal(goal().key,'foilSubjects');
  const pack=await e.deal('midnight');
  const foils=pack.cards.filter(c=>c.finish==='Holographic');
  assert.ok(foils.length);
  const before=count();
  assert.equal(before,Math.min(goal().n,foils.length));
  const file=cards=>x.onFile(e.state.wallet,'midnight',cards);
  file([...foils,{id:'other',finish:'Standard'},{id:'other',finish:'Full Art'}]);
  assert.equal(count(),before);
  file(Array.from({length:7},(_,i)=>({id:'subject'+i,finish:'Holographic'})));
  assert.equal(count(),goal().n);
  assert.ok(e.applySnapshot(JSON.stringify(e.state)));
  assert.equal(count(),goal().n);
});
