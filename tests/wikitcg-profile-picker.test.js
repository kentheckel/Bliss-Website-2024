import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const {chromium}=createRequire(import.meta.url)('playwright');
const game=fileURLToPath(new URL('../games/odd-atlas/',import.meta.url));
const origin='https://game.example/games/odd-atlas/';
const copy=(subject,finish,grade,n,suffix='')=>({subject,finish,grade,serial:String(n).repeat(20)+suffix});
const plain=copy('cube','Standard',1,1);
const wood=copy('cube','Full Art',720000,2,'zwood');
const ice=copy('cube','Full Art',500000,3,'zice');
const twin=copy('cube','Full Art',500000,4,'zice');
const section=copy('luna','Standard',170000,5);
const holo=copy('opal','Holographic',45,6);
const animated=copy('lighthouse','Full Art',320000,7,'zbeacon');
const inventory=[plain,wood,ice,twin,section,holo,animated];

test('Pin a card offers My Cards sorting and finds the right physical print by edition, name or serial',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,isMobile:true,
    reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(7000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const sale={...copy('cube','Full Art',500000,8,'zice'),price:15000,sold_at:new Date().toISOString()};
  const market={profile:'test',profiles:{},listings:[],sales:[sale],notices:[],auctions:[]};
  // Keep the real game, catalog, market estimator, controls and sharing dialog offline.
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://game.example')return route.abort();
    if(url.pathname==='/api/odd-market'){
      if(url.searchParams.get('op')==='save')return route.fulfill({status:401,json:{}});
      return route.fulfill({json:market});
    }
    if(!url.href.startsWith(origin))return route.abort();
    const file=path.resolve(game,url.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    return file.startsWith(game)&&existsSync(file)?route.fulfill({path:file}):route.abort();
  });
  await page.goto(origin+'#packs');
  await page.locator('.shop-header').waitFor({timeout:20000});
  await page.evaluate(async ({inventory,wood,twin})=>{
    const me={id:'b'.repeat(32),name:'Collector',relation:'self',collection:inventory,total:inventory.length,
      pins:[],forTrade:[],books:[],exhibits:[],wishlist:[],reactions:{}};
    const state=OddEngine.state;
    state.collection={};
    for(const {subject,finish,grade,serial} of inventory){
      const c=state.collection[subject]??={prints:{},serials:{}};
      c[finish]=(c[finish]||0)+1;
      (c.prints[finish]??=[]).push(grade);
      (c.serials[finish]??=[]).push(serial);
    }
    state.story.binderFiles={books:{},loose:inventory.map(c=>c.serial)};
    state.story.myPackPrints=[twin.serial,wood.serial];
    state.story.printStars={[twin.serial]:true};
    Object.defineProperty(OddAccount,'signedIn',{value:true});
    window.transactions=[];
    OddAccount.trade=async (op,args)=>{
      transactions.push([op,args]);
      if(op==='showcase')me.pins.push(...args.copies);
    };
    WikiSocial.call=async (op,args)=>{
      if(op==='summary')return {incoming:0,unread:0};
      if(op==='home')return {me,friends:[],incoming:[],outgoing:[],events:[]};
      if(op==='profile')return structuredClone(me);
      if(op==='status')return {pinned:me.pins.some(c=>c.serial===args.serial)};
      throw Error('Unexpected request '+op);
    };
    await WikiMarket.book();
    location.hash='binder/my-cards';
  },{inventory,wood,twin});

  // Compare the ordered physical serials, including duplicates, for every sort.
  const sort=page.getByRole('combobox',{name:'Sort by',exact:true});
  const options=()=>sort.evaluate(s=>Array.from(s.options,o=>[o.value,o.label]));
  const button=name=>page.getByRole('button',{name,exact:true});
  await button('All copies').tap();
  const orders=await options();
  assert.equal(orders.length,11);
  const expected=new Map();
  for(const [key] of orders){
    await sort.selectOption(key);
    const ids=await page.locator('.gallery-subject .copy-star').evaluateAll(stars=>stars.map(b=>b.dataset.copyStar));
    assert.equal(ids.length,inventory.length);
    expected.set(key,ids);
  }
  assert.deepEqual(expected.get('recent').slice(0,2),[wood.serial,twin.serial]);
  assert.deepEqual(expected.get('market').slice(0,2),[ice.serial,twin.serial]);
  await sort.selectOption('high');
  await page.getByRole('link',{name:'Friends',exact:true}).tap();
  await button('My profile').tap();
  await button('Pin a card').tap();
  const edition=page.getByRole('combobox',{name:'Edition',exact:true});
  const search=page.getByRole('searchbox');
  const cards=page.locator('.wf-card');
  const serials=()=>cards.evaluateAll(bs=>bs.map(b=>b.dataset.serial));
  assert.deepEqual(await options(),orders);
  assert.equal(await sort.inputValue(),'high');
  for(const [key,ids] of expected){
    await sort.selectOption(key);
    assert.deepEqual(await serials(),ids,key);
  }
  await sort.selectOption('high');
  await button('Full Art').tap();
  assert.equal(await edition.inputValue(),'Full Art');
  assert.equal(await search.inputValue(),'');
  assert.deepEqual(await serials(),[wood.serial,ice.serial,twin.serial,animated.serial]);
  await button('Special editions').tap();
  assert.equal(await search.inputValue(),'');
  const specials=await serials();
  assert.ok(!specials.includes(plain.serial));
  for(const c of [ice,twin,wood,animated])assert.ok(specials.includes(c.serial));
  await button('Animated').tap();
  assert.deepEqual(await serials(),[animated.serial]);
  for(const [key,prints] of [['favorites',[twin]],['section',[section]],['style:Woodcut',[wood]],['style:Ice',[ice,twin]]]){
    await edition.selectOption(key);
    assert.deepEqual(await serials(),prints.map(c=>c.serial),key);
  }
  for(const width of [320,768,375]){
    await page.setViewportSize({width,height:812});
    const fits=await page.locator('#main,.wf-content,.wf-card').evaluateAll(elements=>
      elements.every(el=>el.scrollWidth<=el.clientWidth+1));
    assert.ok(fits,'Picker fits at '+width+'px');
  }
  await search.fill('lighthouse');
  assert.deepEqual(await serials(),[]);
  await button('Clear filters').tap();
  assert.equal(await search.inputValue(),'');
  assert.equal(await edition.inputValue(),'');
  assert.deepEqual(await serials(),expected.get('high'));
  await search.fill('CUBE woodcut');
  assert.deepEqual(await serials(),[wood.serial]);
  await search.fill('#'+twin.serial);
  assert.deepEqual(await serials(),[twin.serial]);
  await sort.selectOption('recent');
  await cards.tap();
  assert.equal(await page.locator('.ws-caption code').innerText(),'#'+twin.serial);
  assert.deepEqual(await page.evaluate(()=>transactions),[]);
  await button('Pin card').tap();
  await button('Unpin').waitFor();
  assert.deepEqual(await page.evaluate(()=>transactions),[['showcase',{copies:[twin]}]]);
  await button('Close').tap();
  await cards.getByText('Pinned',{exact:true}).waitFor();
  assert.equal(await search.inputValue(),'#'+twin.serial);
  assert.deepEqual(await serials(),[twin.serial]);
  assert.equal(await sort.inputValue(),'recent');
  await button('Clear filters').tap();
  await edition.selectOption('style:Ice');
  await page.getByRole('checkbox',{name:'Hide pinned'}).check();
  assert.deepEqual(await serials(),[ice.serial],'Hiding a pin keeps the other identically graded print');
  await button('← Back').tap();
  assert.equal(await page.locator('.wi-pin').count(),1);
  await button('Pin a card').tap();
  assert.equal(await sort.inputValue(),'recent');
  await page.getByRole('link',{name:'My cards',exact:true}).tap();
  await page.locator('.gallery-subject').first().waitFor();
  assert.equal(await sort.inputValue(),'high','Picking a pin does not change My Cards preferences');

  // The older seller settings entry must use the same picker without replacing
  // the form or submitting the collector's unfinished profile.
  await page.evaluate(()=>{
    const deck=OddCatalogBrowser.collectingDecks()[0];
    (OddEngine.state.wallet.deckHonors??={})[deck.rewardKey]=true;
    WikiMarket.settings();
  });
  const settings=page.locator('.collector-market-room');
  const name=settings.getByLabel('Public seller name',{exact:true});
  const photo=settings.getByLabel('Profile picture',{exact:true});
  const feature=settings.locator('fieldset input[type=checkbox]').first();
  await name.fill('Unpublished name');
  await photo.setInputFiles({name:'profile.png',mimeType:'image/png',buffer:Buffer.from('unsaved')});
  await feature.check();
  await settings.getByRole('button',{name:'Pin a card'}).tap();
  const picker=page.getByRole('dialog',{name:'Pin a card',exact:true});
  await picker.getByRole('button',{name:'Full Art',exact:true}).tap();
  assert.equal(await picker.getByLabel('Sort by',{exact:true}).inputValue(),'recent');
  await picker.getByLabel('Edition',{exact:true}).selectOption('style:Woodcut');
  assert.deepEqual(await serials(),[wood.serial]);
  await cards.tap();
  await button('Pin card').tap();
  await button('Unpin').waitFor();
  await page.locator('.ws-dialog').getByRole('button',{name:'Close'}).tap();
  await cards.getByText('Pinned',{exact:true}).waitFor();
  await button('← Back').tap();
  await settings.locator('.wi-pin').last().waitFor();
  assert.equal(await settings.locator('.wi-pin').count(),2);
  assert.match(await settings.locator('.wi-case').innerText(),/Woodcut/);
  assert.equal(await name.inputValue(),'Unpublished name');
  assert.equal(await photo.evaluate(input=>input.files[0]?.name),'profile.png');
  assert.equal(await feature.isChecked(),true);
  assert.deepEqual(await page.evaluate(()=>transactions),[
    ['showcase',{copies:[twin]}],['showcase',{copies:[wood]}]
  ]);

  // The old profile form cut off search after forty matches. Find a later
  // serial, pin it, and keep the same batch and position while the case fills.
  const extra=Array.from({length:60},(_,i)=>({...ice,grade:i+100,serial:String(i).padStart(20,'0')+'zice'}));
  await page.evaluate(async extra=>{
    const {me}=await WikiSocial.call('home');
    me.collection.push(...extra);
    me.total=me.collection.length;
  },extra);
  await settings.getByRole('button',{name:'Pin a card'}).tap();
  await picker.getByRole('searchbox').fill('cube fullart ice');
  await picker.getByLabel('Sort by',{exact:true}).selectOption('low');
  assert.equal(await cards.count(),24);
  await button('Show more').tap();
  assert.equal(await cards.count(),48);
  const late=cards.nth(43);
  assert.equal(await late.getAttribute('data-serial'),extra[43].serial);
  await late.tap();
  await button('Pin card').tap();
  await button('Unpin').waitFor();
  await page.locator('.ws-dialog').getByRole('button',{name:'Close'}).tap();
  await late.getByText('Pinned',{exact:true}).waitFor();
  assert.equal(await cards.count(),48);
  assert.ok(await picker.locator('.wf-content').evaluate(el=>el.scrollTop>0));
  await button('Show pinned').tap();
  assert.deepEqual(await serials(),[extra[43].serial,twin.serial,wood.serial]);
  assert.equal(await picker.getByRole('searchbox').inputValue(),'');
  assert.deepEqual(errors,[]);
});
