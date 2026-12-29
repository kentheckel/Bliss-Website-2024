import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exchange} from '../server/wikitcg.js';

test('Only a matching authenticated read can omit the snapshot',async t=>{
  const original=process.env.WIKITCG_EXCHANGE_ACCESS;
  process.env.WIKITCG_EXCHANGE_ACCESS='local-fixture';
  t.after(()=>{
    if(original===undefined)delete process.env.WIKITCG_EXCHANGE_ACCESS;
    else process.env.WIKITCG_EXCHANGE_ACCESS=original;
  });
  const cloud={owner:'test',revision:42,snapshot:JSON.stringify({version:7,collectorFormat:8,wallet:{cents:123}})};
  const upstream=t.mock.method(globalThis,'fetch',async()=>Response.json(cloud));
  async function read(revision,signedIn=true){
    const req={method:'GET',headers:{'x-wiki-revision':revision,cookie:signedIn?'test='+'a'.repeat(43):''}};
    const res={setHeader(k,v){assert.match(v,/no-store/);},status(status){this.code=status;return this;},json(body){this.body=body;}};
    await exchange(req,res,true,{trusted:true,cookie:'test',preview:true});
    return res;
  }
  assert.equal((await read('42',false)).code,401);
  assert.equal(upstream.mock.callCount(),0);
  assert.deepEqual((await read('42')).body,{owner:'test',revision:42,unchanged:true});
  for(const rev of ['41',undefined]){
    const result=await read(rev);
    assert.equal(result.code,200);
    assert.deepEqual(JSON.parse(result.body.snapshot),{version:8,wallet:{cents:123}});
  }
  assert.equal(upstream.mock.callCount(),3);
});
