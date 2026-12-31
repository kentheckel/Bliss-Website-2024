import test from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {exchange} from '../server/wikitcg.js';
import {profileReply,socialWireRequest,socialWireResult} from '../supabase/functions/wikitcg-live-exchange/social.js';

const actor='a'.repeat(64);
const sample=i=>({subject:'en'+Math.floor(i/2),finish:i%3?'Standard':'Full Art',
  serial:String(i).padStart(20,'0'),grade:i%1_000_000});
const tuple=p=>[p.subject,p.finish,p.serial,p.grade];

test('only large snapshots and profile views use the service adapter',()=>{
  const command={id:'b'.repeat(32),snapshot:{revision:2,inventory:[sample(0)]}};
  for(const operation of ['summary','request','home','refresh','privacy','mark','profile']){
    const {rpc,body}=socialWireRequest(actor,operation,command);
    assert.equal(rpc,operation==='profile'?'wikitcg_social_wire':'wikitcg_social');
    assert.deepEqual(JSON.parse(body),{actor,operation,command});
  }
});

test('large snapshots carry exact ordered tuples and no redundant serial arrays',()=>{
  const inventory=Array.from({length:45470},(_,i)=>sample(i));
  const held=inventory.map(p=>p.serial),eligible=held.filter((_,i)=>i%4===0);
  const rest={revision:8,events:[{kind:'pull',copy:inventory[6]}],totals:{total:held.length},
    books:[{key:'test',slots:{en1:held[3]}}],wishes:['en123']};
  const snapshot={...rest,inventory,held,eligible};
  const {rpc,body}=socialWireRequest(actor,'refresh',{snapshot});
  assert.equal(rpc,'wikitcg_social_wire');
  assert.ok(Buffer.byteLength(body)<4_400_000);
  const {rowsV1,...unchanged}=JSON.parse(body).command.snapshot;
  assert.deepEqual(unchanged,rest);
  assert.deepEqual(rowsV1.map(r=>r.slice(0,4)),inventory.map(tuple));
  assert.deepEqual(rowsV1.map(r=>r[2]),held);
  assert.deepEqual(rowsV1.filter(r=>r[4]).map(r=>r[2]),eligible);
  assert.throws(()=>socialWireRequest(actor,'refresh',{snapshot:{...snapshot,eligible:[...eligible].reverse()}}));
  assert.throws(()=>socialWireRequest(actor,'refresh',{snapshot:{...snapshot,held:held.slice(1)}}));
});

test('authorized rows expand exactly, and trade offers cannot expose a hidden collection',()=>{
  const [a,b,c]=[0,1,2].map(sample);
  const info={name:'Tester',wishlist:[],books:[],reactions:{}};
  const small={...info,collection:null,forTrade:[a]};
  assert.equal(socialWireResult(small),small);
  assert.deepEqual(socialWireResult({...info,printsV1:{collection:null,forTrade:[tuple(a)]}}),small);
  assert.deepEqual(socialWireResult({...info,printsV1:{collection:[tuple(a),tuple(b)],forTrade:[2,tuple(c)]}}),
    {...info,collection:[a,b],forTrade:[b,c]});
  for(const ref of [1,0,-1,{},[]])assert.throws(()=>socialWireResult({printsV1:{collection:null,forTrade:[ref]}}));
  const error={error:'unavailable'};
  assert.equal(socialWireResult(error),error);
});

test('gateway negotiates HTTP gzip only for ordinary profile readers that accept it',async t=>{
  const previous=process.env.WIKITCG_EXCHANGE_ACCESS;
  process.env.WIKITCG_EXCHANGE_ACCESS='fixture';
  t.after(()=>{if(previous===undefined)delete process.env.WIKITCG_EXCHANGE_ACCESS;else process.env.WIKITCG_EXCHANGE_ACCESS=previous;});
  const env={trusted:true,cookie:'session',origin:'https://game.example'};
  const profile={name:'Test 🦉',collection:Array.from({length:13000},(_,i)=>sample(i)),books:[],forTrade:[]};
  const raw=JSON.stringify(profile);
  const compressed=await profileReply(profile,'gzip-v1');
  assert.ok(compressed.profileGzip);
  let upstream,input,status=200;
  t.mock.method(globalThis,'fetch',async(_url,options)=>{
    input=JSON.parse(options.body).input;
    return Response.json(upstream??(input.profileEncoding==='gzip-v1'?compressed:profile),{status});
  });
  async function call(accept,extra={}){
    const headers={origin:env.origin,'content-type':'application/json',cookie:'session='+'x'.repeat(43),'accept-encoding':accept};
    const body={action:'social',input:{op:'profile',id:'a'.repeat(32),...extra}};
    const res={setHeader(k,v){this[k]=v;},status(n){this.code=n;return this;},
      json(value){this.data=value;},end(bytes){this.bytes=bytes;}};
    await exchange({method:'POST',body,headers},res,false,env);
    assert.equal(res['Cache-Control'],'private, no-store');
    assert.equal(res.code,status);
    return res;
  }
  for(const header of ['br, gzip, deflate','GZIP; q=0.5','*;q=1']){
    const r=await call(header);
    assert.equal(input.profileEncoding,'gzip-v1');
    assert.equal(r.Vary,'Accept-Encoding');
    assert.equal(r['Content-Encoding'],'gzip');
    assert.match(r['Content-Type'],/^application\/json/);
    assert.equal(r['Content-Length'],r.bytes.length);
    assert.equal(r.bytes.toString('base64'),compressed.profileGzip);
    assert.equal(gunzipSync(r.bytes).toString(),raw);
  }
  for(const header of ['br','',undefined,'gzip;q=0','*;q=1, gzip;q=0.000','gzip;q=invalid']){
    const r=await call(header);
    assert.equal(input.profileEncoding,undefined);
    assert.equal(r['Content-Encoding'],undefined);
    assert.equal(JSON.stringify(r.data),raw);
  }
  const custom=await call('gzip',{profileEncoding:'gzip-v1'});
  assert.equal(custom['Content-Encoding'],undefined);
  assert.deepEqual(custom.data,compressed);
  upstream=profile;
  assert.equal(gunzipSync((await call('gzip')).bytes).toString(),raw);
  upstream={name:'Tester',collection:null,books:[],forTrade:[]};
  assert.deepEqual((await call('gzip')).data,upstream);
  upstream={ok:true};
  assert.deepEqual((await call('gzip',{op:'home'})).data,upstream);
  assert.equal(input.profileEncoding,undefined);
  upstream={error:'Unavailable'};
  status=400;
  assert.deepEqual((await call('gzip')).data,upstream);
});
