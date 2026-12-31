// CHROMIUM_PATH=/path/to/chromium node --test tests/odd-atlas-account-resume.cjs
// Two isolated browser stores. The only shared state is the in-memory revisioned save.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const path=require('node:path');
const {existsSync}=require('node:fs');
const root=path.resolve(__dirname,'../games/odd-atlas');
const url='http://localhost/games/odd-atlas/';
const start=Date.UTC(2026,11,29,17);
const pack='[data-stock-pack="midnight"]';
const saved=page=>page.waitForFunction(()=>OddAccount.phase==='saved'&&!OddAccount.paused);
const balances=page=>page.evaluate(()=>[OddEngine.state.wallet.cents,JSON.parse(OddAccount.deviceSnapshot).wallet.cents]);
const setCash=(page,cents)=>page.evaluate(n=>{OddEngine.state.wallet.cents=n;OddEngine.save();},cents);
const foreground=(page,visible)=>page.evaluate(show=>{
  Object.defineProperties(document,{hidden:{configurable:true,value:!show},
    visibilityState:{configurable:true,value:show?'visible':'hidden'}});
  document.dispatchEvent(new Event('visibilitychange'));
},visible);

async function devices(t){
  const browser=await (process.env.WEBKIT?webkit.launch({executablePath:process.env.WEBKIT_PATH||undefined}):chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined}));
  t.after(()=>browser.close());
  const cloud={owner:'collector',revision:0,snapshot:null},errors=[],network={};
  async function open(width,height,control={}){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
    page.on('pageerror',err=>errors.push(err.message));
    page.setDefaultTimeout(8500);
    await page.clock.setFixedTime(start);
    await page.route('**/*',async route=>{
      const req=route.request(),u=new URL(req.url());
      if(u.origin!=='http://localhost')return route.abort();
      if(u.pathname==='/api/odd-market'){
        if(control.offline)return route.abort();
        if(u.searchParams.get('op')==='save'){
          if(req.method()==='GET'){
            if(control.hold){control.started();await control.hold;}
            return route.fulfill({json:cloud});
          }
          if(req.method()==='PUT'){
            const body=req.postDataJSON();
            if(body.owner!==cloud.owner||body.revision!==cloud.revision)return route.fulfill({status:409,json:{}});
            cloud.snapshot=body.snapshot;
            return route.fulfill({json:{revision:++cloud.revision}});
          }
        }
        if(req.method()==='GET')return route.fulfill({json:{profile:'me',profiles:{},listings:[],sales:[],auctions:[],notices:[],proceeds:0}});
        return route.abort();
      }
      if(!u.pathname.startsWith('/games/odd-atlas/'))return route.abort();
      const file=path.resolve(root,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
      if(!file.startsWith(root+path.sep)||!existsSync(file))return route.abort();
      return route.fulfill({path:file});
    });
    await page.goto(url);
    await page.locator('.shop-header').waitFor();
    await saved(page);
    return page;
  }
  const phone=await open(375,812);
  await phone.evaluate(()=>{
    const bag=OddEngine.state.pocket;
    bag.mounts=[{id:'midnight',since:bag.since}];
    OddEngine.state.wallet.cents=1234;
    OddEngine.save();
  });
  await saved(phone);
  const pad=await open(768,1024,network);
  assert.deepEqual(await balances(pad),[1234,1234]);
  return {phone,pad,cloud,network,errors};
}

