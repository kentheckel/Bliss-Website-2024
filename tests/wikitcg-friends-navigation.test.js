import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const {chromium}=createRequire(import.meta.url)('playwright');
const game=fileURLToPath(new URL('../games/odd-atlas/',import.meta.url));
const origin='https://game.example/games/odd-atlas/';
const copy={subject:'luna',serial:'01234567890123456789',grade:1,finish:'Holographic'};
const friend={name:'Aster',id:'a'.repeat(32),code:'aaaaaaaa',relation:'friend',pins:[copy],collection:[copy],
  forTrade:[copy],books:[],reactions:{},packs:1,completed:1,total:1,wishlist:[]};
const me={...friend,id:'b'.repeat(32),code:'bbbbbbbb',name:'Piper',relation:'self',pins:[]};

// Run the whole game including the account loader, real hash router, bell and card renderer.
async function fixture(t,{standalone=false,signedIn=true,failProfile=false,profile=friend}={}){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,isMobile:true,
    reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  let account={owner:'test',revision:0},unread=1;
  const events=[{id:55,at:new Date().toISOString(),kind:'pin',person:friend,copy}];
  await page.route('**/*',route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!=='https://game.example')return route.abort();
    if(url.pathname==='/api/odd-market'){
      if(!signedIn)return route.fulfill({status:401,json:{}});
      const packet=req.postDataJSON()||{};
      if(url.searchParams.get('op')==='save'){
        if(req.method()==='PUT')account={...packet,revision:account.revision+1};
        return route.fulfill({json:account});
      }
      if(packet.action==='friendOffers')return route.fulfill({json:{offers:[],pickups:[]}});
      if(packet.action!=='social')return route.fulfill({json:{listings:[],sales:[],profile:me.id,profiles:{},notices:[],auctions:[]}});
      const {op,id,through}=packet.input;
      if(op==='seen'&&through===55)unread=0;
      if(op==='profile'&&failProfile){
        failProfile=false;
        return route.fulfill({status:503,json:{error:'Collector unavailable'}});
      }
      const result={
        summary:{incoming:0,unread},home:{friends:[friend],me,incoming:[],outgoing:[],events},
        profile:id===me.id?me:profile,seen:{ok:true}
      }[op];
      return result?route.fulfill({json:result}):route.abort();
    }
    if(!url.href.startsWith(origin))return route.abort();
    const file=path.resolve(game,url.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    if(!file.startsWith(game)||!existsSync(file))return route.abort();
    if(standalone&&file.endsWith('/base.css')){
      const css=readFileSync(file,'utf8').replaceAll('(display-mode: standalone)','(display-mode: browser)');
      return route.fulfill({contentType:'text/css',body:css});
    }
    return route.fulfill({path:file});
  });
  return {page,signIn:()=>{signedIn=true;}};
}

test('Shared browse keeps its filter through comparison and an unmarked print search',async t=>{
  const {page}=await fixture(t,{profile:{...friend,pins:[],forTrade:[]}});
  await page.goto(origin+'#friends/'+friend.id);
  const tap=name=>page.getByRole('button',{name,exact:true}).tap();
  await tap('Browse collection');
  const search=page.locator('#main input[type=search]');
  await search.fill(copy.serial);
  await tap('Compare collections');
  await page.locator('.wc-room .wc-row').waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await search.inputValue(),copy.serial);
  await page.locator('#main .wf-card').tap();
  const inspector=page.locator('.wf-inspector');
  assert.equal(await inspector.getByText('Offer a trade').count(),0);
  await inspector.getByRole('button',{name:/Find this edition/}).tap();
  await page.locator('.card-finder').getByRole('button',{name:/Back to print/}).tap();
  assert.equal(await inspector.locator('.wf-serial').innerText(),'#'+copy.serial);
  await page.keyboard.press('Escape');
  assert.equal(await search.inputValue(),copy.serial);
  assert.equal(await page.locator('#main .wf-card').count(),1);
});

test('A pin alone never enables shared browse, comparison or shared-print controls',async t=>{
  const {page}=await fixture(t,{profile:{...friend,collection:null,forTrade:[]}});
  await page.goto(origin+'#friends/'+friend.id);
  await page.getByText(/keeps their full collection private/).waitFor();
  assert.equal(await page.getByRole('button',{name:/Compare collections|Browse collection/}).count(),0);
  await page.locator('#main .wi-pin').first().tap();
  await page.locator('.wf-inspector .wf-serial').waitFor();
  assert.equal(await page.locator('.wf-inspector').getByRole('button',{name:/Find this edition|Offer a trade/}).count(),0);
});

