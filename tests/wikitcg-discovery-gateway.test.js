// No network, real keys or player saves. Exercise both HTTP hops and capture
// just what the private database procedure would have received.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {runInNewContext} from 'node:vm';
import {discovery} from '../server/wikitcg-discovery.js';
import {gameEnvironment} from '../server/wikitcg.js';

const host='www.antisocialfriendsclub.com', origin='https://'+host;
const sample={id:crypto.randomUUID(),start:Date.now()-86400000,limit:15,entry:0,
  route:'none',clue:'none',sent:false,opened:false,packs:1};
const gate='test-only-gateway',db='https://db.example',service='test-only-service';
const source=readFileSync(new URL('../supabase/functions/wikitcg-discovery/index.ts',import.meta.url),'utf8');
const edgeScript=stripTypeScriptTypes(source.replace(/[a-f0-9]{64}/,createHash('sha256').update(gate).digest('hex')));

function fixture(t,serviceKey=service){
  const before=process.env;
  process.env={...before,VERCEL_ENV:'production',ODD_ATLAS_PRIVATE_PREVIEW:'0',WIKITCG_EXCHANGE_ACCESS:gate};
  t.after(()=>{process.env=before;});
  const rpc=[],edge=[];
  let handle;
  const config={SUPABASE_URL:db,SUPABASE_SERVICE_ROLE_KEY:serviceKey};
  runInNewContext(edgeScript,{
    Deno:{env:{get:key=>config[key]},serve:fn=>{handle=fn;}},
    crypto,Response,TextEncoder,AbortSignal,
    fetch:async(url,options)=>{
      rpc.push({url,options});
      return new Response('private details',{status:config.fail?500:200});
    }
  });
  t.mock.method(global,'fetch',(url,options)=>{
    edge.push({url,options});
    return handle(new Request(url,options));
  });
  async function send(body,overrides={},method='POST',query={}){
    const headers={host,origin,cookie:'fixture-private-cookie','content-type':'application/json; charset=utf-8',...overrides};
    const req={method,headers,body,query};
    const res={setHeader(key,value){this[key]=value;},status(n){this.code=n;return this;},end(...data){this.data=data;}};
    await discovery(req,res,gameEnvironment(req));
    assert.equal(res['Cache-Control'],'private, no-store');
    assert.deepEqual(res.data,res.code===200?['OK']:[]);
    return res.code;
  }
  return {send,edge,rpc,config,handle};
}

test('start, milestones, first entry and unaged events carry only the approved fields',async t=>{
  const {send,edge,rpc}=fixture(t);
  const entered={...sample,entry:Date.now(),route:'search',clue:'eighth',sent:true,opened:true,packs:15};
  for(const item of [sample,{...sample,limit:9,sent:true},entered,
    {...entered,start:0,route:'friend',clue:'friend',sent:false,opened:false,packs:0,limit:21}]){
    assert.equal(await send({...item,name:'private',snapshot:{owner:'private'},session:'private'}),204);
    const call=edge.at(-1),sql=rpc.at(-1);
    assert.match(call.url,/\/functions\/v1\/wikitcg-discovery$/);
    assert.deepEqual(call.options.headers,{'Content-Type':'application/json','x-wiki-gateway':gate});
    assert.deepEqual(JSON.parse(call.options.body),item);
    assert.equal(sql.url,db+'/rest/v1/rpc/wikitcg_record_discovery');
    assert.equal(sql.options.headers.Authorization,'Bearer '+service);
    assert.deepEqual(JSON.parse(sql.options.body),{reading:item});
  }
});

test('health probe reaches the same authenticated RPC with only the no-write flag',async t=>{
  const {send,rpc,edge}=fixture(t);
  assert.equal(await send(JSON.stringify({check:true,...sample})),204);
  assert.deepEqual(JSON.parse(edge[0].options.body),{check:true});
  assert.deepEqual(JSON.parse(rpc[0].options.body),{reading:{check:true}});
  assert.equal(await send(sample,{origin:undefined},'GET',{check:'1'}),200);
  assert.deepEqual(JSON.parse(rpc[1].options.body),{reading:{check:true}});
});

test('cross-origin requests, preview traffic, reads and malformed events stay out of the database',async t=>{
  const {send,edge}=fixture(t);
  assert.equal(await send(sample,{origin:'https://other.example'}),403);
  assert.equal(await send(sample,{host:'other.example'}),403);
  assert.equal(await send(sample,{},'GET'),405);
  assert.equal(await send(sample,{'content-type':'text/plain'}),415);
  assert.equal(await send('bad'),400);
  assert.equal(await send({...sample,large:'x'.repeat(800)}),413);
  for(const field of [{id:'nickname'},{id:[sample.id]},{limit:8},{limit:22},{start:0},
    {entry:-1},{entry:sample.start-1,route:'search'},{entry:sample.start},{route:'friend'},
    {clue:'private'},{sent:1},{opened:null},{packs:1001},{packs:1.5}]){
    assert.equal(await send({...sample,...field}),400);
  }
  process.env.VERCEL_ENV='preview';
  process.env.VERCEL_URL=host;
  assert.equal(await send(sample),403);
  assert.equal(edge.length,0);
});

test('Edge rejects unauthenticated probes and reads, and fails closed without service access',async t=>{
  const {handle,rpc,send}=fixture(t,'');
  for(const key of ['', 'wrong']){
    const response=await handle(new Request(db,{method:'POST',headers:{'x-wiki-gateway':key},body:'{"check":true}'}));
    assert.equal(response.status,403);
  }
  assert.equal((await handle(new Request(db))).status,405);
  assert.equal(await send(sample),503);
  assert.equal(rpc.length,0);
});

test('upstream outages have an empty retryable response and never touch the save service',async t=>{
  const {config,send,rpc,edge}=fixture(t);
  config.fail=true;
  assert.equal(await send(sample),503);
  assert.equal(rpc.length,1);
  delete process.env.WIKITCG_EXCHANGE_ACCESS;
  assert.equal(await send(sample),503);
  assert.equal(edge.length,1);
});
