// Disposable local collections. No browser request reaches the real market.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'../games/odd-atlas');
const url='http://localhost/games/odd-atlas/';
async function setup(t,market={},size=375){
  const browser=process.env.WEBKIT?await webkit.launch({executablePath:process.env.WEBKIT_PATH}):
    await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const p=await browser.newPage({viewport:{width:size,height:690},hasTouch:true,isMobile:true,reducedMotion:'reduce',serviceWorkers:'block'});
  const errors=[];
  t.after(async()=>{await browser.close();assert.deepEqual(errors,[]);});
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(15000);
  await p.route('**/*',r=>{
    const req=r.request(),u=new URL(req.url());
    if(u.origin!=='http://localhost')return r.abort();
    if(u.pathname==='/api/odd-market'){
      if(u.searchParams.get('op')==='save')return r.fulfill({json:{guest:true}});
      if(req.method()==='POST'){
        if(!['social','interest'].includes(req.postDataJSON().action))errors.push('Unexpected mutation');
        return r.fulfill({json:{}});
      }
      return r.fulfill({json:{profile:'me',profiles:{},listings:[],sales:[],auctions:[],notices:[],...market}});
    }
    if(!u.href.startsWith(url))return r.abort();
    const f=path.resolve(root,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    return f.startsWith(root+path.sep)&&fs.existsSync(f)?r.fulfill({path:f}):r.abort();
  });
  await p.goto(url);
  await p.locator('.shop-header').waitFor();
  return p;
}
async function choose(p){
  await p.evaluate(()=>{
    OddEngine.setPinned('atlas:Collector favorites/Pocket Puzzles',true);
    window.dispatchEvent(new Event('atlas:restored'));
  });
  await p.locator('[data-desk-packs]').tap();
  const g=p.locator('.atlas-browser[open] .refill-guide');
  await g.locator('summary').tap();
  return g;
}
const balance=p=>p.evaluate(()=>[OddEngine.state.wallet.cents,OddEngine.stock().stock,OddEngine.state.packsOpened]);
test('A guest can review, decline and switch a free refill, without checkout or opening a pack',async t=>{
  const p=await setup(t,{},320);
  const before=await balance(p);
  const g=await choose(p);
  assert.match(await g.innerText(),/2 of 21 missing cards/);
  assert.match(await g.innerText(),/18 possible matches/);
  assert.match(await g.innerText(),/restart its timer/);
  assert.ok(await g.evaluate(el=>el.closest('dialog').scrollWidth<=el.closest('dialog').clientWidth+1));
  await g.locator('summary').tap();
  assert.equal(await p.evaluate(()=>OddEngine.state.pocket.equipped),'midnight');
  await g.locator('summary').tap();
  const id=await g.locator('button').getAttribute('data-refill');
  assert.equal(id,'cabinet-finger-tricks');
  await g.locator('button').tap();
  await g.getByRole('status').filter({hasText:'Finger Tricks'}).waitFor();
  assert.deepEqual(await balance(p),before);
  await p.reload();
  await p.locator('[data-desk-packs]').tap();
  assert.match(await g.innerText(),/18 of 21 missing cards/);
  assert.equal(await g.locator('button').count(),0);
  assert.equal(await p.evaluate(()=>OddEngine.state.pocket.equipped),id);
  assert.deepEqual(await balance(p),before);
});
test('A stale press, paused slot or automatic machine cannot be replaced by the finder',async t=>{
  const p=await setup(t);
  const g=await choose(p);
  const since=await p.evaluate(async()=>{
    await OddEngine.equip('transit',0);return OddEngine.state.pocket.mounts[0].since;
  });
  await g.locator('button').tap();
  await g.getByRole('status').filter({hasText:'Couldn’t switch'}).waitFor();
  assert.deepEqual(await p.evaluate(()=>OddEngine.state.pocket.mounts[0]),{id:'transit',since});
  const result=await p.evaluate(async()=>{
    const e=OddEngine,b=e.state.pocket;
    const cards=OddCatalogBrowser.collectingDecks().find(d=>d.title==='Pocket Puzzles').cards;
    const rows=OddCatalogBrowser.retailOptions(cards,e);
    const plan=()=>OddStore.refillPlan(cards,rows);
    b.workshop.limits=[0];const paused=plan();
    b.workshop.limits=[5];b.workshop.machines=['travel'];const travel=plan();
    b.workshop.machines=['press'];
    const locked=OddStore.refillPlan(cards,rows.map(r=>({...r,ready:false}))).next;
    return [paused,travel,!!locked];
  });
  assert.deepEqual(result,[null,null,false]);
});
test('A stalled binder flags the refill, recommends an eligible alternative and clears after switching',async t=>{
  const p=await setup(t,{},768);
  await p.evaluate(()=>{
    const e=OddEngine,d=OddCatalogBrowser.collectingDecks().find(d=>d.id==='after-dark');
    e.setPinned(d.id,true);
    for(const c of d.cards)if(e.pullChance('midnight',c.id))e.grant(c.id);
    window.dispatchEvent(new Event('atlas:restored'));
  });
  await p.locator('.refill-nudge').waitFor();
  await p.locator('[data-desk-packs]').tap();
  const g=p.locator('.refill-guide');
  await g.locator('summary').tap();
  const id=await g.locator('button').getAttribute('data-refill');
  assert.equal(await p.evaluate(id=>OddEngine.state.pocket.unlocked.includes(id)||
    OddPocket.unlockAt[id]<=OACampaignCollection.subjectCount(ODD_CARDS,OddEngine.owned),id),true);
  await g.locator('button').tap();
  await g.getByRole('status').filter({hasText:'Tray 1'}).waitFor();
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('.refill-nudge').count(),0);
});
test('Seen notices and an active sales feed do not hide unclaimed auctions or double-count unread alerts',async t=>{
  const lot={id:'1',subject:'luna',serial:'1'.repeat(20),grade:105000,finish:'Standard',mine:true,collect:true,
    closed:true,ends:'2026-12-18T00:00:00Z',price:150};
  const market={auctions:[lot,{...lot,id:'2',mine:false,leading:true,subject:'aurora',serial:'2'.repeat(20)},
    {...lot,id:'3',collect:false,serial:'3'.repeat(20)}],notices:[{id:8,lot:'1',message:'No bids',seen:true}],
    sales:[{...lot,serial:'4'.repeat(20),id:5,seller:'me',buyer:'other',sold_at:lot.ends}]};
  const p=await setup(t,market,320);
  await p.evaluate(async()=>{await WikiMarket.book();Object.defineProperty(OddAccount,'signedIn',{value:true});await WikiMarket.book();});
  const bell=p.locator('#auction-bell');
  assert.equal(await bell.locator('span').textContent(),'1');
  assert.match(await bell.getAttribute('aria-label'),/2 auction cards ready/);
  await bell.tap();
  const d=p.locator('dialog.collector-market-room[open]'),review=d.locator('.mx-pickup');
  await review.waitFor();
  assert.match(await review.innerText(),/1 unsold.*1 won/);
  assert.ok(await d.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await review.tap();
  await d.getByText('Ready to collect · 2').waitFor();
  await d.locator('.mx-cover').first().tap();
  await d.getByText('Return to collection',{exact:true}).waitFor();
  await d.getByText('Review relisting',{exact:true}).waitFor();
  await d.getByRole('button',{name:'Close',exact:true}).first().tap();
  await bell.tap();
  await review.waitFor();
  market.auctions=[];
  await p.evaluate(()=>WikiMarket.book());
  await review.waitFor({state:'detached'});
  assert.equal(await bell.getAttribute('data-pickup'),null);
});
test('An empty shelf offers an optional first project, with free press setup inside the binder',async t=>{
  const p=await setup(t,{},320);
  const before=await balance(p);
  await p.evaluate(()=>location.hash='binder');
  const start=p.locator('.binder-starter');
  assert.match(await start.innerText(),/18 of 21/);
  await start.tap();
  await p.locator('.binder-detail .cabinet-routes > summary').tap();
  const g=p.locator('.cabinet-routes .refill-guide');
  await g.locator('summary').tap();
  assert.deepEqual(await p.evaluate(()=>[OddEngine.state.pinnedSets,OddEngine.state.pocket.equipped]),[[],'midnight']);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await g.locator('button[data-refill="cabinet-finger-tricks"]').tap();
  await g.getByRole('status').filter({hasText:'Finger Tricks'}).waitFor();
  assert.deepEqual(await p.evaluate(()=>[OddEngine.state.pinnedSets,OddEngine.state.pocket.equipped]),[[],'cabinet-finger-tricks']);
  assert.deepEqual(await balance(p),before);
});
