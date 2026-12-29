const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'../games/odd-atlas/account.js'),'utf8');
const sleep=()=>new Promise(r=>setImmediate(r));
async function launch({storage=true,reads=[],tradeStatus=409}={}){
  const original=JSON.stringify({version:8,packsOpened:10,wallet:{cents:100},collection:{},story:{}}),key='odd-atlas.account.collector-test';
  const values=new Map([[key,original],['odd-atlas.last-account','collector-test']]);
  const calls=[];
  const response=(status,data)=>({status,ok:status>=200&&status<300,headers:{get:()=> 'application/json'},json:async()=>data});
  const remote={owner:'collector-test',revision:42,snapshot:original};
  const doc={querySelectorAll:()=>[],createElement:()=>({}),head:{append:s=>queueMicrotask(s.onload)},dispatchEvent(){},addEventListener(){}};
  const ctx={console,TextEncoder,crypto:require('node:crypto').webcrypto,AbortController,AbortSignal,Event,CustomEvent:Event,document:doc,navigator:{onLine:true},
    localStorage:{getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},
    setTimeout,clearTimeout,setInterval:()=>0,fetch:async(url,opts)=>{calls.push([url,opts.method]);if(opts.method==='GET'){const r=reads.shift();return r?response(r.status,r.data):response(200,remote);}if(opts.method==='POST')return response(tradeStatus,{error:'Sync your binder and review the trade again.'});throw Error('Unexpected write');},
    OddEngine:{storageAvailable:storage,state:JSON.parse(original),parseSave:JSON.parse,applySnapshot:()=>{throw Error('Unexpected replace');}},WikiBinderSales:{verify(){}},addEventListener(){},dispatchEvent(){}};
  ctx.window=ctx;vm.runInNewContext(source,ctx);
  for(let i=0;i<30&&ctx.OddAccount.phase==='loading';i++)await sleep();
  return {account:ctx.OddAccount,original,remote,calls,values};
}
(async()=>{
 const good=await launch();
 assert.equal(good.account.phase,'saved');
 assert.equal(good.account.cloudRevision,42);
 assert.equal((await good.account.cloudBackup()).snapshot,good.original);
 assert.equal(good.account.deviceSnapshot,good.original);
 assert.ok(good.calls.every(c=>c[1]==='GET'));
 const expired=await launch({reads:[{status:401,data:{}}]});
 assert.equal(expired.account.signedIn,false);
 assert.equal(expired.account.paused,true);
 assert.equal(expired.account.phase,'guest');
 assert.equal(expired.account.deviceSnapshot,null);
 assert.equal(expired.values.get('odd-atlas.account.collector-test'),expired.original);
 const blocked=await launch({storage:false});
 assert.equal(blocked.account.phase,'error');
 assert.equal((await blocked.account.cloudBackup()).snapshot,blocked.original);
 assert.ok(blocked.calls.every(c=>c[1]==='GET'));
 const err=await launch({reads:[{status:409,data:{error:'conflict'}}]});
 assert.equal(err.account.phase,'offline');
 assert.equal(err.account.deviceSnapshot,err.original);
 assert.equal((await err.account.cloudBackup()).snapshot,err.original);
 const purchase=await launch();
 await assert.rejects(purchase.account.trade('buy',{ask:20}),/review the trade/);
 assert.equal(purchase.calls.filter(c=>c[1]==='POST').length,1);
 assert.equal(purchase.calls.at(-1)[1],'GET');
 assert.equal(purchase.account.phase,'saved');
 assert.equal(purchase.account.deviceSnapshot,purchase.original);
 console.log('PASS: read-only backups in saved/error/offline state; revision shown; 409 triggers fresh GET without retrying purchase or replacing save');
})().catch(e=>{console.error(e);process.exit(1)});
