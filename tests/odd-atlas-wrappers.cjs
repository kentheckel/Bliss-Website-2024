// Exercise the art with an offline guest and a disposable tear surface, without buying or awarding anything.
const test=require('node:test');
const assert=require('node:assert/strict');
const {once}=require('node:events');
const {chromium}=require('playwright');

test('the offline counter, menu, shelf and both tear edges use photographs and the numbered desk',async t=>{
  const {guestPreview}=await import('../scripts/art-preview.mjs');
  const server=guestPreview().listen(0,'127.0.0.1');
  t.after(()=>{server.close();server.closeAllConnections();});
  await once(server,'listening');
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:375,height:812},hasTouch:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await p.goto(origin+'/games/odd-atlas/');
  await p.locator('.shop-header').waitFor();
  await p.evaluate(()=>navigator.serviceWorker.register('./sw.js').then(()=>true));
  await p.waitForFunction(()=>navigator.serviceWorker.controller!==null,null,{timeout:60000});
  await p.context().setOffline(true);
  await p.reload({waitUntil:'domcontentloaded'});
  await p.locator('.shop-header').waitFor();
  const loaded=await p.evaluate(async()=>{
    const files=Object.keys(WikiPackPhotos).map(WikiWrappers.cover);
    const seen=new Set();
    for(let i=0;i<files.length;i+=12)await Promise.all(files.slice(i,i+12).map(async path=>{
      const img=new Image();
      img.src='./'+path;
      await img.decode();
      if(img.naturalWidth!==480 || img.naturalHeight!==840)throw Error('Unexpected size '+path);
      seen.add(path);
    }));
    return [files.length,seen.size];
  });
  assert.ok(loaded[0]>=353);
  assert.equal(loaded[1],loaded[0]);
  await p.evaluate(()=>{
    OddEngine.state.story.redLink={found:true,trust:1,welcome:true,letter:99999};
    WikiNight.open();
  });
  await p.locator('.nr-talk').waitFor();
  assert.equal(await p.locator('.nr-owl,.nr-object,.nr-painting').count(),0);
  const numbers=await p.locator('.nr-shelf:not([data-shelf=twelve]) .nr-index').allTextContents();
  assert.deepEqual(numbers,['01','02','03','04','05','06']);
  await p.evaluate(()=>Promise.allSettled(document.getAnimations()
    .filter(a=>Number.isFinite(a.effect.getComputedTiming().endTime)).map(a=>a.finished)));
  if(process.env.SHOP_SHOTS)await p.screenshot({path:process.env.SHOP_SHOTS+'/night.png',animations:'disabled'});
  const tip=p.locator('.nr-line'),first=await tip.textContent();
  await p.locator('.nr-talk').tap();
  const second=await tip.textContent();
  assert.notEqual(second,first);
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.locator('.nr-talk').press('Enter');
  assert.notEqual(await tip.textContent(),second);
  await p.locator('.nr-room .nr-close').click();
  await p.locator('.nr-room').waitFor({state:'hidden'});
  const tears=await p.evaluate(async()=>{
    const results=[];
    const stock=Object.fromEntries(OddMerch.featuredWrappers.map(id=>[id,1]));
    const original=OddEngine.stock;
    let shelf;
    try {
      OddEngine.stock=()=>({...original(),stock,total:3});
      const html=OddPackRoom.shelf(OddPackRoom.get('midnight'),()=>'');
      shelf=new DOMParser().parseFromString(html,'text/html');
    } finally {OddEngine.stock=original;}
    const root=document.createElement('div');
    root.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:20000';
    document.body.append(root);
    for(const id of Object.keys(stock)){
      const pack=OddPackRoom.get(id);
      const src=shelf.querySelector('.fan-wrap[data-open="'+id+'"] img')?.getAttribute('src');
      if(src!=='./'+pack.art)throw Error('Wrong shelf art for '+id);
      for(const edge of ['top','bottom']){
        let finish,timer;
        const opened=new Promise((resolve,reject)=>{
          finish=resolve;
          timer=setTimeout(()=>reject(Error(id+' failed to open')),5000);
        });
        const unmount=OddTear.mount(root,{art:pack.art,title:pack.title,seed:id,onTear:finish});
        try{
          const img=root.querySelector('.ot-print');
          await img.decode();
          if(img.getAttribute('src')!==src)throw Error('Wrong tear art for '+id);
          root.querySelector('[data-open="'+edge+'"]').click();
          results.push([id,await opened]);
        }finally{clearTimeout(timer);unmount();}
      }
    }
    root.remove();
    return results;
  });
  assert.deepEqual(tears,['midnight','merch-flight-hardware','merch-deep-sea-encounters'].flatMap(id=>[[id,'top'],[id,'bottom']]));
  assert.deepEqual(errors,[]);
});
