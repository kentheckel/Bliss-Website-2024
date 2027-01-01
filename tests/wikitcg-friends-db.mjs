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
  "supabase/migrations/20261231214151_wikitcg_collector_identity_fields.sql",
  "supabase/migrations/20261231224245_wikitcg_collector_public_identity.sql",
  "supabase/migrations/20261231224252_wikitcg_collector_pin.sql",
  "supabase/migrations/20261231224302_wikitcg_collector_inbox_display.sql",
  "supabase/migrations/20270101004545_wikitcg_collector_directory_actions.sql",
  "supabase/migrations/20270101004548_wikitcg_collector_profile_views.sql",
  "supabase/migrations/20270101004647_wikitcg_collector_sharing_revision.sql"
])await db.exec(readFileSync(path,'utf8'));
const a='a'.repeat(64), b='b'.repeat(64), c='c'.repeat(64);
const copy={subject:'luna',serial:'testserial123456',grade:1123,finish:'Standard'};
const snap={revision:1,totals:{total:1},inventory:[copy],held:[copy.serial],eligible:[copy.serial],books:[],wishes:['luna'],events:[]};
const run=async(user,op,body={})=>(await db.query("select public.wikitcg_social($1,$2,$3) as data",[user,op,JSON.stringify({snapshot:snap,...body})])).rows[0].data;
const A=(await run(a,'home')).me, B=(await run(b,'home')).me;
await db.query("insert into wikitcg_live.profiles values ($1,'Test','', '{}')",[a]);
assert.equal((await run(c,'search',{q:'tes'})).people[0].id,A.id);
assert.equal((await run(b,'search',{q:A.code})).people.length,1);
assert.equal((await run(b,'profile',{id:A.id})).collection,null);
await run(a,'privacy',{sharing:true,activity:true});
await run(a,'request',{id:B.id});
assert((await run(a,'accept',{id:B.id})).error);
assert.equal((await run(b,'home')).incoming.length,1);
assert.equal((await run(b,'profile',{id:A.id})).collection,null);
await run(b,'accept',{id:A.id});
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
const d='d'.repeat(64), e='e'.repeat(64);
const D=(await run(d,'home')).me, E=(await run(e,'home')).me;
const expected=p=>({name:p.name,avatar:p.avatar,about:p.about,theme:p.theme});
const update={id:D.id,name:'River',avatar:'',about:'Ice collector',theme:'Ocean',expected:expected(D)};
assert.equal((await run(d,'inbox')).needsName,true);
assert.ok((await run(e,'identity',update)).error);
assert.equal((await run(d,'identity',update)).about,update.about);
assert.ok((await run(d,'identity',update)).error);
assert.equal((await run(d,'inbox')).needsName,false);
assert.ok((await run(d,'askName',{id:E.id})).error);
await run(d,'request',{id:E.id});
assert.equal((await run(e,'inbox')).sender.name,'River');
const invitation=(await run(e,'home')).incoming[0];
assert.ok(invitation.connectedAt);
assert.equal(invitation.requestedByMe,false);
assert.equal(invitation.theme,'Ocean');
await run(e,'accept',{id:D.id});
for(let i=0;i<2;i++)assert.ok((await run(d,'askName',{id:E.id})).ok);
assert.equal((await run(e,'home')).events.filter(x=>x.kind==='askName').length,1);
assert.ok((await run(e,'identity',{...update,name:'Sage',id:E.id,expected:expected(E)})).code);
assert.equal((await run(e,'home')).events.filter(x=>x.kind==='askName').length,0);
assert.ok((await run(d,'askName',{id:E.id})).error);
const inventory=[copy,...[1,2,3].map(n=>({...copy,serial:'testserial12345'+n}))];
const held=inventory.map(c=>c.serial);
const exhibits=[{name:'Spotlight',items:[copy]}];
const snapshot={...snap,revision:2,inventory,held,exhibits};
const pin=(serial,enabled=true)=>run(d,'pin',{snapshot,serial,enabled});
assert.ok((await pin('notmyprint123')).error);
for(const serial of held.slice(0,3))assert.ok((await pin(serial)).ok);
assert.ok((await pin(held[3])).error);
assert.ok((await pin(held[0])).ok);
assert.ok((await run(d,'feature',{snapshot,serial:held[0]})).ok);
assert.ok((await run(d,'feature',{snapshot,serial:held[3]})).error);
for(const who of [e,c]){
 const view=await run(who,'profile',{id:D.id});
 assert.equal(view.pins.length,3);
 assert.equal(view.pins[0].serial,held[0]);
 assert.equal(view.featured,held[0]);
 assert.equal(view.collection,null);
 assert.deepEqual(view.exhibits,exhibits);
 assert.equal(view.connectedAt!==null,who===e);
}
assert.equal((await run(e,'home')).friends[0].featured,held[0]);
assert.ok((await pin(held[1],false)).ok);
assert.ok((await pin(held[1],false)).ok);
assert.ok((await run(d,'display',{snapshot:{...snapshot,revision:3,inventory:inventory.slice(2),held:held.slice(2),exhibits:[]}})).ok);
const remaining=await run(e,'profile',{id:D.id});
assert.equal(remaining.featured,held[2]);
assert.equal(remaining.pins.length,1);
assert.deepEqual(remaining.exhibits,[]);
assert.ok((await run(d,'sharing',{sharing:true,activity:true})).error);
assert.equal((await run(e,'profile',{id:D.id})).sharing,false);
await db.exec("set role authenticated");
await assert.rejects(()=>run(a,'home'),/permission denied/);
console.log('Social RPC: confirmed visibility, reactions, no self approval, stale sync, links and revocation OK.');
} catch(e){console.error(e.message,e.where,e.position,e.detail);process.exitCode=1;}finally{await db.close()}
