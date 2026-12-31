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
  page.setDefaultTimeout(15000);
  await page.addInitScript(()=>{
    let now = Number(sessionStorage.getItem('today')) || Date.UTC(2026,11,31,12);
    Date.now = ()=>now;
    window.advance = ()=>{now+=86400000;sessionStorage.setItem('today',now);};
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
  await p.reload();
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
  await click('a[data-wiki-article="House of the Sun"]');
  await p.waitForSelector('.race-clicks:text("1 click")');
  await p.goto(url+'#story');
  await click('.ar-continue');
  await p.waitForSelector('.race-article a');
  assert.equal(await p.locator('.race-clicks').textContent(),'1 click');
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

test('all 24 case remixes can be solved through the board, including replays', async t=>{
  const p=await start(t);
  const played = new Set();
  await p.evaluate(()=>advance()); // January 1, 2027 UTC
  for (let day=1; day<=24; day++) {
    await p.locator('.ar-jobs').click();
    // A completed weekly or monthly challenge can change which tab opens.
    await p.locator('.counter-tabs button').first().click();
    assert.equal(await p.evaluate(()=>OddEngine.state.wallet.daily.day),Date.UTC(2027,0,day)/86400000);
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
          // Undo one extra swap to reach eight instead of the optimal six.
          if(title==='High tide')for(const k of [0,1,0,1])document.querySelectorAll('.mosaic button')[k].click();
          for(let i=0;i<tiles.length;i++)if(tiles[i]!==i){
            const j=tiles.indexOf(i);
            for(const k of [i,j])document.querySelectorAll('.mosaic button')[k].click();
            [tiles[i],tiles[j]]=[tiles[j],tiles[i]];
          }
          hit('Lift the frame');
          set('.stage input',title==='High tide'?73:title==='Low tide'?68:71);
          break;
        }
        case '2': {
          const radio='.stage input[type=range]';
          for(const n of [17,49,83])set(radio,n);
          const stations={
            'Backwards broadcast':[83,49,17], 'Middle of the air':[49,17,83],
            'Signal bounce':[83,17,83], 'One-note symphony':[49,49,49],
          };
          for(const n of stations[title]){
            set(radio,n);hit('Replay');
          }
          set('.stage input[type=text]','416');break;
        }
        case '4': {
          const objects={
            'Lights out in 1905':['lavalamp','slinky','cube'], 'Spring cleaning':['slinky','lavalamp','cube'],
            'Time in reverse':['cube','lavalamp','slinky'], 'Spring-loaded cube':['cube','slinky','lavalamp'],
          };
          for(const id of objects[title])one('.stage [data-id='+id+']').click();
          break;
        }
        case '5': {
          const restore=()=>{hit('Trash');hit('Restore guestbook.zip');};
          if(title==='Dumpster diver')restore();
          hit('Inbox');
          if(title==='Trash before treasure')restore();
          hit('Navigator');set('.stage input','file:///cache/77.htm');hit('Go');
          if(title==='Dial-up detective'||title==='Read receipt')restore();
          if(title==='Read receipt')hit('Inbox');
          hit('My Files');set('.stage input','Bubble Club');break;
        }
        case '6': {
          const moves=[[3,1],[4,0],[1,0],[5,0],[6,0],[3,1],[6,0],[2,1],[6,0],[5,1],[0,1],[0,1],[0,1]];
          if(title==='The long con'||title==='False start')moves.unshift([3,1],[3,0]);
          if(title==='The long con')moves.unshift([3,1],[3,0]);
          // Leave the last rightward move for after the reload.
          for(const [i,direction] of moves.slice(0,-1)){
            document.querySelectorAll('.vault button')[i].click();
            document.querySelectorAll('.case-6>button')[direction].click();
          }
          break;
        }
        case '7': {
          const letters={
            'Return to sender':[2,1,0], 'No paper trail':[], 'One witness':[2], 'Double billing':[0,1,0],
          };
          for(const i of letters[title])document.querySelectorAll('.case-7>button')[i].click();
          for(const i of [2,3,1,4,0,5])document.querySelectorAll('.drawers button')[i].click();
          break;
        }
      }
    },title);
    const key = p.url().split('/').at(-1);
    await p.reload();
    await p.locator('.case-'+key).waitFor();
    const finish = {1:'Remove hidden seal',2:'Transmit',4:'Develop corrected print',5:'Unzip',6:'Right →',7:'Seal the estate'};
    await p.locator('.stage').getByRole('button',{name:finish[key],exact:true}).click();
    assert.equal(await p.evaluate(()=>OddEngine.state.wallet.daily.remix?.length),1,title);
    await p.evaluate(()=>{advance();location.hash='story';});
  }
  assert.equal(played.size,24);
  assert.equal(await p.evaluate(()=>Object.keys(OddEngine.state.story.club.issued).length),6);
});


