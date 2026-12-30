const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const read=name=>readFileSync(__dirname+'/../games/odd-atlas/'+name,'utf8');
const wait=()=>new Promise(r=>setImmediate(r));
function fixture({host='www.antisocialfriendsclub.com',state,privacy=false,disk=new Map(),real=false}={}){
  const listeners={},log=[],time={now:Date.UTC(2026,11,30)},net={offline:false};
  class Clock extends Date{static now(){return time.now;}}
  const bind=(ev,fn)=>(listeners[ev]??=new Set()).add(fn);
  const emit=(ev,data={})=>listeners[ev]?.forEach(fn=>fn(data));
  const g=vm.createContext({
    location:{hostname:host},crypto,console,structuredClone,Event,TextEncoder,TextDecoder,URL,Date:Clock,
    queueMicrotask,AbortSignal,atob,btoa,AbortController,
    navigator:{globalPrivacyControl:privacy},addEventListener:bind,dispatchEvent:e=>emit(e.type,e),
    localStorage:{getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)},
    document:{addEventListener:bind,removeEventListener:(ev,fn)=>listeners[ev].delete(fn)},
    OddAccount:{paused:false,storageKey:'guest',changed(){}},
    fetch:async(url,options)=>{
      log.push({url,options,payload:JSON.parse(options.body)});
      if(net.offline)throw Error('offline');
      return {status:204};
    }
  });
  g.window=g;
  if(real){
    for(const [,name] of read('index.html').matchAll(/data-game="([^"]+)"/g)){
      vm.runInContext(read(name),g,{filename:name});
      if(name==='engine.js')break;
    }
  }else{
    vm.runInContext(read('night-discovery.js'),g);
    g.OddEngine={storageAvailable:true,state:state??{story:{},packsOpened:0}};
    if(!state)g.WikiDiscovery.seed(g.OddEngine.state);
  }
  const s=g.OddEngine.state,d=g.WikiDiscovery;
  const play=()=>emit('click',{isTrusted:true});
  const enter=(route='search')=>{
    s.story.redLink={found:true};d.enter(s,route);emit('atlas:night-bell');
  };
  return {s,g,d,play,enter,emit,log,disk,time,net};
}
test('new save marker persists and restores across devices, legacy saves remain unaged',async()=>{
  const first=fixture({real:true});
  const id=first.s.story.nightStudy.id;
  assert.equal(first.s.story.nightStudy.limit,15);
  const second=fixture({real:true});
  assert.notEqual(id,second.s.story.nightStudy.id);
  assert.ok(second.g.OddEngine.applySnapshot(JSON.stringify(first.s)));
  second.d.start();await wait();
  assert.equal(second.log.length,0);
  second.play();await wait();
  assert.equal(second.log[0].payload.id,id);
  const legacy=structuredClone(first.s);delete legacy.story.nightStudy;
  const f=fixture({real:true,disk:new Map([['guest',JSON.stringify(legacy)]])});
  f.d.start();f.play();await wait();
  assert.ok(!f.s.story.nightStudy);assert.equal(f.log.length,0);
  f.enter('friend');await wait();
  assert.equal(f.log[0].payload.start,0);assert.equal(f.log[0].payload.route,'friend');
});
test('no idle enrollment, first committed entry once, no secrets and no repeat credit for manual mail',async()=>{
  const {emit,s,log,play,enter,d,time}=fixture();
  d.start();emit('click',{isTrusted:false});await wait();assert.equal(log.length,0);
  play();await wait();
  assert.equal(log[0].options.credentials,'omit');
  assert.equal(log[0].payload.entry,0);
  s.story.privateName='Do not send';s.packsOpened=5;s.story.nightPost={sent:true};
  emit('atlas:ledger');await wait();
  assert.ok(log.at(-1).payload.sent);assert.ok(!log.at(-1).payload.opened);
  d.hint('eighth');await wait();
  assert.ok(log.at(-1).payload.opened);
  time.now+=3200;enter();await wait();
  const reading=log.at(-1).payload;
  assert.equal(reading.entry-reading.start,3200);
  assert.equal(reading.clue,'eighth');assert.equal(reading.route,'search');
  assert.deepEqual(Object.keys(reading).sort(),'clue entry id limit opened packs route sent start'.split(' '));
  assert.ok(!JSON.stringify(log).includes('Do not send'));
  const count=log.length;
  time.now+=100;enter('friend');d.hint('friend');emit('atlas:ledger');await wait();
  assert.equal(log.length,count);assert.equal(s.story.nightStudy.route,'search');
});
test('typed searches use the recent lead only, a direct link takes priority',async()=>{
  for(const [elapsed,route,clue] of [[5000,'search','dealer'],[1800000,'search','none'],[1500,'friend','friend'],[1500,'fallback','fallback']]){
    const f=fixture();f.d.start();f.d.hint('dealer');f.d.hint('stamp');f.time.now+=elapsed;f.enter(route);await wait();
    assert.equal(f.log.at(-1).payload.clue,clue);
  }
});
test('offline first entry retries with the original time, without a second game save',async()=>{
  const f=fixture();f.d.start();f.net.offline=true;f.enter('note');await wait();
  const retry=fixture({state:structuredClone(f.s),disk:f.disk});
  retry.time.now+=3600000;retry.d.start();await wait();
  assert.deepEqual(retry.log[0].payload,f.log[0].payload);
  retry.emit('online');await wait();assert.equal(retry.log.length,1);
});
test('inactive, preview, opted-out, paused and already discovered saves do not create new observations',async()=>{
  for(const options of [{host:'preview.example'},{privacy:true},{state:{story:{redLink:{found:true}},packsOpened:1}},{paused:true}]){
    const f=fixture(options);f.g.OddAccount.paused=!!options.paused;
    f.d.start();f.play();f.emit('pagehide');await wait();assert.equal(f.log.length,0);
  }
});
test('all tuning settings respect one insert per save and freeze pre-existing draws',()=>{
  const {g}=fixture();vm.runInContext(read('night-clues.js'),g);
  for(const limit of [9,13,15,17,21,undefined]){
    const cap=limit??15;
    for(let seed=0;seed<cap-2;seed++){
      const s={story:{nightPost:{limit,seed,draws:0,first:Date.UTC(2026,11,30)/86400000}}};
      const draws=[];
      for(let i=1;i<=30;i++)if(g.WikiNightClues.deal(s))draws.push(i);
      assert.deepEqual(draws,[seed+3]);
    }
  }
});
