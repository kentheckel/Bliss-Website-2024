import test from 'node:test';
import assert from 'node:assert/strict';
import {applyPack, preparePack, rotation} from '../supabase/functions/wikitcg-live-exchange/sealed.js';

const at=Date.UTC(2026,11,30);
const lot='12345678-1234-1234-1234-123456789abc';
const pack='midnight', sale={pack,qty:1,unit:25,lot};
const saveAt=capacity=>({
  wallet:{cents:1000},
  pocket:{
    capacity,stock:{midnight:capacity},purchased:{},unlocked:[pack],equipped:pack,
    since:at-86400000,mounts:[{id:pack,since:at-86400000}],
    workshop:{trays:[[{id:pack,event:'misprint'}]]}
  }
});

test('Full trays never block retail boxes, marketplace purchases or returned listings',()=>{
  for(const capacity of [5,25]){
    const save=saveAt(capacity), p=save.pocket;
    const {workshop,mounts,since}=structuredClone(p);
    const offer=rotation(at).find(item=>item.pack===pack);
    const box=preparePack(save,'packRetail',{...offer,qty:20},at);
    assert.equal(box.total,offer.unit*17);
    applyPack(save,{pack,delta:20,paid:20,at});
    assert.equal(preparePack(save,'packBuy',sale,at).total,sale.unit);
    applyPack(save,{pack,delta:1,paid:1,at});
    assert.equal(preparePack(save,'packWithdraw',sale,at).total,0);
    applyPack(save,{pack,delta:1,paid:0,at});
    assert.equal(p.stock.midnight,capacity+22);
    assert.equal(p.purchased.midnight,21);
    assert.deepEqual({workshop:p.workshop,mounts:p.mounts,since:p.since},{workshop,mounts,since});
    save.wallet.cents=0;
    assert.throws(()=>preparePack(save,'packBuy',sale,at),/more game cash/);
  }
});

test('Listings skip tray output and keep paid provenance even for matching wrappers',()=>{
  const save=saveAt(5),p=save.pocket;
  p.purchased.midnight=3;
  const list=qty=>preparePack(save,'packList',{...sale,qty},at);
  assert.equal(list(1).paid,0);
  assert.equal(list(2).paid,1);
  assert.equal(list(4).paid,3);
  assert.throws(()=>list(5),/Workshop/);
  const before=structuredClone(save);
  assert.throws(()=>applyPack(save,{pack,delta:-5,paid:-3,at}),/inventory/);
  assert.deepEqual(save,before);
  applyPack(save,{pack,delta:-4,paid:-3,at});
  assert.equal(p.stock.midnight,1);
  assert.equal(p.purchased.midnight,0);
  assert.equal(p.workshop.trays[0][0].event,'misprint');
  assert.throws(()=>list(1),/Workshop/);
});

test('An exchange receipt cannot run a second refill clock on legacy multi-mount saves',()=>{
  const save=saveAt(50),p=save.pocket;
  delete p.workshop;
  p.mounts.push(null);
  p.stock.midnight=1;
  assert.throws(()=>preparePack(save,'packList',{...sale,qty:2},at),/fewer/);
  applyPack(save,{pack,delta:1,paid:1,at});
  assert.equal(p.stock.midnight,2);
  assert.equal(p.since,at-86400000);
  delete p.mounts;
  assert.throws(()=>preparePack(save,'packBuy',sale,at),/updated pack room/);
  p.since=at-60000;
  preparePack(save,'packBuy',sale,at);
  applyPack(save,{pack,delta:1,paid:1,at});
  assert.equal(p.stock.midnight,4);
  assert.equal(p.since,at);
});