test('Lost & Found resumes a ticket and records it only after the last match', async t=>{
  const p=await start(t);
  await p.goto(url+'#story/lost-found');
  await p.waitForSelector('.lf-tray');
  const ids=await p.evaluate(()=>WikiLostFound.round(OddExchange.day()).clues.map(c=>c.id));
  const match=i=>p.locator('.lf-tray [data-id="'+ids[i]+'"]').click();
  await match(0);
  await p.reload();
  await p.getByText('Clue 2 of 3').waitFor();
  assert.equal(await p.locator('.lf-tray button:disabled').count(),1);
  assert.equal(await p.evaluate(()=>OddEngine.state.wallet.daily.lostFound?.length||0),0);
  await match(1);
  await match(2);
  await p.waitForSelector('.lf-receipt');
  assert.equal(await p.evaluate(()=>OddEngine.state.wallet.daily.lostFound.length),1);
});

test('Sorting Room teaches on misses, saves each drawer, resumes and pays only once', async t=>{
  const p=await start(t);
  const open=async monthly=>{
    await p.locator('.ar-jobs').click();
    await p.locator('.counter-tabs button').nth(monthly?2:0).click();
    await p.locator('[data-goal=sorting] button').click();
  };
  const solve=async scope=>{
    const position=await p.evaluate(scope=>{
      const start=OddEngine.state.wallet[scope].day;
      const i=OddEngine.state.wallet[scope].sorting?.length||0;
      const {answer,choices}=WikiSortingRoom.ticket(scope,start,i);
      return choices.indexOf(answer);
    },scope);
    const buttons=p.locator('.sort-options button');
    const miss=buttons.nth((position+1)%4);
    await miss.click();
    assert.equal(await miss.isDisabled(),true);
    assert.match(await p.locator('.sort-feedback').innerText(),/Try again/);
    await buttons.nth(position).click();
    await p.waitForSelector('.sort-solved');
    assert.equal(await p.locator('dialog[open]').evaluate(d=>d.scrollWidth<=d.clientWidth),true);
    assert.match(await p.locator('.sort-solved a').getAttribute('href'),/^https:\/\/en.wikipedia.org\//);
  };
  const next=()=>p.locator('.sorting-room > .btn-light').click();
  await open(false);
  await solve('daily');
  await next();
  await p.locator('[data-goal=sorting][data-state=ready] button').click();
  await p.waitForSelector('[data-goal=sorting][data-state=claimed]');
  await p.locator('.counter-tabs button').last().click();
  await p.locator('[data-goal=sorting] button').click();
  for(let i=0;i<24;i++){
    await solve('monthly');
    assert.equal(await p.evaluate(()=>OddEngine.state.wallet.monthly.sorting.length),i+1);
    if(i===5){
      await p.reload();
      await open(true);
      assert.match(await p.locator('.sort-meta').innerText(),/Drawer 2 of 4/i);
    }else await next();
  }
  await p.locator('[data-goal=sorting][data-state=ready] button').click();
  await p.waitForSelector('[data-goal=sorting][data-state=claimed]');
  assert.equal(await p.evaluate(()=>OddEngine.state.wallet.cents),1220);
});
