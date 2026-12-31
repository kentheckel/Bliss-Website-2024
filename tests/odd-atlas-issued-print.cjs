const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=n=>fs.readFileSync(path.join(__dirname,'../games/odd-atlas',n),'utf8');
const scripts=[...read('index.html').matchAll(/data-game="([^"]+)"/g)].map(x=>x[1]);
scripts.length=scripts.indexOf('engine.js')+1;
function device(server){
  const disk=new Map(),events={},ctx={console,crypto:require('node:crypto').webcrypto,TextEncoder,TextDecoder,atob,btoa,Event,CustomEvent:Event,URL,structuredClone,AbortController,AbortSignal,
    navigator:{onLine:true},setTimeout,clearTimeout,setInterval(){},addEventListener(t,f){events[t]=f;},dispatchEvent(){},
    document:{addEventListener(){},dispatchEvent(){},querySelector(){return null;},createElement(){return {};},querySelectorAll:q=>q==='script[data-game]'?scripts.map(game=>({dataset:{game}})):[],
      head:{append(s){const name=s.src.slice(2);if(name!=='app.js')vm.runInContext(read(name),ctx,{filename:name});s.onload();}}},
    localStorage:{getItem:k=>disk.get(k)||null,setItem:(k,v)=>disk.set(k,v)},fetch:server};
  ctx.window=ctx;vm.createContext(ctx);vm.runInContext(read('account.js'),ctx);
  return ctx;
}
async function wait(test){const end=Date.now()+5000;while(Date.now()<end){if(test())return;await new Promise(r=>setTimeout(r,5));}throw Error('Sync did not settle');}
(async()=>{
  const owner='fixture';let revision=0,snapshot=null,writes=0;
  const server=async(url,opts)=>{
    if(opts.method==='PUT'){
      const data=JSON.parse(opts.body);assert.equal(data.owner,owner);assert.equal(data.revision,revision);writes++;snapshot=data.snapshot;revision++;
    }
    const data=opts.method==='GET'?{revision,snapshot,owner}:{revision};
    return {ok:true,status:200,headers:{get:()=> 'application/json'},json:async()=>data};
  };
  const first=device(server);await wait(()=>first.OddAccount.phase==='saved');
  const fixture=first.OddEngine.parseSave(snapshot);
  const card=first.ODD_CARDS.find(c=>c.source==='catalog'&&!first.WikiEditions.full.includes(c.id)&&!first.WikiEditions.authoredFull.includes(c.id));
  assert(card);
  fixture.collection[card.id]={Standard:0,Holographic:0,Illustrator:0,Archive:0,'Full Art':1,prints:{'Full Art':[123456]},serials:{'Full Art':['a'.repeat(32)]},purchased:{'Full Art':1}};
  snapshot=first.OddEngine.serializeSave(fixture);revision++;
  const second=device(server);await wait(()=>second.OddAccount.phase==='saved');
  const e=second.OddEngine;
  assert.equal(e.state.collection[card.id]['Full Art'],1);
  const bad=e.parseSave(snapshot);bad.collection[card.id].serials['Full Art']=[];
  assert.throws(()=>e.serializeSave(bad));
  assert.equal(e.parseSave(JSON.stringify(second.OASaveCodec.encode({...bad,version:10}))),null);
  const start=writes;
  e.state.story.testAutosave=1;e.save();
  await wait(()=>writes>start && second.OddAccount.phase==='saved');
  assert.equal(JSON.parse(snapshot).story.testAutosave,1);
  assert.equal(e.parseSave(snapshot).collection[card.id].serials['Full Art'][0],'a'.repeat(32));
  const serial='01234567890123456789zdeleted';
  const previous=writes;
  assert.ok(e.campaignTransaction((s,credit)=>{
    s.story.redLink={found:true,welcome:true,letter:2974,trust:1,box:'01234'};
    credit('deadletter','Full Art',40404,true,serial);
    return true;
  },true));
  await wait(()=>writes>previous && second.OddAccount.phase==='saved');
  const third=device(server);
  await wait(()=>third.OddAccount.phase==='saved');
  vm.runInContext(read('night.js'),third,{filename:'night.js'});
  assert.ok(third.WikiNight.entered());
  assert.equal(third.OddEngine.state.story.redLink.trust,1);
  assert.equal(third.OddEngine.state.collection.deadletter.serials['Full Art'][0],serial);
  assert.equal(third.WikiSpecialPrints.edition(serial).name,'Deleted Article');
  console.log('PASS: real catalog, issued print, invalid serial rejection, automatic server save and fresh device');
})().catch(e=>{console.error(e);process.exit(1)});
