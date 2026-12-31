const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../games/odd-atlas/account.js'),'utf8');
const key='odd-atlas.account.collector-test', owner='collector-test';
const original={version:8,packsOpened:10,sound:false,wallet:{cents:500,marketStamp:'existing-trade'},collection:{example:{Standard:1}},story:{},pocket:{equipped:'midnight',mounts:[{id:'midnight',since:100},{id:'transit',since:100}]}};
const raw=x=>JSON.stringify(x);
function server(start=original){
  let revision=start?42:0,snapshot=start?raw(start):null,hold;
  return {get revision(){return revision;},get snapshot(){return snapshot;},set snapshot(value){snapshot=value;revision++;},
    // Commit the next write, but let the test control when the client hears back.
    holdNextAck(){let release;hold=new Promise(resolve=>release=resolve);return release;},
    fetch:async(_,options)=>{
      const response=(status,data)=>({status,ok:status>=200&&status<300,headers:{get:()=> 'application/json'},json:async()=>data});
      if(options.method==='GET')return response(200,{owner,revision,snapshot});
      if(options.method==='PUT'){
        const data=JSON.parse(options.body);
        if(data.owner!==owner||data.revision!==revision||JSON.parse(data.snapshot).wallet.marketStamp!==JSON.parse(snapshot)?.wallet.marketStamp)return response(409,{error:'conflict'});
        snapshot=data.snapshot;revision++;
        const ack=response(200,{revision});
        if(hold){const pending=hold;hold=null;await pending;}
        return ack;
      }
      throw Error('Unexpected trade');
    }};
}
const tick=()=>new Promise(r=>setImmediate(r));
// Async storage fingerprints can finish later than 100 event-loop ticks on CI.
const until=async fn=>{const deadline=Date.now()+3000;while(Date.now()<deadline){if(fn())return;await new Promise(resolve=>setTimeout(resolve,5));}throw Error('timed out');};
async function launch(srv,{disk=new Map(),normalizes=false,failKey}={}){
  const calls=[],events=new Map(),docEvents=new Map(),timers=new Set();
  let failPut=false;
  const doc={visibilityState:'visible',hidden:false,querySelectorAll:()=>[],createElement:()=>({}),head:{append:s=>queueMicrotask(s.onload)},dispatchEvent(){},addEventListener:(type,f)=>docEvents.set(type,f)};
  const ctx={console,TextEncoder,crypto:require('node:crypto').webcrypto,AbortController,AbortSignal,Event,CustomEvent:Event,document:doc,navigator:{onLine:true},
    localStorage:{getItem:k=>disk.get(k)||null,setItem:(k,v)=>{if(k===failKey)throw Error('quota');disk.set(k,v);},removeItem:k=>disk.delete(k)},
    setTimeout:(fn,ms)=>{const t=setTimeout(fn,ms);t.unref();timers.add(t);return t;},clearTimeout:t=>{clearTimeout(t);timers.delete(t);},setInterval:()=>0,
    fetch:async(url,opts)=>{calls.push(opts.method);if(opts.method==='PUT'&&failPut)throw Error('connection suspended');return srv.fetch(url,opts);},
    OddEngine:{storageAvailable:true,state:JSON.parse(disk.get(key)||raw(original)),parseSave:s=>{try{const v=JSON.parse(s);return v.version>9?null:v;}catch{return null;}},
      applySnapshot:s=>{ctx.OddEngine.state=JSON.parse(s);disk.set(key,s);return true;}},
    WikiBinderSales:{verify(){}},addEventListener:(type,f)=>events.set(type,f),dispatchEvent(){}};
  // Replicate storage initialization and optional normalization during engine startup, after last-sync metadata was read.
  const append=doc.head.append;doc.querySelectorAll=q=>q==='script[data-game]'?[{dataset:{game:'engine.js'}}]:[];
  doc.head.append=s=>{
    if(s.src==='./engine.js'){
      const slot=ctx.OddAccount.storageKey;
      const next=JSON.parse(disk.get(slot)||raw(original));
      if(normalizes)next.story.dailyMaintenance=true;
      ctx.OddEngine.state=next;
      if(!ctx.OddAccount.paused)disk.set(slot,raw(next));
    }
    append(s);
  };
  ctx.window=ctx;vm.runInNewContext(source,ctx);
  await until(()=>ctx.OddAccount.phase!=='loading');
  await tick();
  function edit(change){
    const state=JSON.parse(disk.get(key));change(state);
    disk.set(key,raw(state));ctx.OddEngine.state=state;ctx.OddAccount.changed();
  }
  return {account:ctx.OddAccount,disk,calls,ctx,edit,putFails:v=>failPut=v,
    mount(id){edit(state=>{state.pocket.equipped=id;state.pocket.mounts[0]={id,since:200};});},
    focus(){doc.hidden=false;doc.visibilityState='visible';events.get('focus')?.();},
    close(){for(const t of timers)clearTimeout(t);},
    hide(){doc.hidden=true;doc.visibilityState='hidden';docEvents.get('visibilitychange')?.();}};
}
async function migrationRecovery(){
  const guest='odd-atlas.guest',claim=guest+'.claimed';
  const saved=raw({...original,packsOpened:777,wallet:{cents:12345}});
  for(const [source,marker] of [[guest,claim],['odd-atlas.collection.v1','odd-atlas.local-collection-owner']]){
    for(const failKey of [key,marker]){
      const srv=server(null),disk=new Map([[source,saved]]);
      const blocked=await launch(srv,{disk,failKey});
      assert.equal(blocked.account.phase,'error');
      assert.equal(blocked.account.paused,true);
      assert.equal(blocked.account.deviceSnapshot,saved,'The original can still be exported');
      assert.equal(blocked.ctx.OddEngine.state.packsOpened,777);
      assert.equal(disk.has(marker),false);
      assert.equal(disk.get(source),saved);
      if(failKey===key)assert.equal(disk.has(key),false,'Engine must not create a starter save');
      blocked.focus();blocked.hide();blocked.account.changed();
      assert.equal(await blocked.account.syncNow(),false);
      assert.deepEqual(blocked.calls,['GET']);
      assert.equal(srv.snapshot,null);
      blocked.close();
      const retry=await launch(srv,{disk});
      await until(()=>retry.account.phase==='saved');
      assert.equal(srv.snapshot,saved);
      assert.equal(disk.get(key),saved);
      assert.equal(disk.get(marker),key);
      assert.equal(srv.revision,1);
      retry.close();
    }
  }
  // An interrupted migration from an older game must survive sign-out.
  const disk=new Map([[guest,saved],[claim,key]]);
  const anonymous={fetch:async()=>({status:401})};
  const expired=await launch(anonymous,{disk});
  assert.equal(expired.account.paused,true);
  assert.equal(expired.account.deviceSnapshot,null);
  assert.equal(disk.get(guest),saved);
  expired.close();
  const srv=server(null),restored=await launch(srv,{disk});
  await until(()=>restored.account.phase==='saved');
  assert.equal(srv.snapshot,saved);
  restored.close();
  const signedOut=await launch(anonymous,{disk});
  assert.equal(disk.has(guest),false);
  assert.equal(disk.has(claim),false);
  assert.equal(disk.get(key),saved);
  signedOut.close();
  // Legacy -> guest -> login must not resurrect the old save for a second guest.
  const old='odd-atlas.collection.v1',oldOwner='odd-atlas.local-collection-owner';
  const upgraded=new Map([[old,saved]]);
  const first=await launch(anonymous,{disk:upgraded});
  assert.equal(upgraded.get(oldOwner),guest);
  first.close();
  const login=await launch(server(null),{disk:upgraded});
  await until(()=>login.account.phase==='saved');
  login.account.signingOut();
  login.close();
  const blocked=await launch(anonymous,{disk:upgraded,failKey:oldOwner});
  assert.equal(blocked.account.paused,true);
  assert.equal(blocked.account.deviceSnapshot,null);
  assert.equal(upgraded.get(claim),key);
  blocked.close();
  const next=await launch(anonymous,{disk:upgraded});
  assert.equal(upgraded.get(oldOwner),key);
  assert.equal(upgraded.get(key),saved);
  assert.equal(next.account.paused,false);
  assert.notEqual(next.account.deviceSnapshot,saved);
  next.close();
}
async function evictedSlot(){
  const srv=server(), old=JSON.parse(srv.snapshot);
  old.packsOpened=2000;
  old.wallet.cents=12345;
  srv.snapshot=raw(old);
  const pad=await launch(srv);
  await until(()=>Boolean(pad.disk.get(key+'.sync')));
  pad.close();
  pad.disk.delete(key);
  const before=srv.revision,reopened=await launch(srv,{disk:pad.disk});
  assert.equal(reopened.account.phase,'saved');
  assert.deepEqual(JSON.parse(reopened.disk.get(key)),old);
  assert.equal(srv.revision,before);
  assert.deepEqual(reopened.calls,['GET']);
  reopened.close();
}
async function focusDuringWrite(){
  const srv=server(),pad=await launch(srv),release=srv.holdNextAck();
  pad.mount('workshop');
  await until(()=>JSON.parse(srv.snapshot).pocket.equipped==='workshop');
  const newer=JSON.parse(srv.snapshot);
  newer.wallet.cents+=10000;
  newer.wallet.deckHonors={example:{cents:10000,seen:true}};
  srv.snapshot=raw(newer);
  const revision=srv.revision;
  pad.focus();release();
  // No poll timer runs in this harness. Focus must itself queue a fresh read.
  await until(()=>pad.account.phase==='saved' && pad.account.cloudRevision===revision);
  assert.ok(pad.calls.lastIndexOf('GET')>pad.calls.lastIndexOf('PUT'));
  assert.deepEqual(JSON.parse(pad.disk.get(key)),newer);
  assert.equal(srv.revision,revision);
  pad.close();
}
async function independentEdits(){
  const srv=server(),pad=await launch(srv),phone=await launch(srv);
  pad.mount('workshop');
  phone.edit(state=>{state.sound=true;});
  await until(()=>pad.account.phase==='saved' && phone.account.phase==='saved' &&
    JSON.parse(srv.snapshot).pocket.equipped==='workshop' && JSON.parse(srv.snapshot).sound);
  pad.focus();phone.focus();
  await until(()=>[pad,phone].every(d=>d.account.cloudRevision===srv.revision && d.account.phase==='saved'));
  for(const device of [pad,phone]){
    assert.deepEqual(JSON.parse(device.disk.get(key)),JSON.parse(srv.snapshot));
    assert.equal(device.account.conflict,null);
    device.close();
  }
  assert.deepEqual(JSON.parse(srv.snapshot).wallet,original.wallet);
}
async function binderRewardReceipt(){
  const srv=server(),pad=await launch(srv),phone=await launch(srv);
  const key='set:after-dark',cents=5000,release=srv.holdNextAck();
  assert.equal(pad.account.binderRewardSaved(key,cents),false);
  pad.edit(s=>{
    s.wallet.cents+=cents;
    s.wallet.deckHonors={[key]:{cents,seen:false}};
  });
  await until(()=>JSON.parse(srv.snapshot).wallet.deckHonors?.[key]?.cents===cents);
  // A delayed response must not show a synced receipt until confirmed.
  assert.equal(pad.account.binderRewardSaved(key,cents),false);
  release();
  await until(()=>pad.account.binderRewardSaved(key,cents));
  assert.equal(pad.account.binderRewardSaved(key,cents+1),false);
  phone.focus();
  await until(()=>phone.account.binderRewardSaved(key,cents));
  assert.equal(phone.ctx.OddEngine.state.wallet.cents,original.wallet.cents+cents);
  // Spending the credit doesn't invalidate the enduring completion receipt.
  phone.edit(s=>{s.wallet.cents-=100;});
  await until(()=>phone.account.phase==='saved');
  assert.ok(phone.account.binderRewardSaved(key,cents));
  pad.close();phone.close();
}
async function restartAfterLostAck(){
  const srv=server(),pad=await launch(srv);
  await until(()=>Boolean(pad.disk.get(key+'.sync')));
  srv.holdNextAck();
  pad.mount('fieldnotes');
  await until(()=>JSON.parse(srv.snapshot).pocket.equipped==='fieldnotes');
  const committed=srv.revision;
  // The same player changed the same field again. The first write was committed
  // before the tab died, but its response never reached the device.
  pad.mount('workshop');
  const disk=new Map(pad.disk);
  pad.close();
  const reopened=await launch(srv,{disk});
  await until(()=>reopened.account.phase==='saved');
  assert.equal(JSON.parse(srv.snapshot).pocket.equipped,'workshop');
  assert.deepEqual(JSON.parse(disk.get(key)),JSON.parse(srv.snapshot));
  assert.equal(srv.revision,committed+1);
  assert.equal(reopened.account.conflict,null);
  reopened.close();
}
function workshopServer(){
  const srv=server(), state=JSON.parse(srv.snapshot);
  state.version=9;
  Object.assign(state.pocket,{
    since:100,stock:{midnight:1},unlocked:['midnight','transit'],purchased:{},capacity:10,batch:null,
    workshop:{
      machines:['observatory','foundry'],limits:[5,5],fuel:4,
      trays:[[{id:'midnight',kind:'observatory',level:1}],[]],
      xp:{observatory:1},levels:{press:1,observatory:1,foundry:1}
    }
  });
  srv.snapshot=raw(state);
  return srv;
}
function refill(state,pack='nightglass'){
  const p=state.pocket,w=p.workshop;
  // Other slots can produce first, and two machines can drop the same pack.
  for(const [slot,id] of [[1,'workshop'],[0,pack],[1,pack]]){
    const kind=w.machines[slot];
    w.trays[slot].push({id,kind,level:1});
    w.xp[kind]=(w.xp[kind]||0)+1;
    if(kind==='foundry')w.fuel--;
    if(!p.unlocked.includes(id))p.unlocked.push(id);
    p.stock[id]=(p.stock[id]||0)+1;
    p.mounts[slot].since+=1000;
  }
  p.since=p.mounts[0].since;
}
async function workshopReconciliation(){
  async function compete(deviceEdit,cloudEdit,conflict=false){
    const srv=workshopServer(), pad=await launch(srv);
    const cloud=JSON.parse(srv.snapshot);
    cloudEdit(cloud);srv.snapshot=raw(cloud);
    pad.edit(deviceEdit);
    const local=pad.disk.get(key);
    await until(()=>['saved','conflict'].includes(pad.account.phase));
    if(conflict){
      assert.equal(pad.account.phase,'conflict');
      assert.equal(pad.disk.get(key),local);
      assert.equal(srv.snapshot,raw(cloud));
    }else{
      assert.equal(pad.account.phase,'saved');
      assert.equal(srv.snapshot,pad.disk.get(key));
    }
    pad.close();
    return JSON.parse(srv.snapshot);
  }
  const buy=s=>{
    s.wallet.cents-=100;
    s.pocket.stock.midnight+=20;
    s.pocket.purchased.midnight=20;
  };
  const passive=s=>refill(s);
  const two=await compete(passive,s=>refill(s,'detour'));
  assert.deepEqual(two.pocket.stock,{midnight:1,workshop:1,detour:2});
  assert.equal(two.pocket.workshop.fuel,2);
  assert.deepEqual(two.pocket.workshop.xp,{observatory:2,foundry:2});
  const spend=s=>{s.wallet.cents-=125;s.collection.example.Standard++;};
  for(const pair of [[passive,spend],[spend,passive]]){
    const result=await compete(...pair);
    assert.equal(result.wallet.cents,375);
    assert.equal(result.collection.example.Standard,2);
    assert.equal(result.pocket.stock.nightglass,2);
    assert.equal(result.pocket.workshop.fuel,2);
  }
  const purchase=await compete(passive,s=>{buy(s);s.wallet.marketStamp='new-trade';});
  assert.equal(purchase.wallet.marketStamp,'new-trade');
  assert.equal(purchase.wallet.cents,400);
  assert.equal(purchase.pocket.purchased.midnight,20);
  assert.equal(purchase.pocket.stock.midnight,21);
  assert.equal(purchase.pocket.workshop.fuel,4);
  const upgrade=await compete(s=>{s.wallet.cents-=250;s.pocket.workshop.levels.foundry++;},passive);
  assert.equal(upgrade.wallet.cents,250);
  assert.equal(upgrade.pocket.workshop.levels.foundry,2);
  // Refilling during an actual edit must never hide that edit.
  for(const change of [buy,s=>s.pocket.workshop.fuel++,s=>s.pocket.workshop.levels.foundry++,
    s=>s.pocket.workshop.trays[0][0].level++,s=>s.pocket.stock.midnight++,
    s=>s.pocket.workshop.xp.foundry++,s=>s.pocket.unlocked.push('detour'),
    s=>s.pocket.mounts[0].id=s.pocket.equipped='workshop']){
    await compete(s=>{refill(s);change(s);},spend,true);
  }
  const future=workshopServer(),pad=await launch(future),before=pad.disk.get(key);
  future.snapshot=raw({...JSON.parse(before),version:10});
  pad.focus();
  await until(()=>pad.account.phase==='error');
  assert.match(pad.account.message,/Update WikiTCG/);
  assert.equal(pad.disk.get(key),before);
  assert.equal(await pad.account.syncNow(),false);
  assert.equal(JSON.parse(future.snapshot).version,10);
  pad.close();
}
(async()=>{
  const srv=server();
  const ipad=await launch(srv);
  const files={books:{'set:atlas-topic-21':{q1615:'00000000000000000001'}},loose:['00000000000000000002']};
  const state=JSON.parse(ipad.disk.get(key));
  state.collection.q1615={Standard:2,prints:{Standard:[34,34]},serials:{Standard:['00000000000000000001','00000000000000000002']}};
  state.story.binderFiles=files;
  ipad.disk.set(key,raw(state));
  assert.equal(ipad.account.phase,'saved');ipad.mount('fieldnotes');
  assert.equal(await ipad.account.syncNow(),true);
  assert.equal(JSON.parse(srv.snapshot).pocket.mounts[0].id,'fieldnotes');
  const phone=await launch(srv);
  assert.deepEqual(JSON.parse(phone.disk.get(key)).story.binderFiles,files);
  assert.equal(JSON.parse(phone.disk.get(key)).pocket.mounts[0].id,'fieldnotes');
  // Failure before a backgrounded iPad upload must keep its newer mount.
  ipad.mount('workshop');ipad.putFails(true);ipad.hide();
  await until(()=>ipad.account.phase==='offline');
  assert.equal(JSON.parse(srv.snapshot).pocket.mounts[0].id,'fieldnotes');
  assert.equal(JSON.parse(ipad.disk.get(key)).pocket.mounts[0].id,'workshop');
  ipad.putFails(false);ipad.focus();
  await until(()=>ipad.account.phase==='saved');
  assert.equal(JSON.parse(srv.snapshot).pocket.mounts[0].id,'workshop');
  phone.focus();await until(()=>JSON.parse(phone.disk.get(key)).pocket.mounts[0].id==='workshop');
  // Startup normalization on a previously synced phone must not be mistaken for a player edit.
  await until(()=>Boolean(phone.disk.get(key+'.sync')));
  await until(()=>JSON.parse(phone.disk.get(key+'.sync')).revision===srv.revision);
  phone.close();
  const latest=JSON.parse(srv.snapshot);latest.pocket.equipped='detour';latest.pocket.mounts[0]={id:'detour',since:300};srv.snapshot=raw(latest);
  const reopened=await launch(srv,{disk:phone.disk,normalizes:true});
  assert.equal(reopened.account.phase,'saved');
  assert.equal(JSON.parse(reopened.disk.get(key)).pocket.mounts[0].id,'detour');
  // Real simultaneous player edits should never silently overwrite one another.
  ipad.mount('artsplay');reopened.mount('nightsignals');
  assert.equal(await reopened.account.syncNow(),true);
  assert.equal(await ipad.account.syncNow(),false);
  assert.equal(ipad.account.phase,'conflict');
  assert.equal(JSON.parse(ipad.disk.get(key)).pocket.mounts[0].id,'artsplay');
  assert.equal(JSON.parse(srv.snapshot).pocket.mounts[0].id,'nightsignals');
  const contested=srv.snapshot,localCopy=ipad.disk.get(key);
  ipad.focus();await tick();
  assert.equal(ipad.account.phase,'conflict');
  assert.equal(ipad.disk.get(key),localCopy);
  assert.equal(srv.snapshot,contested);
  ipad.close();reopened.close();
  // A device can also be fully closed before a network upload succeeds.
  const srv2=server(),pad2=await launch(srv2);
  await until(()=>Boolean(pad2.disk.get(key+'.sync')));
  pad2.mount('fieldnotes');pad2.putFails(true);pad2.hide();
  await until(()=>pad2.account.phase==='offline');
  const recoveryDisk=pad2.disk;pad2.close();
  const relaunched=await launch(srv2,{disk:recoveryDisk});
  assert.equal(relaunched.account.phase,'saved');
  assert.equal(JSON.parse(srv2.snapshot).pocket.mounts[0].id,'fieldnotes');
  relaunched.close();
  await evictedSlot();
  await focusDuringWrite();
  await independentEdits();
  await restartAfterLostAck();
  await binderRewardReceipt();
  await workshopReconciliation();
  await migrationRecovery();
  console.log('PASS: mount sync, upload recovery, competing edits, Workshop production, purchase protection and future save safety');
})().catch(e=>{console.error(e);process.exit(1)});
