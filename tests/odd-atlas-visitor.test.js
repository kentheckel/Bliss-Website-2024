import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';

const game=new URL('../games/odd-atlas/', import.meta.url);
const read=file=>readFileSync(new URL(file,game),'utf8');
const monday=Date.UTC(2026,11,28), week=7*86400000;
function open(clock,store=new Map()){
  const context=vm.createContext({
    crypto:globalThis.crypto,console,structuredClone,TextEncoder,TextDecoder,
    Date:class extends Date{static now(){return clock.now;}},
    localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
    navigator:{locks:{request:async (_,work)=>work()}},addEventListener(){}
  });
  context.window=context;
  for(const [,file] of read('index.html').matchAll(/data-game="([^"]+)"/g)){
    vm.runInContext(read(file),context,{filename:file});
    if(file==='engine.js')break;
  }
  return context;
}

test('All eight visitor riddles match their packs and reset at the Monday UTC boundary',()=>{
  const gameContext=open({now:monday}), merch=gameContext.OddMerch, E=gameContext.OddEngine;
  const clues=new Set();
  for(let i=0;i<8;i++){
    const day=(monday+i*week)/86400000;
    const visit=merch.visitor(day);
    assert.equal(visit.start,day);
    assert.equal(merch.visitor(day+6).clue,visit.clue);
    assert.notEqual(merch.visitor(day-1).clue,visit.clue);
    clues.add(visit.clue);
    assert.equal(new Set(visit.choices).size,3);
    assert.ok(visit.choices.includes(visit.answer));
    assert.equal(new Set(visit.picks).size,3);
    for(const p of visit.picks){
      assert.ok(merch.editions.includes(p));
      assert.ok(existsSync(new URL(p.art,game)),p.art);
      assert.ok(gameContext.OddExchange.buyPrice(p)>0);
      const pool=E.poolFor(p.id);
      assert.ok(Math.abs(pool.reduce((sum,c)=>sum+E.pullChance(p.id,c.id),0)-7)<1e-6);
    }
    const prize=visit.picks[0];
    for(const article of visit.choices){
      const c=E.poolFor(prize.id).find(c=>c.article===article);
      assert.ok(c&&E.pullChance(prize.id,c.id)>0,article);
    }
  }
  assert.equal(clues.size,8);
});

test('Visitor awards a single free pack across tabs, restores, and a change of week',async()=>{
  const store=new Map(),clock={now:monday+week-1};
  const page=open(clock,store), E=page.OddEngine, other=open(clock,store).OddEngine;
  const visit=page.OddMerch.visitor(page.OddExchange.day()), id=visit.picks[0].id;
  const initial=JSON.stringify(E.state.pocket), balance=E.state.wallet.cents;
  assert.equal(await E.redeemVisitor(visit.start,'wrong'),false);
  assert.equal(await E.redeemVisitor(visit.start+7,visit.answer),false);
  assert.equal(JSON.stringify(E.state.pocket),initial);
  const results=await Promise.all([E,other].map(tab=>tab.redeemVisitor(visit.start,visit.answer)));
  assert.deepEqual(results,[id,false]);
  const restored=open(clock,store).OddEngine;
  assert.equal(await restored.redeemVisitor(visit.start,visit.answer),false);
  assert.equal(restored.stock().stock[id],1);
  assert.equal(restored.state.wallet.cents,balance);
  clock.now++;
  const next=page.OddMerch.visitor(page.OddExchange.day());
  assert.equal(await restored.redeemVisitor(visit.start,visit.answer),false);
  assert.equal(await restored.redeemVisitor(next.start,next.answer),next.picks[0].id);
  const prize=await restored.deal(id);
  assert.equal(prize.cards.length,7);
  assert.equal(prize.purchased,false);
  assert.ok(restored.parseSave(JSON.stringify(restored.state)));
});

test('Full shelves and failed saves preserve the free claim',async()=>{
  const clock={now:monday}, page=open(clock), E=page.OddEngine;
  const {start,answer,picks}=page.OddMerch.visitor(page.OddExchange.day());
  const initial=JSON.stringify(E.state);
  E.state.pocket.stock={midnight:E.state.pocket.capacity};
  assert.equal(await E.redeemVisitor(start,answer),false);
  assert.equal(E.state.story.visitorWeek,undefined);
  assert.ok(E.applySnapshot(initial));
  const save=page.localStorage.setItem;
  page.localStorage.setItem=()=>{throw Error('Quota');};
  assert.equal(await E.redeemVisitor(start,answer),false);
  assert.equal(E.state.story.visitorWeek,undefined);
  assert.equal(E.stock().stock[picks[0].id],undefined);
  page.localStorage.setItem=save;
  assert.equal(await E.redeemVisitor(start,answer),picks[0].id);
  assert.equal(E.stock().stock[picks[0].id],1);
});

test('One themed single per week, with separate puzzle, counter and box prices',async()=>{
  const clock={now:monday}, store=new Map(), page=open(clock,store);
  const {OddEngine:E,OddMerch:M,OddExchange:X}=page;
  const visit=M.visitor(X.day()),[pack,second]=visit.picks;
  E.state.wallet.cents=12000;
  E.save();
  const other=open(clock,store).OddEngine;
  const quote=E.visitorOffer(pack.id), counter=E.gear.pick().price;
  const stale=other.visitorOffer(second.id);
  assert.equal(quote.price,Math.round(X.buyPrice(pack)*.85));
  assert.equal(E.visitorOffer('midnight'),null);
  assert.equal(await E.buy('midnight',1,quote),false);
  assert.equal(await E.buy(pack.id,1,{...quote,price:1}),false);
  assert.equal(await E.buy(pack.id,20,quote),false);
  assert.equal(await E.buy(pack.id,1,{price:1}),false);
  assert.equal(await E.redeemVisitor(visit.start,visit.answer),pack.id);
  assert.equal(await E.buy(pack.id,1,quote),true);
  assert.equal(await other.buy(second.id,1,stale),false);
  assert.equal(E.state.wallet.cents,12000-quote.price);
  assert.equal(E.stock().stock[pack.id],2);
  assert.equal(E.gear.pick().price,counter);
  assert.equal(E.visitorOffer(second.id),null);
  assert.equal(await E.buy(pack.id,1,quote),false);
  assert.equal(await E.buy(pack.id),true);
  assert.equal(E.state.wallet.cents,12000-quote.price-X.buyPrice(pack));
  const restored=open(clock,store).OddEngine;
  assert.equal(restored.visitorOffer(pack.id),null);
  clock.now+=week;
  const nextId=M.visitor(X.day()).picks[0].id;
  const next=restored.visitorOffer(nextId);
  assert.ok(next);
  clock.now+=week;
  assert.equal(await restored.buy(nextId,1,next),false);
  const spacePack=M.visitor(X.day()).picks[0];
  const space=restored.visitorOffer(spacePack.id);
  const before=restored.state.wallet.cents;
  assert.ok(restored.stock().full,'the mounted pack filled all free slots during the two weeks');
  assert.equal(await restored.buy(spacePack.id,1,space),false);
  assert.equal(restored.state.wallet.cents,before);
  assert.ok(await restored.deal('midnight'));
  restored.dismissOpening();
  const afterFiling=restored.state.wallet.cents;
  assert.equal(await restored.buy(spacePack.id,1,space),true);
  assert.equal(restored.state.wallet.cents,afterFiling-space.price);
});
