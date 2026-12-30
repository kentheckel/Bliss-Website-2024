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
    if (key === 'race' || key === '3') page.classList.add('club-race');
    main.onclick = null;
    const title =
      entry?.[0] ||
      {
        foundry: 'The Lost Guitar',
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
    function win(cents = 500, raceSummary = null) {
      if (!entry && period !== (key === 'weekly' ? week() : day()))
        { note('The challenge has changed. Reopen it to play.'); return false; }
      const ok = save((a, s, credit) => {
        const wins = (a.wins ??= {});
        if (wins[token]) return false;
        if (entry) {
          const serial = crypto.randomUUID().replaceAll('-', '').slice(0, 20) + 'zcase' + key;
          (a.issued ??= {})[serial] = day();
          credit(entry[1], 'Holographic', Math.floor(Math.random() * 1000000), false, serial);
        }
        if(key==='race' && raceSummary)a.lastDailyRace={day:period,clicks:raceSummary.clicks};
        wins[token] = true;
        s.wallet.cents += cents;
      });
      if (!ok && !done(token)) { note('Could not save. Try again.'); return false; }
      board.replaceChildren(
        node('small', entry ? 'CASE CLOSED' : 'CHALLENGE COMPLETE'),
        node('h2', ok ? money(cents) + ' earned' : 'Already collected'),
      );
      if (raceSummary) {
        board.append(node('p', raceSummary.clicks + (raceSummary.clicks === 1 ? ' click' : ' clicks') + ' · ' + raceSummary.time, 'race-result'),
          node('p', raceSummary.trail.join(' → '), 'race-result-path'),
          button('Race again', () => render(main, api)));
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
        ['foundry', 'The Lost Guitar'],
        ['race', 'Wikipedia Race'],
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
    if (key === 'foundry') {
      const card=ODD_CARDS.find(c=>c.article==='Guitar');
      const receipt=E.state.story.foundryGuitar;
      const copy={subject:card.id,finish:'Full Art',preview:true,previewEdition:WikiSpecialPrints.edition('0'.repeat(20)+'zguitarcut')};
      const preview=OddBinder.cardFace(card.id,copy.finish,{interactive:false,previewEdition:copy.previewEdition});
      preview.classList.add('weekly-foundry-preview');
      board.append(node('small','FOUNDRY / ONE PER COLLECTION'),node('h2','The luthier’s locked cabinet'),
        window.WikiInspectCard.trigger(preview,[copy],copy,'Foundry'));
      if(receipt){
        board.append(node('p','You already claimed this silhouette. Replay is not a second mint.'),link('Return to the Archives',''));
        return;
      }
      const source=node('a','Read the original Guitar article ↗');source.href=card.url;source.target='_blank';source.rel='noopener noreferrer';
      const answer=input('Six notes, from lowest to highest');answer.placeholder='Six notes · low to high';
      const claim=button('Unlock the cabinet',async()=>{
        claim.disabled=true;
        try {
          const serial=await E.claimFoundry(answer.value);
          if(serial){api.toast('Guitar Silhouette filed in My cards');render(main,api);}
          else note('The lock did not open. Check the standard tuning, from the lowest string to the highest.');
        } catch {note('Could not save this print. Try again.');}
        finally {claim.disabled=false;}
      });
      board.append(node('p','A luthier left six tuning pegs in a locked cabinet. Find the standard six-string tuning, low to high, to claim the exclusive Guitar Silhouette Full Art.'),source,answer,claim);
      answer.addEventListener('keydown',e=>{if(e.key==='Enter')claim.click();});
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
    if (key === 'race' || key === '3') return race(stage, note, win, key === 'race' ? period : 0);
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
  function race(stage, note, win, seed) {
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
    const [start, goal] = seed ? routes[seed % routes.length] : ['Banana', 'Jet ski'];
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
    hud.append(heading, metrics, trailView);
    frame.append(address, feedback, panel);
    stage.classList.add('wiki-race');
    stage.append(hud, node('p', 'Scroll the article and follow its blue links to the target. Every new article is one click. No search bar; take as many clicks as you need.', 'race-rules'), frame);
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
    function paint() {
      const clicks = Math.max(0, trail.length - 1);
      count.textContent = clicks + (clicks === 1 ? ' click' : ' clicks');
      trailView.textContent = trail.length ? trail.join(' → ') : start;
      trailView.scrollLeft = trailView.scrollWidth;
      updateClock();
    }
    async function request(params, signal) {
      const url = wikiOrigin + '/w/api.php?' + new URLSearchParams({
        origin: '*', format: 'json', formatversion: '2', redirects: '1', ...params
      });
      const response = await fetch(url, {signal, credentials: 'omit'});
      if (!response.ok) throw new Error('Wikipedia unavailable');
      const result = await response.json();
      if (result.error) throw new Error('Wikipedia article unavailable');
      return result;
    }
    function complete() {
      finished ||= Date.now(); updateClock(); clearInterval(timer);
      const hops = trail.length - 1;
      const summary = { trail: [...trail], clicks: hops, time: timeText() };
      // Preserve the old one-off Archive foil and the daily reward, with the
      // old six-hop reward floor rather than an artificial six-hop game over.
      const cents = seed ? Math.max(500, 1400 - 150*hops) : 500;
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
        const canonical = wikiTitle(parse.title);
        const rendered = articleContent(parse);
        if (!trail.length || canonical !== trail.at(-1)) trail.push(canonical);
        if (!started) {
          started = Date.now();
          clearInterval(timer);
          timer = setInterval(() => { if (!stage.isConnected) clearInterval(timer); else updateClock(); }, 1000);
        }
        anchors = rendered.anchors;
        const articleTitle = node('h3', canonical, 'race-article-title');
        panel.replaceChildren(articleTitle, rendered.content);
        address.textContent = wikiUrl(canonical);
        sourceLink.href = wikiUrl(canonical);
        panel.scrollTop = 0;
        feedback.replaceChildren();
        paint();
        note('');
        if ((targetId != null && parse.pageid === targetId) || canonical === target) complete();
      } catch {
        if (id === turn && stage.isConnected) {
          feedback.replaceChildren(node('span', 'Could not open ' + title + '. No click was counted. '),
            button('Retry article', () => visit(title, initializing)));
        }
      } finally {
        clearTimeout(timeout);
        if (id === turn) { busy = false; panel.removeAttribute('aria-busy'); }
      }
    }
    function reset() {
      ++turn; controller?.abort(); clearInterval(timer);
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
      } else if (link.dataset.wikiArticle) visit(link.dataset.wikiArticle);
    });
    panel.addEventListener('auxclick', event => { if (event.target.closest('a')) event.preventDefault(); });
    reset();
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
    handles: (h) => /^#story(?:\/(?:[1-8]|press|museum(?:\/[a-f0-9]{32})?|trails|race|mystery|weekly|foundry|watch|gallery(?:\/\d+)?))?$/.test(h),
  };
})();
