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
  await until(()=>window.OddBinder&&window.WikiDeckGallery);
  const {byId,artCache}=OddWorldAtlas;
  const copy={subject:'q355',finish:'Standard',grade:123456,serial:'localtest1234'};
  const view=document.createElement('main');
  view.style.cssText='position:fixed;top:0;left:0;width:300px;z-index:10000;';
  document.body.append(view);
  const render=(id,stamp)=>{
    const face=OddBinder.cardFace(id,stamp?'Full Art':'Standard',{interactive:false,serial:stamp?'0'.repeat(20)+'z'+stamp:undefined});
    view.replaceChildren(face);
    return face.querySelector('.ob-illustration');
  };
  const checks=[];
  const assert=(ok,label)=>{if(!ok)throw Error(label);checks.push(label)};
  const textVisible=()=>view.querySelector('.ob-entry')?.offsetHeight>100&&view.querySelector('.entry-lead').textContent.trim();
  const framed=()=>!img.dataset.fallback&&!textVisible()&&getComputedStyle(view.querySelector('.ob-art')).visibility==='visible';
  let img=render('q355');
  assert(framed(),'a bundled image reserves the picture layout on the first frame');
  await until(()=>img.dataset.ready);
  assert(img.naturalWidth===500&&img.title.includes('Meta Platforms'),'Facebook uses credited local artwork');
  img=render('q11660');
  await until(()=>img.dataset.ready);
  assert(img.naturalWidth>0&&img.title.includes('Rama'),'AI article uses the Kismet photograph');
  const native=Image.prototype.decode;
  let release,decoding=false;
  const hold=new Promise(ok=>{release=ok});
  const id='q167';
  artCache.set(id,{src:'assets/atlas/q355-article.png',credit:'Delayed test photo',license:'Test'});
  Image.prototype.decode=async function(){
    if(this.src.endsWith('q355-article.png')){decoding=true;await hold;}
    return native.call(this);
  };
  img=render(id);
  assert(framed(),'lazy photo lookup starts with the picture layout');
  await until(()=>decoding);
  const pictureBox=()=>view.querySelector('.ob-art').getBoundingClientRect().toJSON();
  const pendingBox=pictureBox();
  await wait(150);
  assert(!img.dataset.ready&&framed(),'a slow decode never shows the article-only layout');
  release();
  await until(()=>img.title.startsWith('Delayed test'));
  assert(framed()&&img.naturalWidth===500&&JSON.stringify(pendingBox)===JSON.stringify(pictureBox()),'photo appears in the reserved frame');
  // Advance just the image deadline and then let the expired decode finish.
  const schedule=window.setTimeout;
  let expire,resume;
  window.setTimeout=(callback,ms,...args)=>{
    if(ms===20000){expire=callback;return;}
    return schedule(callback,ms,...args);
  };
  Image.prototype.decode=async function(){
    if(this.src.endsWith('q355-article.png'))await new Promise(resolve=>{resume=resolve;});
    return native.call(this);
  };
  img=render(id);
  await until(()=>resume&&expire);
  window.setTimeout=schedule;
  expire();
  assert(img.dataset.fallback&&textVisible(),'an unresponsive image settles on a readable article');
  resume();
  await wait(120);
  assert(!img.getAttribute('src')&&textVisible(),'a timed-out response cannot change the print later');
  Image.prototype.decode=native;
  artCache.set(id,{src:'assets/atlas/does-not-exist.png',credit:'Broken file',license:'Test'});
  img=render(id);
  await until(()=>img.dataset.fallback&&!artCache.has(id));
  assert(textVisible()&&!img.getAttribute('src'),'bad thumbnail falls back to text and can retry');
  Object.defineProperty(navigator,'onLine',{configurable:true,value:false});
  img=render(id);
  await until(()=>img.dataset.fallback);
  assert(textVisible()&&!img.getAttribute('src'),'offline article renders');
  artCache.set(id,{src:'assets/atlas/q355-article.png',credit:'Restored',license:'Test'});
  delete navigator.onLine;
  // Guest accounts reload on the global online event. Exercise the same
  // reattachment directly to keep this guest-only test in one page.
  OddWorldAtlas.attachImage(img,byId.get(id));
  await until(()=>img.title.startsWith('Restored'));
  assert(!img.dataset.fallback,'connection restored upgrades art');
  for(const [key,file] of [['wrighthome','q5604-home.jpg'],['wrightgale','q5604-gale.jpg'],[null,'q5604.jpg']]){
    img=render('q5604',key);
    assert(framed(),'picture layout at first paint for '+file);
    await until(()=>img.dataset.ready);
    assert(img.src.endsWith(file)&&!textVisible(),'Frank Lloyd Wright · '+file);
  }
  artCache.delete(id);
  const request=window.fetch;
  let absent;
  window.fetch=(url,...args)=>{
    const {hostname,searchParams}=new URL(url,location.href);
    if(hostname==='en.wikipedia.org'&&searchParams.get('titles')===byId.get(id).article){
      return new Promise(resolve=>{absent=()=>resolve(Response.json({query:{pages:[{missing:true}]}}));});
    }
    return request(url,...args);
  };
  img=render(id);
  await until(()=>absent);
  assert(framed(),'picture layout during uncached article lookup');
  absent();
  window.fetch=request;
  await until(()=>img.dataset.fallback);
  assert(textVisible()&&artCache.get(id)===null,'a confirmed miss switches to the article');
  img=render(id);
  assert(img.dataset.fallback&&textVisible(),'a cached no-image result immediately displays the article');
  const overlays=[];
  Image.prototype.decode=async function(){
    await native.call(this);
    if(this.src.startsWith('data:image/svg+xml'))overlays.push(this.src);
  };
  for(const [subject,key] of [['q355'],[id],['q5604','wrighthome'],['q5604','wrightgale'],['q11471','wpsundial']]){
    WikiShare.open({...copy,subject,...(key?{finish:'Full Art',serial:'0'.repeat(20)+'z'+key}:{})});
    await until(()=>document.querySelector('.ws-dialog[open] .ws-preview img')?.naturalWidth);
    const preview=document.querySelector('.ws-dialog[open] .ws-preview img');
    assert(preview.naturalWidth===1080 && preview.naturalHeight===1350,'share PNG for '+subject);
    document.querySelector('.ws-dialog[open]').close();
  }
  Image.prototype.decode=native;
  assert(overlays.length===1&&decodeURIComponent(overlays[0]).includes('XII'),'share draws the word edition overlay only');
  // Only a meaningful illustration in the body should survive these filters.
  const fetchPage=window.fetch;
  const files=[];
  window.fetch=async url=>{
    const {hostname,searchParams:params}=new URL(url,location.href);
    if(hostname==='commons.wikimedia.org'){
      files.push(params.get('titles'));
      return Response.json({query:{pages:[{imageinfo:[{
        thumburl:'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Example.jpg',
        extmetadata:{LicenseShortName:{value:'Public domain'},Artist:{value:'Example'}}
      }]}]}});
    }
    if(hostname!=='en.wikipedia.org')return fetchPage(url);
    if(params.get('action')==='query')return Response.json({query:{pages:[{}]}});
    const tag=(name,w=320)=>'<figure><img width="'+w+'" src="//upload.wikimedia.org/wikipedia/commons/thumb/a/ab/'+name+'/320px-'+name+'"></figure>';
    const text=tag('Decoration.png',20)+'<div class="navbox">'+tag('Navigation.jpg')+'</div>'+
      (params.has('section')?'':tag('Later_figure.jpg'));
    return Response.json({parse:{text}});
  };
  const fallback=await OddWorldAtlas.art({id:'body-figure',article:'Example',atlas:{}});
  window.fetch=fetchPage;
  assert(fallback?.credit==='Example'&&files.join()==='File:Later figure.jpg','body figure selected ahead of text, ignoring tiny and navigation images');
  const emptyCover=WikiDeckGallery.cover(byId.get(id));
  view.replaceChildren(emptyCover);
  assert(getComputedStyle(emptyCover.querySelector('.deck-initial')).visibility==='visible','a confirmed miss keeps the shelf monogram');
  const cover=WikiDeckGallery.cover(byId.get('q355'),'Facebook','Technology');
  view.replaceChildren(cover);
  assert(!cover.querySelector('img').getAttribute('src')&&getComputedStyle(cover.querySelector('.deck-initial')).visibility==='hidden','a pending cover never flashes a shelf illustration or monogram');
  await until(()=>cover.querySelector('img').title.includes('Meta Platforms'));
  assert(cover.classList.contains('has-image'),'shelf preview for a subject with no filename');
  const reg=await navigator.serviceWorker.register('./sw.js');
  await until(()=>reg.active?.state==='activated',600);
  const entries=await caches.keys(),cache=await caches.open(entries.find(s=>s.startsWith('odd-atlas:')));
  assert(await cache.match('./assets/atlas/q355-article.png') && await cache.match('./article-prints.css')&&await cache.match('./assets/atlas/q5604-home.jpg'),'offline worker activated with art cached');
  await until(()=>navigator.serviceWorker.controller);
  const sample=WikiArticlePhotos.find(p=>p.asset?.startsWith('prints/'));
  const uri='./assets/atlas/'+sample.asset;
  const before=await cache.match(uri);
  const res=await fetch(uri);
  assert(!before&&res.ok&&(await cache.match(uri))?.headers.get('Content-Type')?.startsWith('image/jpeg'),'second views cache on first access');
  return checks;
}

test('article layouts and photographs, slow or broken images, reconnect, thumbnail, sharing and offline cache',async t=>{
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
  assert.equal(result.length,32);
  // A thumbnail should be available even on a first visit to a binder offline.
  await page.context().setOffline(true);
  const jackets=await page.evaluate(async()=>{
    const keys=['set:after-dark','edition:wood','campaign:0','night:estate','night:estate:paid'];
    return Promise.all(keys.map(async key=>{
      const img=new Image();
      img.src=WikiJackets.photo(key);
      await img.decode();
      return img.naturalWidth>0;
    }));
  });
  assert.ok(jackets.every(Boolean));
});
