window.WikiArchives = (() => {
  'use strict';
  const el = (tag, cls, text) => {
    const item = document.createElement(tag);
    if (cls) item.className = cls;
    if (text != null) item.textContent = text;
    return item;
  };
  const link = (path, text, cls) => {
    const a = el('a', cls, text);
    a.href = '#story' + (path ? '/' + path : '');
    return a;
  };
  const button = (cls, text, run) => {
    const b = el('button', cls, text);
    b.type = 'button';
    b.onclick = run;
    return b;
  };
  const image = id => {
    const img = el('img');
    img.alt = '';
    img.loading = 'lazy';
    img.src = './assets/cards/' + id + '.webp';
    return img;
  };
  const icons = {
    mystery:'M8 7a4 4 0 1 1 6 3.5Q12 12 12 14M12 17v.5M3 2h18v20H3z',
    press:'M5 9H2v10a2 2 0 0 0 4 0V3h16v16a2 2 0 0 1-2 2H4M10 7h8m-8 4h8m-8 4h3m3 0h2',
    weekly:'M3 6h18v15H3zM8 6l4-4 4 4M6 18l4-4 3 3 2-2 3 3M8 10h1',
    registry:'M4 3h16v18H4zM8 3v18M11 8h6m-6 4h4',
    museum:'M2 8l10-6 10 6H2zM5 11v7m5-7v7m4-7v7m5-7v7M2 21h20',
    gallery:'M2 3h8v10H2zM14 3h8v6h-8zM2 17h8v4H2zM14 13h8v8h-8z',
    watch:'M5 3h14v18l-7-5-7 5zM9 8h6m-6 4h4',
    foundry:'M15 9l6-7 1 1-6 7a4 4 0 0 1-1 5q-2 1-2 3a5 5 0 1 1-6-6q2 0 3-2a4 4 0 0 1 5-1zM13 12l-2 2m-5 2 2 2',
    trails:'M7 4h10a3 3 0 0 1 0 6H6a4 4 0 0 0 0 8h11M4 1a3 3 0 1 0 .01 6A3 3 0 0 0 4 1M20 15a3 3 0 1 0 .01 6A3 3 0 0 0 20 15',
  };
  function icon(key) {
    const wrap = el('span','ar-icon');
    wrap.setAttribute('aria-hidden','true');
    wrap.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[key]+'"/></svg>';
    return wrap;
  }
  function row(key, title, detail, art) {
    const a = link(key, null, 'ar-row');
    const words = el('span','ar-label');
    words.append(el('strong','',title), el('span','',detail));
    const arrow = el('span','ar-arrow','›');
    arrow.setAttribute('aria-hidden','true');
    a.append(art ? image(art) : icon(key), words, arrow);
    return a;
  }

  // The keys used before account sync double as a durable buffer for rapid
  // edits. Read only this player's known puzzles and verified transfers.
  const slots = ['1','2','3','4','5','6','7','8','race','duel','invite','tour-weekly','tour-monthly',
    'mystery','foundry','lost-found','trail-post','trail-shadow','trail-loom','trail-film','trail-orbit'];
  const draftKey = (slot, owner) => 'odd-atlas.puzzle.v1.'+slot+':'+owner;
  const validRow = row => Number.isSafeInteger(row?.time) && row.time > 0 &&
    (row.cleared === true || (row.data && typeof row.data === 'object' && !Array.isArray(row.data)));
  function readRow(key) {
    try {
      const row = JSON.parse(localStorage.getItem(key));
      if (validRow(row)) return row;
    } catch { /* A damaged draft must never block play. */ }
  }
  // A reset or completion leaves a dated marker so an old phone cannot
  // resurrect the previous attempt. Never combine moves from two boards.
  function latest(a,b) {
    if (!validRow(a)) return validRow(b) ? b : undefined;
    if (!validRow(b)) return a;
    return a.time > b.time || (a.time === b.time && a.cleared) ? a : b;
  }
  function mergeDrafts(device,cloud) {
    const result = {};
    for (const slot of slots) {
      const row = latest(device?.[slot],cloud?.[slot]);
      if (row) result[slot] = row;
    }
    return result;
  }
  function flushDrafts(owner,transferredGuest) {
    const pending = {}, sources = new Map();
    for (const source of transferredGuest ? [transferredGuest,owner] : [owner]) {
      for (const slot of slots) {
        const key = draftKey(slot,source);
        const row = readRow(key);
        if (!row) continue;
        sources.set(key,row);
        pending[slot] = latest(pending[slot],row);
      }
    }
    if (!sources.size) return true;
    const merged = mergeDrafts(pending,OddEngine.state.story.archiveDrafts);
    if (!OddEngine.storeDrafts(merged)) return false;
    for (const [key,row] of sources) {
      try {
        if (localStorage.getItem(key) === JSON.stringify(row)) localStorage.removeItem(key);
      } catch { /* The next sync can safely process it again. */ }
    }
    return true;
  }
  function checkpoint(slot, scope, warn) {
    const account = window.OddAccount;
    const owner = account?.storageKey || 'odd-atlas.collection.v1';
    const key = draftKey(slot,owner);
    const signed = account?.signedIn;
    function current() {
      return latest(readRow(key),signed ? OddEngine.state.story.archiveDrafts?.[slot] : null);
    }
    const row = current();
    let saved = row && !row.cleared && (scope === undefined || row.scope === scope) ? row : null;
    function write(data) {
      try {
        if (data == null && !signed) localStorage.removeItem(key);
        else {
          const time = Math.max(Date.now(), (current()?.time || 0)+1);
          const value = data == null ? {time,cleared:true} : {scope,time,data};
          localStorage.setItem(key, JSON.stringify(value));
          if (signed) account.draftChanged();
        }
        if (data == null) saved = null;
      } catch {
        warn?.('Could not save this puzzle on this device. Check browser storage before leaving.');
      }
    }
    return {get data(){ return saved?.data || {}; }, time:saved?.time, scope:saved?.scope, write, clear:()=>write(null)};
  }

  function syncLabel() {
    const account = window.OddAccount;
    if (!account?.signedIn) return 'Saved on this device';
    if (account.phase === 'saved' && !account.draftsPending) return 'Saved to account';
    return account.phase === 'saving' ? 'Saving to account…' : 'On this device · sync pending';
  }
  document.addEventListener('atlas:account',()=>{
    const label = document.querySelector('.ar-sync');
    if (label) label.textContent = syncLabel();
  });

  function race(story, day, finished, range, resume) {
    const panel = el('section','ar-race');
    panel.setAttribute('aria-label','Wiki Race');
    const last = story.club?.lastDailyRace;
    const score = finished && last?.day === day && Number.isInteger(last.clicks)
      ? ' · ' + last.clicks + (last.clicks === 1 ? ' click' : ' clicks') : '';
    const art = el('div','ar-globe');
    art.setAttribute('aria-hidden','true');
    art.innerHTML = `<svg viewBox="0 0 242 198" fill="none" stroke="currentColor">
      <g transform="rotate(-22 129 101)" stroke-width="1.4">
        <circle cx="129" cy="101" r="84" stroke-dasharray="1 5" stroke-width="4"/>
        <circle cx="129" cy="101" r="77" fill="#204c42"/><circle cx="129" cy="101" r="74"/>
        <g opacity=".57"><ellipse cx="129" cy="101" rx="33" ry="74"/>
        <ellipse cx="129" cy="101" rx="60" ry="74"/>
        <path d="M129 27v148M55 101h148M62 70q67 18 134 0M81 45q48 13 96 0M62 132q67-18 134 0M81 157q48-13 96 0"/></g>
      </g>
      <path class="ar-line" d="M17 144C-1 114 53 60 103 93s-4 58-2 15Q102 64 191 53" stroke-width="3" stroke-dasharray="5 5"/>
      <circle cx="17" cy="144" r="5" fill="#eb945e" stroke-width="2"/>
      <path d="M167 31l61 3-41 43-1-25z" stroke-linejoin="round" fill="#ffe8ab" stroke="#17382f" stroke-width="2"/>
      <path d="M185 54l43-20-33 33z" fill="#dc713d" stroke="#17382f" stroke-width="2" stroke-linejoin="round"/>
      <path d="M34 25v19m-9-10h18m160 103v22m-11-11h22m-34 19v10m-5-5h10" stroke-width="2"/>
    </svg>`;
    const route = window.WikiDuel?.daily(day);
    const lead = el('div','ar-lead');
    lead.append(el('small','',finished ? 'Daily complete ✓' + score : 'Daily race · '+range),
      el('h2','','Wiki Race'), el('p','ar-route',route ? route.join(' → ') : 'Follow Wikipedia links to the finish.'));
    const actions = el('div','ar-play');
    actions.append(link('race', resume ? 'Resume daily race' : finished ? 'Race again' : 'Start daily race','ar-start'),
      link('duel','Challenge a friend','ar-duel'));
    panel.append(art, lead, actions);
    return panel;
  }

  function files(section, cases, done, drafts) {
    const solved = cases.map((_,i)=>done('case'+(i+1)));
    const count = solved.filter(Boolean).length;
    const folder = el('div','cases');
    const meta = el('div','ar-case-meta');
    const label = count === cases.length ? 'All cases solved. Replay for challenges.' : 'First solve per case earns $5 and an exclusive foil. Replays count for challenges.';
    meta.append(el('span','',label));
    if (count && count < cases.length) {
      const filter = button('ar-toggle','Hide solved',()=>{
        const hide = filter.getAttribute('aria-pressed') !== 'true';
        filter.setAttribute('aria-pressed',String(hide));
        folder.querySelectorAll('[data-solved]').forEach(tile=>tile.hidden=hide);
      });
      filter.setAttribute('aria-pressed','false');
      meta.append(filter);
    }
    cases.forEach(([name, art, place],i)=>{
      const tile = link(i+1);
      const preview = el('span','ar-photo');
      preview.append(image(art));
      const label = el('span','ar-file-name');
      label.append(el('strong','',name),el('span','',place));
      if (solved[i]) tile.dataset.solved = '';
      if (drafts[i+1] || solved[i]) {
        preview.append(el('span','ar-ink',drafts[i+1] ? 'Resume' : 'Solved'));
      }
      tile.append(el('small','','File '+String(i+1).padStart(2,'0')), preview, label);
      folder.append(tile);
    });
    section.append(meta,folder);
  }

  function stories(section, story) {
    const progress = OACampaign.progress();
    const card = el('div','ar-campaign');
    const meter = el('progress');
    meter.max = 36;
    meter.value = progress.completed;
    meter.setAttribute('aria-label','Night Inventory chapters complete');
    const read = el('a','ar-resume',progress.label);
    read.href = progress.href;
    card.append(el('small','',progress.completed+' of 36 chapters'),el('h3','','Night Inventory'),meter,read,
      link('campaign','All chapters','ar-contents'));
    const originals = el('div','ar-rows');
    const guest = ['magiclantern','pneumatictube','palimpsest'];
    const premise = ['Finish the final projection','Deliver the letter and choose an ending','Solve all five pages'];
    OddStory.originals.forEach((title,i)=>{
      const status = OddStory.status(story,i+1);
      const reward = OddExchange.storyRewards[i];
      const detail = status.complete ? 'Completed · Revisit' :
        (status.started ? 'Continue · ' : '') + premise[i] + ' · ' + OddExchange.cash(reward.cents);
      originals.append(row('original/'+(i+1),title,detail,guest[i]));
    });
    const pair = el('div','ar-story-grid');
    pair.append(card,originals);
    section.append(pair);
  }

  function unfinished({story,wallet,cases,day,done,drafts,clueLevel},openMonthly) {
    const items = WikiDuel.unfinished();
    const add = (path,title,detail,time=0) => items.push({path,title,detail,time});
    cases.forEach(([title],i)=>{
      const n = i+1;
      if (drafts[n]) add(String(n),title,'File '+String(n).padStart(2,'0')+(done('case'+n)?' · Replay':''),drafts[n]);
    });
    if (drafts.race) add('race','Daily Wiki Race',done('race'+day)?'Practice':WikiDuel.daily().join(' → '),drafts.race);
    if (drafts['lost-found']) add('lost-found','Lost & Found',wallet.daily.lostFound?.length?'Daily · Replay':'Daily riddles',drafts['lost-found']);
    if (drafts.mystery || (clueLevel && !done('mystery'+day))) {
      add('mystery','Mystery card',(done('mystery'+day)?'Practice':'Daily')+' · Clue '+(clueLevel+1)+'/3',drafts.mystery);
    }
    if (drafts.foundry && !story.foundryGuitar) add('foundry','The Lost Guitar','Foundry',drafts.foundry);

    // Some older saves track progress without a move timestamp. Keep those
    // after dated drafts, using the same next step as each puzzle's own page.
    for (const scope of ['weekly','monthly']) {
      const record = wallet[scope];
      const goal = WikiChallenges.goals(scope,record.day).find(g=>g.key==='tour');
      const draft=checkpoint('tour-'+scope);
      const step=WikiChallenges.next(record,goal,draft.scope) || WikiChallenges.next(record,goal);
      if (!step) continue;
      const time = draft.scope===step.path ? draft.time : 0;
      const leg = goal.steps.indexOf(step)+1;
      const retry = goal.fastRequired && WikiRacePass.status(record,goal).replay;
      if (time || leg>1 || retry) {
        const label=retry?'Improve route '+leg:(scope==='weekly'?'Weekly':'Monthly')+' tour · Route '+leg+'/'+goal.steps.length;
        add(step.path,goal.title,label,time);
      }
    }
    const month=wallet.monthly;
    const task=WikiSortingRoom.goal('monthly',month.day);
    const {solved,first,done:drawersDone}=WikiSortingRoom.status(month,task);
    if ((solved || month.sortingMissed) && !drawersDone) {
      const detail=solved===task.n?'Extra puzzles · '+first+'/'+task.firstTarget+' first tries':'Monthly · '+solved+'/'+task.n+' filed';
      items.push({goal:'sorting',title:'Sorting Room',detail,time:0});
    }
    const hunt=WikiChallenges.goals('monthly',month.day).find(g=>g.cryptic);
    const found=month.readingList?.length || 0;
    if (hunt && found && found<hunt.n) {
      items.push({goal:hunt.key,title:hunt.title,detail:'Monthly · '+found+'/'+hunt.n+' clues solved',time:0});
    }
    for (const t of WikiTrails.trails) {
      const record = story.trails?.[t.id];
      if (record?.solved) continue;
      const time = WikiTrails.draft(t).time;
      if (time || record?.found?.length) add('trails/'+t.id,t.title,'Rabbit Hole',time);
    }
    OddStory.originals.forEach((title,i)=>{
      const status = OddStory.status(story,i+1);
      if (status.started && !status.complete) add('original/'+(i+1),title,'Original story');
    });
    const {startedChapter,href} = OACampaign.progress();
    if (startedChapter) add(href.slice('#story/'.length),'Night Inventory','Chapter '+startedChapter);
    if (!items.length) return;

    const section = el('section','ar-unfinished');
    section.setAttribute('aria-labelledby','ar-unfinished-title');
    const head = el('div','ar-unfinished-head');
    const title = el('h2','','Unfinished puzzles ('+items.length+')');
    title.id = 'ar-unfinished-title';
    head.append(title,el('span','ar-sync',syncLabel()));
    const list = el('ul','ar-saves');
    for (const item of items.sort((a,b)=>b.time-a.time)) {
      const li = el('li');
      const resume = item.path ? link(item.path,null,'ar-continue') : button('ar-continue','',()=>openMonthly(item.goal));
      const words = el('span','ar-label');
      words.append(el('strong','',item.title),el('span','',item.detail));
      resume.append(words,el('span','ar-action','Resume ›'));
      li.append(resume);
      list.append(li);
    }
    section.append(head,list);
    return section;
  }

  let returnTo;
  window.addEventListener('hashchange',()=>{
    if (!/^#story(?:\/|$)/.test(location.hash)) returnTo = null;
  });
  function render(main, api, {cases, day, week, done, save, exhibitValues, mysteryPrize, raceRange, drafts}) {
    OddEngine.fieldwork();
    const {story, wallet} = api.state;
    const club = story.club || {};
    const page = el('section','club ar-index');
    page.dataset.day = day;
    const header = el('header','ar-title');
    const today = new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',weekday:'short'});
    header.append(el('h1','','The Archives'),el('time','',today));
    const board = el('div','club-home');
    const nav = el('nav','ar-directory');
    nav.setAttribute('aria-label','Jump to an Archive section');
    function shelf(label, title, status) {
      const section = el('section','ar-shelf');
      const heading = el('div','ar-rule');
      const h2 = el('h2','',title);
      h2.tabIndex = -1;
      heading.append(h2);
      if (status) heading.append(el('small','',status));
      section.append(heading);
      if (label) nav.append(button('',label,()=>{
        h2.focus({preventScroll:true});
        section.scrollIntoView({block:'start',behavior:'instant'});
      }));
      board.append(section);
      return section;
    }

    page.append(header, nav);
    const clueLevel = club.clue?.day === day ? club.clue.level : 0;
    function refreshUnfinished() {
      const old = page.querySelector('.ar-unfinished');
      const restore = old?.contains(document.activeElement);
      const section = unfinished({story,wallet,cases,day,done,drafts,clueLevel},goal=>openJobs('monthly',goal));
      old?.remove();
      if (section) nav.after(section);
      if (restore) (section?.querySelector('button') || jobs).focus({preventScroll:true});
    }
    page.append(board);
    const reset = new Date((day+1)*86400000).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
    const daily = shelf('Today','Today','Daily reset · '+reset);
    const opportunities = el('div','ar-rows');
    const opened = wallet.daily?.day === day ? Math.min(wallet.daily.packs,3) : 0;
    const prompt = ['rarities','finishes','topics'][week%3];
    const best = Math.max(0, ...(club.books || []).map(book => exhibitValues(book,week%3).size));
    const weekly = best >= 3 ? 'Claim $12 · 3/3 '+prompt : best ? best+'/3 '+prompt+' · $12' : '3 different '+prompt+' in one exhibit · $12';
    opportunities.append(row('lost-found','Lost & Found',wallet.daily.lostFound?.length ? 'Three items returned ✓' : 'Match three riddles to nine cards','cardcatalog'),
      row('mystery','Mystery card',done('mystery'+day) ? 'Solved today ✓' : 'Guess the title · '+OddExchange.cash(mysteryPrize(clueLevel))),
      row('press','The Atlas Gazette',story.pressDay === day ? 'Booster claimed ✓' : opened >= 3 ? '3/3 opened · Check this issue’s booster' : opened+'/3 packs opened · Check this issue’s booster'),
      row('weekly','Weekly exhibit',done('weekly'+week) ? '$12 claimed this week ✓' : weekly));
    const games = el('div','ar-games');
    games.append(race(story,day,done('race'+day),raceRange,drafts.race),opportunities);
    const jobs = button('ar-jobs','',()=>openJobs(jobs.dataset.scope));
    function openJobs(scope,goal) {
      OddCounter.open(scope,()=>{
        if (!page.isConnected) return;
        refreshJobs();
        refreshUnfinished();
      },goal);
    }
    function refreshJobs() {
      const ready = [];
      for (const scope of OddExchange.cadences) {
        const record = OddEngine.fieldwork(scope);
        for (const g of OddExchange.goalsFor(scope,record)) {
          if (!record.claimed.includes(g.key) && OddExchange.progress(record,g)>=g.n) ready.push(scope);
        }
      }
      const goal = WikiChallenges.goals('daily',wallet.daily.day).find(g=>g.key==='stunt');
      jobs.dataset.scope = ready[0] || 'daily';
      jobs.replaceChildren(el('strong','','Challenges'),
        el('span','',ready.length ? ready.length+' ready to claim' :
          wallet.daily.stunt?.length ? 'Daily · Weekly · Monthly' : 'Wiki Race bonus · '+goal.title),
        el('b','','View all ›'));
    }
    refreshJobs();
    refreshUnfinished();
    daily.append(games,jobs);
    if (story.goldTickets > 0) {
      const redeem = button('ar-gold','Redeem 1 of '+story.goldTickets+' golden ticket'+(story.goldTickets===1?'':'s')+' · Random $5–$20',()=>{
        const amount = 500 + Math.floor(Math.random()*1501);
        if (!save((_,s)=>{
          if (!(s.story.goldTickets>0)) return false;
          s.story.goldTickets--;
          s.wallet.cents+=amount;
        })) return api.toast('Could not redeem. Try again.');
        window.AtlasClub.render(main,api);
        api.toast('Golden ticket · '+OddExchange.cash(amount));
      });
      daily.append(redeem);
    }
    const solved = cases.filter((_,i)=>done('case'+(i+1))).length;
    files(shelf('Cases','Case files',solved+' / '+cases.length+' solved'),cases,done,drafts);

    const trails = WikiTrails.trails;
    const found = trails.filter(t=>story.trails?.[t.id]?.solved).length;
    const discoveries = el('div','ar-rows ar-pair');
    discoveries.append(row('trails','Rabbit Holes',found+' of '+trails.length+' card puzzles solved'),
      row('foundry','The Lost Guitar',story.foundryGuitar ? 'Guitar Silhouette claimed ✓' : 'Enter six notes for a Full Art print'));
    board.append(discoveries);
    stories(shelf('Stories','Stories'),story);
    const studio = shelf('Studio','Collector’s studio');
    const tools = el('div','ar-rows ar-tools');
    const books = club.books?.length || 0;
    const wishes = club.wishes?.length || 0;
    tools.append(row('registry','The Registry','Explore print counts, special editions and float records.'),
      row('museum','Personal museum',story.museum?.published ? 'Public · Manage rooms' : 'Private · Hang prints and notebooks in three rooms.'),
      row('gallery','My exhibits',books ? books+' saved exhibit'+(books===1?'':'s') : 'Make a page of up to 12 prints for the weekly theme.'),
      row('watch','Wishlist',wishes ? wishes+' subject'+(wishes===1?'':'s')+' on watch' : 'Get alerts for new listings.'));
    studio.append(tools);
    page.append(button('ar-top','Back to top ↑',()=>{
      nav.firstElementChild.focus({preventScroll:true});
      page.scrollIntoView({block:'start',behavior:'instant'});
    }));
    main.replaceChildren(page);
    // The app resets the scroll on hash changes. Return to the exact tile on back.
    const anchor = returnTo;
    returnTo = null;
    if (anchor) requestAnimationFrame(()=>{
      if (!page.isConnected) return;
      const source = anchor.unfinished ? page.querySelector('.ar-unfinished') : board;
      const tile = source && Array.from(source.querySelectorAll('a')).find(a=>a.getAttribute('href')===anchor.href);
      if (!tile) return;
      tile.focus({preventScroll:true});
      tile.scrollIntoView({block:'center',behavior:'instant'});
    });
    page.addEventListener('click',event=>{
      const a = event.target.closest('a');
      if (a && !event.metaKey && !event.ctrlKey) returnTo = {href:a.getAttribute('href'),unfinished:a.classList.contains('ar-continue')};
    });
  }

  function decorate(page, key, {cases, done}) {
    page.classList.add('ar-room');
    page.dataset.room = key;
    const nav = el('nav','ar-subnav');
    nav.setAttribute('aria-label','Archives navigation');
    const back = page.querySelector(':scope > a');
    if (back) nav.append(back);
    if (key === 'race' || key === 'duel' || key === '3') {
      for (const [route,title] of [['race','Daily'],['duel','Friend race']]) {
        const a = link(route,title);
        if (key === route) a.setAttribute('aria-current','page');
        nav.append(a);
      }
    } else if (cases[Number(key)-1]) {
      const next = cases.findIndex((_,i)=>i+1 !== Number(key) && !done('case'+(i+1)));
      if (next !== -1) nav.append(link(next+1,'Unsolved · File 0'+(next+1)+' →'));
    } else {
      const related = {watch:['gallery','My exhibits'],gallery:['weekly','Weekly exhibit'],weekly:['gallery','My exhibits'],
        museum:['gallery','My exhibits'],trails:['foundry','The Lost Guitar'],foundry:['trails','Rabbit Holes'],mystery:['press','The Gazette'],press:['mystery','Mystery card']};
      if (related[key]) nav.append(link(...related[key]));
    }
    page.prepend(nav);
  }
  return {render,decorate,checkpoint,mergeDrafts,flushDrafts};
})();
