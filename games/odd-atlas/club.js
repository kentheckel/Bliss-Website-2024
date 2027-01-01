window.AtlasClub = (() => {
  'use strict';
  const E = window.OddEngine,
    cards = new Map(ODD_CARDS.map((c) => [c.id, c]));
  const cases = [
    ['The Missing Painting', 'greatwave', 'Restore the picture and find its seal'],
    ['The Numbers Station', 'theremin', 'Decode three radio signals'],
    ['Banana to Jet Ski', 'labyrinth', 'Follow Wikipedia links to Jet ski'],
    ['The Time Traveler', 'camera', 'Spot three objects from the future'],
    ['The Internet in 1998', 'bubblewrap', 'Recover a deleted guestbook'],
    ['The Heist', 'cube', 'Slide the red card to the exit'],
    ['The Collector’s Estate', 'ammonite', 'Match objects to their owners'],
    ['The Impossible Card', 'jackalope', 'Find a code on a card you own'],
  ];
  const day = () => Math.floor(Date.now() / 86400000),
    week = () => Math.floor((day() + 3) / 7);
  const state = () => E.state.story.club || {};
  const save = (fn) => E.campaignTransaction((s, credit) => fn((s.story.club ??= {}), s, credit) !== false, true);
  const done = (k) => !!state().wins?.[k];
  function node(tag, text, cls) {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  }
  function button(label, fn, cls) {
    const b = node('button', label, cls);
    b.type = 'button';
    b.onclick = fn;
    return b;
  }
  function link(label, key) {
    const a = node('a', label);
    a.href = '#story' + (key ? '/' + key : '');
    return a;
  }
  function image(id) {
    const img = node('img');
    img.src = './assets/cards/' + id + '.webp';
    img.alt = cards.get(id).title;
    return img;
  }
  function progressLine(text) {
    const line = node('div',text,'ar-progress');
    line.setAttribute('role','status');
    return line;
  }
  function input(label, kind = 'text') {
    const i = node('input');
    i.type = kind;
    i.placeholder = label;
    i.setAttribute('aria-label', label);
    return i;
  }
  function menu(values, label) {
    const select = node('select');
    select.setAttribute('aria-label', label);
    for (const v of values) select.add(new Option(v, v));
    return select;
  }
  const money = OddExchange.cash;
  const mysteryPrize = level => 600 - 200 * level;
  const raceMinimum = 500, raceStep = 150;
  const racePrize = clicks => Math.max(raceMinimum, 1400 - raceStep * clicks);
  const normalize = value => String(value || '').normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const prompts = ['rarities', 'finishes', 'topics'];
  const topics = new Map((window.ODD_SETS || []).map(set => [set.id, set.title]));
  const weeklyHint = [
    'Check the rarity under each card. Two cards with the same rarity count once.',
    'You can use the same card in Full Art, Full Art · Newspaper and Full Art · Ice. Each finish counts once.',
    'Check the topic under each card. Two cards from the same set count once.',
  ];
  function trait({ id, finish, grade, serial }, mode) {
    const card = cards.get(id);
    if (!card) return;
    if (mode === 1) return OddBinder.editionFamily({card, kind:finish, grade, serial});
    return mode === 0 ? card.rarity : card.set;
  }
  const label = (key, mode) => mode === 2 ? topics.get(key) || key : key;
  function exhibitValues(book, mode) {
    // Older exhibits may have stale grades. Match the exact print in the collection.
    const held = (book?.items || []).map(resolvePrint).filter(Boolean);
    return new Set(held.map(item => trait(item, mode)).filter(Boolean));
  }
  function countedTraits(values, mode) {
    const list = node('ul', null, 'ar-counted');
    list.setAttribute('aria-label', 'Counted ' + prompts[mode]);
    for (const value of values) list.append(node('li', label(value, mode)));
    return list;
  }
  const indexIn = (n,length) => Number.isInteger(n) && n >= 0 && n < length;
  const textDraft = value => typeof value === 'string' ? value.slice(0,512) : '';
  function puzzleDraft(key, period, warn) {
    if (!window.WikiArchives?.checkpoint) return;
    let scope;
    if (key.startsWith('tour/')) return WikiArchives.checkpoint('tour-'+key.split('/')[1],key,warn);
    if (key === 'lost-found') scope = period;
    else if (key === 'foundry') scope = !!E.state.story.foundryGuitar;
    else if (key === 'race' || key === 'mystery') scope = period + '/' + done(key+period);
    else if (/^[1-8]$/.test(key)) {
      scope = String(done('case'+key));
      if (key === '8') scope += '/' + period + '/' + anomaly();
    } else return;
    return WikiArchives.checkpoint(key,scope,warn);
  }

  function searchOwned(parent, api, saved, update) {
    const search = input('Search my cards', 'search'), matches = node('div', null, 'pick-list');
    const ids = owned();
    function show() {
      matches.replaceChildren();
      const q = normalize(search.value);
      if (!q) return;
      const hits = ids.filter(id => normalize(cards.get(id).title).includes(q));
      hits.sort((a,b) => cards.get(a).title.length - cards.get(b).title.length);
      let cursor = 0;
      const more = button('More cards', showNext);
      function showNext() {
        more.remove();
        for (const id of hits.slice(cursor, cursor + 12)) matches.append(button(cards.get(id).title, () => api.inspect(id)));
        cursor += 12;
        if (cursor < hits.length) matches.append(more);
      }
      showNext();
      if (!hits.length) matches.textContent = 'No held cards match. Try a shorter name.';
    }
    search.value = textDraft(saved);
    search.oninput = () => { show(); update(search.value); };
    show();
    parent.append(search, matches);
  }
  function render(main, api, draft) {
    const key = location.hash.split('/')[1] || '',
      id = Number(key) - 1,
      entry = cases[id];
    const page = node('section', null, 'club'),
      board = node('section', null, 'cabinet');
    main.replaceChildren(page);
    if (key === 'race' || key === '3' || key === 'duel' || key === 'tour') page.classList.add('club-race');
    main.onclick = null;
    const title =
      entry?.[0] ||
      {
        foundry: 'The Lost Guitar',
        race: 'Daily Wikipedia Race',
        tour: 'Wiki Race tour',
        'lost-found': 'Lost & Found',
        duel: 'Beat my route',
        mystery: 'Mystery card',
        weekly: 'Weekly exhibit',
        press: 'Daily newspaper',
        museum: 'Personal museum',
        trails: 'Rabbit Holes',
        gallery: 'My exhibits',
        watch: 'Wishlist',
      }[key] ||
      'The Archives';
    page.append(
      key ? link('← The Archives', '') : node('small', 'WIKITCG   /   SPECIAL COLLECTIONS'),
      node('h1', title),
      board,
    );
    const status = node('p', null, 'dispatch');
    status.setAttribute('role', 'status');
    page.append(status);
    const note = (text) => (status.textContent = text);
    const weeklyChallenge = key === 'weekly' || key === 'gallery';
    const period = weeklyChallenge ? week() : day();
    const token = entry ? 'case' + key : (weeklyChallenge ? 'weekly' : key) + period;
    const path = key === 'tour' ? location.hash.slice('#story/'.length) : key;
    const checkpoint = puzzleDraft(path,period,note);
    const saved = checkpoint?.data || {};
    const evidence = {path};
    const jobs = [];
    function startJobs(route) {
      jobs.length = 0;
      evidence.path = route;
      if (!window.WikiChallenges) return;
      E.fieldwork();
      evidence.starts = {};
      for (const scope of OddExchange.cadences) {
        const record = E.state.wallet[scope];
        // Restoring a board must not transfer yesterday's actions to a new brief.
        evidence.starts[scope] = Number.isInteger(saved.starts?.[scope]) ? saved.starts[scope] : record.day;
        if (evidence.starts[scope] !== record.day) continue;
        for (const goal of WikiChallenges.goals(scope,record.day)) {
          const step = WikiChallenges.next(record,goal,route);
          if (step?.path === route) jobs.push({scope,goal,step,start:record.day});
        }
      }
    }
    if (entry || ['race','tour','mystery'].includes(key)) startJobs(path);
    if (checkpoint && evidence.starts) {
      const write = checkpoint.write;
      checkpoint.write = data => write(data && {...data,starts:evidence.starts});
      // The vault and classic race reset in place. After a rollover, a fresh
      // attempt needs the new instructions and dates, even on another device.
      if (entry) checkpoint.refreshCase = () => {
        E.fieldwork();
        if (checkpoint.data.starts || OddExchange.cadences.every(scope =>
          evidence.starts[scope] === E.state.wallet[scope].day)) return false;
        render(main,api);
        return true;
      };
    }
    const course = jobs.find(job => job.step.pair);
    const splitRun = new Set(jobs.map(job=>job.step.detail).filter(Boolean)).size > 1;
    function results(changes, parent = board, raceSummary) {
      if (changes.includes('quick')) {
        const quick=WikiChallenges.goals('daily',E.state.wallet.daily.day).find(g=>g.key==='quick');
        const strip=node('div',null,'job-strip');
        strip.append(node('small','Daily · Quick win'),node('span',quick.title+' ✓'),
          button('View challenges',()=>OddCounter.open('daily')));
        parent.append(strip);
      }
      for (const {scope,goal,step,start} of jobs) {
        const record = E.state.wallet[scope];
        if (record.day !== start) {
          parent.append(button('New '+scope+' challenges',()=>OddCounter.open(scope)));
          continue;
        }
        const count = OddExchange.progress(record,goal);
        const complete = count >= goal.n;
        const box = node('div',null,'job-strip');
        const credit = changes.includes(goal.key) || complete;
        const tour = goal.fastRequired && WikiRacePass.status(record,goal);
        box.append(node('small',scope+' · '+goal.title+' · '+(tour ? tour.label : count+'/'+goal.n)));
        if (complete) {
          const visit = button('',()=>OddCounter.open(scope,refresh));
          function refresh() {
            const current = E.fieldwork(scope);
            const paid = current.day === start && current.claimed.includes(goal.key);
            visit.textContent = paid ? '✓ Claimed' : current.day === start ? 'View reward' : 'New challenges';
            visit.disabled = paid;
          }
          refresh();
          box.append(visit);
        } else if (tour?.replay) {
          const missed = !credit && !step.rule.met(raceSummary.trail.slice(1,-1));
          box.append(node('span', (missed ? 'Missed the detour. ' : '')+
            'Retry a slower route with its detour in '+goal.clickLimit+' clicks or fewer.'),
            button('Choose a route',()=>OddCounter.open(scope)));
        } else if (credit) {
          const next = WikiChallenges.next(record,goal);
          box.append(link('Next · '+next.label+' →',next.path));
        } else {
          const retry = splitRun && changes.length ? 'Replay for the other task. ' : 'Missed the twist. ';
          box.append(node('span', retry+(step.rule?.detail || step.detail || goal.detail)));
          if (!step.rule) box.append(button('Try again',()=>render(main,api)));
        }
        parent.append(box);
      }
    }
    let mystery;
    function claimPrize(cents, {raceSummary, bookIndex, raceDay = period}) {
      const daily = evidence.path === 'race';
      const rewardKey = daily ? 'race' + raceDay : token;
      let reason, replay = false, changes = [];
      const ok = save((a, s, credit) => {
        const wins = (a.wins ??= {});
        replay = !!wins[rewardKey];
        // A replay can satisfy a new brief, but cannot reissue the original prize.
        if (entry || daily || key === 'mystery' || course) {
          changes = OddExchange.onArchive?.(s.wallet,{...evidence,trail:raceSummary?.trail}) || [];
        }
        if (course || replay) return changes.length > 0;
        if (weeklyChallenge && exhibitValues(a.books?.[bookIndex], period % 3).size < 3) {
          reason = 'This exhibit changed. Check your current prints and try again.';
          return false;
        }
        if (key === 'mystery' && a.clue?.day === period) {
          cents = Math.min(cents, mysteryPrize(a.clue.level));
        }
        if (entry) {
          const serial = crypto.randomUUID().replaceAll('-', '').slice(0, 20) + 'zcase' + key;
          (a.issued ??= {})[serial] = day();
          credit(entry[1], 'Holographic', Math.floor(Math.random() * 1000000), false, serial);
        }
        if (daily) a.lastDailyRace = {day:raceDay, clicks:raceSummary.clicks};
        wins[rewardKey] = true;
        s.wallet.cents += cents;
      });
      const failed = !ok && (changes.length > 0 || (!course && !replay));
      return {ok, replay, changes, cents, failed, reason};
    }
    function win(cents = 500, raceSummary = null, bookIndex) {
      if (!entry && key !== 'tour' && period !== (weeklyChallenge ? week() : day())) {
        if (key === 'gallery') return render(main, api);
        board.replaceChildren(node('h2', 'The challenge has changed.'),
          node('p', 'The previous reward period ended during this round.'),
          button('Start the new challenge', () => render(main, api)), link('Back to the Archives', ''));
        return;
      }
      const {ok, replay, changes, cents:earned, failed, reason} = claimPrize(cents, {raceSummary, bookIndex});
      if (course && (E.fieldwork(course.scope).day !== course.start ||
          (!changes.length && WikiChallenges.next(E.state.wallet[course.scope],course.goal,path)?.path !== path))) {
        board.replaceChildren(node('h2','The tour has changed.'),button('View challenges',()=>OddCounter.open(course.scope)));
        return;
      }
      if (failed) { note(reason || 'Could not save. Try again.'); return false; }
      checkpoint?.clear();
      if (key === 'gallery') {
        render(main, api);
        api.toast(ok ? '$12 earned for your weekly exhibit.' : 'Already collected');
        return;
      }
      const fastStamp = course && E.state.wallet[course.scope].tourFast?.includes(path);
      const routeResult = !ok ? 'Destination reached' : fastStamp ? 'Fast stamp earned' : 'Route stamped';
      board.replaceChildren(
        node('small', course ? 'WIKI RACE TOUR' : entry ? 'CASE CLOSED' : key === 'race' ? 'DAILY RACE FINISHED' : 'CHALLENGE COMPLETE'),
        node('h2', course ? routeResult :
          ok && !replay ? money(earned) + ' earned' : changes.length ? 'Replay complete' : 'Already collected'),
      );
      if (replay && changes.length) board.append(node('small','Already collected'));
      results(changes,board,raceSummary);
      if (key === 'mystery') {
        const wallet = E.state.wallet;
        const shift=WikiChallenges.goals('monthly',wallet.monthly.day).find(g=>g.key==='nightShift');
        if (changes.includes('nightShift')) {
          board.append(button(shift.title+' · '+wallet.monthly.nightShift.length+'/'+shift.n,()=>OddCounter.open('monthly')));
        } else if (!wallet.daily.lostFound?.length && (wallet.monthly.nightShift?.length || 0)<shift.n) {
          board.append(link('Finish today’s shift in Lost & Found →','lost-found'));
        }
      }
      if (raceSummary) {
        board.append(node('p', raceSummary.clicks + (raceSummary.clicks === 1 ? ' click' : ' clicks') + ' · ' + raceSummary.time, 'race-result'),
          node('p', raceSummary.trail.join(' → '), 'race-result-path'));
        if (!course || !ok) board.append(button('Race again', () => render(main, api)));
        window.WikiDuel?.challenge(board, raceSummary);
      }
      if (entry)
        board.append(
          image(entry[1]),
          button(cards.get(entry[1]).title + ' · Archive plate ' + key, () =>
            OddBinder.inspect(entry[1], api, 'Holographic', {
              serial: E.state.collection[entry[1]]?.serials?.Holographic?.find((v) => v.endsWith('zcase' + key)),
            }),
          ),
        );
      if (key === 'mystery') {
        board.append(image(mystery.id), node('h3', mystery.title), node('p', mystery.fact));
        const source = node('a', 'Read on Wikipedia ↗');
        source.href = mystery.url;
        source.target = '_blank';
        source.rel = 'noopener noreferrer';
        board.append(source, button('Find this card', () => OddCatalogBrowser.showCardRoutes(mystery, api)));
      }
      if (weeklyChallenge) board.append(link('View exhibit', 'gallery/' + bookIndex));
      board.append(link('Back to the Archives', ''));
      board.scrollIntoView({block:'nearest'});
      note('');
    }
    function dailyReceipt(raceDay, raceSummary) {
      const receipt = node('div');
      function collect() {
        if (day() !== raceDay) {
          receipt.replaceChildren(progressLine('The daily race reset. This result is for the friend race only.'));
          return;
        }
        const {failed, replay, changes, cents} = claimPrize(racePrize(raceSummary.clicks), {raceDay, raceSummary});
        if (failed) {
          receipt.replaceChildren('Daily prize not saved. ', button('Retry reward', collect));
          return;
        }
        receipt.replaceChildren(progressLine('Daily complete ✓ · ' + (replay ? 'Already collected' : money(cents) + ' earned')));
        results(changes, receipt);
      }
      collect();
      return receipt;
    }
    if (key) window.WikiArchives?.decorate(page, key, {cases, done});
    if (!key) return window.WikiArchives.render(main, api, {cases, day: day(), week: week(), done, save, exhibitValues,
      drafts:Object.fromEntries(['race','mystery','foundry','lost-found',...cases.map((_,i)=>String(i+1))]
        .map(k=>[k,puzzleDraft(k,period)?.time])),
      mysteryPrize, raceRange: money(raceMinimum) + '–' + money(racePrize(1))});
    if (key === 'duel') return WikiDuel.open(board, (stage, pair, rival, finish, run) => {
      // The ticket can select today's course. Only the local reader can finish it.
      const today = day();
      const daily = rival && (!run?.data.started || Math.floor(run.data.started/86400000) === today) && WikiDuel.daily(today).every((title, i) => title === wikiTitle(pair[i]));
      if (daily) startJobs('race');
      race(stage, note, null, daily ? today : 0, {
        pair, rival,
        finish: summary => finish(summary, daily && dailyReceipt(today, summary))
      }, run, daily ? jobs[0]?.step : null);
    },note);
    if (key === 'lost-found') return WikiLostFound.draw(board,api,period,() => {
      let changes;
      const ok = save((_,s) => {
        changes = OddExchange.onArchive(s.wallet,evidence);
        return changes.length > 0;
      });
      return ok || changes?.length === 0;
    },checkpoint);
    if (key === 'tour' && !course) {
      board.append(node('h2','This leg is closed.'),node('p','Start the next route on your challenge board.'),
        button('View challenges',()=>OddCounter.open(path.split('/')[1])));
      return;
    }
    if (key === 'foundry') {
      const card=ODD_CARDS.find(c=>c.article==='Guitar');
      const receipt=E.state.story.foundryGuitar;
      const copy={subject:card.id,finish:'Full Art',preview:true,previewEdition:WikiSpecialPrints.edition('0'.repeat(20)+'zguitarcut')};
      const preview=OddBinder.cardFace(card.id,copy.finish,{interactive:false,previewEdition:copy.previewEdition});
      preview.classList.add('weekly-foundry-preview');
      const inspect = window.WikiInspectCard.trigger(preview,[copy],copy,'Foundry');
      board.append(node('small','One print per collection'),node('h2','The luthier’s locked cabinet'));
      if(receipt){
        const held=resolvePrint({id:card.id,finish:copy.finish,serial:receipt});
        board.append(node('p','You already claimed the Guitar Silhouette Full Art.'+(held?'':' This print is no longer in your collection.')));
        if(held)board.append(button('Inspect my Guitar Silhouette',()=>OddBinder.inspect(card.id,api,copy.finish,{serial:receipt})));
        else board.append(button('Find this card',()=>OddCatalogBrowser.showCardRoutes(
          {...card,editionKeys:[copy.previewEdition.key],editionLabel:copy.previewEdition.name},api)));
        board.append(inspect,link('Return to the Archives',''));
        return;
      }
      const source=node('a','Read the original Guitar article ↗');source.href=card.url;source.target='_blank';source.rel='noopener noreferrer';
      const answer=input('Six notes, from lowest to highest');answer.placeholder='Six notes · low to high';
      answer.value = textDraft(saved.answer);
      answer.oninput = () => checkpoint.write(answer.value ? {answer:answer.value} : null);
      const claim=button('Unlock the cabinet',async()=>{
        claim.disabled=true;
        try {
          if(!E.matchesFoundry(answer.value))return note('Check standard tuning. Start with the thickest string and enter six note letters.');
          const serial=await E.claimFoundry(answer.value);
          if(serial)checkpoint.clear();
          if(!board.isConnected)return;
          if(serial){api.toast('Guitar Silhouette filed in My cards');render(main,api);}
          else if(E.state.story.foundryGuitar)render(main,api);
          else note('The notes match, but the print could not be saved. Try again.');
        } catch {note('Could not save this print. Try again.');}
        finally {claim.disabled=false;}
      });
      board.append(node('p','Enter standard guitar tuning from lowest pitch to highest. Use one letter per string, with or without spaces. You can earn the Guitar Silhouette Full Art without owning a Guitar card.'),source,answer,claim,inspect);
      board.insertBefore(status,inspect);
      answer.addEventListener('keydown',e=>{if(e.key==='Enter')claim.click();});
      return;
    }
    if (key === 'press') return window.WikiPress.draw(board,api);
    if (key === 'museum') return window.WikiMuseum.draw(board,api);
    if (key === 'trails') return window.WikiTrails.library(board,api);
    if (key === 'gallery') return gallery(board, api, period, i => {
      if (win(1200, null, i) === false) status.scrollIntoView({block:'nearest'});
    }, draft);
    if (key === 'watch') return watch(board, api);
    if (done(token) && key !== 'weekly') board.append(node('small', jobs.length ? 'Base prize collected · replays count for challenges' : 'Already earned · replay for fun'));
    else if (entry) board.append(node('small', 'First solve · $5 + foil'));
    if (splitRun) board.append(node('p','Two different twists are active. You can play a separate round for each.'));
    for (const {scope,goal,step} of jobs) {
      if (step.rule) continue; // Races show a live rule inside the article reader.
      const strip = node('div',null,'job-strip');
      strip.append(node('small',scope+' · '+goal.title),node('span',step.detail ||
        (course ? 'Route '+(goal.steps.indexOf(step)+1)+' of '+goal.n : goal.steps.map(s=>s.label).join(' → '))),
        button('Challenges',()=>OddCounter.open(scope)));
      board.append(strip);
    }
    if (entry && checkpoint?.time && key !== '3' && key !== '6') {
      board.append(button('Start this case over', () => {
        if (!confirm('Clear the unfinished moves for this case? Earned rewards are safe.')) return;
        checkpoint.clear();
        render(main,api);
      },'ar-restart'));
    }
    const stage = node('div', null, 'stage case-' + key);
    board.append(stage);
    const p = (t) => stage.append(node('p', t));
    if (key === 'mystery') {
      const pool = ODD_CARDS.filter((c) => c.fact && c.desc && c.image && !c.source);
      const card = pool[(period * 17) % pool.length],
        guess = input('Article title');
      mystery = card;
      if (saved.id === card.id) guess.value = textDraft(saved.answer);
      const remember = () => checkpoint.write(guess.value || level ? {id:card.id,answer:guess.value} : null);
      guess.oninput = remember;
      const clue = node('p'), art = image(card.id);
      const prize = progressLine();
      art.alt = 'Blurred mystery card';
      let level = state().clue?.day === period ? state().clue.level : 0;
      const mask = (t) => t.split(new RegExp(card.title.replace(/[^a-z0-9 ]/gi, '.'), 'ig')).join('▨');
      const hints = [mask(card.fact), mask(card.desc), card.title[0] + ' · ' + card.title.length + ' characters'];
      const more = button('Reveal clue', () => {
        if (period !== day()) return render(main, api);
        if (!save(a => {
          const next = Math.min(2, Math.max(level, a.clue?.day === period ? a.clue.level : 0) + 1);
          a.clue = { day: period, level:next };
        })) return note('Could not save a new clue. Try again.');
        level = state().clue.level;
        remember();
        note('');
        show();
      });
      function show() {
        art.style.filter = 'blur(' + [22, 12, 5][level] + 'px)';
        clue.textContent = hints[level];
        prize.textContent = 'Clue ' + (level+1) + '/3' + (done(token) ? ' · Practice' : ' · Solve for ' + money(mysteryPrize(level)));
        more.textContent = level >= 2 ? 'All clues shown' : done(token) ? 'Reveal clue' : 'Reveal clue · prize drops to ' + money(mysteryPrize(level+1));
        more.disabled = level >= 2;
      }
      const check = () =>
        [card.title, card.article].some(name => name && normalize(name) === normalize(guess.value))
          ? win(mysteryPrize(level))
          : note('Try the full card or article title. Wrong guesses are free.');
      guess.onkeydown = (e) => {
        if (e.key === 'Enter') check();
      };
      p('Enter the full card name or Wikipedia title. Ignore case and accents. Guesses are free.');
      stage.append(art, prize, clue, guess, button('Identify', check), more);
      show();
      return;
    }
    if (key === 'weekly') {
      const mode = period % 3;
      const books = state().books || [];
      p(done(token) ? 'You claimed this week’s $12. A new theme starts Monday.' :
        'Show three different ' + prompts[mode] + ' in one exhibit to earn $12 once this week. Private exhibits count.');
      if (!done(token)) p(weeklyHint[mode]);
      const rows = books.map((book, i) => ({ book, i, values: exhibitValues(book, mode) }))
        .sort((a,b) => b.values.size - a.values.size);
      for (const {book, i, values} of rows) {
        const item = node('article', null, 'ar-entry');
        const info = node('div');
        info.append(link(book.name, 'gallery/' + i), node('span', (book.public ? 'Public' : 'Private') +
          ' · ' + Math.min(values.size,3) + '/3 ' + prompts[mode]), countedTraits(values, mode));
        item.append(info);
        if (!done(token)) item.append(values.size >= 3 ? button('Claim $12', () => win(1200, null, i)) :
          link(book.public ? 'View exhibit →' : 'Edit exhibit →', 'gallery/' + i));
        stage.append(item);
      }
      if (!rows.length) {
        p('An exhibit displays copies you already own. Cards stay in their binders.');
        stage.append(link('Create your first exhibit →', 'gallery'));
      }
      return;
    }
    if (key === 'race' || key === '3' || course) {
      const tour = course?.goal.fastRequired && WikiRacePass.status(E.state.wallet[course.scope],course.goal);
      const limit = tour && tour.fast.size < course.goal.fastRequired ? course.goal.clickLimit : 0;
      if (tour) {
        const strip = node('div',null,'job-strip');
        const task = tour.replay ? 'Retry with the detour in '+limit+' clicks or fewer.' :
          limit ? 'Finish 4 different routes in '+limit+' clicks or fewer. Retry slower routes after route 12.' :
          'All fast stamps earned. Finish the remaining detours at your own pace.';
        strip.append(node('small','Monthly · '+tour.label),
          node('span',task),
          button(tour.replay ? 'Change route' : 'Challenges',()=>OddCounter.open(course.scope)));
        stage.before(strip);
      }
      return race(stage,note,win,key === 'race' ? period : 0,null,checkpoint,jobs[0]?.step,limit,tour?.replay);
    }
    if (key === '1') {
      p(
        'Tap any two tiles to swap them. Put all nine in place, then lift the frame to find the hidden seal.',
      );
      const grid = node('div', null, 'mosaic');
      const tiles = Array.isArray(saved.tiles) && saved.tiles.length === 9 &&
        new Set(saved.tiles).size === 9 && saved.tiles.every(n=>indexIn(n,9))
        ? saved.tiles : [4, 2, 8, 6, 0, 1, 7, 3, 5];
      const progress = progressLine();
      let held = indexIn(saved.held,9) ? saved.held : null;
      function lift(angle) {
        const plate = node('div', '✧   波   ✧', 'plate');
        const light = input('Angle of light', 'range');
        light.value = angle;
        const degrees = node('output');
        const seal = button('Remove hidden seal', () => win());
        const signal = progressLine();
        function adjust() {
          evidence.light = Number(light.value);
          degrees.textContent = evidence.light+'°';
          const distance = Math.abs(71 - evidence.light);
          plate.style.opacity = String(Math.max(0.04, 1 - distance / 28));
          seal.disabled = distance > 3;
          signal.textContent = !seal.disabled ? 'Seal visible · Ready to remove' : distance < 28 ? 'Faint seal · Adjust the light' : 'No seal visible';
        }
        light.oninput = () => {
          adjust();
          checkpoint.write({tiles,swaps:evidence.swaps,angle:Number(light.value)});
        };
        adjust();
        stage.replaceChildren(
          node('p', 'Slide the light across the paper. Stop when the seal is visible, then remove it.'),
          plate, light, degrees, signal, seal,
        );
      }
      evidence.swaps = Number.isSafeInteger(saved.swaps) && saved.swaps >= 0 ? saved.swaps : 0;
      const tally = node('small',evidence.swaps+' swaps');
      function paint() {
        const placed = tiles.filter((x,i)=>x===i).length;
        if (placed === 9) {
          if (indexIn(saved.angle,101)) return lift(saved.angle);
          stage.replaceChildren(image('greatwave'), button('Lift the frame', () => {
            lift(0);
            checkpoint.write({tiles,swaps:evidence.swaps,angle:0});
          }));
          return;
        }
        progress.textContent = placed + '/9 in place' + (held === null ? '' : ' · Tile ' + (held+1) + ' selected');
        grid.replaceChildren();
        tiles.forEach((n, i) => {
          const tile = button('', () => {
            if (held === null) held = i;
            else {
              if (held !== i) tally.textContent = ++evidence.swaps + ' swaps';
              [tiles[held], tiles[i]] = [tiles[i], tiles[held]];
              held = null;
            }
            checkpoint.write({tiles,swaps:evidence.swaps,held});
            paint();
          });
          tile.style.backgroundPosition = (n % 3) * 50 + '% ' + Math.floor(n / 3) * 50 + '%';
          tile.setAttribute('aria-label', 'Tile ' + (i + 1));
          tile.setAttribute('aria-pressed', String(held === i));
          grid.append(tile);
        });
      }
      stage.append(progress, grid, tally);
      paint();
      return;
    }
    if (key === '2') {
      p(
        'Tune three stations with the slider or − and +. Count the bars or beeps at each. Enter one digit per station, lowest frequency first.',
      );
      const dial = input('Frequency', 'range'),
        screen = node('output'),
        answer = input('Three digits');
      dial.max = 100;
      dial.value = indexIn(saved.dial,101) ? saved.dial : 0;
      answer.value = textDraft(saved.answer).slice(0,3);
      answer.inputMode = 'numeric';
      answer.maxLength = 3;
      const signals = [17, 49, 83], pulses = [4, 1, 6];
      const found = new Set(Array.isArray(saved.found) ? saved.found.filter(i=>indexIn(i,3)) : []);
      const remember = () => checkpoint.write({radio:evidence.radio,dial:Number(dial.value),found:[...found],answer:answer.value});
      answer.oninput = remember;
      const log = progressLine();
      const replay = button('Replay', () => tune(true,true));
      const replays = node('small');
      evidence.radio = textDraft(saved.radio).slice(-3);
      let audio;
      function tune(sound, logReplay = false) {
        const n = Number(dial.value),
          i = signals.indexOf(n),
          count = pulses[i];
        const distance = Math.min(...signals.map((f) => Math.abs(f - n)));
        screen.textContent =
          (88 + n / 5).toFixed(1) +
          ' MHz  ' +
          (count ? '▮ '.repeat(count) : '·'.repeat(Math.max(1, 12 - distance)));
        if (count) found.add(i);
        if (logReplay && count) {
          evidence.radio = (evidence.radio+i).slice(-3);
        }
        if (evidence.radio) {
          replays.textContent = 'Replay · '+[...evidence.radio].map(j=>['low','middle','high'][j]).join(' → ');
        }
        note('');
        if (sound) remember();
        replay.disabled = !count;
        log.textContent = found.size + '/3 tuned · ' + signals.map((f,j) =>
          found.has(j) ? (88+f/5).toFixed(1)+' MHz' : '—').join(' / ');
        if (count && sound && window.AudioContext) {
          audio ??= new AudioContext();
          audio.resume();
          for (let k = 0; k < count; k++) {
            const o = audio.createOscillator(),
              g = audio.createGain();
            g.gain.value = 0.05;
            o.connect(g).connect(audio.destination);
            const t = audio.currentTime + k * 0.23;
            o.start(t);
            o.stop(t + 0.1);
          }
        }
      }
      dial.oninput = () => tune(true);
      tune(false);
      const step = (d) => {
        dial.value = Number(dial.value) + d;
        tune(true);
      };
      stage.append(
        screen,
        dial,
        log,
        button('−', () => step(-1)),
        replay,
        button('+', () => step(1)),
        replays,answer,
        button('Transmit', () =>
          found.size === signals.length && answer.value.trim() === pulses.join('')
            ? win()
            : note(found.size < signals.length ? 'Tune each station at least once before transmitting.' : 'Check the number of bars at each frequency, from low to high.'),
        ),
      );
      return;
    }
    if (key === '4') {
      p('The year is 1905. Select exactly three objects invented later, then develop the print. Tap again to deselect.');
      const scene = node('div', null, 'evidence');
      const objects = ['camera', 'cube', 'astrolabe', 'slinky', 'paperclip', 'lavalamp', 'origami', 'orrery'];
      const selected = new Set(Array.isArray(saved.selected) ? saved.selected.filter(x=>objects.includes(x)).slice(0,3) : []);
      evidence.picks = [...selected].join();
      const counter = progressLine(selected.size + '/3 selected');
      const develop = button('Develop corrected print', () =>
        selected.size === 3 && ['cube','slinky','lavalamp'].every(id => selected.has(id))
          ? win() : note('Look for twentieth-century toys and lighting. Tap a selection to change it.'));
      develop.disabled = selected.size !== 3;
      stage.append(scene,counter);
      for (const x of objects) {
        const b = button('', () => {
          if (selected.has(x)) selected.delete(x);
          else if (selected.size === 3) { counter.textContent = '3/3 selected · Deselect one to swap it.'; return; }
          else selected.add(x);
          evidence.picks = [...selected].join();
          b.setAttribute('aria-pressed',String(selected.has(x)));
          counter.textContent = selected.size + '/3 selected';
          develop.disabled = selected.size !== 3;
          note('');
          checkpoint.write(selected.size ? {selected:[...selected]} : null);
        });
        b.setAttribute('aria-pressed',String(selected.has(x)));
        b.dataset.id = x;
        b.append(image(x), cards.get(x).title);
        scene.append(b);
      }
      stage.append(develop);
      return;
    }
    if (key === '5') {
      const pane = node('div', null, 'desktop'),
        path = input('Local address');
      p('Restore the guestbook from Trash, then unzip it in My Files. Need the key? Read Inbox and use Navigator to find the cached site.');
      stage.addEventListener('click',()=>note(''),true);
      evidence.desktop = textDraft(saved.desktop);
      const visit = action => {
        evidence.desktop = [...(evidence.desktop?.split(',') || []),action].slice(-3).join();
      };
      const pass = input('Archive key');
      let restored = saved.restored === true;
      let view = saved.view;
      path.value = typeof saved.path === 'string' ? textDraft(saved.path) : 'http://members.invalid/77.htm';
      pass.value = textDraft(saved.pass);
      function remember() {
        checkpoint.write({desktop:evidence.desktop,view,restored,path:path.value,pass:pass.value});
      }
      path.oninput = pass.oninput = remember;
      function show(next) {
        view = next;
        if (view === 'Inbox') {
          pane.replaceChildren(node('p','From M. · Dial-up is down. Replace the web address with file:///cache/ and the guest number. Keep the .htm extension.'));
        } else if (view === 'Navigator') {
          pane.replaceChildren(node('p','Edit this address here, then tap Go.'),path,button('Go',()=>{
            if (path.value.trim().toLowerCase() !== 'file:///cache/77.htm') return note('File missing. Check the folder in Inbox and keep the original filename.');
            open('cached');
          }));
        } else if (view === 'cached') {
          pane.replaceChildren(node('p','Guest 77 · I hid my backup in the deleted files. The key is the name of this site.'),node('h2','Bubble Club'));
        } else if (view === 'Trash' && !restored) {
          pane.replaceChildren(button('Restore guestbook.zip', () => {
            visit('restore');
            restored = true;
            open('Trash');
          }));
        } else if (view === 'Trash') {
          pane.textContent = 'Restored. Open My Files to unzip the guestbook.';
        } else if (view === 'My Files' && restored) {
          pane.replaceChildren(node('p','Enter the site name as it appears on the cached page. Include spaces.'), pass,
            button('Unzip', () => pass.value.trim().toLowerCase() === 'bubble club' ? win() : note('Read the cached page title.')));
        } else if (view === 'My Files') {
          pane.textContent = 'Folder empty. Restore the guestbook from Trash first.';
        } else pane.textContent = 'Welcome back. Modem disconnected.';
      }
      function open(next) {
        if (next === 'Inbox') visit('inbox');
        if (next === 'cached') visit('cache');
        show(next);
        remember();
      }
      for (const name of ['Inbox','Navigator','Trash','My Files']) stage.append(button(name,()=>open(name)));
      stage.append(pane);
      show(view);
      return;
    }
    if (key === '6') return vault(stage, moves => {
      evidence.moves = moves;
      return win();
    },checkpoint);
    if (key === '7') {
      p(
        'Tap an object, then its owner’s drawer. The dates are birth years. Use the clues if needed, then seal all three drawers.',
      );
      const letters = [
        [
          'A receipt',
          'One parcel to the eldest. A note inside says “No strings, no keys. My hands never have to touch it.”',
        ],
        [
          'An observatory log',
          'I watched the planets turn through the winter. My younger sibling catalogued a spiral that was already ancient when the first humans appeared.',
        ],
        [
          'A torn photograph',
          'The astronomer is standing between an older sister and a younger sibling. The youngest is wearing a fossil pendant.',
        ],
      ];
      evidence.letters = textDraft(saved.letters).slice(-3);
      let letter = indexIn(saved.letter,letters.length) ? saved.letter : null;
      const clue = node('blockquote',letters[letter]?.[1]);
      letters.forEach(([label,text],i)=>stage.append(button(label, () => {
        evidence.letters = (evidence.letters+i).slice(-3);
        letter = i;
        clue.textContent = text;
        remember();
      })));
      stage.append(clue);
      const items = ['ammonite', 'astrolabe', 'theremin'],
        slots = ['Ada · 1841', 'Bo · 1869', 'Cy · 1908'];
      const held = slots.map((_,i)=>items.includes(saved.held?.[i]) ? saved.held[i] : null);
      const progress = progressLine();
      const seal = button('Seal the estate', () =>
        held.join() === 'theremin,astrolabe,ammonite'
          ? win() : note('Check who was born first. Select an object again to move it.'));
      let pick = items.includes(saved.pick) ? saved.pick : null;
      function remember() { checkpoint.write({letters:evidence.letters,letter,held,pick}); }
      function draw() {
        note('');
        const filled = held.filter(Boolean).length;
        progress.textContent = filled + '/3 placed · ' + (pick ? 'Choose a drawer for ' + cards.get(pick).title :
          filled === 3 ? 'Ready to seal' : 'Choose an object');
        seal.disabled = filled !== 3;
        rack.replaceChildren();
        items.forEach((x) => {
          const b = button(cards.get(x).title, () => {
            pick = x;
            draw();
            remember();
          });
          b.prepend(image(x));
          b.setAttribute('aria-pressed', String(pick === x));
          rack.append(b);
        });
        slots.forEach((s, i) =>
          rack.append(
            button(s + ' — ' + (held[i] ? cards.get(held[i]).title : 'empty'), () => {
              if (!pick) { progress.textContent = 'Select an object above the drawers first.'; return; }
              held.forEach((v, j) => {
                if (v === pick) held[j] = null;
              });
              held[i] = pick;
              pick = null;
              draw();
              remember();
            }),
          ),
        );
      }
      const rack = node('div', null, 'drawers');
      stage.append(progress,rack,seal);
      draw();
      return;
    }
    if (key === '8') {
      const target = anomaly();
      if (!target) {
        p('You need a card from your collection to find the hidden code. Open a regular pack, then return here.');
        return stage.append(button('Go to Pack Room', api.openPacks));
      }
      p('Fill in the missing vowels. Search your cards, open any copy of that title and expand Print history & population.');
      stage.append(progressLine(cards.get(target).title.replace(/[aeiou]/gi, '_')));
      p('Enter the red Anomaly code backwards. The target can change each day or when your collection changes.');
      const value = input('Corrected mint mark');
      let query = textDraft(saved.query);
      value.value = textDraft(saved.code);
      function remember() { checkpoint.write(query || value.value ? {query,code:value.value} : null); }
      value.oninput = remember;
      searchOwned(stage, api, query, text => { query = text; remember(); });
      stage.append(
        value,
        button('Reconcile', () =>
          period !== day() || anomaly() !== target ? render(main, api) : value.value.trim().toUpperCase() === mark(target) ? win() : note('Reverse just the characters after “Anomaly”. Leave out the word itself.'),
        ),
      );
      return;
    }
  }

  function vault(stage, win, checkpoint) {
    stage.append(
      node(
        'p',
        'Slide OUT to the right edge. Select a bar and use the arrows below. Only the remix has a move target.',
      ),
    );
    const grid = node('div', null, 'vault');
    const initial = [
      [0, 2, 2, 1],
      [2, 1, 1, 2],
      [3, 2, 1, 2],
      [4, 1, 1, 2],
      [1, 0, 2, 1],
      [2, 3, 1, 2],
      [3, 4, 2, 1],
      [3, 0, 2, 1],
    ];
    const {data:saved} = checkpoint;
    const bars = initial.map(bar=>bar.slice());
    let active = 0, steps = 0;
    // Only restore offsets along each bar’s legal axis. Never trust saved
    // dimensions, overlapping bars or an already exited card.
    function restore() {
      if (!Array.isArray(saved.offsets) || saved.offsets.length !== bars.length ||
          !indexIn(saved.active,bars.length) || !Number.isSafeInteger(saved.steps) || saved.steps < 0) return false;
      const occupied = new Set();
      for (const [i,bar] of bars.entries()) {
        if (!indexIn(saved.offsets[i],i ? 4 : 3)) return false;
        bar[bar[2] > 1 ? 0 : 1] = saved.offsets[i];
        const pos = bar[0] + 5*bar[1];
        occupied.add(pos);
        occupied.add(pos + (bar[2] > 1 ? 1 : 5));
      }
      if (occupied.size !== 2*bars.length) return false;
      active = saved.active;
      steps = saved.steps;
      return true;
    }
    function remember() {
      checkpoint.write({active,steps,offsets:bars.map(([x,y,w])=>w>1 ? x : y)});
    }
    function reset() {
      initial.forEach((bar,i)=>bars[i]=bar.slice());
      active = steps = 0;
      checkpoint.clear();
      if (!checkpoint.refreshCase?.()) draw();
    }
    function destination(dir) {
      const a = bars[active],
        h = a[2] > 1,
        x = a[0] + (h ? dir : 0),
        y = a[1] + (h ? 0 : dir);
      if (
        x < 0 ||
        y < 0 ||
        x + a[2] > 5 ||
        y + a[3] > 5 ||
        bars.some(([u, v, w, l], i) => i !== active && x < u + w && x + a[2] > u && y < v + l && y + a[3] > v)
      )
        return;
      return [x,y];
    }
    function move(dir) {
      const next = destination(dir);
      if (!next) return;
      [bars[active][0],bars[active][1]] = next;
      steps++;
      if (bars[0][0] === 3) win(steps);
      else { draw(); remember(); }
    }
    function draw() {
      grid.replaceChildren();
      bars.forEach(([x, y, w, h], i) => {
        const b = button(i ? String(i) : 'OUT →', () => {
          active = i;
          draw();
          remember();
        });
        b.style.gridArea = `${y + 1} / ${x + 1} / span ${h} / span ${w}`;
        b.setAttribute('aria-pressed', String(i === active));
        grid.append(b);
      });
      left.textContent = bars[active][2] > 1 ? '← Left' : '↑ Up';
      right.textContent = bars[active][2] > 1 ? 'Right →' : 'Down ↓';
      left.disabled = !destination(-1);
      right.disabled = !destination(1);
      count.textContent = (active ? 'Bar ' + active : 'Red card') +
        (left.disabled && right.disabled ? ' blocked · Move another bar' : ' selected') +
        ' · ' + steps + (steps === 1 ? ' move' : ' moves');
    }
    const left = button('', () => move(-1)),
      right = button('', () => move(1)),
      count = node('small');
    stage.append(grid, left, right, button('Reset', reset), count);
    if (restore()) draw();
    else if (checkpoint.time) reset();
    else draw();
  }
  // MediaWiki's parse API gives us the current article HTML and its real outgoing
  // links. Render a restricted copy, never execute markup from a remote page.
  const wikiOrigin = 'https://en.wikipedia.org';
  const wikiTitle = (title) => String(title || '').replaceAll('_', ' ').trim().normalize('NFC');
  const wikiUrl = (title) => wikiOrigin + '/wiki/' + encodeURIComponent(wikiTitle(title).replaceAll(' ', '_'));
  const wikiTags = new Set('div span p h1 h2 h3 h4 h5 h6 b strong i em small sup sub s del ins u abbr blockquote cite q code pre br hr ul ol li dl dt dd table caption colgroup col thead tbody tfoot tr th td figure figcaption img a details summary'.split(' '));
  const wikiSkip = new Set('script style link meta iframe object embed form input textarea button select template svg math audio video noscript'.split(' '));
  const wikiClasses = new Set('infobox infobox-above infobox-header infobox-image infobox-caption infobox-label infobox-data wikitable thumb thumbinner thumbimage thumbcaption tright tleft floatright floatleft hatnote gallery gallerybox gallerytext mw-heading reference references reflist navbox navbox-title navbox-group navbox-list mw-file-element toc'.split(' '));
  function articleContent(parse) {
    const source = document.createElement('template');
    source.innerHTML = typeof parse.text === 'string' ? parse.text : parse.text?.['*'] || '';
    if (!source.content.textContent.trim()) throw new Error('Article is empty');
    const allowed = new Map((parse.links || []).filter(l => l.ns === 0 && l.exists !== false && 'exists' in l)
      .map(l => [wikiTitle(l.title || l['*']), wikiTitle(l.title || l['*'])]));
    const current = wikiTitle(parse.title), content = node('div', null, 'race-article-content');
    const anchors = new Map();
    const safeUrl = (raw) => {
      try { return new URL(raw, wikiUrl(current)); } catch { return null; }
    };
    function copy(original, parent) {
      if (original.nodeType === Node.TEXT_NODE) {
        parent.append(document.createTextNode(original.nodeValue));
        return;
      }
      if (original.nodeType !== Node.ELEMENT_NODE) return;
      const tag = original.localName;
      if (wikiSkip.has(tag) || original.hidden || /(?:^|;)\s*display\s*:\s*none\b/i.test(original.getAttribute('style') || '') ||
          original.classList.contains('mw-editsection') || original.classList.contains('metadata') ||
          original.classList.contains('shortdescription')) return;
      if (!wikiTags.has(tag)) {
        for (const child of original.childNodes) copy(child, parent);
        return;
      }
      let el = document.createElement(tag);
      if (tag === 'a') {
        const raw = original.getAttribute('href') || '', url = raw ? safeUrl(raw) : null;
        let destination = '';
        if (url?.origin === wikiOrigin && url.pathname.startsWith('/wiki/') && !url.search) {
          try { destination = wikiTitle(decodeURIComponent(url.pathname.slice(6))); } catch {}
        }
        if (url?.hash && (raw.startsWith('#') || destination === current)) {
          el.href = url.hash;
          el.dataset.wikiSection = url.hash.slice(1);
        } else if (allowed.has(destination) && destination !== current) {
          el.href = wikiUrl(allowed.get(destination));
          el.dataset.wikiArticle = allowed.get(destination);
        } else el = document.createElement('span');
      }
      if (tag === 'img') {
        const raw = original.getAttribute('src'), url = raw ? safeUrl(raw) : null;
        if (!url || url.protocol !== 'https:' ||
            !['upload.wikimedia.org', 'thumb.wikimedia.org'].includes(url.hostname)) return;
        el.src = url.href;
        el.alt = original.getAttribute('alt') || '';
        el.loading = 'lazy';
        el.decoding = 'async';
        el.referrerPolicy = 'no-referrer';
        for (const attr of ['width', 'height']) {
          const value = Number(original.getAttribute(attr));
          if (value > 0 && value <= 4096) el.setAttribute(attr, String(value));
        }
      }
      const classes = [...original.classList].filter(c => wikiClasses.has(c));
      if (classes.length) el.className = classes.join(' ');
      if (original.id && !anchors.has(original.id)) anchors.set(original.id, el);
      for (const attr of ['colspan', 'rowspan', 'span', 'start']) {
        const value = Number(original.getAttribute(attr));
        if (value > 0 && value <= 1000) el.setAttribute(attr, String(value));
      }
      const title = original.getAttribute('title');
      if (title) el.title = title;
      parent.append(el);
      for (const child of original.childNodes) copy(child, el);
    }
    for (const child of source.content.childNodes) copy(child, content);
    return { content, anchors };
  }
  function race(stage, note, win, seed, duel, checkpoint, step, fastLimit, replay) {
    const [start, goal] = seed ? WikiDuel.daily(seed) : step?.pair || duel?.pair || ['Banana', 'Jet ski'];
    let target = goal, targetId = null, trail = [], anchors = new Map(), started = 0, finished = 0;
    let turn = 0, busy = false, controller, timer;
    const hud = node('div', null, 'race-hud'), heading = node('h2', start + ' → ' + goal);
    const count = node('strong', '0 clicks', 'race-clicks');
    const clock = node('span', '0:00', 'race-clock');
    const trailView = node('p', start, 'race-trail');
    const metrics = node('div', null, 'race-metrics');
    const frame = node('div', null, 'race-frame'), address = node('div', '', 'race-address');
    const panel = node('div', null, 'race-article');
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-label', 'Wikipedia article');
    panel.tabIndex = 0;
    const feedback = node('div', null, 'race-feedback');
    feedback.setAttribute('role', 'status');
    const restart = button('Restart race', reset);
    metrics.append(count, clock, restart);
    if (duel) {
      const n = duel.rival?.trail.length - 1;
      hud.append(node('small', duel.rival ? 'BEAT ' + n + (n === 1 ? ' CLICK' : ' CLICKS') : 'SET A CHALLENGE'));
    }
    hud.append(heading, metrics, trailView);
    const twist = node('div', null, 'race-twist');
    twist.setAttribute('role','status');
    if (step?.rule) hud.append(twist);
    frame.append(address, feedback, panel);
    stage.classList.add('wiki-race');
    const paidRace = seed && !done('race'+seed);
    let rules = 'Reach the target in any number of clicks. This case is separate from the daily race.';
    if (duel) rules = 'The shorter route wins. Equal clicks tie. ' + (paidRace
      ? 'Finish to earn the daily prize, win or lose.'
      : seed ? 'You already earned today’s prize.' : 'This route pays no cash or cards.');
    else if (step?.pair) rules = fastLimit ? 'The final click counts toward the fast stamp.' : 'Stamp each route to earn the tour reward.';
    else if (paidRace) rules = 'Your first finish pays ' + money(racePrize(1)) + ' in one click. Each extra click takes off ' + money(raceStep) + ', down to ' + money(raceMinimum) + '.';
    else if (seed) rules = 'Practice round. You already earned today’s race prize.';
    if (step?.rule) rules += ' Only the titles you land on between the start and finish count for the detour.';
    stage.append(hud, node('p', 'Follow blue links to the target. Only a change of article counts. Time doesn’t affect your score. ' + rules, 'race-rules'), frame);
    const potential = node('small');
    if (paidRace || fastLimit) hud.append(potential);
    const attribution = node('p', 'Wikipedia contributors · ', 'race-attribution');
    const sourceLink = node('a', 'Source article'); sourceLink.href = wikiUrl(start);
    sourceLink.target = '_blank'; sourceLink.rel = 'noopener noreferrer';
    const license = node('a', 'CC BY-SA 4.0'); license.href = 'https://creativecommons.org/licenses/by-sa/4.0/';
    license.target = '_blank'; license.rel = 'noopener noreferrer';
    attribution.append(sourceLink, ' · Text: ', license, ' · Image licenses on source article.');
    stage.append(attribution);
    const elapsed = () => started ? Math.max(0, Math.floor(((finished || Date.now()) - started) / 1000)) : 0;
    const timeText = () => Math.floor(elapsed()/60) + ':' + String(elapsed()%60).padStart(2, '0');
    function updateClock() { clock.textContent = timeText(); }
    function paint(reached = false) {
      if (step?.rule) {
        const met = step.rule.met(trail.slice(1,reached ? -1 : undefined));
        twist.dataset.met = String(met);
        twist.textContent = (met ? '✓ Detour complete · ' : 'Detour · ')+step.rule.detail;
      }
      const clicks = Math.max(0, trail.length - 1);
      count.textContent = clicks + (clicks === 1 ? ' click' : ' clicks');
      if (paidRace) potential.textContent = 'Finish on the next click for ' + money(racePrize(clicks+1));
      if (fastLimit && !reached) {
        const left = fastLimit - clicks;
        potential.textContent = left>0 ? 'Fast stamp · '+left+(left===1?' click left':' clicks left') :
          replay ? 'Restart to earn a fast stamp' : 'Finish for a regular stamp or restart to try for fast';
      }
      trailView.textContent = trail.length ? trail.join(' → ') : start;
      trailView.scrollLeft = trailView.scrollWidth;
      updateClock();
    }
    async function request(params, signal) {
      const url = wikiOrigin + '/w/api.php?' + new URLSearchParams({
        origin: '*', format: 'json', formatversion: '2', redirects: '1', ...params
      });
      const response = await fetch(url, {signal, credentials: 'omit'});
      if (response.status === 429) throw new Error('rate-limit');
      if (!response.ok) throw new Error('Wikipedia unavailable');
      const result = await response.json();
      if (result.error) throw new Error('Wikipedia article unavailable');
      return result;
    }
    let lastScroll = 0;
    function remember() {
      if (stage.isConnected && !finished && trail.length) {
        lastScroll = panel.scrollTop;
        checkpoint?.write({start,goal,trail,started,scroll:lastScroll});
      }
    }
    function complete() {
      finished ||= Date.now(); updateClock(); clearInterval(timer);
      const hops = trail.length - 1;
      const summary = { trail: [...trail], clicks: hops, time: timeText() };
      if (duel) {
        checkpoint?.clear();
        return duel.finish(summary);
      }
      // Preserve the old one-off Archive foil and the daily reward, with the
      // old six-hop reward floor rather than an artificial six-hop game over.
      const cents = seed ? racePrize(hops) : 500;
      if (paidRace) potential.textContent = 'Finish prize · ' + money(cents);
      if (win(cents, summary) === false) {
        feedback.replaceChildren(node('span', 'Target reached! Your reward has not been saved yet. '), button('Retry reward', complete));
      }
    }
    async function visit(title, initializing = false) {
      if (busy || finished || !stage.isConnected) return;
      const id = ++turn;
      busy = true; panel.setAttribute('aria-busy', 'true');
      const requestController = new AbortController();
      controller = requestController;
      const timeout = setTimeout(() => requestController.abort(), 18000);
      feedback.textContent = 'Opening ' + title + '…';
      try {
        if (initializing) {
          const { query } = await request({ action: 'query', titles: goal }, requestController.signal);
          if (id !== turn || !stage.isConnected) return;
          const page = query?.pages?.find(p => p.ns === 0 && !p.missing);
          if (!page) throw new Error('Target unavailable');
          target = wikiTitle(page.title); targetId = page.pageid;
          heading.textContent = start + ' → ' + target;
        }
        const { parse } = await request({ action: 'parse', prop: 'text|links', page: title }, requestController.signal);
        if (id !== turn || !stage.isConnected) return;
        if (!parse?.title) throw new Error('Article unavailable');
        if (parse.ns != null && parse.ns !== 0) throw new Error('Not an article');
        const canonical = wikiTitle(parse.title);
        const reached = (targetId != null && parse.pageid === targetId) || canonical === target;
        if (initializing && reached) {
          feedback.textContent = 'Both titles open the same article. Choose a different pair.';
          return;
        }
        const rendered = articleContent(parse);
        // Reopening a page (including a renamed article) costs no click.
        const resuming = initializing && trail.length > 0;
        if (resuming) trail[trail.length-1] = canonical;
        else if (canonical !== trail.at(-1)) trail.push(canonical);
        if (initializing) {
          started ||= Date.now();
          clearInterval(timer);
          timer = setInterval(() => { if (!stage.isConnected) clearInterval(timer); else updateClock(); }, 1000);
        }
        anchors = rendered.anchors;
        const articleTitle = node('h3', canonical, 'race-article-title');
        panel.replaceChildren(articleTitle, rendered.content);
        address.textContent = wikiUrl(canonical);
        sourceLink.href = wikiUrl(canonical);
        panel.scrollTop = resuming && Number.isFinite(checkpoint.data.scroll) ? checkpoint.data.scroll : 0;
        lastScroll = panel.scrollTop;
        feedback.replaceChildren();
        paint(reached);
        note('');
        if (reached) complete();
        else if (!initializing || (duel && !resuming)) remember();
      } catch (error) {
        if (id === turn && stage.isConnected) {
          const why = error.message === 'rate-limit' ? 'Wikipedia is busy. Wait a moment and retry.' : 'Could not open ' + title + '.';
          feedback.replaceChildren(node('span', why+' No click was counted. '),
            button('Retry article', () => visit(title, initializing)));
        }
      } finally {
        clearTimeout(timeout);
        if (id === turn) { busy = false; panel.removeAttribute('aria-busy'); }
      }
    }
    function reset() {
      checkpoint?.clear();
      ++turn; controller?.abort(); clearInterval(timer);
      if (checkpoint?.refreshCase?.()) return;
      busy = false; finished = 0; started = 0; trail = []; target = goal; targetId = null;
      anchors = new Map(); panel.replaceChildren(); panel.scrollTop = 0; address.textContent = wikiUrl(start); sourceLink.href = wikiUrl(start);
      paint(); visit(start, true);
    }
    panel.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (!link || !panel.contains(link)) return;
      event.preventDefault();
      if (busy || finished) return;
      if (link.dataset.wikiSection) {
        let section = link.dataset.wikiSection;
        try { section = decodeURIComponent(section); } catch {}
        anchors.get(section)?.scrollIntoView({block: 'start'});
      } else if (link.dataset.wikiArticle && link.dataset.wikiArticle === target) {
        // The start query resolved this target. The current page confirmed the
        // exact link exists. No need to fetch an article we never display.
        trail.push(target);
        paint(true);
        complete();
      } else if (link.dataset.wikiArticle) visit(link.dataset.wikiArticle);
    });
    panel.addEventListener('auxclick', event => { if (event.target.closest('a')) event.preventDefault(); });
    panel.addEventListener('scroll', () => { if (!busy && panel.scrollTop !== lastScroll) remember(); });
    const saved = checkpoint?.data;
    if (saved?.start === start && saved.goal === goal && Array.isArray(saved.trail) &&
        saved.trail.length && saved.trail.every(t=>typeof t === 'string' && t.length && t.length <= 255) &&
        Number.isSafeInteger(saved.started) && saved.started > 0 && saved.started <= Date.now()) {
      trail = saved.trail.slice();
      started = saved.started;
    }
    paint();
    visit(trail.at(-1) || start, true);
  }
  const owned = () =>
    Object.keys(E.state.collection).filter(
      (id) => cards.has(id) && E.owned(id) && !cards.get(id).campaignFinish && !cards.get(id).campaignCompanion,
    );
  const anomaly = () => {
    const ids = owned().sort();
    return ids[day() % ids.length];
  };
  const mark = (id) => (day() * 1237 + id.length * 371).toString(36).toUpperCase();
  function resolvePrint({ id, finish, serial }) {
    const holding = E.state.collection[id];
    const n = holding?.serials?.[finish]?.indexOf(serial) ?? -1;
    return n < 0 ? null : { id, finish, serial, grade: holding.prints[finish][n] };
  }
  const covers = ['Pine', 'Claret', 'Ochre'];
  const coverOf = (b) => covers.includes(b.cover) ? b.cover : 'Pine';
  // The exchange publishes all public books from the committed save together.
  // Check the exact order and serials, including removal of old exhibits.
  function verifiedExhibits(data) {
    const actual = data.profiles?.[data.profile]?.stats?.exhibits;
    const expected = (state().books || []).filter((b) => b.public);
    if (!Array.isArray(actual) || actual.length !== expected.length) return false;
    return expected.every((b, i) => {
      const shown = actual[i], prints = b.items.map(resolvePrint).filter(Boolean);
      return shown.name === b.name && shown.cover === b.cover &&
        shown.items?.length === prints.length && prints.every((c, j) =>
          shown.items[j].serial === c.serial && shown.items[j].id === c.id &&
          shown.items[j].finish === c.finish && shown.items[j].grade === c.grade);
    });
  }
  let verificationPending;
  // Public edits are private to this tab. Never put an unfinished edit into the
  // save that syncs to the market. Keep navigation working without web storage.
  const tabEdits = new Map();
  function storeEdit(key, edit) {
    const value = edit ? JSON.stringify(edit) : null;
    try {
      if (value) sessionStorage.setItem(key,value);
      else sessionStorage.removeItem(key);
      tabEdits.delete(key);
      return true;
    } catch {
      tabEdits.set(key,value);
      return false;
    }
  }
  function readEdit(key) {
    try {
      return JSON.parse(tabEdits.has(key) ? tabEdits.get(key) : sessionStorage.getItem(key));
    } catch { return null; }
  }
  function gallery(board, api, period, claim, draft) {
    const page = board.closest('.club');
    page.classList.add('ex-room');
    const profileLink = node('a', '← My profile');
    profileLink.href = '#friends/me';
    (page.querySelector('.ar-subnav') || page).append(profileLink);
    const path = location.hash.split('/')[2];
    const books = state().books || [];
    const index = Number(path), ownerKey = OddAccount.storageKey;
    const draftKey = ownerKey + '.exhibit-edit.' + index;
    const source = JSON.stringify(books[index]);
    let staleEdit = false;
    if (draft && draft.key !== draftKey) draft = null;
    if (!draft && Number.isInteger(index) && index >= 0 && index < 20) {
      const edit = readEdit(draftKey);
      if (edit) {
        // An index can point to a different exhibit after sync or deletion.
        const b = edit.book;
        if (books[index]?.public && edit.source === source && b?.public && typeof b.name === 'string' &&
            Array.isArray(b.items) && b.items.length <= 12 && b.items.every(c => c && cards.has(c.id) &&
              typeof c.finish === 'string' && typeof c.serial === 'string')) {
          draft = {key:draftKey,initial:JSON.stringify(books),source,book:b};
          if (typeof edit.pendingName === 'string') draft.pendingName = edit.pendingName;
        } else {
          staleEdit = true;
          storeEdit(draftKey,null);
        }
      }
    }
    const book = draft?.book || books[index];
    const editable = !book?.public || !!draft;
    const mode = period % 3, weekly = !done('weekly' + period);
    const values = exhibitValues(book, mode);
    const count = book ? values.size : Math.max(0,...books.map(b=>exhibitValues(b,mode).size));
    const goal = node('section',null,'ar-goal');
    goal.append(node('strong', weekly ? 'Three different ' + prompts[mode] : '$12 claimed this week ✓'),
      node('span', weekly ? (!book && books.length ? 'Best exhibit · ' : '') + Math.min(count,3) + '/3 · $12' : 'New theme Monday'));
    if (weekly) {
      if (book && count) goal.append(countedTraits(values, mode));
      if (count < 3) goal.append(node('span', weeklyHint[mode], 'ar-hint'));
      else if (draft) goal.append(node('span','Update the exhibit to claim your reward.', 'ar-hint'));
      else if (book) goal.append(button('Claim $12', () => claim(index)));
      else goal.append(link('Choose an exhibit to claim $12 →','weekly'));
    }
    const notice = node('div', null, 'ex-note');
    notice.setAttribute('role', 'status');
    board.append(notice,goal);
    function message(text) {
      notice.textContent = text;
      if (notice.getBoundingClientRect().top < 0) notice.scrollIntoView({block:'center'});
    }
    if (staleEdit) message('This exhibit changed. Your earlier edits were not applied to the latest version.');
    function face(copy) {
      return OddBinder.cardFace(copy.id, copy.finish,
        {interactive:false, compact:true, condition:copy.grade, serial:copy.serial});
    }
    // Indexes in old bookmarks are positional. Never apply an older screen's
    // edit to a different book after a sync, deletion or cross-tab write.
    const initial = draft?.initial ?? JSON.stringify(books);
    function commit(edit) {
      if (ownerKey !== OddAccount.storageKey) return false;
      const saved = E.campaignTransaction((s) => {
        const all = ((s.story.club ??= {}).books ??= []);
        if (JSON.stringify(all) !== initial) return false;
        return edit(all) !== false;
      }, true);
      if (!saved) {
        message('Could not save this change. Reopen your exhibits and check your latest save.');
        notice.append(link('All exhibits', 'gallery'));
      }
      return saved;
    }
    function editor(target) {
      const form = node('form', null, 'ex-form');
      const title = input('Exhibit name');
      title.maxLength = 42;
      title.required = true;
      title.placeholder = 'e.g. Rubik’s Cube';
      title.value = target?.name || '';
      if (target && draft) {
        title.value = draft.pendingName ?? title.value;
        title.oninput = () => { draft.pendingName = title.value; keepEdit(); };
      }
      const label = node('label', 'Exhibit name');
      label.append(title);
      const submit = button(target ? 'Save name' : 'Create exhibit');
      submit.type = 'submit';
      form.append(label, submit);
      form.onsubmit = (event) => {
        event.preventDefault();
        const name = title.value.trim();
        if (!name) { message('Give your exhibit a name.'); title.focus(); return; }
        if (target) {
          if (draft) delete draft.pendingName;
          change((b) => b.name = name);
        } else if (books.length < 20 && commit((all) => all.push({name, cover:'Pine', items:[]}))) {
          location.hash = 'story/gallery/' + (state().books.length - 1);
        }
      };
      return form;
    }
    // A failed unpublish must stay visible after navigation, even when the
    // player deletes a draft before the market can confirm removal.
    const key = OddAccount.storageKey + '.verify-exhibits';
    let needsCheck = verificationPending === key;
    try { needsCheck ||= localStorage.getItem(key) === '1'; } catch {}
    if (needsCheck) {
      message('Visibility unconfirmed. An older version may still be public.');
      notice.append(button('Retry sync', () => visibility(null,true)));
    }
    if (!book) {
      if (path) board.append(link('← All exhibits', 'gallery'));
      if (path && path !== 'new') message('That exhibit is no longer here.');
      board.append(node('p','Pick up to 12 prints for one exhibit. They stay in your binders. Exhibits start private and can earn the weekly reward without publishing.'));
      if (books.length < 20) board.append(editor());
      else board.append(node('p','All 20 exhibit spaces are in use.'));
      if (books.length) {
        const list = node('div', null, 'ex-library');
        books.forEach((b,i) => {
          const tile = node('div', null, 'ex-cover ' + coverOf(b));
          const sample = b.items.map(resolvePrint).find(c => c && cards.has(c.id));
          const title = link('', 'gallery/' + i);
          title.append(node('small',b.public ? 'Public' : 'Private'),node('strong',b.name),
            node('span',b.items.length + ' / 12 prints'));
          tile.append(title);
          if (sample) tile.append(face(sample));
          list.append(tile);
        });
        board.append(node('h2', 'Your exhibits · ' + books.length + ' / 20'), list);
      }
      return;
    }
    const printable = book.items.map(resolvePrint).filter(c => c && cards.has(c.id));
    const stale = book.items.length - printable.length;
    const header = node('div',null,'ex-toolbar');
    header.append(link('← All exhibits','gallery'));
    if (books.length < 20) header.append(link('New exhibit','gallery/new'));
    header.append(node('small',draft ? 'Editing public exhibit' : book.public ? 'Public exhibit' : 'Private exhibit'));
    const hero = node('div', null, 'ex-cover ex-hero ' + coverOf(book));
    const heading = node('h2', book.name);
    hero.append(node('small','Exhibit ' + String(index+1).padStart(2,'0') + '   /   ' + book.items.length + ' of 12 prints'), heading);
    const actions = node('div',null,'ex-actions');
    const info = node('p',draft
      ? 'Your current exhibit stays public. Edits stay in this tab until you update, cancel or close the tab.'
      : book.public ? 'Anyone can see this exhibit. Edit it here or unpublish to make it private.'
      : 'You can claim the weekly reward privately. Publishing shows your title and prints to everyone on your profile and in the market.');
    board.append(header,hero,actions,info);
    const shelf = node('div',null,'ex-pieces');
    const memoryNotice = 'Your current exhibit stays public. Update it before refreshing or closing this tab to keep your edits.';
    if (draft && tabEdits.has(draft.key)) info.textContent = memoryNotice;
    function keepEdit() {
      const {source,book,pendingName} = draft;
      if (!storeEdit(draft.key,{source,book,pendingName})) info.textContent = memoryNotice;
    }
    function repaint(focus, nextDraft) {
      const main = board.closest('main');
      if (!main) return;
      const scroll = getComputedStyle(main).overflowY === 'auto' ? main : document.scrollingElement;
      const top = scroll.scrollTop;
      render(main, api, nextDraft);
      scroll.scrollTop = top;
      if (focus) main.querySelector(focus)?.focus({preventScroll:true});
    }
    function change(edit, focus) {
      if (draft) {
        if (edit(book) !== false) { keepEdit(); repaint(focus, draft); }
        else message('This print is no longer available. Check your collection.');
      } else if (!book.public && commit(all => edit(all[index]))) repaint(focus);
    }
    async function visibility(publish, retry = false) {
      if (draft?.pendingName !== undefined && publish) {
        message('Save the new name or cancel the rename before updating.');
        hero.querySelector('input')?.focus();
        return;
      }
      if (!OddAccount.signedIn) { message('Sign in to change exhibit visibility.'); return; }
      if (board.inert) return;
      board.inert = true;
      message('Updating your profile…');
      let pending = retry;
      try {
        if (!retry) {
          if (publish) {
            const market = await WikiMarket.book();
            if (!board.isConnected) return;
            const id = market.profile;
            if (!id) { message('Sign in again to publish.'); return; }
            const owner = market.profiles?.[id];
            if (!WikiIdentity.named(owner)) {
              message('Choose a display name, then tap Publish on profile again.');
              WikiIdentity.edit({...owner,id,code:id.slice(0,8)}, () => api.toast('Name saved. Tap Publish on profile to share your exhibit.'));
              return;
            }
          }
          if (!commit(all => {
            const b = draft ? structuredClone(draft.book) : all[index];
            if (publish && (!b.items.length || b.items.some(c => !resolvePrint(c)))) return false;
            b.public = publish;
            all[index] = b;
          })) return;
          if (draft) storeEdit(draftKey,null);
          pending = true;
        }
        verificationPending = key;
        try { localStorage.setItem(key, '1'); } catch {}
        if (!await OddAccount.syncNow()) throw Error();
        const result = await OddAccount.trade('browse', {});
        if (!verifiedExhibits(result)) throw Error();
        verificationPending = undefined;
        try { localStorage.removeItem(key); } catch {}
        window.dispatchEvent(new Event('wiki:friends'));
        if (board.isConnected) {
          repaint(null, retry ? draft : undefined);
          api.toast(retry ? 'Public exhibits verified.' : draft ? 'Public exhibit updated.' : publish ? 'Published on your profile.' : 'Exhibit unpublished.');
        }
      } catch {
        if (!pending) { message('Could not check your profile. Reconnect and try again.'); return; }
        // A lost response may follow a successful update. A retry verifies
        // the current intent and never inverts the saved flag again.
        if (board.isConnected) repaint('.ex-note button', retry ? draft : undefined);
        api.toast('Could not verify your public exhibits. Retry sync in My exhibits.');
      } finally { board.inert = false; }
    }
    if (editable) {
      function renameForm(focus) {
        const form = editor(book);
        form.append(button('Cancel', () => {
          if (draft) { delete draft.pendingName; keepEdit(); }
          form.replaceWith(heading);
          rename.hidden = false;
        }));
        heading.replaceWith(form);
        rename.hidden = true;
        if (focus) form.querySelector('input').focus();
      }
      const rename = button('Rename', () => renameForm(true));
      const styles = node('div',null,'ex-actions');
      styles.setAttribute('role','group');
      styles.setAttribute('aria-label','Cover color');
      for (const color of covers) {
        const b = button(color, () => change(target => target.cover = color),'ex-swatch ' + color);
        b.setAttribute('aria-pressed',String(coverOf(book) === color));
        styles.append(b);
      }
      hero.append(rename, node('small','Cover color · Decoration only','ex-color-label'), styles);
      if (draft?.pendingName !== undefined) renameForm(false);
      const add = button('Add a card', () => {
        const copies = [];
        for (const [subject, holding] of Object.entries(E.state.collection)) {
          if (!cards.has(subject)) continue;
          for (const [finish,ids] of Object.entries(holding.serials || {})) {
            ids.forEach((serial,i) => copies.push({subject,finish,serial,grade:holding.prints[finish][i]}));
          }
        }
        const excluded = book.items.map(c => c.serial);
        if (!copies.some(c => !excluded.includes(c.serial))) {
          message('No other prints available. Open a pack to add more.');
          notice.append(button('Go to Pack Room',api.openPacks));
          return;
        }
        const qualify = weekly && values.size < 3;
        WikiFriends.pickForExhibit({copies,excluded,
          filter: qualify ? ({subject:id,finish,grade,serial}) => {
            const value = trait({id,finish,grade,serial}, mode);
            return !!value && !values.has(value);
          } : undefined,
          filterLabel: qualify ? 'Only show new ' + prompts[mode] : '',
          filterKey: key + '/' + index + '/' + period,
          onPick:({subject:id,finish,serial})=>{
          if (!board.isConnected) return;
          change(b=>{
            const print = resolvePrint({id,finish,serial});
            if (!print || b.items.length >= 12 || b.items.some(c=>c.serial===serial)) return false;
            b.items.push({id,finish,serial,grade:print.grade});
          },'.ex-add');
        }});
      },'ex-add');
      add.disabled = book.items.length >= 12;
      actions.append(add);
    }
    if (editable) {
      const publish = button(draft ? 'Update public exhibit' : 'Publish on profile', () => visibility(true),'ex-share');
      publish.disabled = !printable.length || stale > 0;
      actions.append(publish);
      if (draft) actions.append(button('Cancel edits', () => {
        storeEdit(draftKey,null);
        repaint('.ex-actions button');
      }));
    } else {
      actions.append(button('Edit exhibit', () => repaint('.ex-add', {initial,key:draftKey,source,book:structuredClone(book)})),
        button('Unpublish', () => visibility(false),'ex-share'));
    }
    if (editable && book.items.length >= 12) board.append(node('p','Exhibit full. Remove a print to make room.'));
    if (editable && !Object.keys(E.state.collection).length) board.append(button('Open a pack to add prints',api.openPacks));
    if (stale) board.append(node('p',editable ? 'Remove prints you no longer own before publishing.' : 'Prints you no longer own are omitted after a profile refresh.'));
    if (!book.items.length) shelf.append(node('p','Choose your first print with Add a card.','ex-empty'));
    book.items.forEach((c,i)=>{
      const item = node('div',null,'ex-piece');
      const exact = printable.find(x=>x.serial===c.serial);
      const title = cards.get(c.id)?.title || 'Unknown print';
      if (exact) {
        const view = button('',()=>WikiInspectCard.open(printable,exact,book.name,
          c => record(cards.get(c.id),c.finish,c.serial,c.grade)),'ex-view');
        view.append(face(exact),node('strong',title),node('span',OddBinder.editionLabel({
          card:cards.get(c.id),kind:c.finish,grade:exact.grade,serial:c.serial
        })),node('span','Float ' + (exact.grade/1e6).toFixed(6)));
        if (weekly && mode !== 1) view.append(node('span',label(trait(c,mode),mode),'ex-trait'));
        item.append(view);
      } else item.append(node('strong',title),node('p','No longer held'));
      if (editable) {
        const moves = node('div',null,'ex-moves');
        for (const n of [-1,1]) {
          const to = i+n;
          const b = button(n<0?'←':'→',()=>change(b=>{
            const [copy]=b.items.splice(i,1);
            b.items.splice(to,0,copy);
          },'.ex-piece:nth-child('+(to+1)+') .ex-view'));
          b.setAttribute('aria-label','Move '+title+(n<0?' earlier':' later'));
          b.disabled = to < 0 || to >= book.items.length;
          moves.append(b);
        }
        const remove = button('Remove',()=>change(b=>b.items.splice(i,1),'.ex-add'));
        remove.setAttribute('aria-label','Remove '+title+' from exhibit');
        moves.append(remove);
        item.append(moves);
      }
      shelf.append(item);
    });
    board.append(shelf);
    if (!book.public) {
      const danger = node('div',null,'ex-actions ex-delete');
      const remove = button('Delete exhibit',()=>{
        danger.replaceChildren(node('p','Delete “'+book.name+'”? You keep all of your cards.'),
          button('Confirm delete',()=>{
            if (commit(all=>all.splice(index,1))) location.hash='story/gallery';
          }),button('Cancel',()=>danger.replaceChildren(remove)));
      });
      danger.append(remove);
      board.append(danger);
    }
  }
  function profile(section, books) {
    for (const book of books || []) {
      const grid = node(
        'div',
        null,
        'exhibit ' + (['Pine', 'Claret', 'Ochre'].includes(book.cover) ? book.cover : 'Pine'),
      );
      const copies = (book.items || []).filter(c => cards.has(c.id));
      for (const c of copies) {
        const face = OddBinder.cardFace(c.id, c.finish, {
          compact: true,
          interactive: false,
          condition: c.grade,
          serial: c.serial,
        });
        grid.append(window.WikiInspectCard.trigger(face, copies, c, book.name));
      }
      section.append(node('h3', book.name), grid);
    }
  }
  const wishes = () => state().wishes || [];
  function wish(id, changed) {
    const b = button('', () => {
      if (
        save((a) => {
          const w = (a.wishes ??= []);
          if (w.includes(id)) w.splice(w.indexOf(id), 1);
          else w.push(id);
        })
      ) {
        update();
        changed?.();
      }
    });
    function update() {
      b.textContent = wishes().includes(id) ? '★ On wishlist' : '☆ Add to wishlist';
    }
    update();
    return b;
  }
  function watch(board, api) {
    const search = input('Search all subjects', 'search'),
      list = node('div', null, 'pick-list');
    board.append(node('p','Search a subject and tap the star to follow all its finishes. New listings from other collectors appear in your notification bell.'),search, list);
    let offers = [];
    const show = () => {
      const q = search.value.trim().toLowerCase();
      const ids = q
        ? [...cards.values()]
            .filter((c) => c.title.toLowerCase().includes(q))
            .slice(0, 40)
            .map((c) => c.id)
        : wishes();
      list.replaceChildren();
      if (!ids.length)
        list.textContent = q
          ? 'No matches.'
          : 'No subjects on your wishlist yet.';
      for (const id of ids) {
        const c = cards.get(id);
        if (!c) continue;
        const row = node('div'),
          live = offers.filter((l) => l.subject === id && !l.mine);
        row.append(button(c.title, () => E.owned(id) ? api.inspect(id) : OddCatalogBrowser.showCardRoutes(c, api)),
          wish(id, () => { if (!search.value.trim()) show(); }));
        if (live.length)
          row.append(button('From ' + money(Math.min(...live.map((l) => l.ask))), () => WikiMarket.open(null, c)));
        list.append(row);
      }
    };
    search.oninput = show;
    show();
    WikiMarket.book(true)
      .then((d) => {
        offers = d.listings;
        show();
      })
      .catch(() => {});
  }
  function alerts(data) {
    const wanted = new Set(wishes());
    return data.listings.filter((l) => !l.mine && wanted.has(l.subject));
  }

  function record(card, finish, serial, grade) {
    const box = node('details', null, 'club-record'),
      panel = node('div');
    box.append(node('summary', 'Print history & population'), panel, wish(card.id));
    if (card.id === anomaly())
      box.append(node('p', 'Anomaly · ' + mark(card.id).split('').reverse().join(''), 'red-stamp'));
    box.ontoggle = async () => {
      if (!box.open || !serial) return;
      panel.textContent = 'Checking registered copies…';
      const id = card.id,
        origin = E.origin(serial),
        issued = state().issued?.[serial];
      let book = {},
        registry;
      try {
        book = await WikiMarket.book(true);
      } catch {}
      if (book.registry) {
        try {
          const r = await fetch('/api/odd-market', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'population', input: { subject: id, finish, serial } }),
            signal: AbortSignal.timeout(8000),
          });
          if (r.ok) registry = await r.json();
        } catch {}
      }
      const edition = (value, n) =>
        value?.endsWith('zmisprint') ? 'Misprint' : WikiPrintTreatment(id, finish, n, value) || finish;
      const label = edition(serial, grade);
      const same = (c) => c.subject === id && c.finish === finish && edition(c.serial, c.grade) === label;
      const sales = (book.sales || []).filter(same),
        list = (book.listings || []).filter(same);
      const history = sales.filter((s) => s.serial === serial);
      const name = (id) =>
        book.profiles?.[id]?.name ||
        (id === book.profile ? 'You' : id ? 'Collector ' + id.slice(0, 6) : 'Unknown');
      const local = E.state.collection[id];
      const copies = new Map();
      for (const x of [...list, ...(book.showcase || []), ...(book.auctions || [])])
        if (same(x) && Number.isInteger(x.grade)) copies.set(x.serial, x.grade);
      local?.serials?.[finish]?.forEach((s, i) => {
        const n = local.prints[finish][i];
        if (edition(s, n) === label) copies.set(s, n);
      });
      const grades = registry?.grades
        ?.filter((x) => edition('0'.repeat(20) + x.suffix, x.grade) === label)
        .map((x) => x.grade) || [...copies.values()];
      if (!registry?.included && registry) grades.push(grade);
      const first = history.at(-1)?.seller || registry?.original;
      panel.replaceChildren(
        node('small', label + ' · ' + serial),
        node(
          'p',
          origin
            ? origin.date.toISOString().slice(0, 10) + ' UTC · ' + (origin.pack || 'Pack unknown')
            : Number.isSafeInteger(issued) && issued > 0 && issued < 100000
              ? new Date(issued * 86400000).toISOString().slice(0, 10) + ' UTC · The Archives'
              : 'Pull date and source unavailable',
        ),
        node('p', first ? 'First recorded owner · ' + name(first) : 'Original owner unknown'),
        node(
          'strong',
          (registry ? 'Copies incl. dealers · ' : 'Visible copies · ') +
            grades.length +
            '   /   Edition rank #' +
            (1 + grades.filter((n) => n < grade).length),
        ),
        node(
          'p',
          'Best float ' +
            (Math.min(...grades) / 1e6).toFixed(6) +
            ' · ' +
            (book.listings ? list.length + ' listed' : 'Market unavailable'),
        ),
        node(
          'small',
          registry
            ? 'This comparison includes game dealers. The Registry counts collector prints only.'
            : 'This binder and visible market records only.',
        ),
        node(
          'p',
          sales.length
            ? 'Last ' + money(sales[0].price) + ' · Record ' + money(Math.max(...sales.map((s) => s.price)))
            : 'No recorded sales available',
        ),
      );
      for (const h of history)
        panel.append(
          node(
            'p',
            (h.sold_at || '').slice(0, 10) +
              ' · ' +
              name(h.seller) +
              ' → ' +
              name(h.buyer) +
              ' · ' +
              money(h.price),
          ),
        );
    };
    return box;
  }
  return {
    record,
    profile,
    alerts,
    render,
    progress: () => ({ completed: cases.filter((_, i) => done('case' + (i + 1))).length }),
    handles: (h) => /^#story(?:\/(?:[1-8]|press|museum(?:\/[a-f0-9]{32})?|trails(?:\/[a-z]+)?|lost-found|race|tour\/(?:weekly|monthly)\/\d+\/\d+|duel(?:\/.*)?|mystery|weekly|foundry|watch|gallery(?:\/(?:new|\d+))?))?$/.test(h),
  };
})();
