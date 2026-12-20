import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareSwap} from '../supabase/functions/wikitcg-live-exchange/swap.js';
test('Trade commands accept only one to three distinct listed prints and ignore client prices',()=>{
 const give=['printnumber1','printnumber2','printnumber3'],offer={verb:'send',give,seller:'a'.repeat(32),wanted:'printnumber4'};
 assert.equal(prepareSwap({...offer,price:8,cash:100}).cash,undefined);
 for(const invalid of [[],[...give,give[0]],[give[1],give[1]],[offer.wanted],['short']])
   assert.throws(()=>prepareSwap({...offer,give:invalid}));
 for(const verb of ['accept','withdraw','counter','decline','unknown'])assert.throws(()=>prepareSwap({...offer,verb}));
 assert.equal(prepareSwap({...offer,verb:'counter',id:crypto.randomUUID()}).verb,'counter');
});
