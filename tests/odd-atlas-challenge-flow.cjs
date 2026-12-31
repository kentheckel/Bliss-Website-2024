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
      const i=scope==='daily'?0:OddEngine.state.wallet[scope].sorting?.length||0;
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
    assert.ok((await p.locator('.sort-solved p').innerText()).length>20);
    if(await p.locator('.sort-solved a').count())assert.match(await p.locator('.sort-solved a').getAttribute('href'),/^https:\/\/en.wikipedia.org\//);
  };
  const next=()=>p.locator('.sorting-room > .btn-light').click();
  await open(false);
  await solve('daily');
  await next();
  await p.locator('[data-goal=sorting][data-state=ready] button').click();
  await p.waitForSelector('[data-goal=sorting][data-state=claimed]');
  const paid=await p.evaluate(()=>OddEngine.state.wallet.cents);
  await p.getByRole('button',{name:'Play again',exact:true}).click();
  await solve('daily');
  assert.match(await p.locator('.sort-feedback').innerText(),/Practice complete/);
  await next();
  assert.equal(await p.evaluate(()=>OddEngine.state.wallet.cents),paid);
  assert.equal(await p.evaluate(()=>OddEngine.state.wallet.daily.sorting.length),1);
  await p.locator('.counter-tabs button').last().click();
  await p.locator('[data-goal=sorting] button').click();
  for(let i=0;i<24;i++){
    await solve('monthly');
    assert.equal(await p.evaluate(()=>OddEngine.state.wallet.monthly.sorting.length),i+1);
    if(i===5){
      await p.locator('.dialog-top button').click();
      await p.locator('.ar-unfinished').getByText('Monthly · 6/24 filed').waitFor();
      await p.reload();
      await p.locator('.ar-continue').filter({hasText:'Sorting Room'}).click();
      assert.match(await p.locator('.sort-meta').innerText(),/Drawer 2 of 4/i);
    }else await next();
  }
  await p.locator('[data-goal=sorting][data-state=ready] button').click();
  await p.waitForSelector('[data-goal=sorting][data-state=claimed]');
  assert.equal(await p.evaluate(()=>OddEngine.state.wallet.cents),1220);
  await p.locator('.dialog-top button').click();
  await p.locator('.counter-dlg').waitFor({state:'detached'});
  assert.equal(await p.locator('.ar-unfinished').count(),0);
});

test('A friend challenge and a custom race can both be resumed independently',async t=>{
  const p=await start(t);
  await p.goto(url+'#story/duel');
  await p.getByText('Start my run').click();
  await p.locator('a[data-wiki-article="House of the Sun"]').click();
  await p.waitForSelector('.race-clicks:text("1 click")');
  const custom=await p.locator('.race-trail').textContent();
  const invite='#story/duel/'+Buffer.from(JSON.stringify([['0:17','Apple','Orange']])).toString('base64url');
  await p.goto(url+invite);
  await p.getByText('Race my friend').click();
  await p.waitForSelector('.race-article a');
  await p.goto(url+'#story');
  await p.locator('.ar-unfinished').waitFor();
  assert.deepEqual(await p.locator('.ar-continue').evaluateAll(rows=>rows.map(a=>a.hash).sort()),['#story/duel',invite]);
  await p.locator('.ar-continue').filter({hasText:'Your race'}).click();
  await p.waitForSelector('.race-article a');
  assert.equal(await p.locator('.race-trail').textContent(),custom);
  await p.getByText('Change cards').click();
  await p.goto(url+'#story');
  await p.locator('.ar-continue').getByText('Friend race').click();
  await p.waitForSelector('.race-article a');
  assert.equal(await p.locator('.race-trail').textContent(),'Apple');
});

test('An open directory drops expired daily puzzles while keeping permanent saves',async t=>{
  const p=await start(t);
  await p.goto(url+'#story/4');
  await p.locator('.evidence [data-id=cube]').click();
  await p.goto(url+'#story/mystery');
  await p.getByLabel('Article title').fill('guess');
  await p.goto(url+'#story');
  await p.locator('.ar-continue[href="#story/mystery"]').waitFor();
  await p.evaluate(()=>window.advance());
  await p.locator('.ar-continue[href="#story/mystery"]').waitFor({state:'detached'});
  await p.locator('.ar-continue').click();
  await p.locator('.evidence [data-id=cube][aria-pressed=true]').waitFor();
});

