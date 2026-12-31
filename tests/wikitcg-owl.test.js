import test from 'node:test';
import assert from 'node:assert/strict';
import {exchange} from '../server/wikitcg.js';
import {ledgerQuery,registeredCopies,nightSerials} from '../supabase/functions/wikitcg-live-exchange/owl.js';

const input={subject:'q384071',edition:'invisible'};
test('only the subject and stamp of a Night edition can reach the registry',()=>{
  assert.deepEqual(ledgerQuery({...input,actor:'x',price:15}),input);
  assert.equal(ledgerQuery({...input,subject:['x']}),null);
  assert.equal(ledgerQuery({...input,edition:'wood'}),null);
  assert.equal(ledgerQuery({...input,edition:'constructor'}),null);
});
test('public ledger does not forward account or supplied serial and refuses preview',async t=>{
  const original=process.env.WIKITCG_EXCHANGE_ACCESS;
  process.env.WIKITCG_EXCHANGE_ACCESS='test';
  t.after(()=>{if(original)process.env.WIKITCG_EXCHANGE_ACCESS=original;else delete process.env.WIKITCG_EXCHANGE_ACCESS;});
  const sent=[];
  t.mock.method(globalThis,'fetch',async(url,args)=>{
    sent.push([args.headers,JSON.parse(args.body)]);
    return Response.json({known:1,sales:0});
  });
  const req={method:'GET',headers:{cookie:'session='+'a'.repeat(43)},query:{...input,op:'owlLedger',serial:'x'}};
  const env={trusted:true,cookie:'session'};
  const res={setHeader(){},status(n){this.n=n;return this;},end(){},json(data){this.data=data;}};
  await exchange(req,res,false,env);
  assert.equal(res.n,200);
  assert.equal(sent[0][0]['x-wiki-session'],undefined);
  assert.deepEqual(sent[0][1],{action:'owlLedger',input});
  await exchange(req,res,false,{...env,preview:true});
  assert.equal(res.n,403);
  await exchange({...req,query:{...req.query,subject:'bad!'}},res,false,env);
  assert.equal(res.n,400);
  assert.equal(sent.length,1);
});
test('night changes refresh the same registration as an ordinary market visit',()=>{
  const id='a'.repeat(20)+'zinvisible',holding={serials:{'Full Art':[id]},prints:{'Full Art':[1679]}};
  const save={collection:{q384071:holding}};
  assert.equal(nightSerials(null),'');
  assert.equal(nightSerials(save),id);
  assert.deepEqual(registeredCopies(save),{copies:[[id,'q384071','Full Art',1679]]});
  holding.serials['Full Art'].push('b'.repeat(20)+'zwood');
  assert.equal(nightSerials(save),id);
  holding.serials['Full Art'].shift();
  assert.equal(nightSerials(save),'');
});
