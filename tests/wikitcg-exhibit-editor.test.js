import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const {chromium}=createRequire(import.meta.url)('playwright');
const game=fileURLToPath(new URL('../games/odd-atlas/',import.meta.url));
const origin='https://game.example/games/odd-atlas/';

test('Exhibits keep exact prints, require a name and verify both publishing and removal',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,isMobile:true,
    reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(7000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://game.example')return route.abort();
    if(url.pathname==='/api/odd-market'){
      if(url.searchParams.get('op')==='save')return route.fulfill({status:401,json:{}});
      return route.fulfill({json:{listings:[],sales:[],profiles:{},notices:[],auctions:[]}});
    }
    if(!url.href.startsWith(origin))return route.abort();
    const file=path.resolve(game,url.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    return file.startsWith(game)&&existsSync(file)?route.fulfill({path:file}):route.abort();
  });
  await page.goto(origin+'#packs');
  await page.locator('.shop-header').waitFor({timeout:20000});
  const wood='1'.repeat(20)+'zwood',ice='2'.repeat(20)+'zice';
  await page.evaluate(({wood,ice})=>{
    const state=OddEngine.state;
    state.collection.cube={Standard:0,Holographic:0,'Full Art':2,
      prints:{'Full Art':[45000,46000]},serials:{'Full Art':[wood,ice]}};
    state.story.binderFiles={books:{},loose:[wood,ice]};
    state.story.club={books:[]};
    OddEngine.save();
    Object.defineProperty(OddAccount,'signedIn',{value:true});
    const id='a'.repeat(32);
    window.seller={};
    window.readback=()=>({profile:id,profiles:{[id]:seller}});
    WikiMarket.book=async()=>readback();
    OddAccount.syncNow=async()=>{
      if(window.offline)return false;
      window.onServer=structuredClone(OddEngine.state.story.club.books);
      return true;
    };
    OddAccount.trade=async(action,args)=>{
      if(action==='profile'){Object.assign(seller,args);return {};}
      if(action!=='browse')throw Error('Unexpected operation '+action);
      if(!window.stale)seller.stats={exhibits:onServer.filter(b=>b.public)};
      return readback();
    };
    location.hash='story/gallery/new';
  },{wood,ice});
  const button=name=>page.getByRole('button',{name,exact:true});
  const read=()=>page.evaluate(()=>OddEngine.state.story.club.books);
  await page.context().route('https://en.wikipedia.org/**',r=>r.fulfill({contentType:'text/html',body:'Article'}));
  async function readArticle(card){
    const before=await read(),route=page.url();
    const [tab]=await Promise.all([page.waitForEvent('popup'),card.locator('.ob-card-source').tap()]);
    await tab.waitForLoadState();
    assert.equal(tab.url(),"https://en.wikipedia.org/wiki/Rubik's_Cube");
    await tab.close();
    assert.equal(page.url(),route);
    assert.deepEqual(await read(),before);
    assert.equal(await page.locator('.wi-gallery[open]').count(),0);
  }
  const name=page.getByLabel('Exhibit name',{exact:true});
  await name.fill('My showcase');
  await button('Create exhibit').tap();
  await button('Add a card').waitFor();
  assert.equal(await button('Publish on profile').isDisabled(),true);
  await button('Rename').tap();
  await name.fill('Cabinet of wonders');
  await button('Save name').tap();
  await button('Claret').tap();
  for(const serial of [wood,ice]){
    await button('Add a card').tap();
    await button('Full Art').tap();
    if(serial===ice)assert.equal(await page.locator('.wf-card').count(),1);
    const card=page.locator('.wf-card[data-serial="'+serial+'"]');
    if(serial===wood)await readArticle(card);
    await card.tap();
  }
  await button('Move Rubik’s Cube earlier').last().tap();
  const [draft]=await read();
  assert.deepEqual(draft.items.map(c=>c.serial),[ice,wood]);
  assert.equal(draft.cover,'Claret');
  assert.equal(draft.name,'Cabinet of wonders');
  assert.ok(!draft.public);
  await readArticle(page.locator('.ex-view').first());
  await page.locator('.ex-view').first().tap();
  assert.equal(await page.locator('.wi-serial').innerText(),'#'+ice);
  assert.match(await page.locator('.wi-grade').innerText(),/0\.046000/);
  await page.locator('.wi-close').tap();
  for (const width of [320,375,768]){
    await page.setViewportSize({width,height:812});
    assert.ok(await page.locator('#main,.ex-room,.ex-pieces').evaluateAll(nodes=>
      nodes.every(n=>n.scrollWidth<=n.clientWidth+1)));
  }
  await button('Publish on profile').tap();
  await page.getByLabel('Display name',{exact:true}).fill('Moth collector');
  assert.ok(!(await read())[0].public);
  await button('Save profile').tap();
  await button('Save profile').waitFor({state:'hidden'});
  await button('Publish on profile').tap();
  await button('Unpublish').waitFor();
  assert.deepEqual(await page.evaluate(()=>seller.stats.exhibits[0].items.map(c=>c.serial)),[ice,wood]);
  await page.evaluate(()=>{window.stale=true;});
  await button('Unpublish').tap();
  await button('Retry sync').waitFor();
  assert.equal(await page.evaluate(()=>seller.stats.exhibits.length),1);
  await page.getByRole('link',{name:'← All exhibits'}).tap();
  await page.getByRole('link',{name:/Cabinet of wonders/}).waitFor();
  await readArticle(page.locator('.ex-library .ex-cover'));
  await page.evaluate(()=>{window.stale=false;});
  await button('Retry sync').tap();
  await button('Retry sync').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>seller.stats.exhibits.length),0);
  assert.equal((await read())[0].public,false);
  await page.getByRole('link',{name:/Cabinet of wonders/}).tap();
  await button('Remove Rubik’s Cube from exhibit').first().tap();
  assert.deepEqual((await read())[0].items.map(c=>c.serial),[wood]);
  await button('Delete exhibit').tap();
  await button('Confirm delete').tap();
  assert.deepEqual(await read(),[]);
  assert.deepEqual(await page.evaluate(()=>OddEngine.state.collection.cube.serials['Full Art']),[wood,ice]);
  assert.deepEqual(errors,[]);
});
