import test from 'node:test';
import assert from 'node:assert/strict';
import {issue,rising} from '../server/wikitcg-press.js';
test('Gazette requires rising views on two consecutive ranked days',async()=>{
  const read=async url=>{
    const [year,month,day]=url.split('/').slice(-3);
    return {ok:day!=='19',json:async()=>({items:[{year,month,day,articles:[
      {article:'Earth',views:Number(day)*500},{article:'Sun',views:500},{article:'missing_subject',views:Number(day)*900}
    ]}]})};
  };
  const result=await issue(read,Date.parse('2026-12-20T01:00:00Z'));
  assert.equal(result.publication,'2026-12-18');
  assert.deepEqual(result.stories,[{id:'q2',views:9000,before:8500,gain:500}]);
  assert.deepEqual(rising([{article:'Sun',views:500}],[]),[]);
  assert.equal(await issue(async()=>({ok:false})),null);
});
