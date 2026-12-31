// The real account + ledger and two private in-memory devices. All requests
// end at the revision-checked fake below, including marketplace receipts.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {read} from '../scripts/atlas-fixture.mjs';

const owner='synthetic-sync',key='odd-atlas.account.'+owner;
const scripts=[...read('index.html').matchAll(/data-game="([^"]+)"/g)].map(match=>match[1]);
scripts.length=scripts.indexOf('binder-sales.js')+1;
scripts.push('archives.js');
const response=(status,data={})=>({status,ok:status===200,headers:{get:()=> 'application/json'},json:async()=>data});
function server(snapshot=null,revision=snapshot?42:0){
  return {
    get snapshot(){return snapshot;},get revision(){return revision;},
    replace(raw){snapshot=raw;revision++;}, puts:[], posts:0,
    async fetch(url,{method,body,headers}){
      if(method==='GET')return response(200,Number(headers?.['X-Wiki-Revision'])===revision
        ? {owner,revision,unchanged:true}:{owner,revision,snapshot});
      const data=JSON.parse(body);
      if(method==='PUT'){
        this.puts.push({bytes:Buffer.byteLength(body),revision:data.revision});
        if(this.full || Buffer.byteLength(body)>4_400_000)return response(413);
        if(data.owner!==owner || data.revision!==revision)return response(409);
        this.replace(data.snapshot);
        if(this.loseReply){this.loseReply=false;throw Error('Interrupted after commit');}
        return response(200,{revision});
      }
      if(method==='POST' && data.action==='buy' && data.revision===revision && this.purchase){
        this.posts++;
        this.replace(this.purchase);
        return response(200,{remote:{owner,revision,snapshot}});
      }
      throw Error('Unexpected request '+method+' '+url);
    }
  };
}

async function until(check){
  const deadline=Date.now()+15_000;
  while(Date.now()<deadline){
    if(check())return;
    await new Promise(resolve=>setTimeout(resolve,5));
  }
  throw Error('Sync did not settle');
}
async function launch(cloud,disk=new Map(),beforeScript){
  let loaded=false,failKey=null;
  const ctx=vm.createContext({
    console,crypto,structuredClone,TextEncoder,TextDecoder,atob,btoa,Event,CustomEvent,AbortController,AbortSignal,
    navigator:{onLine:true,locks:{request:async(_name,fn)=>fn()}},addEventListener(){},dispatchEvent(){},
    setTimeout:(fn,ms)=>setTimeout(fn,ms).unref(),clearTimeout,setInterval(){},
    document:{
      querySelectorAll:q=>q==='script[data-game]'?scripts.map(game=>({dataset:{game}})):[],
      addEventListener(){},dispatchEvent(){},querySelector:()=>null,createElement:()=>({}),
      head:{append(s){
        const file=s.src.slice(2);
        beforeScript?.(file);
        if(file==='app.js')loaded=true;
        else vm.runInContext(read(file),ctx,{filename:file});
        s.onload();
      }}
    },
    localStorage:{getItem:k=>disk.get(k)??null,removeItem:k=>disk.delete(k),setItem(k,value){
      if(k===failKey)throw Error('Quota');
      disk.set(k,value);
    }},
    fetch:cloud.fetch.bind(cloud)
  });
  ctx.window=ctx;
  vm.runInContext(read('account.js'),ctx,{filename:'account.js'});
  await until(()=>loaded);
  return {ctx,account:ctx.OddAccount,engine:ctx.OddEngine,disk,failWritesTo:k=>{failKey=k;}};
}

const serial=n=>String(n).padStart(20,'0');
function populate(e,count=1){
  return e.campaignTransaction((state,credit)=>{
    const pulled=state.story.myPackPrints=[];
    for(let i=1;i<=count;i++){
      const id=i===1?'luna':'fixture-'+i;
      credit(id,'Standard',i,false,serial(i));pulled.push(serial(i));
      if(i%4===0)credit(id,'Holographic',i,true,serial(count+i));
    }
    credit('luna','Standard',1,true,serial(0));
    state.story.binderFiles={books:{'set:after-dark':{luna:serial(1)}},loose:[serial(0)]};
    state.wallet.deckHonors['set:after-dark']={cents:5000,seen:true};
    state.story.redLink={trust:3,found:true};
    return true;
  });
}

