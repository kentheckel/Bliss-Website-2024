import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {project} from '../supabase/functions/wikitcg-live-exchange/social.js';
import '../games/odd-atlas/save-codec.js';

const {chromium}=createRequire(import.meta.url)('playwright');
const game=fileURLToPath(new URL('../games/odd-atlas/',import.meta.url));
const origin='https://game.example/games/odd-atlas/';

test('Names, private nicknames and collector previews respect the viewer’s access',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,
    serviceWorkers:'block',reducedMotion:'reduce'});
  page.setDefaultTimeout(8000);
  const errors=[],writes=[],nickname='Aunt Juniper';
  page.on('pageerror',error=>errors.push(error.message));
  const common={total:0,packs:0,completed:1,avatar:'',pins:[],forTrade:[],books:[],wishlist:[],exhibits:[],reactions:{}};
  const pin={subject:'cube',serial:'22222222222222222222zice',finish:'Full Art',grade:3427};
  const offered={subject:'opal',serial:'33333333333333333333',finish:'Holographic',grade:16335};
  const display={subject:'luna',serial:'44444444444444444444',finish:'Standard',grade:17653};
  const exhibit={name:'Moonlight',cover:'Claret',items:[{id:display.subject,serial:display.serial,finish:display.finish,grade:display.grade}]};
  const me={...common,id:'b'.repeat(32),code:'bbbbbbbb',name:'Collector bbbbbb',relation:'self',
    sharing:true,total:3,pins:[pin],collection:[pin,offered,display],forTrade:[offered],exhibits:[exhibit],wishlist:['aurora']};
  const friend={...common,id:'a'.repeat(32),code:'aaaaaaaa',name:'Collector aaaaaa',relation:'friend',collection:null};
  const sender={...common,id:'c'.repeat(32),code:'cccccccc',name:'Oak Lantern',relation:'incoming',
    total:1,pins:[{subject:'luna',serial:'12345678901234567890',finish:'Holographic',grade:1234}]};
  const market={profile:me.id,profiles:{[me.id]:{deckPins:['set:after-dark'],avatar:''}},
    listings:[],sales:[],notices:[],auctions:[]};
  let account={owner:'test-collector',revision:0};
  // Run the real account, market, social API client and profile router. Only the network is replaced.
  await page.route('**/*',route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!=='https://game.example')return route.abort();
    if(url.pathname==='/api/odd-market'){
      const {action,input}=req.postDataJSON()||{};
      if(url.searchParams.get('op')==='save'){
        if(req.method()==='PUT')account={...req.postDataJSON(),revision:account.revision+1};
        return route.fulfill({json:account});
      }
      if(req.postData()?.includes(nickname))errors.push('Private nickname sent to a market or social action');
      if(!action||action==='browse')return route.fulfill({json:market});
      if(action==='social'){
        if(input.op==='status')return route.fulfill({json:{pinned:me.pins.some(c=>c.serial===input.serial)}});
        if(input.op==='home')return route.fulfill({json:{me,friends:[friend],incoming:[sender],outgoing:[],events:[]}});
        if(input.op==='summary')return route.fulfill({json:{incoming:1,unread:0}});
        const person=[me,friend,sender].find(p=>p.id===input.id);
        if(input.op==='profile'&&person)return route.fulfill({json:person});
      }
      writes.push({action,input});
      if(action==='showcase'){
        me.pins=me.pins.filter(c=>c.serial!==input.copies[0].serial);
        account.revision++;
        return route.fulfill({json:{remote:account}});
      }
      if(action==='profile'){
        market.profiles[me.id]=input;
        Object.assign(me,{name:input.name,avatar:input.avatar});
        account.revision++;
        return route.fulfill({json:{remote:account}});
      }
      return route.fulfill({status:400,json:{error:'Unexpected operation'}});
    }
    if(!url.href.startsWith(origin))return route.abort();
    const file=path.resolve(game,url.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    return file.startsWith(game)&&existsSync(file)?route.fulfill({path:file}):route.abort();
  });
  const button=(name,root=page)=>root.getByRole('button',{name,exact:true});
  const editor=page.getByRole('dialog',{name:'Edit profile',exact:true});
  const name=editor.getByRole('textbox',{name:'Display name',exact:true});
  async function fits(){
    const clipped=await page.locator('html,#main,.wf-content,dialog[open],.wid-body,.wf-access,.wf-views').evaluateAll(els=>
      els.filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>el.className||el.id));
    assert.deepEqual(clipped,[],'Clipped at '+page.viewportSize().width+'px: '+clipped.join(', '));
  }
  async function widths(){
    for(const width of [375,768,320]){
      await page.setViewportSize({width,height:width===320?568:812});
      await fits();
    }
  }
  await page.goto(origin+'#friends');
  const request=page.locator('#main .wf-request');
  await request.waitFor({timeout:20000});
  assert.match(await request.innerText(),/Oak Lantern[\s\S]*#CCCCCCCC[\s\S]*Pinned card/i);
  // An unnamed player can back out of setup without accepting the request.
  await button('Accept',request).tap();
  await button('Cancel',editor).tap();
  assert.deepEqual(writes,[]);
  await button('My profile').tap();
  await button('Choose a name').tap();
  assert.equal(await name.inputValue(),'');
  await page.setViewportSize({width:320,height:568});
  await name.fill('Collector bbbbbb');
  await button('Save profile',editor).tap();
  assert.equal(await name.getAttribute('aria-invalid'),'true');
  assert.deepEqual(writes,[]);
  await name.fill('  Atlas   Scout  ');
  await button('Compass',editor).tap();
  await widths();
  await button('Save profile',editor).tap();
  await editor.waitFor({state:'hidden'});
  const profile=page.locator('#main .wf-profile');
  await profile.getByText('Atlas Scout',{exact:true}).waitFor();
  await fits();
  assert.match(me.avatar,/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]{1,24000}$/);
  assert.equal(await profile.locator('img.wf-avatar').getAttribute('src'),me.avatar);
  assert.deepEqual(writes,[{action:'profile',input:{name:'Atlas Scout',avatar:me.avatar,deckPins:['set:after-dark']}}]);
  await button('Edit profile').tap();
  assert.equal(await name.inputValue(),'Atlas Scout');
  await name.fill('An abandoned edit');
  await button('Cancel',editor).tap();
  await editor.waitFor({state:'hidden'});
  await profile.getByText('Atlas Scout',{exact:true}).waitFor();

  // The owner has a draft on the device. The simulated server only projects the published book.
  assert.ok(await page.evaluate(book=>OddEngine.campaignTransaction(s=>{
    (s.story.club??={}).books=[{...book,public:true},{...book,name:'Hidden draft',public:false}];
    return true;
  }),exhibit));
  const main=page.locator('#main');
  const back=button('← Back');
  await button('Preview').tap();
  for(const audience of ['As a friend','As a visitor']){
    await button(audience).tap();
    assert.equal(await button(audience).getAttribute('aria-pressed'),'true');
    await widths();
    const allowed=audience==='As a friend';
    assert.equal(await button('Browse collection').isVisible(),allowed);
    for(const section of ['Wishlist','For trade'])
      assert.equal(await main.getByRole('heading',{name:section,exact:true}).isVisible(),allowed);
    for(const label of ['Edit profile','Pin a card','Private trade'])
      assert.equal(await button(label).count(),0);
    assert.equal(await main.getByText('Hidden draft').count(),0);
    assert.equal(await main.locator('.wi-pin').count(),1);
    if(allowed){
      await button('Browse collection').tap();
      assert.equal(await main.locator('.wf-card').count(),3);
      await back.tap();
      assert.equal(await button(audience).getAttribute('aria-pressed'),'true');
    }
    await main.getByRole('button',{name:/Moonlight/}).tap();
    await main.locator('.wf-card').tap();
    const inspection=page.getByRole('dialog',{name:exhibit.name,exact:true});
    assert.equal(await inspection.locator('.wf-serial').innerText(),'#'+display.serial);
    assert.equal(await inspection.getByRole('button',{name:/Share, pin or trade|Offer a trade/}).count(),0);
    await button('Close',inspection).tap();
    await back.tap();
    assert.equal(await button(audience).getAttribute('aria-pressed'),'true');
  }
  await back.tap();
  await button('People').tap();
  const person=page.locator('#main .wf-person');
  await person.locator('.wf-id').tap();
  assert.equal(new URL(page.url()).hash,'#friends/'+friend.id);
  await button('Add nickname').tap();
  await page.getByRole('textbox',{name:'Private nickname',exact:true}).fill(nickname);
  await button('Save nickname').tap();
  await back.tap();
  await person.getByText(nickname,{exact:true}).waitFor();
  await fits();
  await page.waitForFunction(()=>OddAccount.phase==='saved');
  const saved=OASaveCodec.decode(JSON.parse(account.snapshot));
  assert.equal(saved.story.club.friendLabels[friend.id],nickname);
  assert.ok(!JSON.stringify(project(saved,account.revision)).includes(nickname),'Public social snapshot omits private labels');
  await page.reload();
  await person.getByText(nickname,{exact:true}).waitFor();
  assert.equal(writes.length,1);
  await button('My profile').tap();
  await main.locator('.wi-pin').tap();
  await button('Unpin from display case').tap();
  await main.locator('.wf-empty-case').waitFor();
  assert.deepEqual(writes[1],{action:'showcase',input:{copies:[pin]}});
  assert.equal(await main.locator('.wi-pin').count(),0);
  assert.equal(await main.getByRole('button',{name:/Moonlight/}).count(),1);
  assert.deepEqual(errors,[]);
});