test('monthly preview, earned card, new month and past proofs fit the phone',async t=>{
  const p=await start(t);
  const open=async()=>{
    await p.locator('.ar-jobs').click();
    await p.locator('.counter-tabs button').last().click();
    await p.waitForSelector('.am-prize');
    assert.equal(await p.locator('.challenge-board').evaluate(d=>d.scrollWidth<=d.clientWidth),true);
  };
  await open();
  await p.waitForSelector('.am-prize [data-almanac="202701"]');
  assert.match(await p.locator('.am-info').innerText(),/Starts January 1/);
  await p.locator('.challenge-board .dialog-top button').click();
  await p.evaluate(()=>{
    for(let i=0;i<16;i++)advance();
    const period=OddEngine.fieldwork('monthly');
    for (const goal of WikiChallenges.goals('monthly',period.day)){
      if(goal.fastRequired){
        period.tour=goal.steps.map(step=>step.path);
        period.tourFast=period.tour.slice(0,4);
      }else{
        period[goal.key]=Array.from({length:goal.n-Number(goal.key==='sorting')},(_,i)=>goal.steps?.[i].id||String(i));
      }
    }
    OddEngine.save();
  });
  await p.reload();
  await open();
  assert.equal(await p.locator('.am-progress i.lit').count(),4);
  await p.locator('[data-goal=sorting] button').click();
  const answer=await p.evaluate(()=>WikiSortingRoom.ticket('monthly',OddEngine.fieldwork('monthly').day,23).answer.article);
  await p.locator('.sort-options').getByRole('button',{name:answer,exact:true}).click();
  await p.waitForSelector('dialog.am-reveal[open]');
  await p.locator('.am-reveal .wi-trigger').click();
  await p.waitForSelector('.wi-model [data-almanac="202701"]');
  await p.keyboard.press('Escape');
  await p.locator('.am-reveal > .btn-light').click();
  await p.locator('.sorting-room > .btn-light').click();
  await p.waitForSelector('.am-info:has-text("Earned")');
  await p.evaluate(()=>{for(let i=0;i<31;i++)advance();});
  await p.reload();
  await open();
  await p.waitForSelector('.am-prize [data-almanac="202702"]');
  await p.locator('.am-past summary').click();
  await p.waitForSelector('.am-past [data-almanac="202701"]');
  assert.equal(await p.evaluate(()=>OddEngine.state.collection.aurora['Full Art']),1);
});

test('the board lists game cash, the booster and which wrappers already counted', async t=>{
  const p=await start(t);
  await p.locator('.ar-jobs').click();
  assert.equal(await p.locator('.am-total').innerText(),'$3.95 game cash + Messages Across Time booster');
  const pack=p.locator('.challenge-row').first();
  assert.equal(await pack.getAttribute('data-goal'),'openPacks');
  assert.match(await pack.innerText(),/30 packs/);
  await pack.locator('button').click();
  await p.waitForURL('**/#packs');
  const title=await p.evaluate(async ()=>{
    advance();
    const pack=await OddEngine.deal('midnight');
    OddEngine.dismissOpening();
    OddCounter.open('daily');
    return OddPackRoom.get(pack.packType).title;
  });
  const progress=p.locator('[data-goal=packStyles]');
  assert.equal(await progress.locator('.job-next').innerText(),'Counted · '+title);
  assert.match(await progress.innerText(),/1 \/ 3/);
  await p.locator('.counter-tabs button').last().click();
  assert.equal(await p.locator('.am-total').innerText(),'$76.00 game cash + Flight Hardware booster');
  assert.equal(await p.locator('.am-prize .am-progress i').count(),5);
});

