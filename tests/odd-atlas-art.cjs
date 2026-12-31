// Run with node --test tests/odd-atlas-art.cjs against a guest-only local preview.
// Use the same Playwright setup as the other game tests. No external browser daemon.
const assert=require('node:assert/strict');
const test=require('node:test');
const {chromium}=require('playwright');
const {once}=require('node:events');

async function verify(){
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  async function until(fn,attempts=100){
    for(let i=0;i<attempts;i++){if(fn())return;await wait(50);}
    throw Error('Timed out waiting for '+String(fn));
  }
  const {byId,artCache}=OddWorldAtlas;
  const copy={subject:'q355',finish:'Standard',grade:123456,serial:'localtest1234'};
  const view=document.createElement('main');
  view.style.cssText='position:fixed;top:0;left:0;width:300px;z-index:10000;';
  document.body.append(view);
  const render=id=>{
    const face=OddBinder.cardFace(id,'Standard',{interactive:false});
    view.replaceChildren(face);
    return face.querySelector('.ob-illustration');
  };
  const checks=[];
  const assert=(ok,label)=>{if(!ok)throw Error(label);checks.push(label)};
  let img=render('q355');
  await until(()=>img.dataset.ready);
  assert(img.naturalWidth===500&&img.title.includes('ALFAA'),'Facebook uses credited local artwork');
  img=render('q11660');
  await until(()=>img.dataset.ready);
  assert(img.naturalWidth===960&&img.title.includes('Original illustration'),'custom original artwork');
  const native=Image.prototype.decode;
  let release;
  const hold=new Promise(ok=>{release=ok});
  const id='q167';
  artCache.set(id,{src:'assets/atlas/q355.webp',credit:'Delayed test photo',license:'Test'});
  Image.prototype.decode=async function(){
    if(this.src.endsWith('q355.webp'))await hold;
    return native.call(this);
  };
  img=render(id);
  await until(()=>img.dataset.fallback);
  assert(img.naturalWidth===900&&img.dataset.ready==='true','stalled image shows illustration');
  release();
  await until(()=>img.title.startsWith('Delayed test'));
  assert(!img.dataset.fallback&&img.naturalWidth===500,'photo replaces interim illustration and credit');
  Image.prototype.decode=native;
  artCache.set(id,{src:'assets/atlas/does-not-exist.png',credit:'Broken file',license:'Test'});
  img=render(id);
  await until(()=>img.dataset.fallback);
  assert(img.naturalWidth===900&&!artCache.has(id),'bad thumbnail falls back and can retry');
  Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
  img=render(id);
  await until(()=>img.dataset.fallback);
  assert(img.src.startsWith('data:image/svg+xml,'),'offline art renders');
  artCache.set(id,{src:'assets/atlas/q355.webp',credit:'Restored',license:'Test'});
  delete navigator.onLine;
  // Guest accounts reload on the global online event. Exercise the same
  // reattachment directly to keep this guest-only test in one page.
  OddWorldAtlas.attachImage(img,byId.get(id));
  await until(()=>img.title.startsWith('Restored'));
  assert(!img.dataset.fallback,'connection restored upgrades art');
  artCache.set(id,null);
  for(const subject of ['q355',id]){
    WikiShare.open({...copy,subject});
    await until(()=>document.querySelector('.ws-preview img')?.naturalWidth);
    const preview=document.querySelector('.ws-preview img');
    assert(preview.naturalWidth===1080 && preview.naturalHeight===1350,'share PNG for '+subject);
    document.querySelector('.ws-dialog').close();
  }
  const cover=WikiDeckGallery.cover(byId.get('q355'),'Facebook','Technology');
  view.replaceChildren(cover);
  await until(()=>cover.querySelector('img').title.includes('ALFAA'));
  assert(cover.classList.contains('has-image'),'shelf preview for a subject with no filename');
  const reg=await navigator.serviceWorker.register('./sw.js');
  await until(()=>reg.active?.state==='activated',600);
  const entries=await caches.keys(),cache=await caches.open(entries.find(s=>s.startsWith('odd-atlas:')));
  assert(await cache.match('./assets/atlas/q355.webp') && await cache.match('./atlas-illustrations.js'),'offline worker activated with art cached');
  return checks;
}

test('catalog illustrations, slow or broken images, reconnect, thumbnail, sharing and offline cache',async t=>{
  const {guestPreview}=await import('../scripts/art-preview.mjs');
  let preview=process.env.ART_PREVIEW;
  if(!preview){
    const server=guestPreview().listen(0,'127.0.0.1');
    t.after(()=>{server.close();server.closeAllConnections();});
    await once(server,'listening');
    preview='http://127.0.0.1:'+server.address().port+'/games/odd-atlas/';
  }
  const url=new URL(preview);
  assert.ok(['localhost','127.0.0.1'].includes(url.hostname));
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({reducedMotion:'reduce'});
  await page.route('**/*',r=>new URL(r.request().url()).origin===url.origin?r.continue():r.abort());
  await page.goto(url.href);
  await page.locator('.shop-header').waitFor();
  const result=await page.evaluate(verify);
  assert.equal(result.length,11);
});
