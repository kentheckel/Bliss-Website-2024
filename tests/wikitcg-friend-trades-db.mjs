// In-memory Postgres only. Run with @electric-sql/pglite installed or PGLITE_MODULE configured.
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
const {PGlite}=await import(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const db=new PGlite();
try{
  await db.exec(`begin;
    create schema wikitcg_live; create role anon; create role authenticated; create role service_role;
    grant usage on schema wikitcg_live to service_role;
    create table wikitcg_live.profiles(owner_hash text primary key,name text,avatar text,stats jsonb);
    create table wikitcg_live.showcase(owner_hash text,subject text,serial text,finish text,grade int);
    create table wikitcg_live.prints(serial text primary key,subject text not null,finish text not null,
      grade int not null check(grade between 0 and 999999),owner_hash text not null, ask int, listed_at timestamptz,
      retired boolean not null default false,pack_purchase boolean not null default false,expires_at timestamptz);
    create table wikitcg_live.receipts(owner_hash text,token uuid,result jsonb, primary key(owner_hash,token));
    create table wikitcg_live.swap_pickup(serial text primary key,recipient text);
    create table wikitcg_live.auction_lots(serial text,delivered boolean);
    create table wikitcg_live.auction_notices(recipient text,message text);`);
  for(const file of [
  "20261230015350_wikitcg_friend_tables",
  "20261230015400_wikitcg_friend_profiles",
  "20261230015408_wikitcg_friend_pin_activity",
  "20261230025543_wikitcg_collector_view",
  "20261230035626_wikitcg_friend_directory",
  "20261230042924_wikitcg_friend_actions",
  "20261230043037_wikitcg_friend_service",
  "20261230043521_wikitcg_friend_trades"
])
    await db.exec(readFileSync('supabase/migrations/'+file+'.sql','utf8'));
  const a='a'.repeat(64), b='b'.repeat(64), c='c'.repeat(64);
  const piece=(id,grade)=>({subject:id,serial:'testserial000'+id,grade,finish:'Full Art'});
  const wanted=piece('luna',50), give=[piece('canoe',100),piece('moon',222),piece('squid',300)];
  const copies=give.map((p,i)=>({...p,packPurchase:i===1}));
  const snap={inventory:[wanted],revision:1,eligible:[wanted.serial],held:[wanted.serial],events:[],books:[],wishes:[],totals:{}};
  const social=async(user,op,body={})=>(await db.query('select public.wikitcg_social($1,$2,$3) data',
    [user,op,JSON.stringify({snapshot:snap,...body})])).rows[0].data;
  const read=async(user)=>(await db.query("select public.wikitcg_friend_trades($1,'friendOffers',null,'{}') data",[user])).rows[0].data;
  const trade=async(user,input,token=randomUUID())=>(await db.query("select public.wikitcg_friend_trades($1,'friendTrade',$2,$3) data",
    [user,token,JSON.stringify(input)])).rows[0].data;
  const claim=(user,serial,token)=>trade(user,{verb:'collect',serial},token);
  const A=(await social(a,'home')).me, B=(await social(b,'home')).me;
  await db.query("insert into wikitcg_live.profiles values ($1,'Collector A','','{}'),($2,'Collector B','','{}')",[a,b]);
  const send={verb:'send',seller:B.id,wanted,copies};
  const mark=enabled=>social(b,'mark',{serial:wanted.serial,enabled});
  await social(a,'request',{id:B.id});
  assert((await trade(a,send)).error);
  await social(b,'accept',{id:A.id});
  assert((await trade(a,send)).error);
  await mark(true);
  assert((await trade(a,{...send,wanted:{...wanted,grade:3}})).error);
  assert((await trade(c,send)).error);
  assert((await trade(a,{...send,copies:[copies[0],copies[0]]})).error);
  assert.equal((await read(a)).offers.length,0);
  await db.query("insert into wikitcg_live.prints(serial,subject,finish,grade,owner_hash,ask) values($1,$2,$3,$4,$5,10)",
    [copies[2].serial,copies[2].subject,copies[2].finish,copies[2].grade,a]);
  assert((await trade(a,send)).error);
  assert.equal((await db.query('select count(*) n from wikitcg_live.prints')).rows[0].n,1);
  await db.query('update wikitcg_live.prints set ask=null');
  const sendToken=randomUUID(), sent=await trade(a,send,sendToken);
  assert.deepEqual(sent,{cash:0,remove:copies});
  assert.deepEqual(await trade(a,send,sendToken),sent);
  assert((await trade(a,send)).error);
  assert.deepEqual(await read(c),{offers:[],pickups:[]});
  const inbox=await read(b);
  assert.equal(inbox.offers.length,1);
  const offer=inbox.offers[0];
  assert.equal(offer.other,A.id);assert.equal(offer.otherName,'Collector A');assert.equal(offer.status,'open');
  assert.deepEqual(offer.give,give);assert.deepEqual(offer.wanted,wanted);
  assert(!JSON.stringify(offer).includes(a));
  const accept={verb:'accept',id:offer.id,wanted,copies:[{...wanted,packPurchase:false}]};
  assert((await trade(a,accept)).error);
  assert((await trade(c,accept)).error);
  assert((await trade(b,{...accept,copies:[copies[0]]})).error);
  assert((await trade(b,{verb:'withdraw',id:offer.id})).error);
  await mark(false);
  assert((await trade(b,accept)).error);
  await mark(true);
  const token=randomUUID(),accepted=await trade(b,accept,token);
  assert.deepEqual(accepted,{cash:0,remove:accept.copies});
  assert.deepEqual(await trade(b,accept,token),accepted);
  assert((await trade(b,accept)).error);
  assert((await trade(a,{verb:'withdraw',id:offer.id})).error);
  assert.equal((await read(a)).offers[0].status,'accepted');
  assert.deepEqual((await read(a)).pickups,[wanted]);
  assert.equal((await read(b)).pickups.length,3);
  assert.equal((await social(a,'profile',{id:B.id})).forTrade.length,0);
  assert((await claim(b,wanted.serial)).error);
  assert((await claim(c,wanted.serial)).error);
  const receipt=randomUUID(),picked=await claim(a,wanted.serial,receipt);
  assert.deepEqual(picked,{cash:0,add:accept.copies[0]});
  assert.deepEqual(await claim(a,wanted.serial,receipt),picked);
  assert((await claim(a,wanted.serial)).error);
  for(const p of copies) assert.deepEqual((await claim(b,p.serial)).add,p);
  assert.equal((await read(b)).pickups.length,0);

  const back={verb:'send',seller:A.id,wanted,copies};
  await social(a,'mark',{serial:wanted.serial,enabled:true});
  for(const action of ['decline','withdraw','expiry','remove']) {
    assert.deepEqual(await trade(b,back),sent);
    const id=(await read(b)).offers.find(o=>o.status==='open').id;
    if(action==='expiry'||action==='remove'){
      if(action==='remove'){
        await social(a,'remove',{id:B.id});
        await social(b,'request',{id:A.id});
        await social(a,'accept',{id:B.id});
      }else await db.query("update wikitcg_live.friend_offers set expires=now()-interval '1 minute' where id=$1",[id]);
      assert.equal((await read(b)).offers.find(o=>o.id===id).status,'expired');
      assert((await trade(a,{...accept,id})).error);
    }
    const by=action==='decline'?a:b;
    assert.deepEqual(await trade(by,{verb:by===a?'decline':'withdraw',id}),{cash:0});
    for(const p of copies) assert.deepEqual((await claim(b,p.serial)).add,p);
    assert.equal((await read(a)).pickups.length,0);
    assert.equal((await read(b)).pickups.length,0);
  }
  assert.equal((await db.query('select count(*) n from wikitcg_live.prints where ask is not null')).rows[0].n,0);
  await db.exec('set role service_role');
  assert.deepEqual(await read(c),{offers:[],pickups:[]});
  for(const role of ['anon','authenticated']){
    await db.exec('savepoint denied; set role '+role);
    await assert.rejects(()=>read(a),/permission denied/);
    await db.exec('rollback to denied');
  }
  console.log('Private escrow: friends, opt-in, all-or-nothing, retry, receipts, claims, expiry, unfriend, decline, withdraw and access checks passed.');
} catch(e){console.error(e.message,e.where,e.position,e.detail,e.stack);process.exitCode=1;}
finally{await db.exec('rollback');await db.close();}
