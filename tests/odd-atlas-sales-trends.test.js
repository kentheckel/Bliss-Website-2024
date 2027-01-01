import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

process.env.TZ='America/New_York';
const window={};
vm.runInNewContext(readFileSync(new URL('../games/odd-atlas/sales-trends.js',import.meta.url),'utf8'),{window});
const {summarize,buckets,periods}=window.WikiSaleTrends;
const hour=3600000;
const receipt=(time,price)=>({time,sale:{price}});

test('Repeated and skipped local hours stay in the correct calendar day',()=>{
  for(const [now,duration] of [[new Date(2027,2,15),23],[new Date(2027,10,8),25]]){
    // The two repeated 1:30 AMs in November must each count once.
    const start=+now-duration*hour;
    const rows=[receipt(start-1,1),receipt(start,2),receipt(start+1.5*hour,4),
      receipt(start+2.5*hour,8),receipt(+now-1,16),receipt(+now,32)];
    const yesterday=summarize(rows,'yesterday',+now);
    assert.equal(yesterday.sum,30);
    assert.equal(yesterday.end-yesterday.start,duration*hour);
    assert.equal(buckets(yesterday).reduce((n,b)=>n+b.earned,0),30);
    assert.equal(summarize(rows,'today',+now).sum,32);
    assert.equal(summarize(rows,'day',+now).sum,duration===25?60:63);
  }
});

test('Every period reconciles chart totals to all matching receipts, including the final instant',()=>{
  const now=+new Date(2028,2,1,0,0,0);
  const rows=[receipt(+new Date(2024,0,1),1),receipt(+new Date(2027,11,31),2),
    receipt(+new Date(2028,1,29),4),receipt(now-1,8),receipt(now,16)];
  for(const period of Object.keys(periods)){
    const summary=summarize(rows,period,now), bins=buckets(summary);
    assert.ok(bins.length<=12,period);
    assert.equal(bins.reduce((n,b)=>n+b.earned,0),summary.sum,period);
    assert.equal(bins.reduce((n,b)=>n+b.count,0),summary.selected.length,period);
    assert.equal(bins.at(-1).until,summary.end,period);
  }
  assert.equal(summarize(rows,'lastMonth',now).sum,12);
  assert.equal(summarize(rows,'thisWeek',now).sum,28);
  assert.equal(summarize(rows,'thisMonth',now).sum,16);
  assert.equal(buckets(summarize(rows,'day',now)).length,8);
  assert.equal(buckets(summarize([receipt(0,100)],'all',now)).length,0);
});
