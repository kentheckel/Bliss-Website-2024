import test from 'node:test';
import assert from 'node:assert/strict';
import {exchange} from '../server/wikitcg.js';

const serial = '0123456789abcdef0123zmonth202701';
const trophy = {subject:'luna',finish:'Full Art',grade:123,serial};
const other = {...trophy,serial:'0123456789abcdef0123zguitarcut'};

function gateway(t) {
  const original = process.env.WIKITCG_EXCHANGE_ACCESS;
  process.env.WIKITCG_EXCHANGE_ACCESS = 'fixture';
  t.after(()=>{
    if (original === undefined) delete process.env.WIKITCG_EXCHANGE_ACCESS;
    else process.env.WIKITCG_EXCHANGE_ACCESS = original;
  });
  const sent = [];
  t.mock.method(globalThis,'fetch',async (_,options)=>{
    const packet = JSON.parse(options.body);
    sent.push(packet);
    return Response.json(packet.action === 'write' ? packet.data : {ok:true});
  });
  const send = async (body,{preview=false,save=false}={})=>{
    const env = {trusted:true,origin:'https://game.example',cookie:'session',preview};
    const headers = {origin:env.origin,'content-type':'application/json',cookie:'session='+'a'.repeat(43)};
    const res = {setHeader(){},status(code){this.code=code;return this;},json(data){this.data=data;}};
    await exchange({method:save?'PUT':'POST',headers,body},res,save,env);
    return res;
  };
  return {send,sent};
}

test('monthly trophies cannot enter a sale, private trade or swap from either exchange gateway',async t=>{
  const {send,sent} = gateway(t);
  const blocked = [
    ...['list','auction','fillOffer','bounty'].map(action=>[action,{copies:[trophy]}]),
    ['batchList',{copies:[other,trophy]}],
    ['bulk',{copies:[other,trophy]}],
    ['bounty',{listed:true,serial}],
    ['buy',{serial}],
    ['social',{op:'mark',enabled:true,serial}],
    ['friendTrade',{verb:'send',wanted:other,give:[trophy]}],
    ['friendTrade',{verb:'send',wanted:trophy,give:[other]}],
    ['friendTrade',{verb:'accept',wanted:trophy}],
    ['swap',{verb:'send',wanted:other.serial,give:[serial]}],
    ['swap',{verb:'counter',wanted:serial,give:[other.serial]}],
  ];
  for (const preview of [false,true]) for (const [action,input] of blocked) {
    const response = await send({action,input,revision:5},{preview});
    assert.equal(response.code,400,action);
    assert.match(response.data.error,/monthly trophies/i);
  }
  assert.equal(sent.length,0);
});

test('trophies can still be shared, displayed and unmarked, and other editions remain tradable',async t=>{
  const {send,sent} = gateway(t);
  for (const [action,input] of [
    ...['share','unshare','status','react'].map(op=>['social',{op,serial}]),
    ['social',{op:'mark',serial,enabled:false}],
    ['population',trophy],
    ['showcase',{copies:[trophy]}],
    ['cancel',{serial}],
    ['list',{copies:[other]}],
    ['social',{op:'mark',serial:other.serial,enabled:true}],
    ['friendTrade',{verb:'withdraw',id:'pending'}],
    ['swap',{verb:'decline',id:'pending'}],
  ]) {
    const packet = {action,input,revision:5};
    assert.equal((await send(packet)).code,200,action);
    assert.deepEqual(sent.at(-1),packet);
  }
});

test('cloud sync preserves the monthly print and its claim through storage format translation',async t=>{
  const {send,sent} = gateway(t);
  const state = {version:9,wallet:{monthly:{claimed:['tour']}},
    collection:{luna:{serials:{'Full Art':[serial]},prints:{'Full Art':[trophy.grade]}}}};
  const record = {owner:'test',revision:7,snapshot:JSON.stringify(state)};
  const result = await send(record,{save:true});
  assert.equal(result.code,200);
  assert.equal(sent[0].action,'write');
  assert.deepEqual(JSON.parse(sent[0].data.snapshot),{...state,version:7,collectorFormat:9});
  assert.deepEqual(JSON.parse(result.data.snapshot),state);
});
