// Exercise the actual Archive rooms with a local, deterministic article graph.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {existsSync} = require('node:fs');
const path = require('node:path');
const game = path.resolve(__dirname,'../games/odd-atlas');
const url = 'http://localhost/games/odd-atlas/';

async function start(t) {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined});
  const page = await browser.newPage({viewport:{width:320,height:720},serviceWorkers:'block'});
  const errors = [];
  t.after(async()=>{await browser.close();assert.deepEqual(errors,[]);});
  page.on('pageerror',err=>errors.push(err.message));
  page.setDefaultTimeout(6000);
  await page.addInitScript(()=>{
    let now = Date.UTC(2026,11,31,12);
    Date.now = ()=>now;
    window.advance = ()=>{now+=86400000;};
  });
  let target;
  await page.route('**/*',route=>{
    const u = new URL(route.request().url());
    if (u.host==='en.wikipedia.org') {
      if (u.searchParams.get('action')==='query') {
        target = u.searchParams.get('titles');
        return route.fulfill({json:{query:{pages:[{ns:0,pageid:999,title:target}]}}});
      }
      const title = u.searchParams.get('page');
      if (title===target) return route.fulfill({status:429});
      const links = [target,'House of the Sun'].map(title=>({title,ns:0,exists:true}));
      const text = links.map(l=>'<a href="/wiki/'+l.title.replaceAll(' ','_')+'">'+l.title+'</a>').join(' ');
      return route.fulfill({json:{parse:{title,links,text}}});
    }
    if (u.host!=='localhost') return route.abort();
    if (u.pathname==='/api/odd-market') return route.fulfill({json:{guest:true,listings:[],sales:[],notices:[]}});
    const file = path.resolve(game,u.pathname.slice('/games/odd-atlas/'.length)||'index.html');
    if (file.startsWith(game+path.sep)&&existsSync(file)) return route.fulfill({path:file});
    return route.abort();
  });
  await page.goto(url+'#story');
  await page.waitForSelector('.ar-jobs');
  return page;
}

test('a missed detour is replayable and race tours only pay at the counter', async t=>{
  const p=await start(t);
  const click=selector=>p.locator(selector).first().click();
  const cash=()=>p.evaluate(()=>OddEngine.state.wallet.cents);
  const finish=()=>click('a[data-wiki-article]');
  await click('.ar-jobs');
  await click('[data-goal=stunt] button');
  await finish();
  await p.waitForSelector('.job-strip:has-text("Missed the twist")');
  const base=await cash();
  assert.ok(base>0);
  await click('button:text("Race again")');
  await click('a[data-wiki-article="House of the Sun"]');
  await p.waitForSelector('.race-twist[data-met=true]');
  await finish();
  await click('.job-strip button');
  assert.equal(await cash(),base);
  await click('[data-goal=stunt][data-state=ready] button');
  await p.waitForSelector('[data-goal=stunt][data-state=claimed]');
  const earned=await cash();
  assert.ok(earned>base);
  await click('.counter-tabs button:nth-child(2)');
  await click('[data-goal=tour] button');
  for(let i=0;i<3;i++){
    await finish();
    await p.waitForSelector('.cabinet h2:text("Route stamped")');
    assert.equal(await cash(),earned);
    if (i<2)await click('.job-strip a');
  }
  await click('.job-strip button');
  await click('[data-goal=tour][data-state=ready] button');
  await p.waitForSelector('[data-goal=tour][data-state=claimed]');
  assert.ok(await cash()>earned);
  await p.reload();
  await p.waitForSelector('.cabinet h2:text("This leg is closed")');
  assert.equal(await p.evaluate(()=>OddEngine.state.wallet.weekly.tour.length),3);
});

test('all twelve case remixes can be solved through the board, including replays', async t=>{
  const p=await start(t);
  const played = new Set();
  for (let day=0; day<12; day++) {
    await p.locator('.ar-jobs').click();
    const row=p.locator('[data-goal=remix]');
    const title=await row.locator('strong').innerText();
    played.add(title);
    await row.locator('button').click();
    await p.waitForSelector('.stage');
    await p.evaluate(title=>{
      const one=s=>document.querySelector(s);
      const hit=label=>[...document.querySelectorAll('.stage button')].find(b=>b.innerText===label).click();
      const set=(selector,value)=>{
        const input=one(selector);
        input.value=value;
        input.dispatchEvent(new Event('input'));
      };
      switch(location.hash.split('/')[1]){
        case '1': {
          const tiles=[4,2,8,6,0,1,7,3,5];
          for(let i=0;i<tiles.length;i++)if(tiles[i]!==i){
            const j=tiles.indexOf(i);
            for(const k of [i,j])document.querySelectorAll('.mosaic button')[k].click();
            [tiles[i],tiles[j]]=[tiles[j],tiles[i]];
          }
          hit('Lift the frame');set('.stage input',71);hit('Remove hidden seal');break;
        }
        case '2':
          for(const n of title==='Backwards broadcast'?[83,49,17]:[49,17,83]){
            set('.stage input[type=range]',n);hit('Replay');
          }
          set('.stage input[type=text]','416');hit('Transmit');break;
        case '4':
          for(const id of title==='Spring cleaning'?['slinky','lavalamp','cube']:['lavalamp','slinky','cube']){
            one('.stage [data-id='+id+']').click();
          }
          hit('Develop corrected print');break;
        case '5': {
          const restore=()=>{hit('Trash');hit('Restore guestbook.zip');};
          if(title==='Dumpster diver')restore();
          hit('Inbox');hit('Navigator');set('.stage input','file:///cache/77.htm');hit('Go');
          if(title!=='Dumpster diver')restore();
          hit('My Files');set('.stage input','Bubble Club');hit('Unzip');break;
        }
        case '6':
          for(const [i,direction] of [[3,1],[4,0],[1,0],[5,0],[6,0],[3,1],[6,0],[2,1],[6,0],[5,1],[0,1],[0,1],[0,1]]){
            document.querySelectorAll('.vault button')[i].click();
            document.querySelectorAll('.case-6>button')[direction].click();
          }
          break;
        case '7':
          if(title==='Return to sender')for(const i of [2,1,0])document.querySelectorAll('.case-7>button')[i].click();
          for(const i of [2,3,1,4,0,5])document.querySelectorAll('.drawers button')[i].click();
          hit('Seal the estate');break;
      }
    },title);
    assert.equal(await p.evaluate(()=>OddEngine.state.wallet.daily.remix?.length),1,title);
    await p.evaluate(()=>{advance();location.hash='story';});
  }
  assert.equal(played.size,12);
  assert.equal(await p.evaluate(()=>Object.keys(OddEngine.state.story.club.issued).length),6);
});
