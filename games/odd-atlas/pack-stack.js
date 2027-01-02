(() => {
  'use strict';

  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cap = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
  const el = (tag, cls, words) => {
    const node = document.createElement(tag);
    node.className = cls;
    if (words !== undefined) node.textContent = words;
    return node;
  };

  // Each line is engraved into the back, independent of the unknown article.
  function backIllustration() {
    const dotted = Array.from({ length: 48 }, (_, i) =>
      '<path d="M100 82v' + (i % 4 === 0 ? '5.8' : '2.6') + '" transform="rotate(' + (i * 7.5) + ' 100 140)"/>'
    ).join('');
    const petals = Array.from({ length: 16 }, (_, i) =>
      '<ellipse cx="100" cy="140" rx="49.2" ry="17.4" transform="rotate(' + (i * 11.25) + ' 100 140)"/>'
    ).join('');
    const corners = ['translate(0 0)', 'translate(200 0) scale(-1 1)', 'translate(0 280) scale(1 -1)', 'translate(200 280) scale(-1 -1)'].map(transform =>
      '<g transform="' + transform + '"><path d="M13 46V16q0-3 3-3h30m-32 21q9-3 11-11 8-2 12-8m-19 5 3 1-1 3-3-1z"/><path d="M17 40q19-5 23-23m-13 17 7-7"/><circle cx="30" cy="30" r="1.4"/></g>'
    ).join('');
    return '<svg viewBox="0 0 200 280" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" class="os-engraving">' +
      '<g stroke="currentColor" stroke-width=".63"><rect x="6.5" y="6.5" width="187" height="267" rx="7"/><rect x="9.1" y="9.1" width="181.8" height="261.8" rx="5.2"/>' + corners +
      '<path d="M14.5 80 100 19l85.5 61v120L100 261l-85.5-61z" opacity=".24"/><path d="M14.5 85 100 24l85.5 61m0 110L100 256l-85.5-61" opacity=".3"/>' +
      '<path d="m96.7 28.7 3.3-5.2 3.3 5.2-3.3 5.2zM96.7 251.3l3.3-5.2 3.3 5.2-3.3 5.2z"/>' +
      '<circle cx="100" cy="140" r="60.6"/><circle cx="100" cy="140" r="62.5" opacity=".52"/><circle cx="100" cy="140" r="56.9" opacity=".5"/>' + dotted +
      '<g opacity=".57" stroke-width=".45">' + petals + '</g>' +
      '<path d="m100 93 9.4 35.4L144 140l-34.6 10.4L100 187l-9.6-36.6L56 140l34.4-11.6z" fill="currentColor" fill-opacity=".13"/>' +
      '<path d="m100 96 0 44 9.4-11.6zm43 44h-43l9.4 10.4zm-43 44v-44l-9.6 10.4zm-41-44h41l-9.6-11.6z" fill="currentColor" opacity=".91"/>' +
      '<path d="m76 116 24 14.2 24-14.2-13.8 24 13.8 24-24-14-24 14 13.8-24z" opacity=".7"/>' +
      '<circle cx="100" cy="140" r="5.7" fill="currentColor"/><circle cx="100" cy="140" r="3.4" stroke="#181b1e"/>' +
      '<path d="M70 62h60M82 65h36m-48 153h60m-48-3h36" opacity=".68"/></g>' +
      '<g fill="currentColor" text-anchor="middle" font-family="Georgia,Times New Roman,serif" font-size="14" letter-spacing="2.2">' +
      '<text x="101" y="56">WikiTCG</text><text x="101" y="56" transform="rotate(180 100 140)">WikiTCG</text></g></svg>';
  }
  const backDesign = backIllustration();

  function back(finish, detailed = true) {
    const cls = { Holographic: 'os-back-foil', Illustrator: 'os-back-illustrator', FullArt: 'os-back-full', 'Full Art': 'os-back-full', Archive: 'os-back-archive' }[finish];
    const node = el('div', 'os-back' + (cls ? ' ' + cls : '') + (detailed ? '' : ' os-back-under'));
    node.setAttribute('aria-hidden', 'true');
    if (detailed) node.innerHTML = backDesign;
    return node;
  }

  function tornOutline(ticket, edge) {
    // Top and bottom of the actual wrapper share a deterministic cut with the tear scene.
    const fallback = Array.from({ length: 29 }, (_, i) => [i / 28, (edge === 'top' ? .09 : .91) + Math.sin(i * 11.77) * .006]);
    const cut = window.OddTear?.seam?.(ticket, edge) || fallback;
    const line = cut.map(([x, y]) => (100 * x).toFixed(2) + '% ' + (100 * y).toFixed(2) + '%').join(',');
    return edge === 'top' ? 'polygon(' + line + ',100% 100%,0 100%)' : 'polygon(0 0,100% 0,' + cut.slice().reverse().map(([x, y]) => (x * 100).toFixed(2) + '% ' + (y * 100).toFixed(2) + '%').join(',') + ')';
  }

  function mount(container, options) {
    // Only the view has an eighth position. The engine's index remains on
    // the seventh actual pull, so a note cannot affect filing or rewards.
    const extra=options.pack?.invitation && window.WikiNightClues;
    const note=extra?{letter:true,finish:'Standard'}:null;
    const present=p=>extra?{...p,cards:[...p.cards,note]}:p;
    let pack = present(options.pack),turned=false;
    if (!pack?.cards?.length) return () => {};
    const root = el('section', 'os-room');
    if(pack.event==='God Pack')root.classList.add('wkshop-god');
    if(pack.event==='Misprint')root.classList.add('wkshop-misprint');
    const titleLine = el('div', 'os-status-line');
    const title = el('h3', 'os-title');
    const count = el('span', 'os-count');
    const favorite=el('span','reveal-favorite');
    titleLine.append(title, count, favorite);
    const stage = el('div', 'os-stage');
    stage.setAttribute('role', 'group');
    const table = el('div', 'os-table');
    table.setAttribute('aria-hidden', 'true');
    const anchor = el('div', 'os-anchor');
    const deck = el('div', 'os-deck');
    const pile = el('div', 'os-pile');
    const shadow = el('div', 'os-deck-shadow');
    shadow.setAttribute('aria-hidden', 'true');
    deck.append(shadow, pile);
    anchor.append(deck);
    const sleeve = el('div', 'os-sleeve');
    const wrapper = el('img', 'os-wrapper');
    wrapper.src = './' + (options.art || 'assets/packs/pilot-midnight.svg');
    wrapper.alt = '';
    wrapper.draggable = false;
    wrapper.style.clipPath = tornOutline(pack.ticket, pack.edge === 'bottom' ? 'bottom' : 'top');
    sleeve.setAttribute('aria-hidden', 'true');
    sleeve.append(wrapper);
    const pocket = el('div', 'os-file-pocket');
    pocket.setAttribute('aria-hidden', 'true');
    stage.append(table, anchor, sleeve, pocket);
    const footer = el('div', 'os-controls');
    const progress = el('div', 'os-progress');
    progress.setAttribute('aria-hidden', 'true');
    const expectedCount=options.pack.cards.length;
    for (const ignored of options.pack.cards) progress.append(el('i', ''));
    const hint = el('div', 'os-hint');
    const primary = el('button', 'os-action');
    primary.type = 'button';
    primary.setAttribute('aria-keyshortcuts', 'ArrowRight');
    const previous = el('button', 'os-previous', '←');
    previous.type = 'button';
    previous.setAttribute('aria-label', 'Previous card');
    previous.setAttribute('aria-keyshortcuts', 'ArrowLeft');
    previous.title = 'Previous card (←)';
    const read = el('button', 'os-read', 'Read entry');
    read.type = 'button';
    const actions = el('div', 'os-actions');
    actions.append(previous, read, primary);
    const live = el('div', 'os-sr');
    live.setAttribute('role', 'status');
    live.setAttribute('aria-live', 'polite');
    live.setAttribute('aria-atomic', 'true');
    const prices = el('div', 'os-prices');
    footer.append(progress, hint, actions, prices);
    if(options.onProgress)root.classList.add('wp-opening');
    root.append(titleLine, stage, footer, live);
    container.replaceChildren(root);

    const edge = pack.edge === 'bottom' ? 1 : -1;
    const fanSign = pack.direction === 'left' ? -1 : 1;
    const ticket = pack.ticket;
    let alive = true, busy = false, clock = 0, extraction = pack.extracted ? 1 : 0;
    let roll = pack.faceUp ? 180 : 0;
    let rollClock = 0;
    // Reviewing moves the view only. The engine retains the furthest revealed pull.
    let viewedIndex = pack.index;
    const allSheets = [];
    let sheets = [];
    let lead;
    let front;
    let pointer;
    let lastPointerAction = -Infinity;
    const timers = new Set();
    const listeners = [];
    const liveNodes = () => alive && root.isConnected;
    function listen(node, name, fn, opts) {
      node.addEventListener(name, fn, opts);
      listeners.push(() => node.removeEventListener(name, fn, opts));
    }
    function after(ms, fn) {
      const id = window.setTimeout(() => {
        timers.delete(id);
        if (liveNodes()) fn();
      }, ms);
      timers.add(id);
    }
    function audio(type) { if (liveNodes()) options.sound?.(type); }
    function lock(value) {
      busy = value;
      primary.setAttribute('aria-disabled', String(value));
      previous.setAttribute('aria-disabled', String(value));
      read.setAttribute('aria-disabled', String(value));
      stage.classList.toggle('os-busy', value);
    }
    function commit(callback) {
      const next = callback();
      if (!liveNodes()) return false;
      if (!next || next.ticket !== ticket) {
        lock(true);
        hint.textContent = 'This pack changed. Close it and reopen your pack.';
        live.textContent = hint.textContent;
        return false;
      }
      pack = present(next);
      return true;
    }

    function setRoll(degrees) {
      roll = degrees;
      const radians = Math.abs(degrees) * Math.PI / 180;
      const arc = Math.sin(radians);
      const blend = (1 - Math.cos(radians)) / 2;
      pile.style.setProperty('--os-roll', degrees.toFixed(2) + 'deg');
      pile.style.setProperty('--os-roll-lift', (-12 * arc).toFixed(2) + 'px');
      pile.style.setProperty('--os-roll-pitch', (-6 * arc).toFixed(2) + 'deg');
      shadow.style.setProperty('--os-shadow-scale', String(1 - .67 * arc));
      shadow.style.setProperty('--os-shadow-offset', (Math.sign(degrees) * 15 * arc).toFixed(2) + 'px');
      for (let i = 0; i < sheets.length; i++) {
        // Sheets close together as the wrist rolls. The pile fans out on
        // the opposite side with its original underside now uppermost.
        const depth = (sheets.length - 1 - i) * (1 - blend) + i * blend;
        sheets[i].sheet.style.setProperty('--os-depth', depth.toFixed(3));
      }
    }

    function turnTo(degrees, ms, done) {
      cancelAnimationFrame(rollClock);
      if (reducedMotion() || ms < 1) { setRoll(degrees); done?.(); return; }
      const from = roll;
      const start = performance.now();
      function frame(now) {
        if (!liveNodes()) return;
        const t = cap((now - start) / ms);
        setRoll(from + (degrees - from) * t * t * (3 - 2 * t));
        if (t < 1) rollClock = requestAnimationFrame(frame);
        else { rollClock = 0; done?.(); }
      }
      rollClock = requestAnimationFrame(frame);
    }

    function revealVisible() {
      if (!pack.faceUp) return;
      // The next actual article comes into view as its neighbor slides.
      // The accessibility tree describes the current card alone.
      for (const [depth, item] of sheets.slice(0, 2).entries()) {
        if (!item.face.childElementCount) {
          const pull = pack.cards[item.index];
          item.face.append(pull.letter?extra.slip():options.cardFace(pull.id, pull.finish, { interactive: false, condition:pull.condition, serial:pull.serial }));
        }
        item.face.setAttribute('aria-hidden', String(depth > 0));
        item.face.inert = depth > 0;
        item.sheet.setAttribute('aria-hidden', String(depth > 0));
      }
      // Keep a second subject from filling the space left by a missing half.
      const tear=front.firstElementChild?.dataset.tear;
      if(tear&&tear!=='taped')root.dataset.tear=tear;
      else delete root.dataset.tear;
    }

    function syncDeck() {
      // Retain the physical next card across a swipe so its image and any
      // living artwork stay mounted from the first glimpse through reading.
      if (!allSheets.length) {
        for (let i = 0; i < pack.cards.length; i++) {
          const sheet = el('div', 'os-sheet');
          const reverse = el('div', 'os-side os-reverse');
          reverse.setAttribute('aria-hidden', 'true');
          const pull=pack.cards[i],engraving=back(pull.finish, i === pack.cards.length - 1);
          if(window.OddBinder?.tearKind(pull.condition)){
            // Cut the back before the flip without mounting any unrevealed art.
            const mirror=el('div','wi-mirror');
            const stock=pull.finish==='Full Art'&&window.WikiSpecialPrints.edition(pull.serial);
            if(stock){mirror.dataset.cut=stock.key;mirror.dataset.subject=pull.id;}
            mirror.append(engraving);
            window.OddBinder.applyWear(mirror,pull.id,pull.condition);
            reverse.append(mirror);
          }else reverse.append(engraving);
          const face = el('div', 'os-side os-front');
          face.setAttribute('aria-hidden', 'true');
          face.inert = true;
          sheet.setAttribute('aria-hidden', 'true');
          const edge = el('i', 'os-sheet-edge');
          edge.setAttribute('aria-hidden', 'true');
          const farEdge = el('i', 'os-sheet-edge os-edge-right');
          farEdge.setAttribute('aria-hidden', 'true');
          if(reverse.firstElementChild.dataset.tear)sheet.append(reverse,face);
          else sheet.append(reverse, edge, farEdge, face);
          pile.append(sheet);
          allSheets.push({ index: i, sheet, face });
        }
      }
      for (const { index, sheet } of allSheets) {
        sheet.hidden = index < viewedIndex;
        if (sheet.hidden) {
          sheet.classList.remove('os-flying', 'os-held');
          for (const key of ['--os-x', '--os-y', '--os-skew']) sheet.style.removeProperty(key);
        }
      }
      sheets = allSheets.slice(viewedIndex);
      sheets.forEach(({ sheet }, index) => {
        sheet.style.setProperty('--os-z', ((index - (sheets.length - 1) / 2) * 1.65).toFixed(2) + 'px');
        sheet.style.setProperty('--os-face-rank', String(sheets.length - index));
      });
      lead = sheets[0].sheet;
      front = sheets[0].face;
      revealVisible();
      setRoll(roll);
    }

    function finishLabel() {
      if(options.firstPack)return 'See progress';
      return !pack.night && window.OddEngine.stock().total ? 'Next pack' : 'View pack summary';
    }

    function updateControls() {
      if(hint.contains(document.activeElement))primary.focus({preventScroll:true});
      const remaining = pack.cards.length - viewedIndex;
      const drawing = !pack.extracted;
      const last = remaining === 1;
      const step = viewedIndex + 1;
      count.hidden = !drawing;
      count.textContent = pack.event==='God Pack'?'7 / 7 hits':drawing ? expectedCount + ' cards' : '';
      title.textContent = pack.event ? pack.event : drawing ? 'Draw the stack' : pack.faceUp ? 'Card ' + step + ' of ' + expectedCount : 'Turn the deck';
      const pull=pack.cards[viewedIndex];
      const serial=pack.faceUp && pull.serial;
      const letter=pack.faceUp&&pull.letter;
      prices.hidden = !pack.faceUp||!!letter;
      prices.replaceChildren();
      if (pack.faceUp&&!letter) {
        const card = window.ODD_CARDS.find(c => c.id === pull.id);
        if (card) prices.append(window.WikiMarketHistory.prices(card,pull.finish,pull.serial),window.WikiMarket.revealBounty(pull));
      }
      favorite.replaceChildren();
      if(serial && window.WikiFavorites)favorite.append(window.WikiFavorites.star(serial,'this pull'));
      favorite.hidden=!favorite.childElementCount;
      read.hidden = !pack.faceUp || typeof options.onRead !== 'function'||!!letter;
      if (document.activeElement === previous && viewedIndex === 0) primary.focus({ preventScroll: true });
      previous.hidden = !pack.faceUp || viewedIndex === 0;
      if (drawing) {
        hint.textContent = 'Slide the cards ' + (edge < 0 ? 'up' : 'down') + ' through the torn edge.';
        primary.textContent = 'Pull out cards';
      } else if (!pack.faceUp) {
        hint.textContent = 'Drag across the stack or tap to turn it over.';
        primary.textContent = 'Flip deck';
      } else if(letter){
        title.textContent='Card 8 of 7';
        if(progress.children.length===expectedCount)progress.append(el('i',''));
        hint.classList.remove('wp-hit');
        hint.textContent=turned?(window.WikiNight?.entered()?'A note from the Night Clerk.':'A note from the Night Clerk. Find it again in the Pack room.'):'Someone slipped you an extra card.';
        primary.textContent=turned?finishLabel():'Flip invitation';
      } else {
        const item = pack.cards[viewedIndex];
        const discovery = item.isNew ? 'New article.' : item.isNewFinish ? 'New finish.' : 'Another copy.';
        hint.textContent = discovery + ' ' + (last ? 'Last card in this pack.' : 'Swipe it aside for the next card.');
        const print=front.firstElementChild;
        if(print?.dataset.tear){
          const name=print.querySelector('.ob-card-name')?.textContent;
          hint.textContent=[name,print.dataset.wear,(item.condition/1e6).toFixed(6)].filter(Boolean).join(' · ');
        }
        primary.textContent = last ? finishLabel() : 'Next card';
      }
      stage.setAttribute('aria-label', drawing ? 'Opened wrapper with ' + expectedCount + ' face-down cards' : pack.faceUp ? 'Card ' + step + ' of ' + expectedCount + ', face up' : 'Face-down deck of ' + expectedCount + ' cards');
      for (let i = 0; i < progress.children.length; i++) {
        progress.children[i].className = drawing ? '' : i === viewedIndex ? 'os-now' : i <= pack.index && pack.faceUp ? 'os-done' : '';
      }
      sleeve.hidden = !drawing;
      root.classList.toggle('os-drawing', drawing);
      root.classList.toggle('os-reading', pack.faceUp);
    }
    function geometry(value) {
      extraction = cap(value);
      const h = Math.max(1, stage.clientHeight);
      const deckWidth = Math.max(1, anchor.clientWidth);
      const sleeveHeight = Math.min(.88 * h, .76 * stage.clientWidth / .573214);
      const initialScale = sleeveHeight * .573214 * .89 / deckWidth;
      // The card edge starts just outside the severed seam. The sleeve drops
      // away as the pack is drawn, so the cards can leave it inside a short screen.
      const insideOffset = sleeveHeight * (.41 - .89 * .573214 * .7 + .033);
      const bend = Math.sin(extraction * Math.PI);
      const dy = edge * (insideOffset * (1 - extraction) + .13 * h * bend);
      anchor.style.setProperty('--os-stack-y', dy.toFixed(2) + 'px');
      anchor.style.setProperty('--os-scale', String(initialScale + (1 - initialScale) * extraction));
      anchor.style.setProperty('--os-lift', String(extraction));
      anchor.style.setProperty('--os-turn-z', (fanSign * -2.2 * bend).toFixed(2) + 'deg');
      sleeve.style.setProperty('--os-sleeve-y', (-edge * extraction * sleeveHeight * 1.36).toFixed(2) + 'px');
      sleeve.style.setProperty('--os-sleeve-turn', (fanSign * 6 * extraction).toFixed(2) + 'deg');
      sleeve.style.opacity = String(cap((1 - extraction) * 4));
      deck.style.setProperty('--os-fan', (fanSign * extraction).toFixed(4));
    }
    function animateDraw(to, ms, done) {
      cancelAnimationFrame(clock);
      if (reducedMotion() || ms <= 0) { geometry(to); done?.(); return; }
      const from = extraction;
      const start = performance.now();
      function frame(now) {
        if (!liveNodes()) return;
        const progress = cap((now - start) / ms);
        const eased = progress * progress * (3 - 2 * progress);
        geometry(from + (to - from) * eased);
        if (progress < 1) clock = requestAnimationFrame(frame);
        else { clock = 0; done?.(); }
      }
      clock = requestAnimationFrame(frame);
    }

    function extract() {
      if (busy || pack.extracted) return;
      lock(true);
      audio('draw');
      animateDraw(1, 540 * (1 - extraction), () => {
        if (!commit(options.onExtract)) return;
        syncDeck();
        updateControls();
        geometry(pack.extracted ? 1 : 0);
        lock(false);
        live.textContent = 'Stack drawn. ' + stage.getAttribute('aria-label') + '.';
      });
    }
    function announceCard(fresh) {
      const name = front.querySelector('.ob-card-name')?.textContent || 'Card';
      const pull = pack.cards[viewedIndex];
      stage.querySelector('.os-halo')?.remove();
      if(pull.letter){
        delete stage.dataset.finish;
        live.textContent=turned?extra.message:'An extra card. Flip the invitation.';
        return;
      }
      // Only the visible face gets a finish treatment. Hidden cards stay hidden.
      stage.dataset.finish = pull.finish;
      if (fresh && pull.finish !== 'Standard' && !reducedMotion()) {
        table.animate?.([{ opacity: .28 }, { opacity: 1, offset: .4 }, { opacity: .65 }], { duration: 620 });
        const halo=el('div','os-halo');
        halo.setAttribute('aria-hidden','true');
        for(let i=0;i<6;i++)halo.append(el('i',''));
        anchor.before(halo);
        after(950,()=>halo.remove());
      }
      if (fresh) {
        if (pull.finish !== 'Standard') audio('foil');
        else if (pull.isNew || pull.isNewFinish) audio('discover');
      }
      const index=viewedIndex;
      options.onProgress?.({index, fresh, anchor:stage, strip:hint, primary,
        torn:!!front.firstElementChild?.dataset.tear,
        canChoose:()=>liveNodes() && !busy && !pointer && index===viewedIndex});
      live.textContent = name + ', ' + (pull.finish || 'Standard') + '. ' +
        (hint.querySelector('.wp-choose')?.getAttribute('aria-label') || hint.textContent);
    }

    function review(index) {
      if (busy || pointer || !pack.faceUp || index < 0 || index >= pack.cards.length || index > pack.index) return;
      const shift=index<viewedIndex ? -1 : 1;
      viewedIndex = index;
      syncDeck();
      updateControls();
      announceCard(false);
      audio('slide');
      if(!reducedMotion())front.animate?.([
        {transform:'translateX('+shift*12+'%) rotate('+shift*3+'deg)'},
        {transform:'none'}
      ],{duration:190,easing:'ease-out'});
    }

    function flip(direction = fanSign) {
      if (busy || !pack.extracted || pack.faceUp) return;
      lock(true);
      if (!commit(options.onFlip)) return;
      if (!pack.faceUp) { lock(false); return; }
      revealVisible();
      audio('flip');
      const end = (Math.sign(roll) || direction) * 180;
      turnTo(end, 590 * (1 - Math.abs(roll) / 180), () => {
        updateControls();
        lock(false);
        announceCard(true);
      });
    }
    function next(sign) {
      if (busy || !pack.faceUp || !pack.extracted) return;
      if (viewedIndex < pack.index) { review(viewedIndex + 1); return; }
      if(pack.cards[viewedIndex].letter&&!turned){
        turned=true;
        front.firstElementChild.classList.add('turned');
        if(!window.WikiNight?.entered())window.WikiDiscovery?.hint?.('eighth');
        audio('flip');updateControls();announceCard(false);
        return;
      }
      lock(true);
      const last = pack.index === pack.cards.length - 1;
      audio('slide');
      function advance() {
        if (last) {
          // Filing swaps out the entire scene and owns its saved summary.
          options.onFile();
          if (liveNodes()) lock(false);
          return;
        }
        if(pack.cards[viewedIndex+1]?.letter)pack.index++;
        else if (!commit(options.onNext)) return;
        viewedIndex = pack.index;
        syncDeck();
        geometry(1);
        updateControls();
        lock(false);
        announceCard(true);
      }
      if (reducedMotion()) { advance(); return; }
      lead.classList.remove('os-held');
      if (last) {
        stage.classList.add('os-file-out');
        after(235, advance);
        return;
      }
      lead.classList.add('os-flying');
      lead.style.setProperty('--os-x', (-(sign || fanSign) * Math.max(stage.clientWidth * .92, 265)) + 'px');
      lead.style.setProperty('--os-y', '-18px');
      lead.style.setProperty('--os-skew', -(sign || fanSign) * 19 + 'deg');
      after(235, advance);
    }
    function activate() {
      if (!alive || busy || pointer) return;
      if (!pack.extracted) extract();
      else if (!pack.faceUp) flip();
      else next(fanSign);
    }

    function startDrag(event) {
      if (event.target.closest?.('a[href]')) return;
      if (busy || pointer || event.button !== 0 || event.isPrimary === false) return;
      cancelAnimationFrame(clock);
      cancelAnimationFrame(rollClock);
      const mode = !pack.extracted ? 'draw' : pack.faceUp ? 'next' : 'flip';
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, at: performance.now(), from: extraction, mode };
      try { stage.setPointerCapture(event.pointerId); } catch { /* parent may be closing */ }
      lead.classList.add('os-held');
    }
    function drag(event) {
      if (!pointer || event.pointerId !== pointer.id) return;
      const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
      if (pointer.mode === 'draw') {
        geometry(pointer.from + edge * dy / Math.max(75, stage.clientHeight * .50));
      } else if (pointer.mode === 'next') {
        lead.style.setProperty('--os-x', cap(-dx, -220, 220) + 'px');
        lead.style.setProperty('--os-y', cap(dy * .24, -30, 30) + 'px');
        lead.style.setProperty('--os-skew', cap(-dx * .058, -13, 13) + 'deg');
      } else {
        // At the edge the underside is still hidden. Releasing a committed
        // turn continues in the same direction, without revealing a face on
        // an abandoned drag.
        if (!reducedMotion()) {
          const travel = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
          setRoll(cap(travel / Math.max(80, stage.clientWidth * .4) * 86, -86, 86));
        }
      }
    }
    function finishDrag(event, cancelled) {
      if (!pointer || event.pointerId !== pointer.id) return;
      const p = pointer;
      pointer = null;
      if (stage.hasPointerCapture?.(p.id)) stage.releasePointerCapture(p.id);
      const dx = event.clientX - p.x, dy = event.clientY - p.y;
      const tap = Math.hypot(dx, dy) < 9;
      lead.classList.remove('os-held');
      lastPointerAction = performance.now();
      if (p.mode === 'draw') {
        if (!cancelled && (tap || extraction >= .33 || edge * dy > 65)) extract();
        else animateDraw(0, 180);
      } else if (p.mode === 'flip') {
        if (!cancelled && (tap || Math.abs(dx) >= 24 || Math.abs(dy) >= 38)) {
          const travel = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
          flip(tap ? fanSign : Math.sign(travel));
        } else turnTo(0, 210);
      } else if (!cancelled && (tap || Math.abs(dx) > 40 || (Math.abs(dx) > 20 && performance.now() - p.at < 190))) {
        next(tap ? fanSign : Math.sign(dx));
      } else {
        for (const key of ['--os-x', '--os-y', '--os-skew']) lead.style.removeProperty(key);
      }
    }

    syncDeck();
    updateControls();
    if (pack.faceUp) announceCard(false);
    geometry(pack.extracted ? 1 : 0);
    if (options.animateEntry && pack.extracted && !reducedMotion()) root.classList.add('os-arrive');
    listen(primary, 'click', activate);
    const goBack = () => review(viewedIndex - 1);
    listen(previous, 'click', goBack);
    listeners.push(window.OddTear.bindOpeningKeys(root, activate, goBack));
    const dialog=root.closest('dialog');
    if(options.onProgress && dialog)listen(dialog,'cancel',event=>{
      const close=hint.querySelector('.wp-close');
      if(close){event.preventDefault();close.click();}
    });
    listen(read, 'click', () => {
      if (!liveNodes() || busy || !pack.faceUp) return;
      const pull = pack.cards[viewedIndex];
      options.onRead?.(pull.id, pull.finish, viewedIndex);
    });
    listen(stage, 'pointerdown', startDrag);
    listen(stage, 'pointermove', drag);
    listen(stage, 'pointerup', e => finishDrag(e, false));
    listen(stage, 'pointercancel', e => finishDrag(e, true));
    listen(stage, 'lostpointercapture', e => finishDrag(e, true));
    listen(stage, 'click', event => {
      if (event.target.closest?.('a[href]')) return;
      if (performance.now() - lastPointerAction > 480) activate();
    });
    const resize = () => { if (liveNodes()) geometry(pack.extracted ? 1 : extraction); };
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
    observer?.observe(stage);
    listen(window, 'resize', resize);
    primary.focus({ preventScroll: true });
    return function cleanup() {
      alive = false;
      cancelAnimationFrame(clock);
      cancelAnimationFrame(rollClock);
      for (const id of timers) clearTimeout(id);
      timers.clear();
      for (const stop of listeners) stop();
      observer?.disconnect();
      if (pointer && stage.hasPointerCapture?.(pointer.id)) stage.releasePointerCapture(pointer.id);
      pointer = null;
    };
  }

  window.OddStack = { mount, back };
})();
