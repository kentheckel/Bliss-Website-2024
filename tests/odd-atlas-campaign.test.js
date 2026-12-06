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
  assert.equal(E.state.wallet.cents-startingCents,630);
  assert.equal(stock,JSON.stringify(E.state.pocket));
  for(let act=1;act<=3;act++){
    const pack=E.state.story['niWrapper'+act];
    assert.equal(new Set(pack.cards.map(c=>c.id)).size,7);
  }
  assert.ok(E.parseSave(JSON.stringify(E.state)));
});
