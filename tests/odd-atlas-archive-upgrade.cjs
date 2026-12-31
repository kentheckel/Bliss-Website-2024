// Set ARCHIVE_BASELINE to a previous release's games/odd-atlas directory
// to exercise an upgrade. Without it this checks ordinary reloads.
// Only disposable browser stores and an in-memory account are used.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const {existsSync}=require('node:fs');
const game=path.resolve(__dirname,'../games/odd-atlas');
const baseline=process.env.ARCHIVE_BASELINE ? path.resolve(process.env.ARCHIVE_BASELINE) : game;
const url='http://localhost/games/odd-atlas/#story';

test('Saved Archives survive an update on device and from a cloud snapshot', async t=>{
  const {translateSnapshot}=await import('../server/wikitcg.js');
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
  t.after(()=>browser.close());
  let root=baseline;
  const errors=[];
  const cloud={owner:'archive-fixture',revision:0,snapshot:null};
  async function open(account){
    const p=await browser.newPage({viewport:{width:375,height:812},serviceWorkers:'block'});
    p.setDefaultTimeout(10000);
    p.on('pageerror',error=>errors.push(error.message));
    await p.clock.setFixedTime(new Date('2026-12-31T12:00:00Z'));
    await p.route('**/*',route=>{
      const req=route.request(),u=new URL(req.url());
      if(u.origin!=='http://localhost')return route.abort();
      if(u.pathname==='/api/odd-market'){
        if(u.searchParams.get('op')==='save'){
          if(!account || account.guest)return route.fulfill({json:{guest:true}});
          if(req.method()==='PUT'){
            const body=req.postDataJSON();
            if(body.owner!==cloud.owner||body.revision!==cloud.revision)return route.fulfill({status:409,json:{}});
            cloud.snapshot=translateSnapshot(body,true).snapshot;
            return route.fulfill({json:{revision:++cloud.revision}});
          }
          return route.fulfill({json:translateSnapshot(cloud,false)});
        }
        return route.fulfill({json:{profiles:{},listings:[],sales:[],auctions:[],notices:[]}});
      }
      if(!u.pathname.startsWith('/games/odd-atlas/'))return route.abort();
      const file=path.resolve(root,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
      return file.startsWith(root+path.sep)&&existsSync(file)?route.fulfill({path:file}):route.abort();
    });
    await p.goto(url);
    await p.locator('.ar-index').waitFor();
    if(account && !account.guest)await p.waitForFunction(()=>OddAccount.phase==='saved'&&!OddAccount.paused);
    return p;
  }
  const device=await open(false);
  const before=await device.evaluate(async()=>{
    const E=OddEngine;
    if(!await E.claimFoundry('E A D G B E'))throw Error('Missing guitar receipt');
    if(!OACampaignCollection.grant(1,'clear'))throw Error('Missing chapter receipt');
    const saved=E.campaignTransaction((s,credit)=>{
      const day=s.wallet.daily.day,week=Math.floor((day+3)/7);
      const items=[110014,110002,110010].map((grade,i)=>{
        const serial=String(i+1).repeat(20)+(i===2?'zice':'');
        credit('cube','Full Art',grade,false,serial);
        return {id:'cube',finish:'Full Art',serial,grade};
      });
      const serial='a'.repeat(20)+'zcase4';
      credit('camera','Holographic',111111,false,serial);
      s.wallet.cents+=1700;
      s.wallet.daily.packs=3;
      if(window.WikiChallenges){
        s.wallet.daily.lostFound=[String(day)];
        s.wallet.daily.claimed.push('lostFound');
        for(const scope of ['weekly','monthly']){
          const period=s.wallet[scope];
          const tour=WikiChallenges.goals(scope,period.day).find(g=>g.key==='tour');
          period.tour=[tour.steps[0].path];
        }
        s.wallet.monthly.nightShift=[String(day-1)];
      }
      Object.assign(s.story,{
        club:{wins:{case4:true,['race'+day]:true,['weekly'+week]:true},issued:{[serial]:day},
          clue:{day,level:1},lastDailyRace:{day,clicks:4},wishes:['cube','luna'],
          books:[{name:'Cube',items,public:true,cover:'Ochre'},{name:'Private',items:items.slice(1),cover:'Pine'}]},
        pressDay:day,lastPressIssue:'2026-12-30',goldTickets:2,
        trails:{post:{found:['balloonmail','pigeonpost'],solved:true},shadow:{found:['q2']}},
        museum:{published:false,rooms:['A','B','C'].map(name=>({name,frame:'oak',slots:[items[0],null,null,null,null,null]}))},
        niCleared1:true,niRoom2:{step:0,started:true,hint:1,board:{}},
        step:6,order:['C','A'],hints:{6:1},chapterTwo:{step:2,cycle:2,register:[8,3,0]},
        transit:{furthest:1,room:1,pages:{0:{solved:true},1:{dark:true,picked:true}}}
      });
      return true;
    },true);
    if(!saved)throw Error('Baseline save failed');
    return JSON.parse(OddAccount.deviceSnapshot);
  });
  root=game;
  await device.reload();
  await device.locator('.ar-index').waitFor();
  cloud.snapshot=translateSnapshot({...cloud,snapshot:JSON.stringify(before)},true).snapshot;
  cloud.revision=1;
  const account=await open(true);
  // This fixture has no unclaimed legacy goals. Older boards gain an empty
  // carryover list during the first fieldwork check. Compare every other field.
  const upgraded=structuredClone(before);
  for(const key of ['daily','weekly','monthly'])upgraded.wallet[key].legacyRewards ??= [];
  for(const p of [device,account]){
    const snapshot=()=>p.evaluate(()=>{
      const state=JSON.parse(OddAccount.deviceSnapshot);
      delete state.story.archiveDrafts;
      return state;
    });
    assert.deepEqual(await snapshot(),upgraded);
    await p.locator('[data-solved][href="#story/4"]').waitFor();
    await p.getByText(/Daily complete.*4 clicks/).waitFor();
    await p.getByText(/Booster claimed/).waitFor();
    await p.getByText(/Guitar Silhouette claimed/).waitFor();
    await p.getByText(/Continue chapter 2/).waitFor();
    await p.goto(url+'/weekly');
    await p.locator('.case-weekly').waitFor();
    assert.equal(await p.locator('.ar-entry button').count(),0);
    await p.goto(url+'/mystery');
    await p.getByText(/Clue 2\/3.*\$4\.00/).waitFor();
    await p.goto(url+'/4');
    await p.locator('.evidence [data-id=cube]').click();
    await p.reload();
    await p.locator('.evidence [data-id=cube][aria-pressed=true]').waitFor();
    if(p===account)await p.waitForFunction(()=>OddAccount.phase==='saved'&&!OddAccount.paused);
    assert.deepEqual(await snapshot(),upgraded);
    for(const id of ['slinky','lavalamp'])await p.locator('.evidence [data-id='+id+']').click();
    await p.getByText('Develop corrected print',{exact:true}).click();
    await p.getByText('Already collected',{exact:true}).waitFor();
    await p.reload();
    await p.locator('.evidence [data-id=cube][aria-pressed=false]').waitFor();
    assert.deepEqual(await snapshot(),upgraded);
  }
  const synced=JSON.parse(translateSnapshot(cloud,false).snapshot);
  assert.equal(synced.story.archiveDrafts[4].cleared,true);
  delete synced.story.archiveDrafts;
  assert.deepEqual(synced,upgraded);

  // Use the actual old client to create the local keys, then upgrade only
  // that browser. A second device has no local storage in common with it.
  root=baseline;
  const original=await open(true);
  await original.goto(url+'/2');
  await original.getByLabel('Frequency').fill('49');
  await original.getByLabel('Three digits').fill('4');
  root=game;
  await original.reload();
  await original.waitForFunction(()=>OddAccount.phase==='saved'&&!OddAccount.paused);
  const desktop=await open(true);
  const saves=desktop.locator('.ar-continue');
  assert.deepEqual(await saves.evaluateAll(links=>links.map(a=>a.hash.replace(/(tour\/\w+)\/.+/, '$1')).sort()),[
    '#story/2','#story/campaign/2','#story/mystery','#story/original/1','#story/original/2','#story/original/3',
    '#story/tour/monthly','#story/tour/weekly','#story/trails/shadow'
  ]);
  await desktop.locator('.ar-continue[href="#story/2"]').click();
  assert.equal(await desktop.getByLabel('Frequency').inputValue(),'49');
  assert.equal(await desktop.getByLabel('Three digits').inputValue(),'4');
  const afterSync=JSON.parse(translateSnapshot(cloud,false).snapshot);
  delete afterSync.story.archiveDrafts;
  assert.deepEqual(afterSync,upgraded);

  // A guest becoming a new player carries drafts with the claimed binder.
  root=baseline;
  const identity={guest:true};
  const guest=await open(identity);
  await guest.goto(url+'/4');
  await guest.locator('.evidence [data-id=cube]').click();
  const prior=await guest.evaluate(()=>JSON.parse(OddAccount.deviceSnapshot));
  root=game;
  await Promise.all([original.close(),desktop.close(),account.close()]);
  Object.assign(cloud,{owner:'new-player',revision:0,snapshot:null});
  identity.guest=false;
  await guest.reload();
  await guest.waitForFunction(()=>OddAccount.phase==='saved'&&!OddAccount.paused);
  const claimed=JSON.parse(translateSnapshot(cloud,false).snapshot);
  assert.deepEqual(claimed.story.archiveDrafts[4].data.selected,['cube']);
  delete claimed.story.archiveDrafts;
  assert.deepEqual(claimed,prior);
  const secondDevice=await open(true);
  await secondDevice.locator('.ar-continue').click();
  await secondDevice.locator('.evidence [data-id=cube][aria-pressed=true]').waitFor();

  // An unfinished run retains its original briefs. The in-room reset
  // buttons must start a new run after daily, weekly and monthly rollover.
  await device.route('https://en.wikipedia.org/w/api.php**',route=>{
    const params=new URL(route.request().url()).searchParams;
    if(params.get('action')==='query')
      return route.fulfill({json:{query:{pages:[{ns:0,pageid:999,title:'Jet ski'}]}}});
    const title=params.get('page'),next=title==='Banana'?'Mathematics':'Jet ski';
    const text='<a href="/wiki/'+next.replace(' ','_')+'">'+next+'</a>';
    return route.fulfill({json:{parse:{title,text,links:[{title:next,ns:0,exists:true}]}}});
  });
  await device.goto(url+'/6');
  await device.locator('.vault button').nth(3).click();
  await device.goto(url+'/3');
  await device.locator('[data-wiki-article="Mathematics"]').click();
  await device.locator('[data-wiki-article="Jet ski"]').waitFor();
  await device.clock.setFixedTime(new Date('2027-01-06T12:00:00Z'));
  await device.reload();
  await device.locator('[data-wiki-article="Jet ski"]').waitFor();
  assert.equal(await device.locator('.race-twist').count(),0);
  await device.getByRole('button',{name:'Restart race'}).click();
  await device.locator('[data-wiki-article="Mathematics"]').click();
  await device.locator('.race-twist[data-met=true]').waitFor();
  await device.locator('[data-wiki-article="Jet ski"]').click();
  assert.equal(await device.evaluate(()=>OddEngine.state.wallet.weekly.stunt?.length),1);
  await device.goto(url+'/6');
  await device.locator('.vault button[aria-pressed=true]').filter({hasText:'3'}).waitFor();
  assert.equal(await device.locator('.job-strip').filter({hasText:'False start'}).count(),0);
  await device.getByRole('button',{name:'Reset',exact:true}).click();
  await device.locator('.job-strip').filter({hasText:'False start'}).waitFor();
  await device.locator('.vault button').nth(3).click();
  assert.equal(await device.evaluate(()=>{
    const {starts}=WikiArchives.checkpoint('6','false').data;
    return OddExchange.cadences.every(scope=>starts[scope]===OddEngine.state.wallet[scope].day);
  }),true);
  assert.deepEqual(errors,[]);
});