test('22,758 subjects, 5,690 duplicates and filing sync to a second device with exact trade protections',async t=>{
  const cloud=server(),first=await launch(cloud);
  assert.equal(first.account.phase,'saved');
  assert.ok(populate(first.engine,22758));
  await until(()=>first.account.phase==='saved');
  const size=JSON.stringify(first.engine.state).length;
  t.diagnostic('Expanded '+size+' characters, saved '+cloud.snapshot.length+' characters, PUT '+cloud.puts.at(-1).bytes+' bytes');
  assert.ok(size>3_000_000 && cloud.snapshot.length<3_000_000 && cloud.puts.at(-1).bytes<4_400_000);
  assert.ok(first.account.deviceSnapshot===cloud.snapshot);
  assert.ok(first.account.binderRewardSaved('set:after-dark',5000));
  const revision=cloud.revision;
  const {ctx,account,engine}=await launch(cloud);
  assert.equal(account.phase,'saved');
  assert.equal(cloud.revision,revision,'Reading a compact copy should not upload it again');
  assert.equal(Object.keys(engine.state.collection).length,22758);
  assert.equal(engine.state.collection['fixture-22756'].purchased.Holographic,1);
  assert.ok(JSON.stringify(engine.state)===JSON.stringify(first.engine.state));
  assert.ok((await account.cloudBackup()).snapshot===first.account.deviceSnapshot);
  const copy={serial:serial(1),subject:'luna',finish:'Standard'};
  await assert.rejects(account.trade('friendTrade',{verb:'send',give:[copy]}),/protected/);
  const sales=ctx.WikiBinderSales;
  assert.throws(()=>sales.verify('list',{copies:[copy]},null,account.deviceSnapshot),/protected/);
  sales.verify('list',{copies:[{...copy,serial:serial(0)}]},null,account.deviceSnapshot);
  assert.equal(cloud.posts,0);
});

test('Identical v9 saves upgrade once without sync metadata. A v9 ancestor also supports independent offline edits',async()=>{
  const cloud=server(),device=await launch(cloud);
  assert.ok(populate(device.engine));
  await until(()=>device.account.phase==='saved');
  const legacy=JSON.stringify({...device.engine.state,version:9});
  const old=server(legacy);
  const reopened=await launch(old,new Map([[key,legacy]]));
  assert.equal(reopened.account.phase,'saved');
  assert.equal(old.puts.length,1);
  assert.equal(JSON.parse(old.snapshot).version,10);
  assert.equal(reopened.engine.state.story.binderFiles.books['set:after-dark'].luna,serial(1));
  const phone=JSON.parse(legacy);phone.sound=true;
  const remote=reopened.engine.parseSave(old.snapshot);remote.wallet.cents+=123;
  const mixed=server(reopened.engine.serializeSave(remote),43);
  const disk=new Map([[key,JSON.stringify(phone)],[key+'.sync',JSON.stringify({revision:42,snapshot:legacy})]]);
  const merged=await launch(mixed,disk);
  assert.equal(merged.account.phase,'saved');
  assert.equal(merged.engine.state.wallet.cents,remote.wallet.cents);
  assert.equal(merged.engine.state.sound,true);
  assert.equal(merged.engine.state.collection.luna.serials.Standard[1],serial(0));
  assert.equal(mixed.snapshot,disk.get(key));
});

test('Another tab can commit progress on either side of engine initialization without losing it to the startup GET',async()=>{
  for(const timing of ['engine.js','binder-sales.js']){
    const cloud=server(),first=await launch(cloud);
    const local=first.engine.parseSave(cloud.snapshot);
    local.wallet.cents+=97500;
    local.story.progress='newer device edit';
    const changed=first.engine.serializeSave(local);
    const disk=new Map([[key,cloud.snapshot],[key+'.sync',JSON.stringify({revision:cloud.revision,snapshot:cloud.snapshot})]]);
    const second=await launch(cloud,disk,file=>{
      if(file===timing)disk.set(key,changed);
    });
    assert.equal(second.account.phase,'saved');
    assert.equal(second.engine.parseSave(disk.get(key)).wallet.cents,local.wallet.cents);
    assert.equal(second.engine.parseSave(cloud.snapshot).story.progress,local.story.progress);
    assert.equal(disk.get(key),cloud.snapshot);
  }
});

