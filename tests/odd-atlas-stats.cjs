// CHROMIUM_PATH=/path/to/chromium node --test tests/odd-atlas-stats.cjs
// All traffic is intercepted. These tests never open or sell real cards.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {existsSync}=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../games/odd-atlas');
const pageURL='http://localhost/games/odd-atlas/#binder/my-cards';

async function setup(t,guest=false){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  const errors=[],page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,serviceWorkers:'block'});
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(15000);
  const remote={owner:'fixture',revision:0,snapshot:null};
  const data={profile:'me',profiles:{},listings:[],sales:[],auctions:[],notices:[],buybacks:{cards:{},origins:{}}};
  const network={offline:false};
  await page.route('**/*',route=>{
    const request=route.request(),u=new URL(request.url());
    if(u.host!=='localhost')return route.abort();
    if(u.pathname==='/api/odd-market'){
      if(u.searchParams.get('op')==='save'){
        if(guest)return route.fulfill({status:401,json:{}});
        if(request.method()==='PUT'){
          remote.snapshot=request.postDataJSON().snapshot;
          remote.revision++;
        }
        return route.fulfill({json:remote});
      }
      if(network.offline)return route.abort();
      return route.fulfill({json:guest?{listings:[],sales:[]}:data});
    }
    const file=path.resolve(root,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    if(!file.startsWith(root+path.sep)||!existsSync(file))return route.abort();
    return route.fulfill({path:file});
  });
  return {page,data,network,errors};
}

test('collection records count past sales, escrow, auction wins and buybacks once',async t=>{
  const {page,data,network,errors}=await setup(t);
  data.sales=[
    {id:4,subject:'luna',seller:'me',buyer:'other',price:675,serial:'a'},
    {id:3,subject:'aurora',seller:'other',buyer:'me',price:99,serial:'b'},
    {id:2,subject:'luna',seller:'me',buyer:'dealer',price:200,serial:'c'},
    {id:1,subject:'opal',seller:'dealer',buyer:'other',price:30000,serial:'d'}
  ];
  data.buybacks.cards={luna:{copies:2,cents:30,best:15},opal:{copies:5,cents:50,best:10}};
  data.listings=[{mine:true,subject:'luna',serial:'held'},{mine:false,subject:'luna',serial:'other'}];
  data.auctions=[
    {mine:true,closed:false,subject:'luna'},
    {mine:true,closed:true,collect:false,subject:'luna'},
    {mine:true,closed:true,collect:true,subject:'firefly'},
    {mine:false,closed:true,collect:true,subject:'aurora'}
  ];
  await page.goto(pageURL);
  await page.waitForSelector('.cs-summary');
  await page.evaluate(()=>{
    const e=OddEngine;
    e.grant('luna');e.grant('luna','Holographic');e.grant('aurora');
    e.state.packsOpened=52;
    e.state.wallet.openedByType={midnight:30,nightglass:18};
    e.state.pulledEditions={Standard:215,Holographic:8};
    e.save();
    window.dispatchEvent(new Event('atlas:restored'));
  });
  const summary=page.locator('.cs-summary'),dlg=page.locator('.cs-dialog'),rank=dlg.getByLabel('Rank by');
  const value=label=>dlg.getByText(label,{exact:true}).locator('..').locator('dd').innerText();
  const tab=label=>dlg.locator('nav').getByText(label,{exact:true}).click();
  const search=page.locator('.copy-controls input');
  await search.fill('luna');
  await page.waitForFunction(()=>document.querySelector('.cs-summary span:nth-child(3) b').textContent==='9');
  await summary.click();
  assert.equal(await value('In binder'),'3');
  assert.equal(await value('Cards collected'),'16');
  assert.equal(await value('Sale proceeds'),'$9.55');
  assert.match(await dlg.innerText(),/48 of 52 packs/);
  assert.match(await dlg.locator('.cs-record').first().innerText(),/×8/);
  await dlg.locator('.cs-record').first().click();
  const first=dlg.locator('li').first();
  assert.match(await first.innerText(),/2 in binder · 2 held · 4 sold/);
  await rank.selectOption('binder');
  assert.equal(await first.locator('b').innerText(),'2');
  await tab('Packs');
  assert.equal(await first.locator('b').innerText(),'30');
  await dlg.getByLabel('Search rankings').fill('glass');
  assert.equal(await first.locator('.cs-rank').innerText(),'2');
  await rank.selectOption('editions');
  assert.equal(await first.locator('b').innerText(),'215');
  await tab('Sales');
  assert.equal(await value('Marketplace'),'2 · $8.75');
  assert.equal(await value('Shop buybacks'),'7 · $0.80');
  assert.equal(await value('Cards bought'),'1');
  assert.equal(await first.locator('b').innerText(),'$6.75');
  await rank.selectOption('sold');
  assert.equal(await first.locator('strong').innerText(),'Opal');
  for(const width of [320,375,768,1366]){
    await page.setViewportSize({width,height:812});
    assert.equal(await dlg.locator('.cs-body').evaluate(el=>el.scrollWidth<=el.clientWidth),true);
  }
  await dlg.getByLabel('Close stats').click();
  assert.equal(await search.inputValue(),'luna');
  assert.equal(await summary.evaluate(b=>b===document.activeElement),true);
  network.offline=true;
  await page.evaluate(()=>window.dispatchEvent(new Event('atlas:trade')));
  await summary.click();
  await dlg.getByText('Retry',{exact:true}).waitFor();
  assert.equal(await value('Cards sold'),'—');
  await tab('Sales');
  network.offline=false;
  await dlg.getByText('Retry',{exact:true}).click();
  await dlg.getByText('Shop buybacks',{exact:true}).waitFor();
  assert.equal(await value('Cards sold'),'9');
  assert.deepEqual(errors,[]);
});

