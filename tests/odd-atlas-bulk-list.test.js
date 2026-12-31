import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const window={};
vm.runInNewContext(readFileSync(new URL('../games/odd-atlas/bulk-list.js',import.meta.url),'utf8'),{window});
const {createDraft,askingPrice,totals,listings,includeNewCopies}=window.WikiBulkList;
const print=(serial,market=100,special=false,buyback=0)=>({
  copy:{subject:'cube',finish:'Full Art',serial,grade:300000},market,special,buyback
});

test('A special bonus adds to the market adjustment and rounds once to whole cents',()=>{
  const draft=createDraft(),regular=print('plain',105),ice=print('ice',105,true);
  assert.equal(draft.scope,'extras');
  assert.equal(askingPrice(ice,draft),105);
  draft.adjustment=10;draft.bonus=20;
  assert.equal(askingPrice(regular,draft),116);
  assert.equal(askingPrice(ice,draft),137);
  draft.adjustment=-50;
  assert.equal(askingPrice(regular,draft),53);
  assert.equal(askingPrice(ice,draft),74);
  assert.equal(askingPrice(print('cheap',1),draft),1);
  draft.adjustment=100;draft.bonus=100;
  assert.equal(askingPrice(print('rare',9500000,true),draft),10000000);
});

test('Custom prices stick to a serial across sliders, filters and reordering until reset',()=>{
  const draft=createDraft(),a=print('a',250,true,20),b=print('b',250,true),c=print('c',100,false,5);
  draft.manual.set('a','9.99');
  draft.excluded.add('c');
  draft.adjustment=50;draft.bonus=30;draft.query='other';draft.page=5;
  const rows=[c,b,a];
  assert.deepEqual(structuredClone(totals(rows,draft)),{
    count:2,total:1449,special:2,custom:1,invalid:0,buyback:20,qualifying:1
  });
  assert.deepEqual(structuredClone(listings(rows,draft)),[
    {subject:'cube',finish:'Full Art',serial:'b',ask:450},
    {subject:'cube',finish:'Full Art',serial:'a',ask:999}
  ]);
  draft.manual.delete('a');
  assert.equal(askingPrice(a,draft),450);
  draft.excluded.delete('c');
  assert.equal(totals(rows,draft).buyback,25);
});

test('An invalid selected price blocks the entire batch, including off-page prints',()=>{
  const draft=createDraft(),rows=[print('a'),print('b')];
  for(const bad of ['', '0','-3','100000.01','1.111','1e2','2,00','NaN','Infinity','--1',' 1.0']){
    draft.manual.set('b',bad);
    assert.equal(askingPrice(rows[1],draft),null,bad);
    assert.equal(totals(rows,draft).invalid,1);
    assert.equal(listings(rows,draft).length,0);
  }
  draft.excluded.add('b');
  assert.equal(totals(rows,draft).invalid,0);
  assert.equal(listings(rows,draft).length,1);
  draft.excluded.clear();
  for(const [price,expected] of [['.01',1],['12.',1200],['1.15',115],['100000.00',10000000]]){
    draft.manual.set('b',price);
    assert.equal(listings(rows,draft)[1].ask,expected);
  }
});

test('After narrowing a batch, a refresh cannot add newly eligible prints to it',()=>{
  const draft=createDraft(),a=print('a'),b=print('b'),c=print('c');
  includeNewCopies(draft,[a.copy,b.copy]);
  draft.excluded.add('b');
  includeNewCopies(draft,[a.copy,b.copy,c.copy]);
  assert.deepEqual(Array.from(listings([a,b,c],draft),x=>x.serial),['a']);
  draft.excluded.add('a');
  assert.equal(listings([a,b,c],draft).length,0);
});

test('5,000 maximum asks sum exactly and do not alter buyback',()=>{
  const rows=Array.from({length:5000},(_,i)=>print(String(i),10000000,i%2===0,500));
  const draft=createDraft();
  draft.adjustment=100;draft.bonus=100;
  const {total,count,buyback}=totals(rows,draft);
  assert.equal(total,50000000000);
  assert.equal(count,5000);
  assert.equal(buyback,2500000);
  assert.equal(listings(rows,draft).reduce((n,c)=>n+c.ask,0),total);
});
