import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {loadAtlas,read} from '../scripts/atlas-fixture.mjs';
import {translateSnapshot} from '../server/wikitcg.js';
import {claimPreviewBinder} from '../server/wikitcg-transfer.js';
import {readSnapshot,writeSnapshot,saveBody} from '../supabase/functions/wikitcg-live-exchange/snapshots.js';

// Exercise the deployed handler's packet logic in Node without a Deno listener,
// service credentials, requests or player accounts. Every fetch is mocked below.
const jobs=[];
globalThis.Deno={env:{get:()=> 'synthetic'},serve(){}};
globalThis.EdgeRuntime={waitUntil:job=>jobs.push(job)};
const {exchangePacket}=await import('../supabase/functions/wikitcg-live-exchange/index.ts');
const {OddEngine:engine}=loadAtlas();
const session='x'.repeat(43);
const owner='synthetic';
const serial=n=>String(n).padStart(20,'0');
const holding=(...ids)=>({
  Standard:ids.length,Holographic:0,Illustrator:0,Archive:0,'Full Art':0,
  serials:{Standard:ids.map(serial)},prints:{Standard:ids}
});
function fixture(){
  const state=structuredClone(engine.state);
  // The exchange retains the wire version when decoding for a transaction.
  state.version=10;
  state.collection={luna:{...holding(1,2), purchased:{Standard:1}},paperclip:holding(3)};
  state.story={myPackPrints:[serial(1),serial(2),serial(3)],
    binderFiles:{books:{test:{luna:serial(1),paperclip:serial(3)}},loose:[serial(2)]}};
  state.wallet.cents=200;
  state.wallet.deckHonors={test:{cents:5,seen:true}};
  return state;
}
const listed={subject:'luna',finish:'Standard',serial:serial(2),grade:2};
const listing={action:'list',input:{copies:[listed],ask:12}};
function cloud(t,state){
  const db={record:{owner,revision:1,snapshot:writeSnapshot(state)},writes:[],ledger:[],social:[]};
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    if(url.endsWith('op=save')){
      if(!options.body)return Response.json(db.record);
      const update=JSON.parse(options.body);
      if(db.reject===db.record.revision || update.revision!==db.record.revision || update.owner!==owner){
        return Response.json({error:'synthetic conflict'},{status:409});
      }
      db.record={...update,revision:update.revision+1};
      db.writes.push(db.record);
      return Response.json({revision:db.record.revision});
    }
    const req=JSON.parse(options.body);
    if(url.endsWith('/wikitcg_social')||url.endsWith('/wikitcg_social_wire')){
      db.social.push(req.command.snapshot);
      if(req.operation==='profile'){
        db.lastProfileRequest=req.command;
        return Response.json(db.profile);
      }
      return Response.json({ok:true});
    }
    db.ledger.push(req);
    if(req.operation==='list')return Response.json({remove:req.command.copies,cash:0});
    if(req.operation==='friendTrade')return Response.json({add:{...listed,packPurchase:true},cash:0});
    return Response.json({ok:true});
  });
  db.call=async packet=>{
    const result=await exchangePacket({revision:db.record.revision,...packet},session);
    await Promise.all(jobs.splice(0));
    return {status:result.status,data:await result.json()};
  };
  return db;
}

test('old and compact cloud envelopes preserve exact client bytes, order and ownership',()=>{
  for(let version=1;version<=10;version++){
    const save={...fixture(),version};
    const snapshot=version===10?engine.serializeSave({...save,version:9}):JSON.stringify(save);
    const client={owner,revision:111,snapshot};
    const wire=translateSnapshot(client,true);
    assert.equal(JSON.parse(wire.snapshot).version,Math.min(7,version));
    assert.deepEqual(translateSnapshot(wire,false),client);
    assert.deepEqual(readSnapshot(wire.snapshot),save);
    assert.equal(writeSnapshot(save),wire.snapshot);
  }
});

test('a doubled collection stays compact during account and profile sync and reaches the registry intact',async t=>{
  const save=fixture(),books=save.story.binderFiles.books;
  const db=cloud(t,{...save,version:9});
  let total=3;
  for(let i=2;i<22758;i++){
    const id='test'+i,first=i*2;
    const item=save.collection[id]=i%4===0?holding(first,first+1):holding(first);
    save.story.myPackPrints.push(...item.serials.Standard);
    (books['book'+Math.floor(i/25)]??={})[id]=serial(first);
    total+=item.Standard;
  }
  const snapshot=engine.serializeSave({...save,version:9});
  const proposal=translateSnapshot({snapshot,revision:1,owner},true);
  assert.ok(JSON.stringify(save).length>3_000_000);
  assert.ok(proposal.snapshot.length<3_000_000);
  assert.ok(Buffer.byteLength(saveBody(proposal))<4_400_000);
  assert.equal((await db.call({action:'write',data:proposal})).status,200);
  assert.equal(db.social.at(-1).rowsV1.length,total);
  assert.equal(db.social.at(-1).inventory,undefined);
  assert.equal(db.social.at(-1).totals.total,total);
  const read=await db.call({action:'read'});
  assert.equal(translateSnapshot(read.data,false).snapshot,snapshot);
  const restored=engine.parseSave(snapshot);
  assert.equal(Object.keys(restored.collection).length,22758);
  assert.deepEqual(structuredClone(restored.story),save.story);
  assert.equal((await db.call({action:'browse'})).status,200);
  assert.equal(db.ledger.find(r=>r.operation==='register').command.copies.length,total);
  assert.equal(db.ledger.find(r=>r.operation==='browse').command.total,total);
});

