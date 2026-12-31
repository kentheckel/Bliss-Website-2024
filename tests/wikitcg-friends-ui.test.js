import test from 'node:test';
import {readWikipedia} from './helpers/card-wikipedia.cjs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)('playwright');
const path=name=>fileURLToPath(new URL('../games/odd-atlas/'+name,import.meta.url));
const base='https://game.example/games/odd-atlas/';

test('Friends on a small phone and tablet: discovery, exact pins, activity, privacy and removal',async t=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(4000);
  await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body></body>'}));
  await page.goto(base+'?do-not-share=1#packs');
  for(const f of ['base','binder','menus','inspect-card','notebooks','friends'])await page.addStyleTag({path:path(f+'.css')});
  await page.addScriptTag({path:path('catalog.js')});
  await page.evaluate(()=>{
    const card=ODD_CARDS.find(c=>c.id==='luna');
    const copy={subject:card.id,finish:'Holographic',grade:37,serial:'test1234567890123456'};
    const deck={rewardKey:'moths',title:'Moths',cards:[card]};
    const common={total:40,packs:10,completed:1,avatar:'',pins:[],forTrade:[],reactions:{},books:[],wishlist:[],exhibits:[]};
    const me={...common,id:'a'.repeat(32),name:'My display',relation:'self',sharing:false,activity:false,collection:[copy]};
    const other={...common,id:'b'.repeat(32),name:'<b>Visitor</b>',relation:'none',pins:[{...copy,serial:'previousprint0000001'},copy],collection:null};
    const relation={...common,id:'c'.repeat(32),name:'Another collector',relation:'incoming'};
    const calls=[];
    function home(){
      return {me,friends:other.relation==='friend'?[other]:[],incoming:relation.relation==='incoming'?[relation]:[],
        outgoing:other.relation==='outgoing'?[other]:[],events:[{kind:'pin',person:other,id:55,at:new Date().toISOString(),copy}]};
    }
    Object.assign(window,{
      calls,other,me,copy,OddAccount:{signedIn:true},OddCatalogBrowser:{collectingDecks:()=>[deck]},OACampaignCollection:{rewardDecks:[]},
      WikiEditions:{authoredFull:[],full:[],illustrators:[],styles:{}},
      WikiNotebooks:{cover:()=>document.createElement('span')},
      WikiSocial:{book:(p,b)=>calls.push(['book',b.key]),async call(op,args){
        calls.push([op,args]);
        if(op==='home')return home();
        if(op==='profile')return args.id===me.id?me:other;
        if(op==='search')return {people:[other]};
        if(op==='request')other.relation='outgoing';
        if(op==='remove')other.relation='none';
        if(op==='accept')relation.relation='friend';
        if(op==='react')other.reactions={[args.serial]:[{emoji:args.emoji,count:1,mine:true}]};
        if(op==='privacy')Object.assign(me,args);
        return {ok:true};
      }}
    });
    navigator.share=async data=>{window.invited=data.url;};
  });
  for(const f of ['exchange','binder','inspect-card','friends'])await page.addScriptTag({path:path(f+'.js')});
  const tap=name=>page.getByRole('button',{name,exact:true}).last().click();
  const fits=async()=>assert.ok(await page.locator('.wf-content').evaluateAll(items=>items.every(n=>n.scrollWidth<=n.clientWidth+1)));
  await page.evaluate(()=>{WikiFriends.open();});
  await tap('Accept');
  await tap('Invite a friend');
  assert.equal(await page.evaluate(()=>invited),base+'#friends/'+'a'.repeat(32));
  await page.getByRole('searchbox').fill('#BBBBBBBB');
  await tap('Find');
  await readWikipedia(page.locator('.wf-sample .ob-card').first());
  await tap('Add friend');
  assert.equal(await page.locator('.wf-row b').count(),0);
  assert.equal(await page.evaluate(()=>calls.find(x=>x[0]==='search')[1].q),'BBBBBBBB');
  await fits();await tap('Cancel request');
  await page.evaluate(()=>{other.relation='friend';});
  await tap('Refresh');
  await readWikipedia(page.locator('.wf-pin .ob-card'));
  await page.locator('.wf-pin').click();
  assert.equal(await page.locator('.wf-serial').innerText(),'#test1234567890123456');
  assert.match(await page.locator('.wf-inspector').innerText(),/0\.000037/);
  await tap('Next card');
  assert.equal(await page.locator('.wf-serial').innerText(),'#previousprint0000001');
  await tap('Previous card');
  assert.equal(await page.locator('.wf-serial').innerText(),'#test1234567890123456');
  await tap('Flip');await page.locator('.wi-model[data-side=back]').waitFor();await fits();
  await tap('🔥');
  await page.getByRole('button',{name:'🔥 1',pressed:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>calls.find(x=>x[0]==='react')[1]),{id:'b'.repeat(32),serial:'test1234567890123456',emoji:'🔥'});
  await tap('Close');
  assert.equal(await page.locator('.wf-person').count(),1);
  await page.locator('.wf-person .wf-id').click();
  await page.getByText('This collector keeps their full collection private.').waitFor();
  assert.equal(await page.getByText('Browse collection').count(),0);
  await tap('← Back');await tap('Activity');
  await readWikipedia(page.locator('.wf-pin .ob-card'));
  await page.locator('.wf-pin').click();
  assert.equal(await page.locator('.wf-serial').innerText(),'#test1234567890123456');
  assert.equal(await page.evaluate(()=>calls.find(x=>x[0]==='seen')[1].through),55);
  await tap('Close');await tap('My profile');
  await tap('Edit & privacy');await page.getByLabel('Share my collection',{exact:false}).check();await tap('Save sharing settings');
  assert.deepEqual(await page.evaluate(()=>calls.find(x=>x[0]==='privacy')[1]),{sharing:true,activity:false});
  await tap('Close');
  await page.setViewportSize({width:768,height:1024});
  await page.evaluate(()=>{
    other.collection=Array.from({length:32},(_,i)=>({...copy,serial:String(i).padStart(20,'0')}));
    other.books=[{key:'moths'}];other.wishlist=['luna'];
    other.exhibits=[{name:'Moth collection',cover:'Pine',items:other.pins}];
    other.forTrade=[copy];
    WikiFriends.open(other.id);
  });
  await readWikipedia(page.locator('.wf-album-art .ob-card').last());
  await page.locator('.wf-album').tap();
  await readWikipedia(page.locator('.wf-card .ob-card').first());
  await tap('← Back');
  await readWikipedia(page.locator('.wf-case .ob-card'));
  await readWikipedia(page.locator('.wf-card').filter({hasText:'Find in market'}).locator('.ob-card'));
  await page.locator('.wf-book').click();assert.equal(await page.evaluate(()=>calls.at(-1)[1]),'moths');
  await tap('Browse collection');await fits();
  assert.equal(await page.locator('.wf-card').count(),24);
  await tap('Show more');assert.equal(await page.locator('.wf-card').count(),32);
  await page.getByRole('searchbox').fill('00031');
  assert.equal(await page.locator('.wf-card').count(),1);
  await readWikipedia(page.locator('.wf-card .ob-card'));
  await tap('← Back');await tap('Remove friend');
  assert.equal(await page.evaluate(()=>other.relation),'friend');
  await tap('Yes, remove');assert.equal(await page.evaluate(()=>other.relation),'none');
  await tap('Close');
  await page.evaluate(()=>{OddAccount.signedIn=false;WikiFriends.open(other.id);});
  assert.equal(await page.getByRole('link',{name:'Sign in'}).count(),1);
  assert.deepEqual(errors,[]);
});