test('A device write between comparison and account installation leaves both copies intact',async()=>{
  const cloud=server(),{engine,account,disk}=await launch(cloud);
  const remote=engine.parseSave(cloud.snapshot);remote.wallet.cents+=200;
  const local=engine.parseSave(cloud.snapshot);local.wallet.cents+=300;
  const update=engine.serializeSave(local),incoming=engine.serializeSave(remote);
  cloud.replace(incoming);
  const apply=engine.applySnapshot;
  engine.applySnapshot=(...args)=>{
    disk.set(key,update);
    return apply(...args);
  };
  assert.equal(await account.syncNow(),false);
  assert.equal(account.phase,'error');
  assert.match(account.message,/Another tab/);
  assert.equal(account.deviceSnapshot,update);
  assert.equal(cloud.snapshot,incoming);
});

test('Conflicting gameplay preserves both copies, including when the recovery backup hits quota',async()=>{
  for(const useCloud of [true,false]){
    const cloud=server(),{account,engine,disk,failWritesTo}=await launch(cloud);
    const remote=engine.parseSave(cloud.snapshot);remote.wallet.cents+=91;
    cloud.replace(engine.serializeSave(remote));
    assert.ok(populate(engine));
    const local=disk.get(key),prior=cloud.snapshot;
    await until(()=>account.phase==='conflict');
    assert.equal(account.conflict.snapshot,prior);
    failWritesTo(key+'.recovery');account.choice(useCloud);
    assert.equal(account.phase,'conflict');
    assert.equal(disk.get(key),local);
    assert.equal(cloud.snapshot,prior);
    failWritesTo(null);account.choice(useCloud);
    await until(()=>account.phase==='saved');
    assert.equal(account.recovery,useCloud?local:prior);
    assert.equal(disk.get(key),cloud.snapshot);
    assert.equal(engine.state.collection.luna?.Standard,useCloud?undefined:2);
    assert.ok(engine.parseSave(account.recovery));
  }
});

test('A purchase filed from a compact receipt survives another login, with the old trade stamp blocked',async()=>{
  const cloud=server(),{account,engine,ctx}=await launch(cloud);
  const original=cloud.snapshot;
  const purchase=engine.parseSave(original);
  purchase.wallet.marketStamp='new-trade';
  purchase.collection.luna={Standard:1,Holographic:0,Illustrator:0,Archive:0,'Full Art':0,
    prints:{Standard:[999999]},serials:{Standard:[serial(7)]},purchased:{Standard:1}};
  cloud.purchase=engine.serializeSave(purchase);
  const deck=ctx.OddCatalogBrowser.collectingDecks().find(d=>d.title==='After Dark');
  await account.trade('buy',{serial:serial(7)},{pocket:{id:'luna',key:deck.rewardKey}});
  await until(()=>account.phase==='saved');
  assert.equal(cloud.posts,1);
  const phone=await launch(cloud);
  assert.equal(phone.engine.state.story.binderFiles.books[deck.rewardKey].luna,serial(7));
  assert.equal(phone.engine.state.collection.luna.purchased.Standard,1);
  assert.equal(phone.engine.state.collection.luna.prints.Standard[0],999999);
  const backup='ODDATLAS10.'+Buffer.from(original).toString('base64url');
  assert.equal(phone.engine.importSave(backup),false);
  assert.equal(phone.engine.state.wallet.marketStamp,'new-trade');
});