test('Foreground check precedes mounted refill and play, then fresh pack prints reach the phone',{timeout:40000},async t=>{
  const {phone,pad,cloud,network,errors}=await devices(t);
  await foreground(pad,false);
  await setCash(phone,9876);
  await saved(phone);
  assert.equal(JSON.parse(cloud.snapshot).wallet.cents,9876);
  const before=cloud.revision;
  await foreground(phone,false);
  await pad.clock.setFixedTime(start+61000);
  const started=new Promise(resolve=>network.started=resolve);
  let release;
  network.hold=new Promise(resolve=>release=resolve);
  try{
    await foreground(pad,true);
    await started;
    assert.equal(await pad.evaluate(()=>OddAccount.paused),true);
    // A physical tap must not open the wrapper while the stale account is visible.
    const tile=pad.locator(pack);
    await tile.scrollIntoViewIfNeeded();
    const b=await tile.boundingBox();
    await pad.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
    assert.equal(await pad.locator('#pack-dialog[open]').count(),0);
    assert.equal(await pad.evaluate(()=>OddEngine.state.pocket.stock.midnight),3);
    assert.deepEqual(await balances(pad),[1234,1234]);
    assert.equal(cloud.revision,before);
  } finally {release();delete network.hold;}
  await pad.waitForFunction(()=>OddEngine.state.pocket.stock.midnight===4);
  await saved(pad);
  assert.deepEqual(await balances(pad),[9876,9876]);
  assert.equal(await pad.locator('.mast-ledger button:last-child').innerText(),'$98.76 cash');
  assert.equal(await pad.evaluate(()=>OddAccount.conflict),null);
  assert.equal(JSON.parse(cloud.snapshot).pocket.stock.midnight,4);
  await pad.locator(pack+'[data-stock="4"]').tap();
  await pad.locator('#pack-dialog [data-open="top"]').tap();
  await pad.waitForFunction(()=>OddEngine.state.packsOpened===1);
  await saved(pad);
  const pulls=await pad.evaluate(()=>OddEngine.opening.cards.map(({id,finish,serial})=>({id,finish,serial})));
  assert.equal(pulls.length,7);
  assert.equal(JSON.parse(cloud.snapshot).packsOpened,1);
  await phone.clock.setFixedTime(start+61000);
  await foreground(phone,true);
  await phone.waitForFunction(()=>OddEngine.state.packsOpened===1);
  await saved(phone);
  assert.equal(await phone.evaluate(cards=>cards.every(c=>OddEngine.state.collection[c.id]?.serials[c.finish].includes(c.serial)),pulls),true);
  assert.deepEqual(await balances(phone),[9876,9876]);
  assert.equal(await phone.locator(pack).getAttribute('data-stock'),'3');
  assert.equal(await phone.evaluate(()=>OddAccount.conflict),null);
  // The tablet is still opening its pack. A puzzle-only update should
  // leave the reveal and every serial in it intact.
  await phone.goto(url+'#story/4');
  await phone.locator('.evidence [data-id=cube]').click();
  await saved(phone);
  await foreground(pad,true);
  await saved(pad);
  await pad.waitForFunction(()=>OddEngine.state.story.archiveDrafts?.[4]?.data.selected.includes('cube'));
  assert.equal(await pad.locator('#pack-dialog[open]').count(),1);
  assert.deepEqual(await pad.evaluate(()=>OddEngine.opening.cards.map(({id,finish,serial})=>({id,finish,serial}))),pulls);
  await phone.locator('#account').tap();
  await phone.getByText(/1 pack filed\./).waitFor();
  assert.deepEqual(errors,[]);
});

test('Competing offline and online wallet edits preserve both copies and allow an offline device backup',{timeout:40000},async t=>{
  const {phone,pad,cloud,network,errors}=await devices(t);
  network.offline=true;
  await pad.evaluate(()=>{
    OddEngine.state.wallet.cents=2222;
    OddEngine.state.collection.q219803={Standard:0,Holographic:0,'Full Art':1,
      prints:{'Full Art':[123456]},serials:{'Full Art':['0123456789abcdef0123zwood']}};
    OddEngine.save();
  });
  await pad.waitForFunction(()=>OddAccount.phase==='offline');
  await foreground(pad,false);
  await setCash(phone,3333);
  await saved(phone);
  const account={...cloud};
  assert.equal(JSON.parse(account.snapshot).wallet.cents,3333);
  const local=await pad.evaluate(()=>OddAccount.deviceSnapshot);
  network.offline=false;
  await foreground(pad,true);
  await pad.waitForFunction(()=>OddAccount.phase==='conflict');
  assert.deepEqual(await balances(pad),[2222,2222]);
  assert.equal(await pad.evaluate(()=>OddAccount.conflict.snapshot),account.snapshot);
  network.offline=true;
  await pad.context().setOffline(true);
  if(!await pad.locator('[data-account-panel]').isVisible())await pad.locator('#account').tap();
  const panel=await pad.locator('[data-account-panel]').innerText();
  assert.match(panel,/Account copy\s+0 cards · \$33\.33 cash/);
  assert.match(panel,/This device\s+1 card · \$22\.22 cash/);
  assert.match(panel,/1 unique to this copy — Plywood · Woodcut/);
  const button=pad.getByRole('button',{name:'Download device save',exact:true});
  if(!await button.isVisible())await pad.getByText('Optional backups and restore',{exact:true}).tap();
  const [file]=await Promise.all([pad.waitForEvent('download'),button.tap()]);
  const blocks=[];
  for await(const chunk of await file.createReadStream())blocks.push(chunk);
  const code=Buffer.concat(blocks).toString().trim();
  assert.match(code,/^ODDATLAS\d+\./);
  assert.equal(Buffer.from(code.split('.')[1],'base64url').toString(),local);
  assert.equal(await pad.evaluate(()=>OddAccount.phase),'conflict');
  assert.deepEqual(await balances(pad),[2222,2222]);
  assert.deepEqual(cloud,account);
  assert.deepEqual(errors,[]);
});


