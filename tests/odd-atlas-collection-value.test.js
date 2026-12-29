import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const card = {id:'q1615', source:'catalog', atlas:{saleValue:1500}};
const print = {subject:card.id, finish:'Holographic', grade:500000, serial:'another'};
const ago = days => new Date(Date.now()-days*86400000).toISOString();

function open() {
  const events = new EventTarget();
  const g = vm.createContext({
    AbortSignal, CustomEvent,
    addEventListener:events.addEventListener.bind(events),
    dispatchEvent:events.dispatchEvent.bind(events),
    document:{querySelector(){return null;},querySelectorAll(){return [];}},
    WikiPrintTreatment:(_id,_finish,_grade,serial) => serial?.endsWith('foil') ? 'Collector Foil' : ''
  });
  g.window = g;
  for (const file of ['exchange.js','collection-value.js','collector-market.js']) {
    vm.runInContext(readFileSync(new URL('../games/odd-atlas/'+file,import.meta.url),'utf8'),g,{filename:file});
  }
  return g;
}

test('Catalog guide is available offline, respects treatment and condition, and leaves buyback alone',()=>{
  const {WikiMarket,WikiCollectionValue:{estimate}} = open();
  assert.equal(WikiMarket.unit(card,print.finish),500);
  const price = estimate(card,print.finish,500000,'own');
  assert.equal(price.center,7500);
  assert.equal(price.source,'catalog');
  assert.doesNotMatch(price.basis,/only listed|No comparable/);
  assert.equal(estimate(card,print.finish,500000,'ownfoil').center,11250);
  assert.equal(estimate(card,print.finish,0,'own').center,9000);
  assert.equal(estimate(card,print.finish,1000000,'own').center,6000);
  assert.equal(estimate(card,print.finish,undefined,undefined).center,7500);
  assert.equal(estimate(card,'Archive',500000,'archive'),null);
  assert.equal(WikiMarket.unit(card,print.finish),500);
});

test('The weighted median uses recent sales for the exact edition, including game dealers, before any asks',()=>{
  const {estimate} = open().WikiCollectionValue;
  const sale = {...print,price:100,sold_at:ago(1)};
  const data = {listings:[{...print,ask:10}],sales:[
    {...sale,price:1000,sold_at:ago(25)}, {...sale,price:15000,game_trade:true},
    {...sale,subject:'luna'}, {...sale,finish:'Standard'}, {...sale,serial:'otherfoil'},
    {...sale,sold_at:ago(31)}, {...sale,sold_at:ago(-1)}, {...sale,price:0}
  ]};
  const value = estimate(card,print.finish,500000,'own',data);
  assert.equal(value.count,2);
  assert.equal(value.source,'sales');
  assert.equal(value.center,15000);
  assert.equal(value.low,10500);
  assert.equal(value.high,21000);
  assert.equal(estimate(card,print.finish,0,'own',data).center,18000);
  assert.equal(estimate(card,print.finish,500000,'ownfoil',data).center,100);
});

test('Without comparable trades, only the lowest competing ask for this edition is blended with catalog value',()=>{
  const {estimate} = open().WikiCollectionValue;
  const data = {sales:[],listings:[
    {...print,ask:30000}, {...print,ask:90000}, {...print,serial:'own',ask:5},
    {...print,serial:'otherfoil',ask:10}, {...print,mine:true,ask:20}
  ]};
  const value = estimate(card,print.finish,500000,'own',data);
  assert.equal(value.source,'ask');
  assert.equal(value.center,15000);
  assert.equal(value.count,0);
  assert.equal(estimate(card,print.finish,500000,'own',{listings:[],sales:[]}).center,7500);
});

test('Thousands of estimates reuse one market snapshot and trade invalidation restores catalog fallback',async()=>{
  const g = open();
  let requests = 0, reads = 0;
  const data = {listings:[],sales:[{...print,get subject(){reads++; return card.id;},price:12000,sold_at:ago(1)}]};
  g.fetch = async()=>{requests++; return {ok:true,json:async()=>data};};
  await g.WikiMarket.book(true);
  const current = () => g.WikiCollectionValue.estimate(card,print.finish,500000,'own');
  for (let i=0;i<5000;i++) assert.equal(current().center,12000);
  assert.equal(requests,1);
  assert.ok(reads<5);
  g.dispatchEvent(new Event('atlas:trade'));
  assert.equal(g.WikiMarket.cachedBook(),null);
  assert.equal(current().source,'catalog');
});