test('a compact signed hold replays once after interrupted delivery, with exact filed and purchased prints',async t=>{
  const save=fixture(),db=cloud(t,save);
  assert.equal((await db.call({...listing,revision:0})).status,409);
  const blocked=await db.call({action:'list',input:{copies:[{...listed,serial:serial(1)}],ask:12}});
  assert.match(blocked.data.error,/binder/);
  assert.equal(db.writes.length,0);
  db.reject=2;
  assert.equal((await db.call(listing)).status,409);
  const pending=readSnapshot(db.record.snapshot);
  assert.ok(pending.wallet.marketHold);
  assert.deepEqual(pending.collection,save.collection);
  assert.equal(db.ledger[0].command.copies[0].packPurchase,true);
  delete db.reject;
  const retry=await db.call({action:'read'});
  assert.equal(retry.status,200);
  assert.equal(db.ledger[0].token,db.ledger[1].token);
  const done=readSnapshot(retry.data.snapshot);
  assert.equal(done.wallet.marketStamp,db.ledger[0].token);
  assert.equal(done.wallet.marketHold,undefined);
  assert.deepEqual(done.collection.luna.serials.Standard,[serial(1)]);
  assert.equal(done.collection.luna.purchased.Standard,0);
  assert.deepEqual(done.story,save.story);
  assert.equal(db.social.at(-1).inventory.length,2);
  assert.equal(db.social.at(-1).eligible.length,0);
  const back=await db.call({action:'friendTrade',input:{verb:'collect',serial:listed.serial}});
  assert.equal(back.status,200);
  const client=translateSnapshot(back.data.remote,false);
  assert.deepEqual(structuredClone(engine.parseSave(client.snapshot).collection),save.collection);
  assert.deepEqual(readSnapshot(back.data.remote.snapshot).story,save.story);
  for(const update of db.writes){
    const raw=JSON.parse(update.snapshot);
    assert.equal(raw.version,7);
    assert.equal(raw.collectorFormat,10);
    assert.equal(raw.collection.rows.length,2);
  }
});

test('stale, malformed, unsupported and oversized writes cannot replace a compact account',async t=>{
  const save=fixture(),db=cloud(t,save);
  const write=(snapshot,extra)=>db.call({action:'write',data:{...db.record,snapshot,...extra}});
  assert.equal((await write(db.record.snapshot,{revision:0})).status,409);
  assert.equal((await write(db.record.snapshot,{owner:'another'})).status,409);
  assert.equal((await write(writeSnapshot({...save,version:9}))).status,409);
  assert.equal((await write(writeSnapshot({...save,wallet:{...save.wallet,marketStamp:'other'}}))).status,409);
  for(const key of ['wallet','pocket','story','rewards','collection','packsOpened','sound']){
    const incomplete=JSON.parse(db.record.snapshot);
    delete incomplete[key];
    assert.equal((await write(JSON.stringify(incomplete))).status,400,key);
  }
  const corrupt=JSON.parse(db.record.snapshot);
  corrupt.collection.rows.push(['broken','bad']);
  assert.equal((await write(JSON.stringify(corrupt))).status,400);
  assert.equal((await write(JSON.stringify({...corrupt,collectorFormat:11}))).status,400);
  assert.equal((await write('x'.repeat(3_000_001))).status,413);
  assert.equal((await write('雪'.repeat(1_500_000))).status,413);
  const noBackup=JSON.parse(db.record.snapshot);
  noBackup.story.notes='雪'.repeat(1_050_000);
  assert.equal((await write(JSON.stringify(noBackup))).status,413);
  assert.equal(db.writes.length,0);
  assert.equal(db.ledger.length,0);
});

test('oversized receipts fail before the hold or a ledger mutation',async t=>{
  const save=fixture();
  save.story.notes='x'.repeat(2_999_780-writeSnapshot(save).length);
  const db=cloud(t,save);
  assert.equal((await db.call(listing)).status,413);
  assert.equal((await db.call({action:'buy',input:{serial:serial(5),ask:5}})).status,413);
  assert.equal(db.writes.length,0);
  assert.equal(db.ledger.length,0);
});

