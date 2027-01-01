// Disposable Postgres only. Install @electric-sql/pglite or set PGLITE_MODULE to its entry point.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const {PGlite}=await import(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const db=new PGlite();
const me='a'.repeat(64),other='b'.repeat(64);
const serial=i=>'p'+String(i).padStart(19,'0');
const copy=[serial(1)+'zice','cube','Full Art',0];
const rpc=async(actor,op,body={})=>(await db.query(
  'select public.wikitcg_pull_book($1,$2,null,$3) result',[actor,op,JSON.stringify(body)]
)).rows[0].result;
const record=copies=>rpc(me,'recordPulls',{copies});
const book=subject=>rpc(me,'pullBook',{subject});
const empty={low:[],high:[],total:0};
try{
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema wikitcg_live;
    grant usage on schema wikitcg_live to service_role;
    set time zone 'Pacific/Kiritimati';
  `);
  await db.exec(readFileSync('supabase/migrations/20270101151000_wikitcg_pull_book.sql','utf8'));
  for(const role of ['anon','authenticated']){
    await db.exec('set role '+role);
    await assert.rejects(book(),{code:'42501'});
    await assert.rejects(record([copy]),{code:'42501'});
    await db.exec('reset role');
  }
  await db.exec('set role service_role');
  await assert.rejects(db.query('select * from wikitcg_live.pull_book'),{code:'42501'});
  await assert.rejects(db.query('delete from wikitcg_live.pull_book'),{code:'42501'});
  for(const actor of [null,'dealer:Sample','a'.repeat(63),'g'.repeat(64)]){
    await assert.rejects(rpc(actor,'pullBook'),/Sign in/);
    await assert.rejects(rpc(actor,'recordPulls',{copies:[copy]}),/Sign in/);
  }
  await assert.rejects(rpc(me,'other'),/Unknown operation/);
  await assert.rejects(record('oops'),/Invalid copies/);
  await assert.rejects(book('cube!'),/Invalid subject/);
  assert.deepEqual(await book(),empty);

  // Malformed items must not suppress the valid pulls in the same save.
  const badSerial=['1'.repeat(20),'p1',serial(3)+'1',serial(4)+'z',serial(5)+'z'+'a'.repeat(16)];
  const invalid=[
    null,{},'broken',[],[serial(33),'cube','Standard',8,'extra'],
    ...badSerial.map(s=>[s,'cube','Standard',100]),
    ...['','A name','a'.repeat(65),123].map(id=>[serial(6),id,'Standard',99]),
    ...[null,-1,0.5,'2',1000000,1e12].map(grade=>[serial(7),'cube','Standard',grade]),
    [serial(8),'cube','Foil',200]
  ];
  const top=[serial(2),'cube','Archive',999999];
  const day=(await db.query("select (now() at time zone 'UTC')::date::text d")).rows[0].d;
  assert.deepEqual(await record([...invalid,copy,copy,top]),{ok:true,inserted:2});
  assert.deepEqual(await record([copy,top]),{ok:true,inserted:0});
  assert.equal((await rpc(other,'recordPulls',{copies:[[copy[0],'luna','Standard',10]]})).inserted,0);
  const low=[['cube','Full Art',0,'zice',day],['cube','Archive',999999,'',day]];
  assert.deepEqual(await book(),{low,high:[...low].reverse(),total:2});
  assert.deepEqual(await book('luna'),empty);

  const finishes=['Standard','Holographic','Illustrator'];
  const more=Array.from({length:210},(_,i)=>[serial(i+100),'luna',finishes[i%3],i+1]);
  assert.equal((await record(more)).inserted,210);
  const all=await book(),luna=await book('luna');
  assert.equal(all.total,212);
  assert.equal(luna.total,210);
  for(const [data,first,last] of [[all,0,999999],[luna,1,210]]){
    assert.equal(data.low.length,100);
    assert.equal(data.high.length,100);
    assert.equal(data.low[0][2],first);
    assert.equal(data.high[0][2],last);
    assert.ok(data.low.every((r,i)=>!i||r[2]>=data.low[i-1][2]));
    assert.ok(data.high.every((r,i)=>!i||r[2]<=data.high[i-1][2]));
    assert.doesNotMatch(JSON.stringify(data),/[a-f0-9]{19}/,'no serial, handle or fingerprint in response');
  }
  assert.deepEqual(await book('cube'),{low,high:[...low].reverse(),total:2});
  await db.exec('reset role');
  const row=(await db.query('select * from wikitcg_live.pull_book where grade=0')).rows[0];
  assert.deepEqual(Object.keys(row).sort(),['day','fingerprint','finish','grade','subject','suffix']);
  assert.equal(row.fingerprint,(await db.query('select md5($1) hash',[copy[0]])).rows[0].hash);
  console.log('Pull history validation, privacy, replay protection, rankings and role grants passed.');
}finally{
  await db.close();
}
