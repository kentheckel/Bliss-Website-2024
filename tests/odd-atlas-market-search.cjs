// Local-only 5,000-listing search fixture. CHROMIUM_PATH=/usr/bin/chromium node --test tests/odd-atlas-market-search.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const {existsSync}=require('node:fs');
const root=path.resolve(__dirname,'../games/odd-atlas');
const subjects=['luna','aurora','cube','opal','nautilus','amber','wombat','origami'];
const listings=Array.from({length:5000},(_,i)=>{
  const seller='s'+String(i%1000).padStart(5,'0');
  return {subject:subjects[i%8],serial:i.toString(16).padStart(20,'0'),grade:100000+i,
    ask:100+i,finish:i%3===0?'Holographic':'Standard',seller,
    dealer:i===999?'Obscure Book Dealer':i===1999?'Later dealer label':null,
    listed_at:new Date(Date.UTC(2026,11,31,0,0,i)).toISOString()};
});
const market={profile:'me',profiles:{s00998:{name:'Named Late Collector'}},listings,sales:[],auctions:[],notices:[],bounties:[],proceeds:0};

test('Marketplace search keeps subject, edition, pack and seller matches with 5,000 listings',{timeout:60000},async t=>{
  const browser=await (process.env.WEBKIT?webkit.launch({executablePath:process.env.WEBKIT_PATH||undefined}):chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined}));
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.host!=='localhost')return route.abort();
    if(u.pathname==='/api/odd-market'){
      if(u.searchParams.get('op')==='save')return route.fulfill({json:{guest:true}});
      if(req.method()!=='GET')return route.abort();
      return route.fulfill({json:market});
    }
    if(!u.pathname.startsWith('/games/odd-atlas/'))return route.abort();
    const file=path.resolve(root,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    return file.startsWith(root+path.sep)&&existsSync(file)?route.fulfill({path:file}):route.abort();
  });
  await page.goto('http://localhost/games/odd-atlas/');
  await page.locator('.shop-header').waitFor();
  await page.locator('.mast-shop').click();
  await page.locator('[data-store-market]').click();
  const input=page.locator('.mx-query input'),count=page.locator('.mx-result-line [role=status]');
  await input.waitFor();
  async function check(q,expected){
    await input.fill(q);
    assert.equal(await count.innerText(),expected,q);
  }
  await check('Obscure Book Dealer','1 subjects · 5 copies');
  await check('Later dealer label','0 subjects · 0 copies');
  await check('Named Late Collector','1 subjects · 5 copies');
  await check('Collector s00997','1 subjects · 5 copies');
  await check('Luna Moth','1 subjects · 625 copies');
  await check('Holographic','8 subjects · 1,667 copies');
  const pack='Midnight Edition';
  const pools=await page.evaluate(q=>[...new Set(OddMerch.editions.filter(p=>p.title.toLowerCase().includes(q.toLowerCase())).flatMap(p=>OddEngine.poolFor(p.id).map(c=>c.id)))],pack);
  const matches=listings.filter(l=>pools.includes(l.subject));
  assert.ok(matches.length>0);
  await check(pack,new Set(matches.map(l=>l.subject)).size.toLocaleString()+' subjects · '+matches.length.toLocaleString()+' copies');
  // Synchronous input handlers include both filtering and DOM construction.
  const times=await input.evaluate(el=>{
    const samples=[];
    for(let i=0;i<10;i++){
      el.value='no such seller '+i;
      const start=performance.now();
      el.dispatchEvent(new Event('input',{bubbles:true}));
      samples.push(performance.now()-start);
    }
    return samples.sort((a,b)=>a-b);
  });
  t.diagnostic('No-match input (10 trials): median '+(times[4]+times[5])/2+' ms; max '+times[9]+' ms');
  await check('no such seller z','0 subjects · 0 copies');
  // Count work on the actual listing array, not wall-clock time (which varies by host).
  const scans=await input.evaluate(el=>{
    const original=Array.prototype.find;
    let scans=0;
    Array.prototype.find=function(...args){
      if(this.length===5000&&this[0]?.seller)scans++;
      return original.apply(this,args);
    };
    try{
      el.value='another no-match term';el.dispatchEvent(new Event('input',{bubbles:true}));
      return scans;
    }finally{Array.prototype.find=original;}
  });
  t.diagnostic('Full listing-array find calls for one search: '+scans);
  assert.equal(scans,0,'seller lookup must not rescan the full listing array');
  // A refreshed snapshot must use current names, rather than a stale index.
  market.listings=market.listings.map(l=>l.seller==='s00999'?{...l,dealer:'New Dealer Label'}:l);
  market.profiles.s00998.name='Updated Collector';
  // The original search box stays visible until the refreshed listings render.
  const previousInput=await input.elementHandle();
  await page.getByRole('button',{name:'Refresh listings'}).click();
  await previousInput.waitForElementState('hidden');
  await input.waitFor();
  await check('Obscure Book Dealer','0 subjects · 0 copies');
  await check('New Dealer Label','1 subjects · 5 copies');
  await check('Updated Collector','1 subjects · 5 copies');
  await check('Named Late Collector','0 subjects · 0 copies');
  assert.deepEqual(errors,[]);
});