test('What’s new can close during account reconnect without allowing navigation or progress changes',{timeout:40000},async t=>{
  const {phone,pad,cloud,network,errors}=await devices(t);
  await pad.locator('.mast-more summary').tap();
  await pad.getByRole('button',{name:'What’s new'}).tap();
  const dialog=pad.getByRole('dialog',{name:'What’s new in WikiTCG'});
  await dialog.locator('summary').filter({hasText:'Put a name to your cards'}).tap();
  await foreground(pad,false);
  await setCash(phone,4321);
  await saved(phone);
  const before={...cloud};
  let release;
  const started=new Promise(resolve=>network.started=resolve);
  network.hold=new Promise(resolve=>release=resolve);
  try{
    await foreground(pad,true);
    await started;
    assert.equal(await pad.evaluate(()=>OddAccount.paused),true);
    const visit=dialog.getByRole('button',{name:'Open my profile'});
    await visit.tap();
    assert.equal(await dialog.count(),1);
    assert.equal(await pad.evaluate(()=>location.hash),'');
    await dialog.getByRole('button',{name:'Back to the game'}).tap();
    await dialog.waitFor({state:'detached'});
    assert.equal(await pad.evaluate(()=>OddAccount.paused),true);
    assert.deepEqual(cloud,before);
    assert.deepEqual(await balances(pad),[1234,1234]);
  }finally{release();delete network.hold;}
  await saved(pad);
  assert.deepEqual(await balances(pad),[4321,4321]);
  assert.deepEqual(errors,[]);
});

test('Phone to desktop and back restores moves and partial answers without touching the collection',async t=>{
  const {phone,pad:desktop,cloud,errors}=await devices(t);
  await desktop.setViewportSize({width:1366,height:856});
  const before=JSON.parse(cloud.snapshot), revision=cloud.revision;
  await desktop.goto(url+'#story');
  await desktop.locator('.ar-index').waitFor();
  await foreground(desktop,false);
  await phone.goto(url+'#story/2');
  await phone.getByLabel('Frequency').fill('17');
  await phone.getByLabel('Frequency').fill('49');
  await phone.getByLabel('Three digits').fill('41');
  await foreground(phone,false);
  await saved(phone);
  assert.deepEqual(JSON.parse(cloud.snapshot).story.archiveDrafts[2].data.found,[0,1]);
  assert.equal(cloud.revision,revision+1,'a burst of moves shares one upload');
  await foreground(desktop,true);
  await saved(desktop);
  await desktop.locator('.ar-unfinished').getByText('Saved to account').waitFor();
  await desktop.locator('.ar-continue').click();
  await desktop.getByText(/2\/3 tuned/).waitFor();
  assert.equal(await desktop.getByLabel('Three digits').inputValue(),'41');
  assert.equal(await desktop.getByLabel('Frequency').inputValue(),'49');
  await desktop.getByLabel('Frequency').fill('83');
  await saved(desktop);
  await foreground(phone,true);
  await phone.getByText(/3\/3 tuned/).waitFor();
  assert.equal(await phone.getByLabel('Frequency').inputValue(),'83');
  const after=JSON.parse(cloud.snapshot);
  delete after.story.archiveDrafts;
  assert.deepEqual(after,before);
  await phone.getByLabel('Three digits').fill('416');
  await phone.getByRole('button',{name:'Transmit'}).click();
  await phone.getByText('CASE CLOSED').waitFor();
  await saved(phone);
  assert.equal(JSON.parse(cloud.snapshot).story.archiveDrafts[2].cleared,true);
  await desktop.reload();
  await desktop.getByText(/0\/3 tuned/).waitFor();
  assert.deepEqual(await balances(desktop),[1734,1734]);
  assert.deepEqual(errors,[]);
});

