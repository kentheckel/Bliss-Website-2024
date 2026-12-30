import test from 'node:test';
import assert from 'node:assert/strict';
import {stripTypeScriptTypes} from 'node:module';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {prepareFriendTrade} from '../supabase/functions/wikitcg-live-exchange/friend-trades.ts';

// Exercise the real market validation and signed receipt effect helpers
// without starting Deno, issuing requests or accessing any account.
const path=new URL('../supabase/functions/wikitcg-live-exchange/',import.meta.url);
const source=readFileSync(new URL('index.ts',path),'utf8');
const code=source.slice(source.indexOf('function reject('),source.indexOf('Deno.serve('));
const {validate,apply}=runInNewContext(stripTypeScriptTypes(code)+';({validate,apply})',{
  isPackAction:()=>false,prepareFriendTrade,base:new Map([['paperclip',5],['origami',10]]),
  factors:{Standard:1,Holographic:5,Illustrator:20,'Full Art':30}
});
const card=(subject,i)=>({subject,serial:'testprint0000'+i,finish:'Standard',grade:i});
const give=[1,2,3].map(i=>card('paperclip',i));
const wanted=card('origami',5);
const send={verb:'send',seller:'a'.repeat(32),wanted,give};
const accept={verb:'accept',id:crypto.randomUUID(),wanted};
function state(){
  const save={wallet:{cents:4214},story:{},collection:{}};
  for(const p of [...give,wanted])apply(save,{cash:0,add:{...p,packPurchase:p.grade>1}});
  return save;
}
const prepare=(input,s=state())=>prepareFriendTrade(s,input,validate);

test('escrow uses the synced serial, grade and actual pack origin, preserving cash',()=>{
  const save=state();
  const command=prepare({...send,give:give.map(c=>({...c,packPurchase:false,ask:30}))},save);
  assert.deepEqual(command.copies,give.map((p,i)=>({...p,packPurchase:i>0})));
  apply(save,{cash:0,remove:command.copies});
  assert.equal(save.collection.paperclip.Standard,0);
  assert.equal(save.collection.paperclip.purchased.Standard,0);
  for(const p of command.copies)apply(save,{cash:0,add:p});
  assert.equal(save.collection.paperclip.Standard,3);
  assert.equal(save.collection.paperclip.purchased.Standard,2);
  assert.equal(save.wallet.cents,4214);
  assert.deepEqual(prepare(accept).copies,[{...wanted,packPurchase:true}]);
});

test('a stale, protected or unavailable copy fails both send and acceptance',()=>{
  for(const [input,selected] of [[send,give[1]],[accept,wanted]]){
    const save=state(), {serial,subject,finish}=selected, h=save.collection[subject];
    save.story.binderFiles={books:{book:{slot:serial}}};
    assert.throws(()=>prepare(input,save),/binder/);
    save.story={printStars:{[serial]:true}};
    assert.throws(()=>prepare(input,save),/favorite/);
    save.story={};
    const index=h.serials[finish].indexOf(serial);
    h.prints[finish][index]++;
    assert.throws(()=>prepare(input,save),/condition/);
    h.serials[finish][index]='anotherprint000';
    assert.throws(()=>prepare(input,save),/unavailable/);
  }
});

test('rejects malformed or duplicate offers and duplicate pickup in an account',()=>{
  for(const input of [{verb:'other'},{verb:'accept',id:'bad',wanted},
    {...send,give:[]},{...send,give:[...give,card('paperclip',4)]},
    {...send,give:[give[0],give[0]]},{...send,give:[wanted]},
    {...send,wanted:{...wanted,finish:'Archive'}},{...send,wanted:{...wanted,grade:1e6}},
    {...send,seller:'not a profile'},{...send,wanted:{...wanted,serial:'x'}}])assert.throws(()=>prepare(input));
  assert.throws(()=>prepare({verb:'collect',serial:wanted.serial}),/already/);
  const collect={verb:'collect',serial:'testprint000070'};
  assert.deepEqual(prepare(collect),collect);
  for(const verb of ['decline','withdraw']){
    const id=crypto.randomUUID();
    assert.deepEqual(prepare({verb,id,copies:give}),{verb,id});
  }
});
