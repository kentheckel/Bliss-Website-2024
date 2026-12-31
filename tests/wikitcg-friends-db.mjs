// Run against disposable in-memory Postgres with @electric-sql/pglite installed.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {PGlite}=await import(process.env.PGLITE_MODULE||'@electric-sql/pglite');
const db=new PGlite();
try{
await db.exec(`create schema wikitcg_live; create role anon;create role authenticated;create role service_role;
 create table wikitcg_live.profiles(owner_hash text primary key,name text,avatar text,stats jsonb);
 create table wikitcg_live.showcase(owner_hash text,subject text,serial text,finish text,grade int);`);
for(const path of [
  "supabase/migrations/20261230015350_wikitcg_friend_tables.sql",
  "supabase/migrations/20261230015400_wikitcg_friend_profiles.sql",
  "supabase/migrations/20261230015408_wikitcg_friend_pin_activity.sql",
  "supabase/migrations/20261230025543_wikitcg_collector_view.sql",
  "supabase/migrations/20261230035626_wikitcg_friend_directory.sql",
  "supabase/migrations/20261230042924_wikitcg_friend_actions.sql",
  "supabase/migrations/20261230043037_wikitcg_friend_service.sql",
  "supabase/migrations/20261231010000_wikitcg_friend_identity.sql"
])await db.exec(readFileSync(path,'utf8'));
const a='a'.repeat(64), b='b'.repeat(64), c='c'.repeat(64);
const copy={subject:'luna',serial:'testserial123456',grade:1123,finish:'Standard'};
const snap={revision:1,totals:{total:1},inventory:[copy],held:[copy.serial],eligible:[copy.serial],books:[],wishes:['luna'],events:[]};
const run=async(user,op,body={})=>(await db.query("select public.wikitcg_social($1,$2,$3) as data",[user,op,JSON.stringify({snapshot:snap,...body})])).rows[0].data;
const A=(await run(a,'home')).me, B=(await run(b,'home')).me;
await db.query("insert into wikitcg_live.profiles values ($1,'Test','', '{}')",[a]);
await db.exec("insert into wikitcg_live.profiles values ('dealer:Test Dealer','Test Dealer','', '{}')");
assert.deepEqual((await run(c,'search',{q:'tes'})).people.map(p=>p.id),[A.id]);
assert((await run(a,'request',{id:(await db.query("select md5('profile/dealer:Test Dealer') as id")).rows[0].id})).error);
assert.match((await run(b,'request',{id:A.id})).error,/display name/);
assert.equal((await run(a,'home')).incoming.length,0);
assert.equal((await run(b,'search',{q:A.code})).people.length,1);
assert.equal((await run(b,'profile',{id:A.id})).collection,null);
await run(a,'privacy',{sharing:true,activity:true});
await run(a,'request',{id:B.id});
assert((await run(a,'accept',{id:B.id})).error);
assert.equal((await run(b,'home')).incoming.length,1);
assert.equal((await run(b,'profile',{id:A.id})).collection,null);
assert.match((await run(b,'accept',{id:A.id})).error,/display name/);
await db.query("insert into wikitcg_live.profiles values ($1,'Collector bbbbbb','', '{}')",[b]);
assert.match((await run(b,'accept',{id:A.id})).error,/display name/);
await db.query("update wikitcg_live.profiles set name='Field Atlas' where owner_hash=$1",[b]);
const sender=(await run(b,'home')).incoming[0];
assert.equal(sender.name,'Test');
assert.ok(sender.connectedAt);
assert.equal((await run(b,'accept',{id:A.id})).ok,true);
await db.query("update wikitcg_live.profiles set name='New name' where owner_hash=$1",[a]);
assert.equal((await run(b,'home')).friends[0].name,'New name');
const pins=async()=>db.query("insert into wikitcg_live.showcase values ($1,'luna',$2,'Standard',1123)",[a,copy.serial]);
await pins();
assert.equal((await run(b,'home')).events[0].copy.serial,copy.serial);
assert.equal((await run(b,'profile',{id:A.id})).collection[0].serial,copy.serial);
assert.equal((await run(c,'profile',{id:A.id})).collection,null);
assert.equal((await run(b,'summary')).unread,1);
await run(b,'seen',{through:100});
assert.equal((await run(b,'summary')).unread,0);
const reaction={id:A.id,serial:copy.serial,emoji:'🔥'};
assert((await run(c,'react',reaction)).error);
await run(b,'react',reaction);
assert.equal((await run(a,'home')).events[0].kind,'reaction');
assert.equal((await run(a,'profile',{id:A.id})).reactions[copy.serial][0].count,1);
await run(b,'react',reaction);
assert.deepEqual((await run(a,'profile',{id:A.id})).reactions,{});
await run(a,'privacy',{sharing:false,activity:false});
await run(a,'mark',{serial:copy.serial,enabled:true});
assert.equal((await run(b,'profile',{id:A.id})).forTrade.length,1);
assert.equal((await run(b,'profile',{id:A.id})).collection,null);
assert.equal((await run(c,'profile',{id:A.id})).forTrade.length,0);
assert.equal((await run(a,'status',{serial:copy.serial})).pinned,true);
let link=await run(a,'share',{serial:copy.serial});
assert.equal((await run(b,'shared',link)).copy.serial,copy.serial);
await run(b,'unshare',{serial:copy.serial});
assert.equal((await run(c,'shared',link)).copy.serial,copy.serial);
await run(a,'unshare',{serial:copy.serial});
assert((await run(b,'shared',link)).error);
assert((await run(c,'share',{serial:'not-held'})).error);
link=await run(a,'share',{serial:copy.serial});
await run(a,'refresh',{snapshot:{...snap,revision:2,inventory:[],eligible:[],held:[]}});
assert((await run(b,'shared',link)).error);
assert((await run(a,'share',{serial:copy.serial})).error);
await run(b,'remove',{id:A.id});
assert.equal((await run(b,'home')).events.length,0);
assert.equal((await run(b,'profile',{id:A.id})).forTrade.length,0);
await db.query("insert into wikitcg_live.showcase values ($1,'cube','secondprint01','Full Art',22)",[a]);
assert.deepEqual((await run(c,'profile',{id:A.id})).pins.map(c=>c.serial),['secondprint01',copy.serial]);
await db.exec("set role authenticated");
await assert.rejects(()=>run(a,'home'),/permission denied/);
console.log('Social RPC: confirmed visibility, reactions, no self approval, stale sync, links and revocation OK.');
} catch(e){console.error(e.message,e.where,e.position,e.detail);process.exitCode=1;}finally{await db.close()}