test('Empty private trades return to marking or the same offer and recheck inventory',async t=>{
  const {page}=await fixture(t);
  await page.goto(origin+'#friends');
  await page.locator('#main .wf-person').waitFor();
  const desk=page.locator('dialog.ft-desk[open]');
  const tap=name=>desk.getByRole('button',{name,exact:true}).tap();
  const returnButton=page.locator('#main [data-visit-return]');
  await page.evaluate(()=>{WikiPrivateTrades.open();});
  await tap('Mark my cards');
  for(const [name,hash] of [['My Cards','#binder/my-cards'],['Pack Room','#packs']]){
    await tap(name);
    await returnButton.waitFor();
    assert.equal(new URL(page.url()).hash,hash);
    assert.equal(await page.locator('dialog[open]').count(),0);
    assert.match(await returnButton.textContent(),/Mark my cards/);
    await returnButton.tap();
    await desk.getByText('No loose prints yet').waitFor();
    assert.equal(await returnButton.count(),0);
  }
  await tap('Close');
  await page.evaluate(p=>{WikiPrivateTrades.open(p,p.forTrade[0]);},friend);
  await tap('My Cards');
  await returnButton.waitFor();
  assert.match(await returnButton.textContent(),/Return to offer/);
  // Simulate one loose print becoming available during the visit.
  const serial='98765432109876543210';
  await page.evaluate(serial=>{
    const state=OddEngine.state;
    state.collection.amber={Standard:1,prints:{Standard:[120000]},serials:{Standard:[serial]}};
    state.story.binderFiles={books:{},loose:[serial]};
  },serial);
  await returnButton.tap();
  await desk.locator('.ft-choice').waitFor();
  assert.equal(await desk.locator('.ft-target .wf-serial').textContent(),'#'+copy.serial);
  assert.equal(await desk.locator('.ft-choice').getAttribute('data-serial'),serial);
  assert.equal(await desk.getByRole('button',{name:'Review offer'}).isDisabled(),true);
});

test('Returning to a trade never substitutes another serial of the same card',async t=>{
  const replacement={...copy,serial:'77777777777777777777'};
  const {page}=await fixture(t,{profile:{...friend,forTrade:[replacement]}});
  await page.goto(origin+'#friends');
  await page.locator('#main .wf-person').waitFor();
  await page.evaluate(p=>{WikiPrivateTrades.open(p,p.forTrade[0]);},friend);
  const desk=page.locator('dialog.ft-desk[open]');
  await desk.getByRole('button',{name:'Pack Room'}).tap();
  await page.locator('#main [data-visit-return]').tap();
  await desk.getByText('That print is no longer marked for trade.').waitFor();
  assert.equal(await desk.locator('.ft-target').count(),0);
  assert.equal(await desk.locator('.ft-choice').getAttribute('data-serial'),replacement.serial);
});

