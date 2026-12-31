const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const {existsSync}=require('node:fs');
const game=path.resolve(__dirname,'../../games/odd-atlas');
const base='http://localhost/games/odd-atlas/';

async function guest(t,options={}){
  const browser=await (process.env.WEBKIT
    ?webkit.launch({executablePath:process.env.WEBKIT_PATH})
    :chromium.launch({executablePath:process.env.CHROMIUM_PATH}));
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},reducedMotion:'reduce',
    hasTouch:true,serviceWorkers:'block',...options});
  page.setDefaultTimeout(7000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  await page.context().route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin==='https://en.wikipedia.org')return route.fulfill({contentType:'text/html',body:'Article'});
    if(url.origin==='http://localhost'&&url.pathname==='/api/odd-market'){
      if(url.searchParams.get('op')==='save')return route.fulfill({json:{guest:true}});
      return route.fulfill({json:{listings:[],sales:[],notices:[],auctions:[],profiles:{}}});
    }
    if(!url.href.startsWith(base))return route.abort();
    const file=path.resolve(game,url.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    return file.startsWith(game+path.sep)&&existsSync(file)?route.fulfill({path:file}):route.abort();
  });
  await page.goto(base);
  await page.locator('.shop-header').waitFor();
  return page;
}

// Start from the card, never from a list of links. Removing the printed word
// altogether must fail just as surely as covering it with a button.
async function readWikipedia(card,{source=card.locator('.ob-card-source'),article,mouse=false}={}){
  const page=card.page();
  await card.waitFor({state:'visible'});
  assert.equal(await source.count(),1,String(card));
  // My Cards delays offscreen layout. The reward face also exists before
  // its reveal animation has turned to the front.
  // On the shared WebKit runner the initial full binder layout can delay
  // stable-frame detection. Keep the visibility, tap and navigation checks.
  await source.scrollIntoViewIfNeeded(process.env.WEBKIT ? {timeout:20000} : {});
  assert.match(await source.innerText(),/Wikipedia/i);
  const expected=await card.evaluate(face=>window.ODD_CARDS.find(c=>c.id===face.dataset.subject)?.url);
  const href=await source.evaluate(a=>a.href);
  assert.equal(new URL(href).origin,'https://en.wikipedia.org');
  assert.equal(href.split('#')[0],new URL(expected).href.split('#')[0],String(card));
  if(article)assert.equal(href,article,String(card));
  assert.equal(await source.getAttribute('target'),'_blank');
  assert.equal(await source.evaluate(a=>!!a.closest('[inert],[aria-hidden=true]')),false,String(card));
  // Click on the letters, not the arrow or the whole card's center. Real
  // pointer dispatch catches overlays, inert subtrees and swipe handlers.
  const box=await source.boundingBox();
  assert.ok(box?.width && box.height,'Missing Wikipedia label on '+card);
  const x=box.x+box.width*.35,y=box.y+box.height*.5;
  const state=()=>card.evaluate(face=>({
    url:location.href,dialogs:[...document.querySelectorAll('dialog[open]')].map(d=>d.className),
    subject:face.dataset.subject,side:face.closest('.wi-model')?.dataset.side,
    opening:window.OddEngine?.opening?.index,cash:window.OddEngine?.state?.wallet?.cents
  }));
  const before=await state();
  // The initial navigation in a new tab bypasses page.route.
  const context=page.context();
  const stub=route=>route.fulfill({contentType:'text/html',body:'Article'});
  await context.route('https://en.wikipedia.org/**',stub);
  try{
    const [tab]=await Promise.all([page.waitForEvent('popup',{timeout:5000}),
      mouse?page.mouse.click(x,y):page.touchscreen.tap(x,y)]);
    try{
      await tab.waitForLoadState();
      assert.equal(tab.url(),href,String(card));
    }finally{await tab.close();}
  }finally{await context.unroute('https://en.wikipedia.org/**',stub);}
  assert.deepEqual(await state(),before,'Wikipedia changed the game on '+card);
}

module.exports={guest,readWikipedia};
