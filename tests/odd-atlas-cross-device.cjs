const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../games/odd-atlas/account.js'),'utf8');
const key='odd-atlas.account.collector-test', owner='collector-test';
const original={version:8,packsOpened:10,wallet:{cents:500,marketStamp:'existing-trade'},collection:{example:{Standard:1}},story:{},pocket:{equipped:'midnight',mounts:[{id:'midnight',since:100},{id:'transit',since:100}]}};
const raw=x=>JSON.stringify(x);
function server(){
  let revision=42,snapshot=raw(original);
  return {get revision(){return revision;},get snapshot(){return snapshot;},set snapshot(value){snapshot=value;revision++;},
    fetch:async(_,options)=>{
      const response=(status,data)=>({status,ok:status>=200&&status<300,headers:{get:()=> 'application/json'},json:async()=>data});
      if(options.method==='GET')return response(200,{owner,revision,snapshot});
      if(options.method==='PUT'){
        const data=JSON.parse(options.body);
        if(data.owner!==owner||data.revision!==revision||JSON.parse(data.snapshot).wallet.marketStamp!==JSON.parse(snapshot).wallet.marketStamp)return response(409,{error:'conflict'});
        snapshot=data.snapshot;revision++;return response(200,{revision});
      }
      throw Error('Unexpected trade');
    }};
}
const tick=()=>new Promise(r=>setImmediate(r));
// Async storage fingerprints can finish later than 100 event-loop ticks on CI.
const until=async fn=>{const deadline=Date.now()+3000;while(Date.now()<deadline){if(fn())return;await new Promise(resolve=>setTimeout(resolve,5));}throw Error('timed out');};
async function launch(srv,{disk=new Map(),normalizes=false}={}){
  const calls=[],events=new Map(),docEvents=new Map(),timers=new Set();
  let failPut=false;
  const doc={visibilityState:'visible',hidden:false,querySelectorAll:()=>[],createElement:()=>({}),head:{append:s=>queueMicrotask(s.onload)},dispatchEvent(){},addEventListener:(type,f)=>docEvents.set(type,f)};
  const ctx={console,TextEncoder,crypto:require('node:crypto').webcrypto,AbortController,AbortSignal,Event,CustomEvent:Event,document:doc,navigator:{onLine:true},
    localStorage:{getItem:k=>disk.get(k)||null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)},
    setTimeout:(fn,ms)=>{const t=setTimeout(fn,ms);t.unref();timers.add(t);return t;},clearTimeout:t=>{clearTimeout(t);timers.delete(t);},setInterval:()=>0,
    fetch:async(url,opts)=>{calls.push(opts.method);if(opts.method==='PUT'&&failPut)throw Error('connection suspended');return srv.fetch(url,opts);},
    OddEngine:{storageAvailable:true,state:JSON.parse(disk.get(key)||raw(original)),parseSave:s=>{try{return JSON.parse(s);}catch{return null;}},
      applySnapshot:s=>{ctx.OddEngine.state=JSON.parse(s);disk.set(key,s);return true;}},
    WikiBinderSales:{verify(){}},addEventListener:(type,f)=>events.set(type,f),dispatchEvent(){}};
  // Replicate storage initialization and optional normalization during engine startup, after last-sync metadata was read.
  const append=doc.head.append;doc.querySelectorAll=q=>q==='script[data-game]'?[{dataset:{game:'engine.js'}}]:[];
  doc.head.append=s=>{if(s.src==='./engine.js'){const next=JSON.parse(disk.get(key)||raw(original));if(normalizes)next.story.dailyMaintenance=true;ctx.OddEngine.state=next;disk.set(key,raw(next));}append(s);};
  ctx.window=ctx;vm.runInNewContext(source,ctx);
  await until(()=>ctx.OddAccount.phase!=='loading');
  await tick();
  return {account:ctx.OddAccount,disk,calls,ctx,putFails:v=>failPut=v,
    mount(id){const state=JSON.parse(disk.get(key));state.pocket.equipped=id;state.pocket.mounts[0]={id,since:200};disk.set(key,raw(state));ctx.OddEngine.state=state;ctx.OddAccount.changed();},
    focus(){doc.hidden=false;doc.visibilityState='visible';events.get('focus')?.();},
    close(){for(const t of timers)clearTimeout(t);},
    hide(){doc.hidden=true;doc.visibilityState='hidden';docEvents.get('visibilitychange')?.();}};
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
  console.log('PASS: device-to-device mount sync, interrupted background upload recovery, resume synchronization, safe restart, simultaneous-edit protection');
})().catch(e=>{console.error(e);process.exit(1)});
