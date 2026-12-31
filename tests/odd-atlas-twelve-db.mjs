// Disposable PostgreSQL only. Install @electric-sql/pglite or set PGLITE_MODULE
// to its entry point. Never reads or connects to a collector's database.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';

const {PGlite}=await import(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const db=new PGlite();
const migrate=name=>db.exec(readFileSync('supabase/migrations/'+name+'.sql','utf8'));
const row=async(sql,args)=>(await db.query(sql,args)).rows[0];
const rpc=async(actor,verb,command={},token=null)=>(await row(
  'select public.wikitcg_twelve($1,$2,$3,$4) result',[actor,verb,token,JSON.stringify(command)])).result;
const status=(actor=null,issue)=>rpc(actor,'twelveStatus',{issue});
const enter=(actor,issue=1)=>rpc(actor,'twelveEnter',{issue});
const buy=(actor,token=randomUUID(),params={})=>rpc(actor,'twelveBuy',{issue:1,ask:1200,balance:1200,...params},token);
// Move only the fixture's calendar. The RPC never accepts a caller clock.
const advance=(hours,issue=1)=>db.query(`update wikitcg_live.twelve_issues set
  opens=now()-$1*interval '1 hour', ends=now()+(168-$1)*interval '1 hour' where issue=$2`,[hours,issue]);
const actors=Array.from({length:40},(_,i)=>(i+1).toString(16).padStart(64,'0'));
const [a,b]=actors;
const reservations=async()=>{
  const snapshots=await Promise.all(actors.map(actor=>status(actor)));
  return Object.fromEntries(snapshots.flatMap((s,i)=>s.number&&!s.purchased?[[s.number,actors[i]]]:[]));
};
try{
  await db.exec('create role anon;create role authenticated;create role service_role;');
  await migrate('20261207015000_wikitcg_live_exchange');
  await db.exec('grant usage on schema wikitcg_live to service_role');
  await migrate('20261213170000_wikitcg_population');
  await migrate('20270101001000_wikitcg_twelve');
  const schedule=(await db.query('select * from wikitcg_live.twelve_issues order by issue')).rows;
  assert.equal(schedule.length,52);
  const prices=JSON.parse(readFileSync('supabase/functions/wikitcg-live-exchange/prices.json','utf8'));
  const supported=new Set(Object.values(prices).join(' ').split(' '));
  const directory='games/odd-atlas/data/';
  const photographed=new Set(readdirSync(directory).filter(f=>/^articles-\d+.js$/.test(f)).flatMap(f=>{
    const text=readFileSync(directory+f,'utf8');
    return JSON.parse(text.slice(text.indexOf('push(')+5,text.lastIndexOf(')')))
      .filter(c=>c[5]).map(c=>c[0].toLowerCase());
  }));
  for(const [i,run] of schedule.entries()){
    assert(supported.has(run.subject)&&photographed.has(run.subject),run.subject);
    if(i)assert.deepEqual(run.opens,schedule[i-1].ends);
  }
  for(const role of ['anon','authenticated','service_role']){
    await db.exec('set role '+role);
    await assert.rejects(db.query('select * from wikitcg_live.twelve_entries'));
    if(role==='service_role')assert.equal((await status()).phase,'upcoming');
    else await assert.rejects(status());
    await db.exec('reset role');
  }
  assert((await enter(a)).error);
  assert((await status(a,2)).error);
  await assert.rejects(enter(null));
  await assert.rejects(enter('dealer:0'));
  await advance(1);
  const preview=await status();
  assert.equal(preview.phase,'entry');
  assert.equal(preview.subject,'q48584');
  assert.equal(preview.opens,preview.firstOpens);
  assert.equal(preview.closes-preview.opens,48*3600000);
  assert.equal(preview.ends-preview.opens,168*3600000);
  assert.equal(preview.price,1200);
  assert((await enter(a,2)).error);
  const original=await enter(a);
  assert(original.entered&&!original.number&&!original.serial);
  const drawKey=async()=>row('select draw_key from wikitcg_live.twelve_entries where owner_hash=$1',[a]);
  const key=await drawKey();
  await Promise.all(actors.map(actor=>enter(actor)));
  assert.deepEqual(await drawKey(),key);
  assert.equal((await status()).entrants,40);
  assert((await buy(b)).error);
  await advance(48);
  assert((await enter(a)).error);
  const drawn=await reservations();
  assert.equal(Object.keys(drawn).length,12);
  assert.deepEqual(await reservations(),drawn);
  assert.equal((await status()).number,null);
  const winner=drawn[1];
  const poor=randomUUID();
  const failure=await buy(winner,poor,{balance:1199});
  assert(failure.error);
  assert.deepEqual(await buy(winner,poor),failure);
  assert((await buy(winner,undefined,{ask:1})).error);
  assert((await buy(winner,undefined,{issue:2})).error);
  assert((await buy(winner,undefined,{issue:null})).error);
  assert((await buy(actors.find(x=>!Object.values(drawn).includes(x)))).error);
  // PGlite serializes concurrent calls on one connection. The database also
  // enforces the cap independently of RPC timing and the winner's device.
  const token=randomUUID();
  const [won,retry,other]=await Promise.all([buy(winner,token),buy(winner,token),buy(winner)]);
  assert.deepEqual(won,retry);
  assert(other.error);
  assert.equal(won.cash,-1200);
  const {serial}=won.add;
  assert.match(serial,/^t000001[a-f0-9]{11}01ztwelve$/);
  assert.deepEqual(won.add,{serial,grade:12,packPurchase:true,subject:'q48584',finish:'Full Art'});
  assert.equal((await status(winner)).serial,serial);
  assert.equal((await status()).serial,null);
  const occupied=await row('select * from wikitcg_live.twelve_impressions where number=1');
  await assert.rejects(db.query(`insert into wikitcg_live.twelve_impressions
    values(1,1,$1,'t000001aaaaaaaaaaa01ztwelve',1,now())`,[drawn[2]]),/duplicate key/);
  await assert.rejects(db.query(`insert into wikitcg_live.twelve_impressions
    values(1,13,$1,'t000001aaaaaaaaaaa13ztwelve',1,now())`,[drawn[2]]),/check constraint/);
  await assert.rejects(db.query('update wikitcg_live.prints set grade=9 where serial=$1',[serial]));
  await assert.rejects(db.query('update wikitcg_live.prints set serial=left(serial,20) where serial=$1',[serial]));
  await assert.rejects(db.query('delete from wikitcg_live.prints where serial=$1',[serial]));
  const fake='t000001bbbbbbbbbbb03ztwelve';
  const market=async(actor,verb,opts)=>(await row('select public.wikitcg_live_exchange($1,$2,$3,$4) result',
    [actor,verb,randomUUID(),JSON.stringify(opts)])).result;
  assert((await market(winner,'list',{ask:2000,copies:[{...won.add,serial:fake}]})).error);
  await db.query("select public.wikitcg_live_registry($1,'register',null,$2)",[winner,JSON.stringify({
    copies:[serial,fake].map(id=>[id,'q48584','Full Art',12])})]);
  assert.equal((await row('select count(*)::int n from wikitcg_live.registered_prints')).n,1);
  assert.deepEqual((await market(winner,'list',{ask:2000,copies:[won.add]})).remove,[won.add]);
  assert.deepEqual((await market(drawn[2],'buy',{serial,ask:2000,balance:3000})).add,won.add);
  assert.deepEqual(await row('select * from wikitcg_live.twelve_impressions where number=1'),occupied);
  assert((await buy(winner)).error);
  // Hold back number 3. It must pass only to the next account in draw order.
  const first=Object.entries(drawn).filter(([n])=>n!=='1'&&n!=='3');
  for(const [n,actor] of first)assert.equal((await buy(actor)).add.serial.slice(18,20),n.padStart(2,'0'));
  assert.deepEqual(await reservations(),{3:drawn[3]});
  await advance(96);
  assert((await buy(drawn[3])).error);
  const second=await reservations();
  assert.deepEqual(Object.keys(second),['3']);
  assert(!Object.values(drawn).includes(second[3]));
  await advance(144);
  const third=await reservations();
  assert.deepEqual(Object.keys(third),['3']);
  assert(![...Object.values(drawn),second[3]].includes(third[3]));
  const receipt=randomUUID();
  const last=await Promise.all([buy(second[3]),buy(third[3],receipt),buy(third[3]),
    ...actors.filter(w=>w!==third[3]).map(w=>buy(w))]);
  assert.equal(last.filter(x=>x.add).length,1);
  assert.equal(last[1].add.serial.slice(18,20),'03');
  assert.deepEqual(await buy(third[3],receipt),last[1]);
  assert.equal((await status()).phase,'sold');
  assert.equal((await status()).issued,12);
  assert.equal((await row("select count(*)::int n from wikitcg_live.prints where substr(serial,21)='ztwelve'")).n,12);
  await advance(170);
  await advance(1,2);
  assert.equal((await status()).issue,2);
  assert.equal((await status()).issued,0);
  assert.equal((await status(winner,1)).phase,'closed');
  assert.equal((await status(winner,1)).serial,serial);
  assert.deepEqual(await buy(winner,token),won);
  assert((await buy(winner)).error);
  assert((await enter(winner)).error);
  assert((await enter(winner,2)).entered);
  console.log('52 issues verified. Three draw waves, twelve numbered prints, no duplicates. Trades, registry, access, retries and rollover passed.');
}finally{
  await db.close();
}
