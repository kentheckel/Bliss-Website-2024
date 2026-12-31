import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../games/odd-atlas/',import.meta.url));
const base='https://game.example/games/odd-atlas/';
const print=(subject,n)=>({subject,serial:String(n).padStart(20,'0'),grade:23000,finish:'Standard'});
const declined={id:'closed',incoming:false,otherName:'Aster',wanted:print('luna',1),give:[print('opal',2)],status:'declined'};
const notices=[
  'Private offer declined · Reclaim in Friends → Private trades',
  'Private trade accepted · Collect in Friends → Private trades',
  'Private trade complete · Collect in Friends → Private trades',
  'Private offer received · Open Friends → Private trades'
];

// Serve the real UI and intercept every request. A notice has neither a print
// serial nor an offer ID, and its text survives collection and a fresh login.
async function fixture(t,state){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,
    reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  const errors=[],writes=[];
  page.on('pageerror',e=>errors.push(e.message));
  t.after(()=>assert.deepEqual(errors,[]));
  let save={owner:'test',revision:0};
  const market={listings:[],sales:[],profile:'b'.repeat(32),profiles:{},auctions:[],
    notices:notices.map((message,i)=>({message,id:i+1,seen:i>0}))};
  await page.route('**/*',route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.origin!=='https://game.example')return route.abort();
    if(url.pathname==='/api/odd-market'){
      const {action,input}=request.postDataJSON()||{};
      if(url.searchParams.get('op')==='save'){
        if(request.method()==='PUT')save={...request.postDataJSON(),revision:save.revision+1};
        return route.fulfill({json:save});
      }
      if(action==='social')return route.fulfill({json:{incoming:0,unread:0}});
      if(action==='seen'){
        for(const n of market.notices)if(n.id<=input.until)n.seen=true;
        return route.fulfill({json:{ok:true}});
      }
      if(action==='friendOffers'){
        if(state.fail)return route.fulfill({status:503,json:{error:'Trade list unavailable'}});
        return route.fulfill({json:{offers:state.offers,pickups:state.pickups}});
      }
      if(action==='friendTrade'){
        writes.push(input);
        state.pickups=state.pickups.filter(p=>p.serial!==input.serial);
        return route.fulfill({json:{ok:true}});
      }
      return route.fulfill({json:market});
    }
    if(!url.href.startsWith(base))return route.abort();
    const file=path.resolve(root,url.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    return file.startsWith(root)&&existsSync(file)?route.fulfill({path:file}):route.abort();
  });
  await page.goto(base+'#packs');
  const bell=page.locator('#auction-bell'),alerts=page.locator('.collector-market-room[open]');
  const desk=page.locator('.ft-desk[open]');
  const notice=text=>alerts.locator('.mx-notices button').filter({hasText:text});
  await bell.tap();
  return {page,bell,alerts,desk,notice,writes};
}

test('A decline notice shows current pickups, then history after collection and reload',async t=>{
  const state={offers:[declined],pickups:declined.give.slice()};
  const {page,bell,alerts,desk,notice,writes}=await fixture(t,state);
  const decline=notice('Private offer declined');
  await decline.waitFor();
  assert.equal(await alerts.getByText(/Reclaim in|Collect in/).count(),0);
  await decline.tap();
  await desk.locator('.ft-ready').waitFor();
  assert.equal(await desk.locator('.ft-ready .wf-serial').innerText(),'#'+declined.give[0].serial);
  assert.deepEqual(writes,[]);
  await desk.getByRole('button',{name:'Collect',exact:true}).tap();
  const empty=desk.getByText('No prints waiting for collection');
  await empty.waitFor();
  assert.deepEqual(writes,[{verb:'collect',serial:declined.give[0].serial}]);
  await desk.getByRole('button',{name:'← Back'}).tap();
  await decline.waitFor();
  await page.reload();
  await bell.tap();
  await decline.tap();
  await empty.waitFor();
  assert.equal(await desk.locator('.ft-ready,.ft-empty').count(),0);
  assert.match(await desk.locator('.ft-log[open]').innerText(),/declined/i);
  assert.equal(writes.length,1);
});

test('Private alerts do not infer a matching offer or mistake a failed refresh for no pickups',async t=>{
  const state={offers:[],pickups:[print('firefly',3)],fail:true};
  const {desk,notice,writes}=await fixture(t,state);
  await notice('Private trade accepted').tap();
  await desk.getByText('Trade list unavailable').waitFor();
  assert.equal(await desk.getByText('No prints waiting for collection').count(),0);
  state.fail=false;
  await desk.getByRole('button',{name:'Refresh trades'}).tap();
  await desk.getByText('Showing pickups from all your private trades.').waitFor();
  assert.equal(await desk.locator('.ft-ready .wf-serial').innerText(),'#'+state.pickups[0].serial);
  await desk.getByRole('button',{name:'← Back'}).tap();
  state.pickups=[];
  await notice('Private trade complete').tap();
  await desk.getByText('No prints waiting for collection').waitFor();
  assert.equal(await desk.locator('.ft-log').count(),0);
  await desk.getByRole('button',{name:'← Back'}).tap();
  await notice('Private offer received').tap();
  await desk.getByRole('button',{name:'New offer'}).waitFor();
  assert.equal(await desk.getByText('No prints waiting for collection').count(),0);
  assert.deepEqual(writes,[]);
});
