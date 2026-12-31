// A casual race ticket travels in the URL fragment. It contains only article
// titles and elapsed times. Nobody needs a profile, a stake or a shared save.
window.WikiDuel = (() => {
  'use strict';
  const routes = [
    ['Luna moth', 'Charles Darwin'],
    ['Ice hockey', 'Pacific Ocean'],
    ["Rubik's Cube", 'Germany'],
    ['Moon', 'Leonardo da Vinci'],
    ['Coffee', 'Silk Road'],
    ['Jazz', 'Atlantic Ocean'],
    ['Penguin', 'Australia'],
    ['Origami', 'Printing press'],
    ['Chess', 'India'],
    ['Bee', 'Sunflower'],
    ['Bicycle', 'Paris'],
  ];
  const newYear = Date.UTC(2027,0,1)/86400000;
  const circuit = [
    ['Rubber duck', 'International Space Station'],
    ['Accordion', 'Iceland'],
    ['Avocado', 'Great Pyramid of Giza'],
    ['Typewriter', 'Marie Curie'],
    ['Jelly bean', 'Amazon rainforest'],
    ['Traffic light', 'Antarctic Circle'],
    ['Hedgehog', 'Tokyo'],
    ['Trampoline', 'Isaac Newton'],
    ['Velvet', 'Saturn'],
    ['Paper clip', 'Machu Picchu'],
    ['Capybara', 'Berlin Wall'],
    ['Toaster', 'Red Sea'],
    ['Bonsai', 'Cinema'],
    ['Yo-yo', 'Suez Canal'],
    ['Bagel', 'Arctic Ocean'],
    ['Chameleon', 'Eiffel Tower'],
    ['Lemon', 'Hubble Space Telescope'],
    ['Carousel', 'Galileo Galilei'],
    ['Saxophone', 'Great Barrier Reef'],
    ['Dragonfly', 'Mexico City'],
    ['Snow globe', 'Mediterranean Sea'],
    ...routes
  ];
  function daily(day = Math.floor(Date.now() / 86400000)) {
    if (day < newYear) return [...routes[day % routes.length]];
    // Keep daily links consistent for both players. Seven is coprime to 32,
    // so each start gets every destination before a pair repeats.
    const n=day-newYear, pass=Math.floor(n/circuit.length);
    return [circuit[n%circuit.length][0],circuit[(n+pass*7)%circuit.length][1]];
  }
  const edge = run => [run.trail[0], run.trail.at(-1)];
  const clicks = run => (run.trail.length - 1) + (run.trail.length === 2 ? ' click' : ' clicks');
  const prefix = '#story/duel/';
  const limit = 16384;
  const recentKey = () => (window.OddAccount?.storageKey || 'odd-atlas.guest') + '.lastDuel';

  function node(tag, text, cls) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }
  function button(text, action, cls) {
    const el = node('button', text, cls);
    el.type = 'button';
    el.onclick = action;
    return el;
  }
  function announce() {
    const el = node('p', '', 'wd-message');
    el.setAttribute('role', 'status');
    return el;
  }

  // Links are untrusted scorecards. Never feed their contents to a reward,
  // html, redirect or user identity. Derive the score from the route itself.
  const titleOK = t => typeof t === 'string' && t.length > 0 && t.length <= 255 &&
    t === t.trim() && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069<>#{}|\[\]]/.test(t);
  function readTicket(data) {
    if (!data || data.length > limit || !/^[A-Za-z0-9_-]+$/.test(data)) return null;
    try {
      const bytes = Uint8Array.from(atob(data.replaceAll('-', '+').replaceAll('_', '/')), s => s.charCodeAt(0));
      const rows = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes));
      if (!Array.isArray(rows) || rows.length < 1 || rows.length > 2) return null;
      const runs = [];
      for (const row of rows) {
        if (!Array.isArray(row) || row.length < 3 || typeof row[0] !== 'string' ||
            !/^\d{1,7}:[0-5]\d$/.test(row[0])) return null;
        const [time, ...trail] = row;
        if (!trail.every(titleOK) || trail.indexOf(trail.at(-1)) !== trail.length - 1 ||
            trail.some((t, i) => i > 0 && t === trail[i-1])) return null;
        if (runs.length && (trail[0] !== runs[0].trail[0] || trail.at(-1) !== runs[0].trail.at(-1))) return null;
        runs.push({time, trail});
      }
      return runs;
    } catch { return null; }
  }
  function ticket(runs) {
    const json = JSON.stringify(runs.map(run => [run.time, ...run.trail]));
    if (json.length > limit) return null;
    const bytes = new TextEncoder().encode(json);
    if (bytes.length * 4 > limit * 3) return null;
    const data = btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
    return readTicket(data) ? data : null;
  }
  function share(parent, runs, remember = false) {
    const both = runs.length === 2, data = ticket(runs);
    if (!data) {
      parent.append(node('p','This route does not fit in a share link. Try a shorter run.'));
      return;
    }
    if (remember) {
      try { localStorage.setItem(recentKey(), data); } catch { /* Sharing still works in private tabs. */ }
    }
    const url = location.origin + location.pathname + prefix + data;
    const title = both ? 'Wiki Race results' : 'Beat my route';
    const text = edge(runs[0]).join(' → ') + ' · ' + (both
      ? runs.map(clicks).join(' vs ') : 'Can you beat ' + clicks(runs[0]) + '?');
    const box = node('section', '', 'wd-share');
    const actions = node('div', '', 'wd-actions');
    const status = announce();
    const field = node('input');
    field.setAttribute('aria-label', both ? 'Results link' : 'Challenge link');
    field.readOnly = true;
    field.hidden = true;
    field.value = url;
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(url);
        status.textContent = both ? 'Results link copied.' : 'Challenge link copied.';
      } catch {
        field.hidden = false;
        field.focus();
        field.select();
        status.textContent = 'Copy the selected link to send it.';
      }
    };
    if (navigator.share) {
      actions.append(button(both ? 'Share result' : 'Challenge a friend', async () => {
        try { await navigator.share({title, text, url}); }
        catch (err) { if (err.name !== 'AbortError') await copy(); }
      }, 'wd-primary'));
    }
    actions.append(button(both ? 'Copy result link' : 'Copy challenge link', copy, navigator.share ? 'wd-quiet' : 'wd-primary'));
    box.append(node('small', both ? 'SEND THE RESULT BACK' : 'BEAT MY ROUTE'),
      node('p', both ? 'Send both paths and times back to your friend.' :
        'Send a friend your time and path. The game hides your path until they finish.'),
      actions, field, status);
    parent.append(box);
  }

  function compare(board, runs, replay, received, receipt) {
    const [first, second] = runs;
    const diff = second.trail.length - first.trail.length;
    const title = !diff ? 'A tie!' : (received
      ? (diff < 0 ? 'Chaser wins' : 'Challenger wins')
      : (diff < 0 ? 'You win!' : 'Your friend wins'));
    const wrap = node('section', '', 'wd-result');
    const head = node('h2', title);
    head.tabIndex = -1;
    wrap.append(node('small', 'PHOTO FINISH  /  ' + edge(first).join(' → ')), head);
    if (receipt) wrap.append(receipt);
    const spread = node('div', '', 'wd-spread');
    runs.forEach((run, i) => {
      const winner = diff && (i === 0 ? diff > 0 : diff < 0);
      const lane = node('article', '', 'wd-lane' + (winner ? ' wd-win' : ''));
      lane.append(node('small', (received ? ['Challenger','Chaser'] : ['Friend','You'])[i]),
        node('strong', clicks(run)), node('span', run.time));
      const path = node('ol');
      run.trail.forEach(t => path.append(node('li', t)));
      lane.append(path);
      spread.append(lane);
    });
    wrap.append(spread);
    board.replaceChildren(wrap);
    share(board, runs, !received);
    const actions = node('div', '', 'wd-actions');
    actions.append(button('Rematch', () => replay(received ? second : first), 'wd-quiet'),
      button('New route', () => { location.hash = '#story/duel'; }, 'wd-quiet'));
    board.append(actions);
    head.focus({preventScroll:true});
  }

  function join(board) {
    const details = node('details', '', 'wd-join');
    const field = node('input');
    field.type = 'url';
    field.placeholder = 'Paste a Wiki Race link';
    field.setAttribute('aria-label', field.placeholder);
    field.autocomplete = 'off';
    const status = announce();
    const go = button('Open race', () => {
      const value = field.value.trim();
      const start = value.indexOf(prefix);
      const data = start < 0 ? '' : value.slice(start + prefix.length);
      if (readTicket(data)) location.hash = prefix + data;
      else status.textContent = 'That link looks incomplete. Ask your friend to copy it again.';
    });
    field.onkeydown = event => { if (event.key === 'Enter') go.click(); };
    details.append(node('summary', 'Have a challenge link?'), field, go, status);
    board.append(details);
  }

  function builder(board, start) {
    const sheet = node('div', '', 'wd-builder');
    const intro = node('header');
    intro.append(node('small', 'PICK    →    RACE    →    SHARE'),
      node('p', 'Choose two articles and race between them. Share your link after finishing. The player with fewer clicks wins. Equal clicks tie, regardless of time. No cash or cards are at stake.'));
    sheet.append(intro);
    const catalog = new Map();
    const key = s => s.trim().toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replaceAll('’', "'");
    for (const card of ODD_CARDS) {
      if (!titleOK(card.article)) continue;
      const id = key(card.article);
      if (!catalog.has(id) || OddEngine.owned(card.id)) catalog.set(id, card);
    }
    const all = [...catalog.values()];
    const search = all.map(c => ({card:c, title:key(c.title), article:key(c.article), owned:OddEngine.owned(c.id)}));
    const owned = search.filter(row => row.owned).map(row => row.card);
    const choices = owned.length >= 2 ? owned : all;
    const submit = button('Start my run', () => start(fields.map(f => f.card.article)), 'wd-primary');
    const form = node('div', '', 'wd-pair');
    const fields = ['Start at', 'Find'].map((label, index) => {
      const wrap = node('div', '', 'wd-field');
      const input = node('input');
      const list = node('div', '', 'wd-options');
      const prompt = node('label', label);
      input.type = 'search';
      input.id = 'wd-search-' + index;
      input.autocomplete = 'off';
      input.placeholder = 'Search cards';
      prompt.htmlFor = input.id;
      const field = {
        select(card) {
          field.card = card;
          input.value = card.article;
          list.replaceChildren();
        }
      };
      input.onfocus = () => input.select();
      input.oninput = () => {
        const q = key(input.value);
        list.replaceChildren();
        field.card = catalog.get(q);
        const buckets = [[], [], [], [], []];
        for (const {card, title, article, owned} of search) {
          if (!article.includes(q) && !title.includes(q)) continue;
          const group = card === field.card ? 0 : (article.startsWith(q) ? 1 : 3) + (owned ? 0 : 1);
          if (buckets[group].length < 5) buckets[group].push(card);
        }
        const matches = buckets.flat().slice(0,5);
        for (const c of matches) {
          const choose = button(c.article, () => { field.select(c); update(); });
          if (OddEngine.owned(c.id)) choose.append(node('small', 'Owned'));
          list.append(choose);
        }
        if (!matches.length) list.append(node('p','No matching card. Try a different subject.'));
        update();
      };
      input.onkeydown = event => {
        if (event.key === 'Enter') list.querySelector('button')?.click();
        if (event.key === 'Escape') list.replaceChildren();
      };
      wrap.append(prompt, input, list);
      form.append(wrap);
      return field;
    });
    const message = announce();
    function update() {
      const ready = fields.every(f => f.card), same = fields[0].card === fields[1].card;
      submit.disabled = !ready || same;
      message.textContent = ready && same ? 'Pick two different articles.' : '';
    }
    function shuffle() {
      const first = Math.floor(Math.random() * choices.length);
      const other = (first + 1 + Math.floor(Math.random() * (choices.length - 1))) % choices.length;
      fields[0].select(choices[first]);
      fields[1].select(choices[other]);
      update();
    }
    const actions = node('div', '', 'wd-actions');
    actions.append(submit, button(owned.length >= 2 ? 'Shuffle my cards' : 'Shuffle cards', shuffle, 'wd-quiet'));
    sheet.append(form, message, actions);
    const starter = [catalog.get('plywood'), catalog.get('moon')];
    if (owned.length >= 2 || !starter.every(Boolean)) shuffle();
    else {
      fields.forEach((field,i) => field.select(starter[i]));
      update();
    }
    board.append(sheet);
    join(board);
    let recent;
    try { recent = readTicket(localStorage.getItem(recentKey())); } catch { /* storage blocked */ }
    if (recent) {
      const history = node('details', '', 'wd-join');
      history.append(node('summary', 'Last race here · ' + edge(recent[0]).join(' → ')));
      share(history, recent);
      board.append(history);
    }
  }

  function unfinished() {
    const races = [];
    const custom = WikiArchives.checkpoint('duel','#story/duel');
    const {start,goal} = custom.data;
    if (custom.time && titleOK(start) && titleOK(goal) && start !== goal) {
      races.push({path:'duel',title:'Your race',detail:start+' → '+goal,time:custom.time});
    }
    const invite = WikiArchives.checkpoint('invite');
    if (invite.time && typeof invite.scope === 'string' && invite.scope.startsWith(prefix)) {
      const runs = readTicket(invite.scope.slice(prefix.length));
      if (runs && invite.data.trail) races.push({path:invite.scope.slice('#story/'.length),
        title:'Friend race',detail:edge(runs.at(-1)).join(' → '),time:invite.time});
    }
    return races;
  }

  function open(board, play, warn) {
    const custom = location.hash === '#story/duel';
    const checkpoint = window.WikiArchives?.checkpoint(custom ? 'duel' : 'invite',location.hash,warn);
    const saved = checkpoint?.data;
    const build = () => {
      board.replaceChildren();
      builder(board, run);
    };
    function run(pair, rival) {
      const stage = node('div', '', 'stage case-duel');
      board.replaceChildren(stage);
      play(stage, pair, rival, (summary, receipt) => {
        if (rival) {
          // Wikipedia can rename an endpoint after the first player finishes.
          // Use the same canonical endpoints for the two copies of the scorecard.
          const trail = [...rival.trail];
          trail[0] = summary.trail[0];
          trail[trail.length - 1] = summary.trail.at(-1);
          compare(board, [{...rival, trail}, summary], replay, false, receipt);
        } else {
          board.replaceChildren(node('small','ROUTE COMPLETE'), node('h2', clicks(summary) + ' · ' + summary.time),
            node('p', summary.trail.join(' → '), 'race-result-path'));
          share(board, [summary], true);
          board.append(button('Try again', () => run(pair), 'wd-quiet'),
            button('New route', build, 'wd-quiet'));
        }
        board.scrollIntoView({block:'start'});
      },checkpoint);
      if (!rival) stage.append(button('Change cards', () => {
        checkpoint?.clear();
        build();
      }, 'wd-quiet'));
    }
    const replay = opponent => run(edge(opponent), opponent);
    if (custom) {
      if (titleOK(saved?.start) && titleOK(saved.goal) && saved.start !== saved.goal) return run([saved.start,saved.goal]);
      return build();
    }
    const runs = readTicket(location.hash.slice(prefix.length));
    if (runs && saved?.trail) return replay(runs.at(-1));
    if (runs?.length === 2) return compare(board, runs, replay, true);
    if (!runs) {
      const back = node('a', 'Make a new challenge');
      back.href = '#story/duel';
      board.append(node('h2','Incomplete race link'), node('p','Ask your friend for the full link.'), back);
      return;
    }
    const [rival] = runs;
    const invite = node('section', '', 'wd-invite');
    invite.append(node('small','A FRIEND CHALLENGES YOU'), node('h2',edge(rival).join(' → ')),
      node('strong',clicks(rival) + ' · ' + rival.time),
      node('p','Take fewer clicks to win. Equal clicks tie, even if you finish faster. Both paths appear at the finish. Guests can play too.'),
      button('Race my friend', () => replay(rival), 'wd-primary'));
    board.append(invite);
  }
  return {daily, open, unfinished, challenge: (board, run) => share(board, [run], true)};
})();