test('Malformed cloud records and oversized writes cannot replace either prior copy',async()=>{
  const cloud=server(),{account,engine,disk}=await launch(cloud);
  const local=disk.get(key),bad=JSON.parse(local);
  bad.collection.rows.push(['luna','0:bad']);
  cloud.replace(JSON.stringify(bad));
  assert.equal(await account.syncNow(),false);
  assert.equal(account.phase,'error');
  assert.equal(account.deviceSnapshot,local);
  assert.equal(cloud.snapshot,JSON.stringify(bad));
  assert.equal(engine.parseSave(cloud.snapshot),null);
  for(const limit of ['gateway','upstream']){
    const srv=server(local),d=await launch(srv);
    if(limit==='gateway'){
      const old={...d.engine.state,version:9};
      old.story.note='海'.repeat(1_470_000);
      d.disk.set(key,JSON.stringify(old));
    }else{
      srv.full=true;
      assert.ok(populate(d.engine));
    }
    const prior=d.disk.get(key);
    assert.equal(await d.account.syncNow(),false);
    assert.equal(d.account.phase,'error');
    assert.equal(d.disk.get(key),prior);
    assert.equal(srv.snapshot,local);
    assert.equal(srv.puts.length,limit==='gateway'?0:1);
  }
});

test('A verified remote collection that cannot fit locally leaves both backups exportable',async()=>{
  const cloud=server(),{account,engine,disk,failWritesTo}=await launch(cloud);
  const local=disk.get(key);
  const remote=engine.parseSave(local);remote.wallet.cents+=425;
  cloud.replace(engine.serializeSave(remote));
  failWritesTo(key);
  assert.equal(await account.syncNow(),false);
  assert.equal(account.phase,'error');
  assert.ok(account.paused);
  assert.equal(account.deviceSnapshot,local);
  assert.equal(engine.state.wallet.cents,remote.wallet.cents-425);
  assert.equal((await account.cloudBackup()).snapshot,cloud.snapshot);
  assert.equal(engine.parseSave(cloud.snapshot).wallet.cents,remote.wallet.cents);
});

test('a draft-only restore leaves the current pack open and keeps uncommitted story edits off the wire',async()=>{
  const cloud=server(),{ctx,engine,account}=await launch(cloud);
  const pack=await engine.deal('midnight');
  assert.ok(pack);
  await until(()=>account.phase==='saved');
  const prior=cloud.snapshot;
  const remote=JSON.parse(prior);
  assert.equal(remote.version,10);
  remote.story.archiveDrafts={4:{time:1,data:{selected:['cube']}}};
  cloud.replace(JSON.stringify(remote));
  engine.state.story.unsaved='private';
  const changes=[];
  ctx.dispatchEvent=event=>{if(event.type==='atlas:drafts')changes.push(...event.detail);};
  assert.ok(await account.syncNow());
  assert.equal(engine.opening,pack);
  assert.deepEqual(changes,['4']);
  assert.equal(engine.state.story.unsaved,'private');
  assert.equal(account.deviceSnapshot,cloud.snapshot);
  const revision=cloud.revision;
  const checkpoint=ctx.WikiArchives.checkpoint('4','false');
  checkpoint.write({selected:['luna']});
  checkpoint.write({selected:['luna','cube']});
  assert.ok(await account.syncNow());
  assert.equal(cloud.revision,revision+1);
  assert.equal(engine.opening,pack);
  assert.equal(engine.state.story.unsaved,'private');
  const after=JSON.parse(cloud.snapshot);
  assert.deepEqual(after.story.archiveDrafts[4].data.selected,['luna','cube']);
  delete after.story.archiveDrafts;
  assert.equal(JSON.stringify(after),prior);
});

test('draft replay from a v9 ancestor preserves compact serial references, cloud purchases and resets',async()=>{
  const initial=server(),first=await launch(initial);
  assert.ok(populate(first.engine,4));
  await until(()=>first.account.phase==='saved');
  const base=first.engine.parseSave(initial.snapshot);
  base.story.archiveDrafts={4:{time:1,data:{selected:['cube']}}};
  const legacy=JSON.stringify(base);
  const cloudSide=JSON.parse(legacy),local=JSON.parse(legacy);
  cloudSide.story.archiveDrafts[4]={time:3,cleared:true};
  cloudSide.wallet.cents+=100;
  cloudSide.wallet.marketStamp='receipt';
  local.story.archiveDrafts[2]={time:2,data:{answer:'41'}};
  const cloud=server(first.engine.serializeSave(cloudSide),43);
  const disk=new Map([[key,JSON.stringify(local)],[key+'.sync',JSON.stringify({snapshot:legacy,revision:42})]]);
  const next=await launch(cloud,disk);
  await until(()=>next.account.phase==='saved'||next.account.phase==='conflict');
  assert.equal(next.account.phase,'saved');
  assert.equal(disk.get(key),cloud.snapshot);
  const copy=next.engine.parseSave(cloud.snapshot);
  assert.equal(JSON.parse(cloud.snapshot).version,10);
  assert.equal(copy.wallet.marketStamp,'receipt');
  assert.equal(copy.wallet.cents,cloudSide.wallet.cents);
  assert.equal(copy.story.archiveDrafts[2].data.answer,'41');
  assert.equal(copy.story.archiveDrafts[4].cleared,true);
  assert.equal(copy.story.binderFiles.books['set:after-dark'].luna,serial(1));
  assert.equal(copy.collection.luna.purchased.Standard,1);
  assert.equal(copy.collection.luna.serials.Standard[1],serial(0));
});

