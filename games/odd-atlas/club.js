window.AtlasClub = (() => {
  'use strict';
  const E = window.OddEngine,
    cards = new Map(ODD_CARDS.map((c) => [c.id, c]));
  const cases = [
    ['The Missing Painting', 'greatwave', 'Restoration studio'],
    ['The Numbers Station', 'theremin', 'Shortwave receiver'],
    ['The Rabbit Hole', 'labyrinth', 'Wikipedia expedition'],
    ['The Time Traveler', 'camera', 'Photographic evidence'],
    ['The Internet in 1998', 'bubblewrap', 'Recovered computer'],
    ['The Heist', 'cube', 'Sliding vault'],
    ['The Collector’s Estate', 'ammonite', 'Probate ledger'],
    ['The Impossible Card', 'jackalope', 'Binder anomaly'],
  ];
  const day = () => Math.floor(Date.now() / 86400000),
    week = () => Math.floor((day() + 3) / 7);
  const state = () => E.state.story.club || {};
  const save = (fn) => E.campaignTransaction((s, credit) => fn((s.story.club ??= {}), s, credit) !== false);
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
  function render(main, api) {
    const key = location.hash.split('/')[1] || '',
      id = Number(key) - 1,
      entry = cases[id];
    const page = node('section', null, 'club'),
      board = node('section', null, 'cabinet');
    main.replaceChildren(page);
    main.onclick = null;
    const title =
      entry?.[0] ||
      {
        race: 'Daily Wikipedia Race',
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
    const period = key === 'weekly' ? week() : day();
    const token = entry ? 'case' + key : key + period;
    function win(cents = 500, prize = null, score = '') {
      if (!entry && period !== (key === 'weekly' ? week() : day()))
        return note('The challenge has changed. Reopen it to play.');
      const ok = save((a, s, credit) => {
        const wins = (a.wins ??= {});
        if (wins[token]) return false;
        if (entry) {
          const serial = crypto.randomUUID().replaceAll('-', '').slice(0, 20) + 'zcase' + key;
          (a.issued ??= {})[serial] = day();
          credit(entry[1], 'Holographic', Math.floor(Math.random() * 1000000), false, serial);
        }
        if (prize) credit(prize.id, 'Holographic');
        wins[token] = true;
        s.wallet.cents += cents;
      });
      if (!ok && !done(token)) {
        note('Could not save. Try again.');
        if (score) board.replaceChildren(node('p',score), button('Retry reward', () => win(cents,prize,score)));
        return;
      }
      board.replaceChildren(
        node('small', entry ? 'CASE CLOSED' : 'CHALLENGE COMPLETE'),
        node('h2', ok ? money(cents) + ' earned' : 'Already collected'),
      );
      if (score) board.append(node('p',score),button('Race again',()=>render(main,api)));
      if (prize && ok) board.append(image(prize.id), button(prize.title + ' · Holographic', () =>
        OddBinder.inspect(prize.id,api,'Holographic')));
      if (entry)
        board.append(
          image(entry[1]),
          button(cards.get(entry[1]).title + ' · Archive plate ' + key, () =>
            OddBinder.inspect(entry[1], api, 'Holographic', {
              serial: E.state.collection[entry[1]]?.serials?.Holographic?.find((v) => v.endsWith('zcase' + key)),
            }),
          ),
        );
      board.append(link('Back to the Archives', ''));
      note('');
    }
    if (!key) {
      board.className = 'club-home';
      const tabs = node('nav');
      board.append(tabs);
      for (const [k, label] of [
        ['press', 'Daily newspaper'],
        ['museum', 'Personal museum'],
        ['trails', 'Rabbit Holes'],
        ['race', 'Daily Wiki Race · ' + dailyRace(day()).card.title + ' foil'],
        ['mystery', 'Mystery card'],
        ['weekly', 'Weekly exhibit'],
        ['gallery', 'My exhibits'],
        ['watch', 'Wishlist'],
      ]) {
        tabs.append(link(label + (done(k + (k === 'weekly' ? week() : day())) ? ' ✓' : ''), k));
      }
      if (E.state.story.goldTickets > 0)
        board.append(
          button('Redeem golden ticket · ' + E.state.story.goldTickets, () => {
            const n = 500 + Math.floor(Math.random() * 1501);
            if (
              save((a, s) => {
                if (!(s.story.goldTickets > 0)) return false;
                s.story.goldTickets--;
                s.wallet.cents += n;
              })
            ) {
              render(main, api);
              api.toast('Golden ticket · ' + money(n));
            }
          }),
        );
      const grid = node('div', null, 'cases');
      cases.forEach(([name, art, place], i) => {
        const tile = link('', i + 1);
        tile.append(
          image(art),
          node('small', done('case' + (i + 1)) ? 'SOLVED  ✓' : 'FILE 0' + (i + 1) + '  /  ' + place),
          node('strong', name),
        );
        grid.append(tile);
      });
      board.append(grid, link('Original campaign · Night Inventory', 'campaign'));
      return;
    }
    if (key === 'press') return window.WikiPress.draw(board,api);
    if (key === 'museum') return window.WikiMuseum.draw(board,api);
    if (key === 'trails') return window.WikiTrails.library(board,api);
    if (key === 'gallery') return gallery(board, note, api);
    if (key === 'watch') return watch(board, api);
    if (done(token)) board.append(node('small', 'Already earned · replay for fun'));
    if (entry) board.append(node('small', entry[2] + '   /   ' + money(500) + ' + exclusive foil'));
    const stage = node('div', null, 'stage case-' + key);
    board.append(stage);
    const p = (t) => stage.append(node('p', t));
    if (key === 'mystery') {
      const pool = ODD_CARDS.filter((c) => c.fact && c.desc && c.image && !c.source);
      const card = pool[(period * 17) % pool.length],
        guess = input('Article title');
      const clue = node('p'),
        art = image(card.id);
      let level = state().clue?.day === period ? state().clue.level : 0;
      const mask = (t) => t.split(new RegExp(card.title.replace(/[^a-z0-9 ]/gi, '.'), 'ig')).join('▨');
      const hints = [mask(card.fact), mask(card.desc), card.title[0] + ' · ' + card.title.length + ' characters'];
      const more = button('Reveal clue', () => {
        level++;
        save((a) => {
          a.clue = { day: period, level };
        });
        show();
      });
      function show() {
        art.style.filter = 'blur(' + [22, 12, 5][level] + 'px)';
        clue.textContent = hints[level] + ' · ' + money(600 - level * 200);
        more.disabled = level >= 2;
      }
      const check = () =>
        guess.value.trim().toLowerCase() === card.title.toLowerCase()
          ? win(600 - level * 200)
          : note('Try another subject.');
      guess.onkeydown = (e) => {
        if (e.key === 'Enter') check();
      };
      stage.append(art, clue, guess, button('Identify', check), more);
      show();
      return;
    }
    if (key === 'weekly') {
      const goals = ['three different rarities', 'three different finishes', 'three different topics'];
      const mode = period % 3;
      p('Curate a page with ' + goals[mode] + '. Earn $12.00 this week.');
      stage.append(link('Arrange my exhibits', 'gallery'));
      for (const book of state().books || []) {
        const values = book.items
          .map(
            (i) =>
              cards.get(i.id) && resolvePrint(i) && [cards.get(i.id).rarity, i.finish, cards.get(i.id).set][mode],
          )
          .filter(Boolean);
        const n = new Set(values).size;
        const submit = button(book.name + ' · ' + n + ' / 3', () => win(1200));
        submit.disabled = n < 3;
        stage.append(submit);
      }
      return;
    }
    if (key === 'race' || key === '3') return race(stage, win, key === 'race' ? period : 0, done(token));
    if (key === '1') {
      p(
        'The curator cut the wave into nine pieces. Tap two tiles to exchange them. Restore the print to open the wall.',
      );
      const grid = node('div', null, 'mosaic'),
        tiles = [4, 2, 8, 6, 0, 1, 7, 3, 5];
      let held = null;
      function paint() {
        grid.replaceChildren();
        tiles.forEach((n, i) => {
          const tile = button('', () => {
            if (held === null) held = i;
            else {
              [tiles[held], tiles[i]] = [tiles[i], tiles[held]];
              held = null;
            }
            if (tiles.every((x, j) => x === j)) {
              stage.replaceChildren(
                image('greatwave'),
                button('Lift the frame', () => {
                  const plate = node('div', null, 'plate');
                  const light = input('Angle of light', 'range');
                  light.value = 0;
                  const seal = button('Remove hidden seal', () => win());
                  seal.disabled = true;
                  light.oninput = () => {
                    const distance = Math.abs(71 - Number(light.value));
                    plate.style.opacity = String(Math.max(0.04, 1 - distance / 28));
                    seal.disabled = distance > 3;
                  };
                  plate.textContent = '✧   波   ✧';
                  stage.replaceChildren(
                    node('p', 'A faint watermark. Rake light across the paper until the seal is fully visible.'),
                    plate,
                    light,
                    seal,
                  );
                }),
              );
            } else paint();
          });
          tile.style.backgroundPosition = (n % 3) * 50 + '% ' + Math.floor(n / 3) * 50 + '%';
          tile.setAttribute('aria-label', 'Tile ' + (i + 1));
          tile.setAttribute('aria-pressed', String(held === i));
          grid.append(tile);
        });
      }
      stage.append(grid);
      paint();
      return;
    }
    if (key === '2') {
      p(
        'Find three carriers on the dial. Their pulses spell a combination from low frequency to high. Tap the signal to hear it again.',
      );
      const dial = input('Frequency', 'range'),
        screen = node('output'),
        answer = input('Three digits');
      dial.max = 100;
      dial.value = 0;
      let found = new Set(),
        audio;
      function tune(sound) {
        const n = Number(dial.value),
          signals = [17, 49, 83],
          i = signals.indexOf(n),
          count = [4, 1, 6][i];
        const distance = Math.min(...signals.map((f) => Math.abs(f - n)));
        screen.textContent =
          (88 + n / 5).toFixed(1) +
          ' MHz  ' +
          (count ? '▮ '.repeat(count) : '·'.repeat(Math.max(1, 12 - distance)));
        if (count) found.add(i);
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
        button('−', () => step(-1)),
        button('Replay', () => tune(true)),
        button('+', () => step(1)),
        answer,
        button('Transmit', () =>
          found.size === 3 && answer.value === '416'
            ? win()
            : note(found.size + ' of 3 carriers found. Check the pulses.'),
        ),
      );
      return;
    }
    if (key === '4') {
      p('The year is 1905. Remove the three objects a visitor left in the exhibit from the future.');
      const scene = node('div', null, 'evidence');
      stage.append(scene);
      for (const x of ['camera', 'cube', 'astrolabe', 'slinky', 'paperclip', 'lavalamp', 'origami', 'orrery']) {
        const b = button('', () =>
          b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')),
        );
        b.dataset.id = x;
        b.append(image(x), cards.get(x).title);
        scene.append(b);
      }
      stage.append(
        button('Develop corrected print', () => {
          const selected = [...scene.querySelectorAll('[aria-pressed=true]')];
          selected.length === 3 && selected.every((b) => ['cube', 'slinky', 'lavalamp'].includes(b.dataset.id))
            ? win()
            : note('The negative still has a time distortion. Look for twentieth-century toys and lighting.');
        }),
      );
      return;
    }
    if (key === '5') {
      const pane = node('div', null, 'desktop'),
        path = input('Local address');
      p('A vanished fan site survives on this hard drive. Recover its missing guestbook entry.');
      const open = () => {
        if (path.value.trim().toLowerCase() !== 'file:///cache/77.htm') return note('404 · File missing.');
        pane.replaceChildren(
          node('p', 'Guest 77 · I hid my backup in the deleted files. The key is the name of this site.'),
          node('h2', 'Bubble Club'),
        );
      };
      let restored = false;
      stage.append(
        button('Inbox', () =>
          pane.replaceChildren(
            node(
              'p',
              'From M. · Dial-up is down. Replace the web address with file:///cache/ and the guest number. Keep the .htm extension.',
            ),
          ),
        ),
        button('Navigator', () => {
          path.value = 'http://members.invalid/77.htm';
          pane.replaceChildren(path, button('Go', open));
        }),
        button('Trash', () =>
          pane.replaceChildren(
            button(restored ? 'Recovered' : 'Restore guestbook.zip', () => {
              restored = true;
              pane.textContent = 'Restored to My Files.';
            }),
          ),
        ),
        button('My Files', () => {
          if (!restored) {
            pane.textContent = 'Folder empty';
            return;
          }
          const pass = input('Archive key');
          pane.replaceChildren(
            pass,
            button('Unzip', () =>
              pass.value.trim().toLowerCase() === 'bubble club' ? win() : note('Read the cached page title.'),
            ),
          );
        }),
        pane,
      );
      pane.textContent = 'Welcome back. Modem disconnected.';
      return;
    }
    if (key === '6') return vault(stage, win);
    if (key === '7') {
      p(
        'The ledger was torn apart. Return the three objects to their owners. Tap an object, then a drawer. Open the three envelopes first. The auctioneer mixed up the labels.',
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
      const clue = node('blockquote');
      for (const [label, text] of letters) stage.append(button(label, () => (clue.textContent = text)));
      stage.append(clue);
      const items = ['ammonite', 'astrolabe', 'theremin'],
        slots = ['Ada · 1841', 'Bo · 1869', 'Cy · 1908'];
      const held = [null, null, null];
      let pick;
      function draw() {
        rack.replaceChildren();
        items.forEach((x) => {
          const b = button(cards.get(x).title, () => {
            pick = x;
            draw();
          });
          b.prepend(image(x));
          b.setAttribute('aria-pressed', String(pick === x));
          rack.append(b);
        });
        slots.forEach((s, i) =>
          rack.append(
            button(s + ' — ' + (held[i] ? cards.get(held[i]).title : 'empty'), () => {
              if (!pick) return;
              held.forEach((v, j) => {
                if (v === pick) held[j] = null;
              });
              held[i] = pick;
              pick = null;
              draw();
            }),
          ),
        );
      }
      const rack = node('div', null, 'drawers');
      stage.append(
        rack,
        button('Seal the estate', () =>
          held.join() === 'theremin,astrolabe,ammonite'
            ? win()
            : note('Match each object to the notes in the will.'),
        ),
      );
      draw();
      return;
    }
    if (key === '8') {
      p(
        'A phantom was logged against an impossible serial. Find the reversed mint mark in the certificate of a card you own, then return here. The subject changes daily.',
      );
      const target = anomaly();
      if (!target) return p('Open a pack first to create a record.');
      p(
        'The damaged index reads ' +
          cards.get(target).title.replace(/[aeiou]/gi, '_') +
          '. Find the red stamp under Print history & population.',
      );
      const value = input('Corrected mint mark');
      stage.append(
        link('Search my cards', 'gallery'),
        value,
        button('Reconcile', () =>
          value.value.trim().toUpperCase() === mark(target) ? win() : note('Read the red stamp backwards.'),
        ),
      );
      return;
    }
  }

  function vault(stage, win) {
    stage.append(
      node(
        'p',
        'Slide the red card through the right-hand slot. Select a bar and move it along its length. Clear the uprights first.',
      ),
    );
    const grid = node('div', null, 'vault');
    let bars, active, steps;
    function reset() {
      bars = [
        [0, 2, 2, 1],
        [2, 1, 1, 2],
        [3, 2, 1, 2],
        [4, 1, 1, 2],
        [1, 0, 2, 1],
        [2, 3, 1, 2],
        [3, 4, 2, 1],
        [3, 0, 2, 1],
      ];
      active = 0;
      steps = 0;
      draw();
    }
    function move(dir) {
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
      a[0] = x;
      a[1] = y;
      steps++;
      if (bars[0][0] === 3) win();
      else draw();
    }
    function draw() {
      grid.replaceChildren();
      bars.forEach(([x, y, w, h], i) => {
        const b = button(i ? String(i) : 'OUT →', () => {
          active = i;
          draw();
        });
        b.style.gridArea = `${y + 1} / ${x + 1} / span ${h} / span ${w}`;
        b.setAttribute('aria-pressed', String(i === active));
        grid.append(b);
      });
      left.textContent = bars[active][2] > 1 ? '← Left' : '↑ Up';
      right.textContent = bars[active][2] > 1 ? 'Right →' : 'Down ↓';
      count.textContent = steps + ' moves';
    }
    const left = button('', () => move(-1)),
      right = button('', () => move(1)),
      count = node('small');
    stage.append(grid, left, right, button('Reset', reset), count);
    reset();
  }
  // Coprime rotations give everyone the same 552 courses before repeating.
  function dailyRace(seed) {
    const starts = ['Ice hockey','Coffee','Moon','Jazz','Penguin','Chess','Bicycle','Banana',
      'Submarine','Pizza','Volcano','Lego','Silk Road','Piano','Chocolate','Skateboard',
      'Antarctica','Octopus','Baseball','Internet','Cleopatra','Cleveland','Dinosaur','Tea'];
    const prizes = 'axolotl origami pulsar amber curling camera dodo cube firefly hotair nautilus theremin opal slinky aurora moai paperclip wombat labyrinth astrolabe funicular voyager coelacanth'.split(' ');
    const card = cards.get(prizes[seed % prizes.length]);
    return { start: starts[seed % starts.length], target: card.article, card };
  }

  // Rebuild an inert Wikipedia fragment with only reader markup and local controls.
  function articleBody(html, title, follow) {
    const template = node('template');
    template.innerHTML = html;
    const body = node('article', null, 'wr-copy');
    const anchors = new Map();
    const base = 'https://en.wikipedia.org/wiki/' + encodeURIComponent(title.replaceAll(' ', '_'));
    const tags = new Set('p h2 h3 h4 h5 h6 b strong i em u sub sup small span div br hr ul ol li dl dt dd blockquote figure figcaption table caption thead tbody tfoot tr th td code pre abbr cite section'.split(' '));
    function jump(id) {
      const dest = anchors.get(id);
      if (dest) dest.scrollIntoView({block:'start'});
    }
    function copy(src, parent) {
      if (src.nodeType === 3) return parent.append(src.data);
      if (src.nodeType !== 1 || src.namespaceURI !== 'http://www.w3.org/1999/xhtml') return;
      const tag = src.localName;
      if (/^(script|style|link|noscript|iframe|form|object|template)$/.test(tag) ||
          src.matches('.mw-editsection,.noprint,.mw-empty-elt,.metadata,.navbox,.mw-hidden-catlinks,[hidden]')) return;
      let out;
      if (tag === 'img') {
        const url = src.getAttribute('src') || '';
        if (!/^(https:)?\/\/upload\.wikimedia\.org\//i.test(url) || Number(src.getAttribute('width') || 100) < 32) return;
        out = node('img');
        out.loading = 'lazy';
        out.alt = src.getAttribute('alt') || '';
        out.referrerPolicy = 'no-referrer';
        out.src = url.startsWith('//') ? 'https:' + url : url;
        if (src.width && src.height) {
          out.width = src.width;
          out.height = src.height;
        }
      } else if (tag === 'a' && !src.classList.contains('new')) {
        try {
          const url = new URL(src.getAttribute('href') || '', base);
          if (url.origin === 'https://en.wikipedia.org' && url.pathname.startsWith('/wiki/') && !url.search) {
            const next = decodeURIComponent(url.pathname.slice(6)).replaceAll('_',' ');
            const fragment = decodeURIComponent(url.hash.slice(1));
            if (next === title && fragment) out = button('', () => jump(fragment));
            else if (next && next !== title && !/^(?:file|image|media|category|talk|user|user talk|help|special|wikipedia|portal|template|module|draft|mediawiki|book|timedtext|wp|project|[a-z ]+ talk):/i.test(next)) {
              out = button('', () => follow(next, fragment));
              out.title = next;
            }
          }
        } catch { /* Preserve the visible label of malformed links. */ }
      }
      if (!out) out = node(tags.has(tag) ? tag : 'span');
      if (src.id) anchors.set(src.id, out);
      if (tag === 'td' || tag === 'th') {
        out.colSpan = src.colSpan;
        out.rowSpan = src.rowSpan;
      }
      if (tag === 'table' && src.classList.contains('infobox')) {
        out.className = 'wr-info';
        if (window.matchMedia('(max-width:720px)').matches) {
          const details = node('details');
          details.append(node('summary','Article facts and images'));
          parent.append(details);
          parent = details;
        }
      }
      parent.append(out);
      for (const child of src.childNodes) copy(child, out);
    }
    for (const child of template.content.childNodes) copy(child, body);
    return { body, jump };
  }

  async function wiki(params) {
    const url = 'https://en.wikipedia.org/w/api.php?origin=*&format=json&formatversion=2&redirects=1&' + params;
    const response = await fetch(url, {signal:AbortSignal.timeout(18000), credentials:'omit'});
    if (!response.ok) throw Error('Wikipedia unavailable');
    const data = await response.json();
    if (data.error) throw Error(data.error.code);
    return data;
  }

  function race(stage, win, seed, claimed) {
    const daily = seed ? dailyRace(seed) : {start:'Banana', target:'Jet ski', card:cards.get('labyrinth')};
    const from = input('Starting article'), to = input('Destination article');
    from.maxLength = to.maxLength = 180;
    from.value = 'Banana';
    to.value = 'Jet ski';
    const shared = location.hash.split('/').slice(2);
    if (seed && shared.length === 2) {
      try {
        [from.value,to.value] = shared.map(v => decodeURIComponent(v).slice(0,180));
      } catch { /* Keep the sample course. */ }
    }
    const intro = node('div', null, 'wr-intro');
    const info = node('div');
    const caption = seed ? 'DAILY  /  ' + new Date(seed * 86400000).toISOString().slice(0,10) + ' UTC' : 'FILE 03';
    info.append(node('small', caption), node('h2', daily.start + ' → ' + daily.target),
      node('p', 'Follow blue links through Wikipedia. No search, no link limit. The clock starts when your first article opens.'),
      node('strong', (claimed ? 'Collected ✓ ' : 'Win ') + daily.card.title + ' · Holographic'),
      node('p', seed ? 'Plus $5–$12.50 in game cash. Fewer clicks pay more. Resets at midnight UTC.' : 'Archive plate 3 · $5 in game cash'),
      button(claimed ? 'Race again' : 'Start race', () => play(daily.start,daily.target,true)));
    intro.append(info,image(daily.card.id));
    stage.append(intro);
    if (!seed) return;
    const practice = node('details', null, 'wr-custom');
    practice.open = shared.length === 2;
    const notice = node('p');
    notice.setAttribute('role','status');
    const clean = field => field.value.trim().replaceAll('_',' ').replaceAll('’',"'");
    const course = () => '#story/race/' + encodeURIComponent(clean(from)) + '/' + encodeURIComponent(clean(to));
    function custom(share) {
      const a = clean(from), b = clean(to);
      if (!a || !b || /[|#]/.test(a+b) || a === b) {
        notice.textContent = 'Enter two different article titles without # or |.';
        return;
      }
      notice.textContent = '';
      if (!share) return play(a,b,false);
      const url = location.href.split('#')[0] + course();
      navigator.clipboard?.writeText(url).then(() => notice.textContent = 'Course link copied.').catch(() => notice.textContent = url);
      if (!navigator.clipboard) notice.textContent = url;
    }
    practice.append(node('summary','Race friends · Choose any two articles'),
      node('p','Enter English Wikipedia titles and share the course. Start together and compare times. Practice runs have no prizes.'),
      from,to,button('Start practice',()=>custom(false)),button('Copy course link',()=>custom(true)),notice);
    stage.append(practice);

    function play(start, target, ranked) {
      const dialog = node('dialog', null, 'wr-reader');
      dialog.setAttribute('aria-label','Wikipedia race');
      const bar = node('div',null,'wr-bar'), clock = node('strong'), path = node('div',null,'wr-path');
      const reader = node('div',null,'wr-scroll'), message = node('div',null,'wr-message');
      reader.tabIndex = 0;
      message.setAttribute('role','status');
      const trail = [], history = [];
      let busy = false, goal, began, timer;
      const elapsed = () => {
        const t = Math.floor((performance.now()-began)/1000);
        return Math.floor(t/60) + ':' + String(t%60).padStart(2,'0');
      };
      function tick() { clock.textContent = elapsed() + ' · ' + (history.length-1) + ' clicks'; }
      const back = button('← Back', () => visit(trail.at(-2)?.title,'',true));
      const leave = () => { clearInterval(timer); dialog.close(); dialog.remove(); };
      dialog.oncancel = e => { e.preventDefault(); leave(); };
      bar.append(node('b','Finish → ' + target),clock,back,button('Exit',leave));
      dialog.append(bar,path,message,reader);
      stage.append(dialog);
      dialog.showModal();
      visit(start);

      async function visit(title, fragment='', rewind=false) {
        if (!title || busy || !dialog.isConnected) return;
        busy = true;
        back.disabled = true;
        message.textContent = 'Opening ' + title + '…';
        try {
          const [data, lookup] = await Promise.all([
            wiki('action=parse&prop=text&disableeditsection=1&page=' + encodeURIComponent(title)),
            goal || wiki('action=query&titles=' + encodeURIComponent(target)).then(r=>r.query.pages[0])
          ]);
          if (!dialog.isConnected) return;
          if (!lookup?.pageid || lookup.ns !== 0) throw Error('target');
          goal = lookup;
          const page = data.parse;
          if (!page?.pageid || !page.text || page.ns > 0) throw Error('page');
          if (!trail.length && page.pageid === goal.pageid) throw Error('same');
          const {body,jump} = articleBody(page.text,page.title,visit);
          const source = node('a','Wikipedia contributors · Original article ↗');
          source.href = 'https://en.wikipedia.org/?curid=' + page.pageid;
          const license = node('a','CC BY-SA 4.0 · Reformatted ↗');
          license.href = 'https://creativecommons.org/licenses/by-sa/4.0/';
          for (const a of [source,license]) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
          const foot = node('footer');
          foot.append(source,license);
          if (rewind) trail.pop();
          else {
            if (trail.length) trail.at(-1).scroll = reader.scrollTop;
            trail.push({title:page.title,scroll:0});
          }
          reader.replaceChildren(node('h1',page.title),body,foot);
          reader.focus({preventScroll:true});
          reader.scrollTop = trail.at(-1).scroll;
          if (fragment) jump(fragment);
          history.push(page.title);
          path.textContent = history.join(' → ');
          path.scrollLeft = path.scrollWidth;
          message.textContent = '';
          if (trail.length === 1 && !timer) {
            began = performance.now();
            timer = setInterval(() => dialog.isConnected ? tick() : clearInterval(timer), 500);
          }
          tick();
          if (page.pageid !== goal.pageid) return;
          const score = clock.textContent + ' · ' + path.textContent;
          leave();
          if (ranked) win(seed ? Math.max(500,1400-150*(history.length-1)) : 500, seed ? daily.card : null, score);
          else {
            notice.textContent = 'Finished! ' + score;
            notice.scrollIntoView({block:'nearest'});
          }
        } catch (err) {
          if (!dialog.isConnected) return;
          const why = err.message === 'target' ? 'Destination not found.' : err.message === 'same' ?
            'Both titles lead to the same article.' : 'Couldn’t open ' + title + '. Check the title or connection.';
          message.replaceChildren(node('span',why), button('Retry',()=>visit(title,fragment,rewind)));
        } finally {
          busy = false;
          back.disabled = trail.length < 2;
        }
      }
    }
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
    return n < 0 ? null : { id, finish, serial, condition: holding.prints[finish][n] };
  }
  function gallery(board, note, api) {
    const books = state().books || [],
      index = Number(location.hash.split('/')[2] || 0),
      book = books[index];
    const tabs = node('nav');
    board.append(tabs);
    books.forEach((b, i) => tabs.append(link(b.name, 'gallery/' + i)));
    const fresh = input('New exhibit name');
    fresh.maxLength = 42;
    board.append(
      fresh,
      button('Create exhibit', () => {
        const name = fresh.value.trim();
        if (!name || books.length >= 20) return note('Give the exhibit a name. Up to 20 pages can be saved.');
        if (
          save((a) => {
            (a.books ??= []).push({ name, cover: 'Pine', items: [] });
          })
        )
          location.hash = 'story/gallery/' + books.length;
      }),
    );
    const search = input('Find owned cards', 'search'),
      results = node('div', null, 'pick-list');
    function change(fn) {
      if (
        save((a) => {
          const b = a.books?.[index];
          if (!b) return false;
          fn(b);
        })
      ) {
        const top = window.scrollY;
        render(board.closest('main'), api);
        window.scrollTo(0, top);
      } else note('Could not save this page.');
    }
    if (book) {
      const cover = menu(['Pine', 'Claret', 'Ochre'], 'Cover color');
      cover.value = book.cover;
      cover.onchange = () => change((b) => (b.cover = cover.value));
      const publish = button(book.public ? 'Unpublish' : 'Publish on profile', () => {
        if (!OddAccount.signedIn) return note('Sign in to publish a page.');
        change((b) => (b.public = !b.public));
        // A browse updates profile stats from the most recent synced save.
        OddAccount.trade('browse', {})
          .then((data) =>
            api.toast(
              data.profiles?.[data.profile]?.stats?.exhibits
                ? 'Market profile refreshed.'
                : 'Create a seller profile or refresh when exhibit publishing is available.',
            ),
          )
          .catch(() => api.toast('Profile update pending. Refresh the market after syncing.'));
      });
      const shelf = node('div', null, 'exhibit ' + book.cover);
      board.append(
        node('h2', book.name + ' · ' + book.items.length + '/12'),
        cover,
        publish,
        node(
          'p',
          book.public
            ? 'Visible on your seller profile after sync and market refresh.'
            : 'Private · add subjects below, then move them into place.',
        ),
        shelf,
      );
      book.items.forEach((copy, i) => {
        const { id } = copy;
        if (!cards.has(id)) return;
        const item = node('div'),
          move = (n) =>
            change((b) => {
              const [v] = b.items.splice(i, 1);
              b.items.splice(i + n, 0, v);
            });
        item.append(
          resolvePrint(copy)
            ? thumb(resolvePrint(copy), api)
            : node('p', cards.get(id).title + ' · No longer held'),
        );
        if (i) item.append(button('←', () => move(-1)));
        if (i + 1 < book.items.length) item.append(button('→', () => move(1)));
        item.append(button('Remove', () => change((b) => b.items.splice(i, 1))));
        shelf.append(item);
      });
    }
    const ids = owned();
    board.append(node('h2', 'My cards'), search, results);
    function update() {
      const rows = ids.filter((id) =>
        cards.get(id).title.toLowerCase().includes(search.value.trim().toLowerCase()),
      );
      results.replaceChildren();
      let cursor = 0;
      function more() {
        next.remove();
        for (const id of rows.slice(cursor, cursor + 24)) {
          const row = node('div');
          row.append(button(cards.get(id).title, () => api.inspect(id)));
          if (book && book.items.length < 12) {
            const h = E.state.collection[id],
              copies = [];
            for (const [finish, ids] of Object.entries(h.serials || {}))
              ids.forEach((serial, i) => {
                if (!book.items.some((v) => v.serial === serial))
                  copies.push({ id, finish, serial, grade: h.prints[finish][i] });
              });
            if (copies.length) {
              const picker = menu(
                copies.map(
                  (c) =>
                    (WikiPrintTreatment(id, c.finish, c.grade, c.serial) || c.finish) +
                    ' · ' +
                    (c.grade / 1e6).toFixed(6),
                ),
                'Choose print of ' + cards.get(id).title,
              );
              row.append(
                picker,
                button('+ Add', () => change((b) => b.items.push(copies[picker.selectedIndex]))),
              );
            }
          }
          results.append(row);
        }
        cursor += 24;
        if (cursor < rows.length) results.append(next);
      }
      const next = button('More cards', more);
      more();
    }
    search.oninput = update;
    update();
  }
  function thumb({ id, finish, serial, condition }, api) {
    const b = button('', () => OddBinder.inspect(id, api, finish, { serial }), 'club-thumb');
    b.append(
      OddBinder.cardFace(id, finish, { compact: true, interactive: false, serial, condition }),
      node('strong', cards.get(id).title),
    );
    return b;
  }
  function profile(section, books) {
    for (const book of books || []) {
      const grid = node(
        'div',
        null,
        'exhibit ' + (['Pine', 'Claret', 'Ochre'].includes(book.cover) ? book.cover : 'Pine'),
      );
      for (const c of book.items || [])
        if (cards.has(c.id))
          grid.append(
            OddBinder.cardFace(c.id, c.finish, {
              compact: true,
              interactive: false,
              condition: c.grade,
              serial: c.serial,
            }),
          );
      section.append(node('h3', book.name), grid);
    }
  }
  const wishes = () => state().wishes || [];
  function wish(id) {
    const b = button('', () => {
      if (
        save((a) => {
          const w = (a.wishes ??= []);
          if (w.includes(id)) w.splice(w.indexOf(id), 1);
          else w.push(id);
        })
      )
        update();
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
    board.append(search, list);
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
          : 'Search for subjects to follow. New listings appear in your notification bell.';
      for (const id of ids) {
        const c = cards.get(id);
        if (!c) continue;
        const row = node('div'),
          live = offers.filter((l) => l.subject === id && !l.mine);
        row.append(E.owned(id) ? button(c.title, () => api.inspect(id)) : node('strong', c.title), wish(id));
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
      local.serials?.[finish]?.forEach((s, i) => {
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
          (registry ? 'Registered' : 'Visible') +
            ' copies · ' +
            grades.length +
            '   /   Float rank #' +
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
            ? 'Synced binders and active ledger entries only.'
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
    handles: (h) => /^#story(?:\/(?:[1-8]|press|museum(?:\/[a-f0-9]{32})?|trails|race(?:\/[^/]{1,1800}\/[^/]{1,1800})?|mystery|weekly|watch|gallery(?:\/\d+)?))?$/.test(h),
  };
})();