test('January’s cross-binder hunt requires explicit guesses, offers hints, resumes and pays once', async t=>{
  const p=await start(t);
  await p.evaluate(()=>advance());
  await p.reload();
  await p.locator('.ar-jobs').click();
  await p.locator('.counter-tabs button').last().click();
  const row=p.locator('[data-goal=readingList]');
  const clues=await p.evaluate(()=>WikiMonthlyHunt.build(OddEngine.fieldwork('monthly').day).steps);
  const count=()=>p.evaluate(()=>OddEngine.state.wallet.monthly.readingList?.length||0);
  assert.equal(clues.length,12);
  assert.ok(!(await row.innerText()).includes(clues[0].label));
  await row.locator('.job-play').click();
  const note=p.locator('.mh-case');
  const find=async label=>{
    await p.locator('.atlas-browser input[type=search]').fill(label);
    await p.locator('.atlas-results button').filter({hasText:label}).first().click();
    await note.locator('.mh-submit').waitFor();
  };
  await find(clues[1].label);
  await note.locator('.mh-submit').click();
  assert.match(await note.innerText(),/doesn’t fit/);
  assert.equal(await count(),0);
  await note.locator('summary').click();
  await note.locator('details button').click();
  assert.equal(await p.locator('.atlas-browser select[aria-label=Binder]').inputValue(),clues[0].deck);
  for(const [i,clue] of clues.entries()){
    assert.ok((await note.innerText()).includes(clue.clue));
    assert.ok(await p.locator('.atlas-browser').evaluate(n=>n.scrollWidth<=n.clientWidth));
    await find(clue.label);
    assert.equal(await count(),i);
    await note.locator('.mh-submit').click();
    assert.equal(await count(),i+1);
    if(i===1){
      await p.reload();
      await p.locator('.ar-continue').filter({hasText:'clues solved'}).click();
    }
  }
  await note.getByText('Return to rewards').click();
  await row.getByText('Claim reward').click();
  await row.locator('.claim-state').waitFor();
  assert.equal(await p.evaluate(()=>OddEngine.state.wallet.cents),650);
  assert.equal(await p.evaluate(()=>OddEngine.state.wallet.monthlyPrints),undefined);
});

test('January extra puzzle and six-click tour retry both resume through the Archives',async t=>{
  const p=await start(t);
  await p.evaluate(()=>{
    advance();
    const r=OddEngine.fieldwork('monthly');
    const tour=WikiChallenges.goals('monthly',r.day).find(g=>g.key==='tour');
    r.tour=tour.steps.map(s=>s.path);
    r.tourFast=r.tour.slice(0,3);
    r.sorting=Array.from({length:24},(_,i)=>String(i));
    r.sortingFirst=17;
    OddEngine.save();
  });
  await p.reload();
  await p.locator('.ar-continue').filter({hasText:'Extra puzzles'}).click();
  await p.locator('.sort-meta').filter({hasText:'Extra puzzle 1'}).waitFor();
  const answer=await p.evaluate(()=>WikiSortingRoom.ticket('monthly',OddEngine.state.wallet.monthly.day,24).answer.id);
  await p.locator('.sort-options').getByRole('button',{name:answer,exact:true}).click();
  await p.locator('.sorting-room > .btn-light').click();
  await p.locator('[data-goal=sorting][data-state=ready]').waitFor();
  const tour=p.locator('[data-goal=tour]');
  assert.equal(await tour.locator('.tour-replay option').count(),9);
  const path=await tour.locator('.tour-replay option').evaluateAll(options=>options.find(o=>o.textContent.includes('Cheese')).value);
  await tour.locator('select').selectOption(path);
  await tour.locator('.job-play').click();
  await p.locator('a[data-wiki-article="House of the Sun"]').click();
  await p.locator('.race-twist[data-met=true]').waitFor();
  await p.goto(url+'#story');
  await p.locator('.ar-continue').filter({hasText:'Improve route 7'}).click();
  await p.waitForSelector('.race-twist[data-met=true]');
  await p.locator('a[data-wiki-article="Mars"]').click();
  await p.getByText('Fast stamp earned',{exact:true}).waitFor();
  assert.equal(await p.evaluate(()=>OddEngine.state.wallet.monthly.tourFast.length),4);
  assert.equal(await p.evaluate(()=>OddEngine.state.wallet.monthly.tour.length),12);
});