test('quota and backup limits retain authenticated puzzle buffers, and a later launch imports only this player’s moves',async()=>{
  const cloud=server(),d=await launch(cloud);
  const original=cloud.snapshot,ownerSlot='odd-atlas.puzzle.v1.4:'+key;
  assert.equal(d.engine.storeDrafts({4:{time:1,data:{answer:'雪'.repeat(1_050_000)}}}),false);
  assert.equal(d.account.deviceSnapshot,original);
  d.failWritesTo(key);
  d.ctx.WikiArchives.checkpoint('4','false').write({selected:['cube']});
  assert.equal(await d.account.syncNow(),false);
  assert.equal(d.account.phase,'draft-local');
  assert.equal(d.account.deviceSnapshot,original);
  assert.equal(cloud.snapshot,original);
  assert.ok(d.disk.has(ownerSlot));
  const foreign='odd-atlas.puzzle.v1.6:odd-atlas.account.unrelated';
  d.disk.set(foreign,d.disk.get(ownerSlot));
  const fresh=await launch(cloud,d.disk);
  assert.equal(fresh.account.phase,'saved');
  assert.deepEqual(Object.keys(JSON.parse(cloud.snapshot).story.archiveDrafts),['4']);
  assert.ok(!d.disk.has(ownerSlot)&&d.disk.has(foreign));
});

test('an intervening device write prevents a draft-only restore from overwriting another tab',async()=>{
  const cloud=server(),{disk,account,engine}=await launch(cloud);
  const incoming=JSON.parse(cloud.snapshot),local=JSON.parse(cloud.snapshot);
  incoming.story.archiveDrafts={4:{time:1,data:{selected:['cube']}}};
  local.wallet.cents+=100;
  cloud.replace(JSON.stringify(incoming));
  const store=engine.storeDrafts;
  engine.storeDrafts=(...args)=>{disk.set(key,JSON.stringify(local));return store(...args);};
  assert.equal(await account.syncNow(),false);
  assert.equal(account.phase,'error');
  assert.match(account.message,/Another tab/);
  assert.equal(account.deviceSnapshot,JSON.stringify(local));
  assert.equal(cloud.snapshot,JSON.stringify(incoming));
});

test('an interrupted draft acknowledgement recovers the exact compact save and a later buffered reset',async()=>{
  const cloud=server(),d=await launch(cloud);
  assert.ok(populate(d.engine,4));
  await until(()=>d.account.phase==='saved');
  const original=JSON.parse(cloud.snapshot);
  const board=d.ctx.WikiArchives.checkpoint('4','false');
  board.write({selected:['cube']});
  cloud.loseReply=true;
  assert.equal(await d.account.syncNow(),false);
  assert.equal(d.account.phase,'offline');
  assert.equal(d.account.deviceSnapshot,cloud.snapshot);
  assert.ok(d.disk.has(key+'.inflight'));
  const revision=cloud.revision;
  board.clear();
  const fresh=await launch(cloud,d.disk);
  assert.equal(fresh.account.phase,'saved');
  assert.equal(cloud.revision,revision+1);
  assert.equal(fresh.account.deviceSnapshot,cloud.snapshot);
  const after=JSON.parse(cloud.snapshot);
  assert.equal(after.story.archiveDrafts[4].cleared,true);
  delete after.story.archiveDrafts;
  assert.deepEqual(after,original);
});
