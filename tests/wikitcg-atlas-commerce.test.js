import test from 'node:test';
import assert from 'node:assert/strict';
import {buildCommerce,syncCommerce} from '../scripts/atlas-commerce.mjs';
import {loadAtlas} from '../scripts/atlas-fixture.mjs';

test('price, sealed inventory and ledger generation agree and preserve historical records',()=>{
  const cards=Array.from({length:7},(_,i)=>({id:'en'+(100+i),cents:1+i%2}));
  const pack={id:'folio-test',seconds:300,cost:75,articles:cards,atlas:true};
  const game={ODD_CARDS:cards,ODD_PACKS:[pack],OddMerch:{canonical:p=>p},
    OddExchange:{price:c=>c.cents,buyPrice:p=>p.cost}};
  const legacy={'deprecated':{unit:50,seconds:60,retail:false,mountFirst:true}};
  const output=buildCommerce(game,{'1':'cube luna'},legacy);
  assert.equal(output.prices['1'],'cube luna en100 en102 en104 en106');
  assert.deepEqual(output.packs.deprecated,legacy.deprecated);
  assert.deepEqual(output.packs[pack.id],{seconds:300,unit:75,retail:true,mountFirst:false});
  assert.match(output.sql,/\(2, 'en101 en103 en105'\)/);
  assert.doesNotMatch(output.sql,/cube|luna/);
  assert.deepEqual(buildCommerce(game,output.prices,output.packs),output);
  assert.throws(()=>buildCommerce(game,{'1':'en999'},legacy),/retire/);
  assert.throws(()=>buildCommerce({...game,ODD_PACKS:[]},{},{}),/Missing/);
  assert.throws(()=>buildCommerce({...game,ODD_CARDS:cards.concat(cards[0])},{},{}),/Duplicate/);
});

test('registered market values, wrapper stock and SQL match the shipped Folio catalog',()=>{
  const result=syncCommerce(loadAtlas(),{check:true});
  assert.ok(result.subjects>=150 && result.wrappers>=6);
});

test('Open Stacks sealed trades retain paid stock without displacing the legacy dealer rotation',async()=>{
  const {rotation,preparePack,applyPack}=await import('../supabase/functions/wikitcg-live-exchange/sealed.js');
  const at=Date.UTC(2026,11,31);
  for(let d=0;d<400;d++)assert.ok(rotation(at+d*86400000).every(o=>!o.pack.startsWith('folio-')));
  const g=loadAtlas(),e=g.OddEngine;
  e.state.wallet.cents=500;
  const pack='folio-mammals';
  assert.ok(await e.buy(pack,1));
  const command=preparePack(e.state,'packList',{pack,qty:1,unit:149,lot:'12345678-1234-1234-1234-123456789abc'},at);
  assert.equal(command.paid,1);
  applyPack(e.state,{pack,delta:-1,paid:-1,at});
  assert.equal(e.state.pocket.stock[pack]||0,0);
  applyPack(e.state,{pack,delta:1,paid:1,at});
  assert.equal(e.state.pocket.purchased[pack],1);
  assert.ok(e.save());
});