test('Different puzzles merge on a stale revision and a reset reaches the other device',async t=>{
  const {phone,pad,cloud,errors}=await devices(t);
  await pad.goto(url+'#story/6');
  await pad.locator('.vault').waitFor();
  await phone.goto(url+'#story/4');
  await phone.locator('.evidence [data-id=cube]').click();
  await saved(phone);
  await pad.locator('.vault button').nth(3).click();
  await pad.getByText('Down ↓').click();
  await saved(pad);
  const rows=JSON.parse(cloud.snapshot).story.archiveDrafts;
  assert.equal(rows[6].data.steps,1);
  assert.deepEqual(rows[4].data.selected,['cube']);
  await foreground(phone,true);
  await saved(phone);
  await phone.goto(url+'#story');
  await phone.locator('.ar-unfinished').getByText('Unfinished puzzles (2)').waitFor();
  const list=phone.locator('.ar-continue');
  assert.deepEqual(await list.evaluateAll(links=>links.map(a=>a.hash)),['#story/6','#story/4']);
  await list.last().click();
  await phone.locator('.evidence [data-id=cube][aria-pressed=true]').waitFor();
  await phone.locator('.ar-subnav a[href="#story"]').click();
  await phone.locator('.ar-continue[href="#story/4"]:focus').waitFor();
  await phone.locator('.ar-continue[href="#story/6"]').click();
  await phone.getByText(/Bar 3.*1 move/).waitFor();
  await phone.getByText('Reset',{exact:true}).click();
  await saved(phone);
  await phone.goto(url+'#story');
  await phone.locator('.ar-unfinished h2').waitFor();
  assert.deepEqual(await list.evaluateAll(links=>links.map(a=>a.hash)),['#story/4']);
  await foreground(pad,true);
  await pad.getByText(/Red card.*0 moves/).waitFor();
  assert.equal(JSON.parse(cloud.snapshot).story.archiveDrafts[6].cleared,true);
  assert.deepEqual(await balances(phone),[1234,1234]);
  assert.deepEqual(errors,[]);
});

test('Only matching legacy device drafts migrate and a stale copy cannot undo a clear',async t=>{
  const {phone,pad,cloud,errors}=await devices(t);
  await phone.evaluate(()=>{
    const row=JSON.stringify({time:Date.now()-500,scope:'false',data:{selected:['cube']}});
    const prefix='odd-atlas.puzzle.v1.';
    localStorage.setItem(prefix+'4:'+OddAccount.storageKey,row);
    localStorage.setItem(prefix+'5:odd-atlas.guest',row);
    localStorage.setItem(prefix+'6:odd-atlas.account.someone-else',row);
    localStorage.setItem(prefix+'1:'+OddAccount.storageKey,'broken');
  });
  await phone.reload();
  await saved(phone);
  assert.deepEqual(Object.keys(JSON.parse(cloud.snapshot).story.archiveDrafts),['4']);
  await pad.goto(url+'#story/4');
  await foreground(pad,true);
  await pad.locator('.evidence [data-id=cube][aria-pressed=true]').waitFor();
  await pad.locator('.evidence [data-id=cube]').click();
  await saved(pad);
  await phone.evaluate(()=>{
    localStorage.setItem('odd-atlas.puzzle.v1.4:'+OddAccount.storageKey,JSON.stringify(OddEngine.state.story.archiveDrafts[4]));
  });
  await phone.reload();
  await saved(phone);
  await phone.goto(url+'#story');
  await phone.locator('.ar-index').waitFor();
  assert.equal(await phone.locator('.ar-continue').count(),0);
  assert.equal(JSON.parse(cloud.snapshot).story.archiveDrafts[4].cleared,true);
  assert.deepEqual(errors,[]);
});

test('A disconnected puzzle upload catches up after reconnect alongside a wallet change',async t=>{
  const {phone,pad,cloud,network,errors}=await devices(t);
  await pad.goto(url+'#story/foundry');
  const answer=pad.getByLabel(/Six notes/);
  await answer.waitFor();
  network.offline=true;
  await answer.fill('E A');
  await pad.waitForFunction(()=>OddAccount.phase==='offline');
  assert.equal(JSON.parse(cloud.snapshot).story.archiveDrafts,undefined);
  await setCash(phone,1777);
  await saved(phone);
  network.offline=false;
  await foreground(pad,true);
  await saved(pad);
  await foreground(phone,true);
  await saved(phone);
  await phone.goto(url+'#story/foundry');
  assert.equal(await phone.getByLabel(/Six notes/).inputValue(),'E A');
  assert.deepEqual(await balances(pad),[1777,1777]);
  assert.equal(JSON.parse(cloud.snapshot).wallet.cents,1777);
  assert.deepEqual(errors,[]);
});