test('Friends tab stays reachable alongside the other game controls and opens exact pins, profiles and activity',async t=>{
  const {page}=await fixture(t,{standalone:true});
  await page.goto(origin+'#packs');
  const nav=page.locator('.nav-link[data-page=friends]:visible');
  await page.locator('.nav-link[data-page=friends][data-has-news]:visible').waitFor();
  await nav.tap();
  const person=page.locator('#main .wf-person');
  await person.waitFor();
  assert.equal(await nav.getAttribute('aria-current'),'page');
  assert.equal(new URL(page.url()).hash,'#friends');
  assert.equal(await page.locator('dialog[open]').count(),0);
  const cdp=await page.context().newCDPSession(page);
  for(const [width,height,top,bottom,side=0] of [
    [320,568,0,0],[751,1024,24,20],[768,1024,24,20],[812,375,0,21,44],
    [941,768,24,20],[1024,768,24,20],[1201,820,0,0],[1440,900,0,0],[375,812,50,34]
  ]){
    await page.setViewportSize({width,height});
    await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top,bottom,left:side,right:side}});
    // Let both the screen rotation and the changed safe area reach layout.
    const layout=await page.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const rect=selector=>document.querySelector(selector).getBoundingClientRect();
      const links=[...document.querySelectorAll('.nav-link')].filter(a=>a.clientWidth);
      const first=links[0].getBoundingClientRect(),last=links.at(-1).getBoundingClientRect();
      return {
        links:links.map(a=>a.dataset.page),viewport:innerWidth,main:document.querySelector('#main').scrollWidth,
        logo:rect('.wordmark').right,actions:rect('.mast-actions').left,menu:rect('.mast-actions').right,
        start:first.left,end:last.right,bottom:last.bottom,
        clipped:links.filter(a=>{
          const label=a.querySelector('span').getBoundingClientRect(),tap=a.getBoundingClientRect();
          return label.left<tap.left-1||label.right>tap.right+1||tap.width<44;
        }).map(a=>a.dataset.page)
      };
    });
    const details=JSON.stringify({width,...layout});
    assert.deepEqual(layout.links,['packs','binder/my-cards','binder','story','friends']);
    assert.deepEqual(layout.clipped,[],details);
    assert.ok(layout.viewport<=width && layout.main<=width,details);
    assert.ok(layout.menu<=width-side && layout.logo<=layout.actions,details);
    if(width>750)assert.ok(layout.start>=layout.logo && layout.end<=layout.actions,details);
    else assert.ok(layout.bottom<=height-bottom && layout.end<=width,details);
  }
  await page.getByRole('button',{name:'Add friend',exact:true}).tap();
  await page.getByRole('searchbox').waitFor();
  assert.equal(new URL(page.url()).hash,'#friends/add');
  await page.getByRole('button',{name:'← Back'}).tap();
  await person.locator('.wf-pin').tap();
  assert.equal(await page.locator('.wf-serial').innerText(),'#'+copy.serial);
  await page.keyboard.press('Escape');
  await person.locator('.wf-id').tap();
  await page.getByRole('button',{name:'Compare collections'}).tap();
  await page.getByRole('dialog',{name:'Compare collections'}).waitFor();
  await page.keyboard.press('Escape');
  assert.equal(new URL(page.url()).hash,'#friends/'+friend.id);
  await page.getByRole('button',{name:'Browse collection'}).tap();
  await page.getByRole('searchbox').fill(copy.serial);
  assert.equal(await page.locator('#main .wf-card').count(),1);
  const back=page.getByRole('button',{name:'← Back'});
  await back.tap();
  await page.getByRole('button',{name:'Browse collection'}).waitFor();
  await back.tap();
  await person.waitFor();
  await page.getByRole('button',{name:'Trades',exact:true}).tap();
  await page.getByRole('dialog',{name:'Private trades'}).getByRole('button',{name:'New offer'}).waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#auction-bell').tap();
  await page.locator('[data-friend-alerts]').tap();
  await page.locator('#main .wf-pin').waitFor();
  assert.equal(new URL(page.url()).hash,'#friends/activity');
  await page.locator('.nav-link[data-page=friends][data-has-news]').first().waitFor({state:'detached'});
  await page.locator('.nav-link[data-page=packs]:visible').tap();
  await page.locator('[data-friends]').tap();
  await person.waitFor();
  assert.equal(await nav.getAttribute('aria-current'),'page');
  await page.locator('.mast-more > summary').tap();
  await page.getByRole('button',{name:'My profile & display case'}).tap();
  await page.getByRole('button',{name:'Pin a card'}).waitFor();
  assert.equal(new URL(page.url()).hash,'#friends/me');
});

test('Opening an invite as a guest restores the collector after sign-in, without a modal over the pack room',async t=>{
  const {page,signIn}=await fixture(t,{signedIn:false,failProfile:true});
  const invitation='#friends/'+friend.id;
  await page.goto(origin+invitation);
  await page.locator('#main').getByRole('link',{name:'Sign in',exact:true}).waitFor();
  assert.equal(await page.locator('#main .wf-person').count(),0);
  signIn();
  await page.goto('about:blank');
  await page.goto(origin);
  await page.getByText('Collector unavailable').waitFor();
  await page.getByRole('button',{name:'Retry'}).tap();
  await page.getByRole('button',{name:'Browse collection'}).waitFor();
  assert.equal(new URL(page.url()).hash,invitation);
  assert.equal(await page.locator('.nav-link[aria-current=page]:visible').textContent(),'Friends');
  assert.equal(await page.locator('dialog[open]').count(),0);
});