test('legacy pack recovery excludes incoming purchases and keeps the full pack total',async t=>{
  const {page,data,errors}=await setup(t);
  await page.goto(pageURL);
  await page.waitForSelector('.cs-summary');
  const incoming=await page.evaluate(async()=>{
    const e=OddEngine;
    for(const id of ['midnight','midnight','transit']){
      const pack=await e.deal(id); e.dismissOpening();
      if(id==='transit')window.bought=pack.cards;
    }
    delete e.state.wallet.openedByType;
    e.state.packsOpened=8;
    e.save();
    return window.bought;
  });
  data.sales=incoming.map((p,id)=>({id,subject:p.id,serial:p.serial,buyer:'me',seller:'other',price:42}));
  await page.evaluate(()=>window.dispatchEvent(new Event('atlas:trade')));
  await page.locator('.cs-summary').click();
  const dlg=page.locator('.cs-dialog');
  await dlg.getByText(/2 of 8 packs/).waitFor();
  await dlg.locator('nav').getByText('Packs').click();
  assert.equal(await dlg.locator('li').count(),1);
  assert.equal(await dlg.locator('li strong').innerText(),'Midnight Edition');
  assert.equal(await dlg.locator('li b').innerText(),'2');
  assert.deepEqual(errors,[]);
});

test('guest counts survive reloading and a rejected sale cannot change a record',async t=>{
  const {page,errors}=await setup(t,true);
  await page.goto(pageURL);
  await page.waitForSelector('.cs-summary');
  await page.locator('.cs-summary').click();
  await page.getByText('Open a pack to start your records.').waitFor();
  await page.getByLabel('Close stats').click();
  const totals=await page.evaluate(async()=>{
    const e=OddEngine;
    for(const id of ['midnight','transit','midnight']){await e.deal(id);e.dismissOpening();}
    for(let i=0;i<4;i++)e.grant('luna');
    const order=[{id:'luna',finish:'Standard',quantity:3,count:e.state.collection.luna.Standard}];
    const ok=e.sell('each',order),stale=e.sell('each',order);
    const code=e.exportSave();
    if(!e.importSave(code))throw Error('Stats did not round-trip');
    return {ok,stale,opened:e.state.wallet.openedByType};
  });
  assert.ok(totals.ok>0);
  assert.equal(totals.stale,0);
  assert.deepEqual(totals.opened,{midnight:2,transit:1});
  await page.reload();
  await page.locator('.cs-summary').click();
  assert.equal(await page.locator('.cs-summary b').last().innerText(),'3');
  await page.locator('.cs-dialog nav').getByText('Packs').click();
  assert.deepEqual(await page.locator('.cs-list li b').allInnerTexts(),['2','1']);
  assert.deepEqual(errors,[]);
});
