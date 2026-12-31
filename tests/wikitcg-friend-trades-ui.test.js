import test from 'node:test';
import {readWikipedia} from './helpers/card-wikipedia.cjs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
const path=name=>fileURLToPath(new URL('../games/odd-atlas/'+name,import.meta.url));

test('private trade review, exact copies, protected prints, pickup and recovery on mobile and tablet',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(4000);
  await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body></body>'}));
  await page.goto('https://game.example/games/odd-atlas/');
  for(const f of ['base','binder','menus','inspect-card','friends','friend-trades'])await page.addStyleTag({path:path(f+'.css')});
  await page.addScriptTag({path:path('catalog.js')});
  await page.evaluate(()=>{
    const piece=(subject,n)=>({subject,grade:n,serial:'testprint00000'+n,finish:'Standard'});
    const wanted=piece('luna',55),give=['opal','firefly','amber','cube','slinky','aurora'].map((id,i)=>piece(id,10+i));
    const profile={name:'<b>Collector</b>',relation:'friend',id:'a'.repeat(32),wishlist:['firefly'],forTrade:[wanted]};
    const collection={},blocked=new Set([give[4].serial]),stars=new Set([give[5].serial]);
    for(const c of give)collection[c.subject]={serials:{Standard:[c.serial]},prints:{Standard:[c.grade]},Standard:1,Holographic:0};
    for(const c of ODD_CARDS)c.image='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="440" height="480"><circle cx="230" cy="240" r="190" fill="teal"/></svg>');
    const calls=[],inbox={offers:[],pickups:[]};
    const base={id:crypto.randomUUID(),status:'open',otherName:profile.name,other:profile.id,expires:new Date(Date.now()+60000).toISOString()};
    Object.assign(window,{
      calls,inbox,wanted,give,profile,base,blocked,OddEngine:{state:{collection}},OddCatalogBrowser:{collectingDecks:()=>[]},
      WikiEditions:{authoredFull:[],full:[],illustrators:[],styles:{}},
      WikiBinderSales:{locks:()=>({blocks:(_,id)=>blocked.has(id)})},
      OddAccount:{signedIn:true,async trade(action,input){
        calls.push({action,input});
        if(input.verb==='send')inbox.offers=[{...base,wanted,give:input.give,incoming:false}];
        if(input.verb==='decline')inbox.offers=[];
        if(input.verb==='withdraw'){inbox.pickups=inbox.offers[0].give;inbox.offers=[];}
        if(input.verb==='accept'){inbox.pickups=inbox.offers[0].give;inbox.offers=[];}
        if(input.verb==='collect')inbox.pickups=inbox.pickups.filter(p=>p.serial!==input.serial);
      }},
      WikiShare:{open:p=>{window.marked=p.serial;}},
      WikiFriends:{add:()=>{window.finding=true;}},
      WikiSocial:{async call(op,args){
        if(op==='home')return {friends:window.noFriends?[]:[{...profile,code:'a1b2c3d4'}]};
        if(op==='profile'&&args.id===profile.id)return profile;
        if(op!=='friendOffers')throw Error('Wrong endpoint');return inbox;
      }},stars
    });
  });
  for(const f of ['exchange','binder','inspect-card','friend-trades'])await page.addScriptTag({path:path(f+'.js')});
  await page.evaluate(()=>{WikiFavorites.protected=serial=>stars.has(serial);WikiPrivateTrades.open(profile);});
  const tap=name=>page.getByRole('button',{name,exact:true}).click();
  const pick=id=>page.locator('.ft-choice[data-serial="testprint00000'+id+'"]').click();
  const fits=async()=>assert.ok(await page.locator('.ft-desk,.wf-content,.ft-foot,.ft-sides,.ft-side,.ft-row').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1)));
  await readWikipedia(page.locator('.ft-choice .ob-card').first());
  await pick(55);await fits();
  await readWikipedia(page.locator('.ft-target .ob-card'));
  assert.equal(await page.locator('.ft-choice').count(),4);
  assert.equal(await page.locator('.ft-choice').first().getAttribute('data-serial'),'testprint0000011');
  assert.equal(await page.locator('.ft-target b').count(),0);
  await pick(11);await page.getByRole('searchbox').fill('testprint0000010');await pick(10);
  await page.getByRole('searchbox').fill('');await pick(12);await fits();
  assert.equal(await page.locator('.ft-choice:disabled').count(),1);
  await readWikipedia(page.locator('.ft-choice:disabled .ob-card'));
  await tap('Review offer');await fits();
  assert.deepEqual(await page.locator('.ft-sides .wf-serial').allTextContents(),['#testprint0000055','#testprint0000011','#testprint0000010','#testprint0000012']);
  await readWikipedia(page.locator('.ft-sides .wi-trigger .ob-card').nth(1));
  await page.locator('.ft-sides .wi-trigger').nth(1).click();
  assert.equal(await page.locator('.wi-gallery .wi-serial').textContent(),'#testprint0000011');
  await page.locator('.wi-gallery .wi-next').click();
  assert.equal(await page.locator('.wi-gallery .wi-serial').textContent(),'#testprint0000010');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(()=>calls.length),0);
  assert.match(await page.locator('.ft-warning').textContent(),/last copy/);
  await tap('← Back');await tap('Remove Opal · 0.000010');await tap('Review offer');await tap('Send private offer');
  assert.deepEqual(await page.evaluate(()=>calls[0]),await page.evaluate(()=>({action:'friendTrade',input:{verb:'send',seller:profile.id,wanted,give:[give[1],give[2]]}})));
  assert.deepEqual(await page.locator('.ft-row .ft-direction').allTextContents(),['You get','You give']);
  assert.deepEqual(await page.locator('.ft-row .ft-subjects').allTextContents(),['Luna Moth','Firefly · Amber']);
  await readWikipedia(page.locator('.ft-row .ft-fan .ob-card').first());
  await page.locator('.ft-row').click();await tap('Withdraw offer');await fits();
  assert.equal(await page.locator('.ft-ready').count(),2);
  await readWikipedia(page.locator('.ft-ready .ob-card').first());
  await page.locator('.ft-ready .wf-btn').first().click();await tap('Collect');
  assert.equal(await page.locator('.ft-ready').count(),0);
  await tap('Close');
  await page.setViewportSize({width:768,height:1024});
  await page.evaluate(()=>{inbox.offers=[{...base,wanted:give[0],give:[wanted],incoming:true}];WikiPrivateTrades.open();});
  assert.deepEqual(await page.locator('.ft-row .ft-subjects').allTextContents(),['Luna Moth','Opal']);
  await page.locator('.ft-row').click();await fits();await tap('Accept trade');await tap('Collect');
  assert.equal(await page.evaluate(()=>calls.find(c=>c.input.verb==='accept').input.wanted.serial),'testprint0000010');
  await page.evaluate(()=>{inbox.offers=[{...base,wanted:give[4],give:[wanted],incoming:true}];});
  await tap('Refresh');await page.locator('.ft-row').click();
  assert.equal(await page.getByRole('button',{name:'Accept trade'}).isDisabled(),true);
  await tap('Decline');
  await page.setViewportSize({width:320,height:568});
  await page.evaluate(()=>{inbox.offers=[{...base,wanted,give:[give[1]],incoming:false,status:'expired'}];});
  await tap('Refresh');await fits();await page.locator('.ft-row').click();await fits();
  await tap('Withdraw and reclaim');await fits();await tap('Collect');
  assert.equal(await page.evaluate(()=>calls.at(-1).input.serial),'testprint0000011');
  await tap('Close');
  await page.evaluate(()=>{WikiPrivateTrades.open();});
  const beforeBrowsing=await page.evaluate(()=>calls.length);
  await tap('Mark my cards');await fits();await pick(10);
  assert.equal(await page.evaluate(()=>window.marked),'testprint0000010');
  await tap('← Back');await tap('New offer');await fits();
  await page.locator('.ft-person').click();await pick(55);await pick(11);await fits();
  await tap('← Back');await tap('← Back');await page.locator('.ft-person').waitFor();
  await page.evaluate(()=>{profile.forTrade=[];});
  await page.locator('.ft-person').click();await tap('Choose another friend');
  await page.evaluate(()=>{profile.relation='outgoing';});
  await page.locator('.ft-person').click();
  await page.getByText('This collector is no longer in your friends list.').waitFor();
  assert.equal(await page.locator('.ft-choice').count(),0);
  await tap('← Back');await tap('Close');
  await page.evaluate(()=>{window.noFriends=true;WikiPrivateTrades.open();});
  await tap('New offer');await tap('Find friends');
  assert.equal(await page.evaluate(()=>window.finding&&!document.querySelector('.ft-desk[open]')),true);
  assert.equal(await page.evaluate(()=>calls.length),beforeBrowsing);
  assert.deepEqual(errors,[]);
});
