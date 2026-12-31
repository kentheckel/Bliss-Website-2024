import test from 'node:test';
import assert from 'node:assert/strict';
import {exchange} from '../server/wikitcg.js';
import {impressions,pressRequest} from '../supabase/functions/wikitcg-live-exchange/owl.js';

const serial='t000001abcdef1234507ztwelve';
const card=(ids=[serial],grades=[12],paid=1)=>({serials:{'Full Art':ids},prints:{'Full Art':grades},purchased:{'Full Art':paid}});
const save=(c=card())=>({collection:{q48584:c}});

test('a normal save can insert a pull before a numbered copy but cannot mint or remove one',()=>{
  const once=impressions(save());
  assert.notEqual(once,impressions(null));
  assert.equal(once,impressions(save(card(['a'.repeat(20),serial],[100,12]))));
  for(const changed of [card([serial],[0]),card([serial],[12],0),card([serial,serial],[12,12],2),card([serial.replace('07z','08z')])]){
    assert.notEqual(once,impressions(save(changed)));
  }
  assert.notEqual(once,impressions({collection:{q405:card()}}));
  assert.equal(impressions(null),impressions({collection:{q405:card(['a'.repeat(20)+'zwrongback'])}}));
});
test('the press never trusts submitted account, draw, serial, number, or balance',()=>{
  const forged={actor:'x',number:2,issue:1,serial,ask:1200,balance:1000000};
  assert.deepEqual(pressRequest('twelveBuy',forged,1234),{issue:1,ask:1200,balance:1234});
  assert.deepEqual(pressRequest('twelveEnter',forged),{issue:1});
  assert.deepEqual(pressRequest('twelveStatus'),{});
  assert.throws(()=>pressRequest('twelveBuy',forged,1199));
  assert.throws(()=>pressRequest('twelveBuy',{...forged,ask:1},2000));
  for(const issue of [null,'1',0,-1,1.1,1000000]){
    assert.throws(()=>pressRequest('twelveEnter',{issue}));
  }
});
test('the live gateway allows guest reads but only signed same-origin actions',async t=>{
  const original=process.env.WIKITCG_EXCHANGE_ACCESS;
  process.env.WIKITCG_EXCHANGE_ACCESS='test';
  t.after(()=>{if(original)process.env.WIKITCG_EXCHANGE_ACCESS=original;else delete process.env.WIKITCG_EXCHANGE_ACCESS;});
  const sent=[];
  t.mock.method(globalThis,'fetch',async(url,args)=>{
    sent.push([args.headers,JSON.parse(args.body)]);
    return Response.json({issue:1,phase:'entry'});
  });
  const env={trusted:true,origin:'https://game',cookie:'session'};
  const req={method:'GET',headers:{origin:env.origin,'content-type':'application/json'},query:{op:'twelveStatus',issue:'1',actor:'x'}};
  const res={setHeader(){},status(n){this.n=n;return this;},end(){},json(data){this.data=data;}};
  const go=async(r,e=env)=>{await exchange(r,res,false,e);return res.n;};
  assert.equal(await go(req),200);
  assert.deepEqual(sent[0][1],{action:'twelveStatus',input:{issue:1}});
  assert.equal(await go({...req,query:{...req.query,issue:'no'}}),400);
  for(const action of ['twelveBuy','twelveEnter']){
    const post={...req,method:'POST',query:{},body:{action,input:{issue:1},revision:5}};
    assert.equal(await go(post),401);
    const signed={...post,headers:{...post.headers,cookie:'session='+'a'.repeat(43)}};
    assert.equal(await go(signed,{...env,preview:true}),403);
    assert.equal(await go({...signed,headers:{...signed.headers,origin:'other'}}),403);
    assert.equal(await go(signed),200);
    assert.deepEqual(sent.at(-1)[1],signed.body);
  }
  assert.equal(sent.length,3);
});