test('a preview transfer keeps compact records and only clears the preview market stamp',async t=>{
  const save=fixture(),preview={...save,wallet:{...save.wallet,marketStamp:'preview-only'}};
  const config={username:'synthetic',owner:'~preview~synthetic',stagingPassword:'y'.repeat(43)};
  let transferred;
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    const op=new URL(url).searchParams.get('op');
    if(op==='preview-save')return Response.json({owner:config.owner,snapshot:writeSnapshot(preview)});
    if(op==='save' && options.body){transferred=JSON.parse(options.body);return Response.json({revision:1});}
    if(op==='save')return Response.json({owner,revision:0});
    return Response.json({session,recoveryCode:'OA'+'a'.repeat(32)});
  });
  const response=await claimPreviewBinder(config,'test-only');
  assert.equal(response.status,200);
  assert.equal(transferred.owner,owner);
  assert.equal(transferred.revision,0);
  assert.deepEqual(readSnapshot(transferred.snapshot),save);
});

test('only a capable Friends profile reader gets a compressed large response, with visibility and serials intact',async t=>{
  const db=cloud(t,fixture());
  const id='a'.repeat(32);
  const inventory=Array.from({length:45_516},(_,i)=>({
    serial:crypto.randomUUID().replaceAll('-','').slice(0,20),
    subject:'en'+(10000000+Math.floor(i/2)),finish:i%2?'Holographic':'Standard',grade:i*13
  }));
  const slots=Object.fromEntries(inventory.filter((_,i)=>i%2===0).map(c=>[c.subject,c.serial]));
  db.profile={id,name:'Collector 🦉',collection:inventory,books:[{key:'atlas:Test',slots}],forTrade:inventory.slice(0,100)};
  const requests=[];
  const browser={OddAccount:{signedIn:true},Response,Blob,AbortSignal,DecompressionStream,atob,
    fetch:async(url,opts)=>{
      assert.equal(url,'/api/odd-market');
      const packet=JSON.parse(opts.body);
      const {status,data}=await db.call(packet);
      requests.push({packet,data});
      return Response.json(data,{status});
    }};
  browser.window=browser;
  runInNewContext(read('social.js'),browser);
  const visit=()=>browser.WikiSocial.call('profile',{id});
  const raw=JSON.stringify(db.profile);
  assert.ok(Buffer.byteLength(raw)>4_400_000);
  assert.equal(JSON.stringify(await visit()),raw);
  const compressed=requests.pop();
  assert.deepEqual(Object.keys(compressed.data),['profileGzip']);
  assert.ok(Buffer.byteLength(JSON.stringify(compressed.data))<4_400_000);
  assert.equal(db.lastProfileRequest.profileEncoding,undefined);
  browser.DecompressionStream=undefined;
  assert.equal(JSON.stringify(await visit()),raw);
  const legacy=requests.pop();
  assert.deepEqual(legacy.packet.input,{id,op:'profile'});
  assert.equal(legacy.data.collection.length,inventory.length);
  browser.DecompressionStream=DecompressionStream;
  db.profile={id,collection:null,books:[],forTrade:[inventory[1]]};
  assert.deepEqual(await visit(),db.profile);
  assert.deepEqual(requests.pop().data,db.profile);
  db.profile={error:'Collector unavailable.'};
  await assert.rejects(visit,/Collector unavailable/);
  await browser.WikiSocial.call('summary');
  assert.deepEqual(requests.at(-1).packet.input,{op:'summary'});
});

test('registry reads the account snapshot and ignores client-supplied copies and actor',async t=>{
  const db=cloud(t,fixture());
  const forged={actor:'fake',copies:[['forged','cube','Standard',0]]};
  assert.equal((await exchangePacket({action:'registry'},'')).status,401);
  assert.equal((await db.call({action:'registry',input:{subject:'invalid!'}})).status,400);
  assert.equal(db.ledger.length,0);
  assert.equal((await db.call({action:'registry',input:{subject:'luna',...forged}})).status,200);
  assert.deepEqual(db.ledger.map(x=>x.operation),['register','registry']);
  assert.equal(db.ledger[0].command.copies.length,3);
  assert.deepEqual(db.ledger[1].command,{subject:'luna'});
  assert.equal(db.ledger[1].actor,db.ledger[0].actor);
  assert.notEqual(db.ledger[1].actor,forged.actor);
  assert.equal(db.writes.length,0);
});

test('pack history only sees new original prints on acknowledged saves',async t=>{
  const state=fixture(),db=cloud(t,state);
  state.packsOpened++;
  const id='p'+'1'.repeat(19);
  state.story.myPackPrints.push(id);
  state.collection.luna.serials.Standard.push(id);
  state.collection.luna.prints.Standard.push(18);
  state.collection.luna.Standard++;
  const data={owner,revision:1,snapshot:writeSnapshot(state)};
  assert.equal((await db.call({action:'recordPulls',input:{copies:[]}})).status,400);
  assert.equal((await db.call({action:'write',data:{...data,revision:0}})).status,409);
  assert.equal(db.ledger.length,0);
  assert.equal((await db.call({action:'write',data})).status,200);
  assert.deepEqual(db.ledger.filter(x=>x.operation==='recordPulls').map(x=>x.command),
    [{copies:[[id,'luna','Standard',18]]}]);
  await db.call({action:'pullBook',input:{subject:'luna',copies:['ignored']}});
  assert.equal(db.ledger.at(-1).operation,'pullBook');
  assert.deepEqual(db.ledger.at(-1).command,{subject:'luna'});
});
