(() => {
  'use strict';

  const marker = 'oddAtlasReward';
  const cards = () => window.ODD_CARDS || [];
  const sets = () => window.ODD_SETS || [];
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  let active;
  let deferred;
  let restoringHistory = false;
  let pullToast;
  // Tearing commits all seven prints. Only celebrate the slots the player
  // has actually uncovered until the pack closes, even on a duplicate pull.
  const completed = new WeakMap();
  function visibleReward(engine) {
    const pack=engine.opening;
    if (!pack) return engine.peekReward();
    const revealed=completed.get(pack);
    return revealed?.size ? engine.peekReward(r=>revealed.has(r.deck?.rewardKey)) : null;
  }

  function particles(surface, size) {
    if (reduced() || !surface) return;
    const layer = el('div', 'oc-particles oc-particles-' + size);
    layer.setAttribute('aria-hidden', 'true');
    const big = size === 'mastery';
    const amount = big ? 66 : size === 'story' ? 25 : 14;
    for (let i = 0; i < amount; i++) {
      const chip = el('i', '');
      const side = i % 2 ? 1 : -1;
      const rand = Math.random;
      chip.style.setProperty('--left', (50 + side * (big ? (22 + rand()*24) : 8 + rand()*18)) + '%');
      chip.style.setProperty('--top', ((big ? 9 : 22) + rand() * (big ? 30 : 32)) + '%');
      chip.style.setProperty('--dx', -side * (big ? 20 + rand()*145 : 8 + rand()*39) + 'px');
      chip.style.setProperty('--dy', (big ? 120 + rand()*210 : 39 + rand()*75) + 'px');
      chip.style.setProperty('--spin', (side * (75 + rand()*150)) + 'deg');
      chip.style.setProperty('--delay', rand() * (big ? .55 : .22) + 's');
      chip.style.setProperty('--duration', (big ? 1.18 + rand()*.7 : .72 + rand()*.32) + 's');
      layer.append(chip);
    }
    surface.append(layer);
    window.setTimeout(() => layer.remove(), big ? 2700 : 1500);
  }

  function newPull({ pull, pack, api, anchor, progress, index=pack.index, interactive=false }) {
    if (!pack?.faceUp || !anchor?.isConnected || index>pack.index || pack.cards[index]?.serial !== pull?.serial) return;
    const room = anchor.closest('.os-room') || anchor.querySelector('.os-room') || anchor;
    pullToast?.();
    if (!progress) {
      if (pull.isNew) particles(room.querySelector('.os-stage') || room, 'pull');
      return;
    }
    const {deck,count,total}=progress;
    if (count===total) {
      if (!completed.has(pack)) completed.set(pack,new Map());
      completed.get(pack).set(deck.rewardKey,pull.id);
      // Let the finishing face land before the seal appears. A fast exit
      // drains the saved queue via the pack close handler instead.
      window.setTimeout(()=>{
        if (window.OddEngine.opening===pack) api.showRewards();
      },700);
    }
    particles(room.querySelector('.os-stage') || room, 'pull');
    // The interactive label stays available after the gold animation ends.
    if(interactive)return;
    const strip = room.querySelector('.os-hint');
    const prior = strip?.textContent;
    const label = el('span', 'oc-pull-count', prior || window.WikiPackProgress.hint([progress]));
    label.style.setProperty('--oc-collected', (count / total * 100) + '%');
    label.setAttribute('role', 'status');
    if (strip) strip.replaceChildren(label);
    else { label.classList.add('oc-pull-floating'); room.append(label); }
    const clear = () => {
      if (strip?.contains(label)) strip.textContent = prior;
      else label.remove();
      if (pullToast === clear) pullToast = undefined;
    };
    pullToast = clear;
    window.setTimeout(clear, reduced() ? 2500 : 2900);
  }

  const stamp = {
    mastery: '<circle cx="50" cy="42" r="25"/><circle cx="50" cy="42" r="20"/><path d="m34 62-6 25 15-7 8 9 3-23m11-4 6 24-14-7-6 9"/><path d="m50 25 4 12 13 1-10 8 3 13-10-7-11 7 4-13-10-8 13-1z"/>',
    story: '<path d="M15 30h70v44H15z"/><path d="m16 32 34 27 34-27m-68 40 24-23m44 23L61 50"/><circle cx="50" cy="56" r="8" fill="currentColor"/><path d="m47 56 2 2 4-5" stroke="#212020"/>'
  };

  function rewardBack(mastery) {
    const back = el('div', 'oc-back');
    back.setAttribute('aria-hidden', 'true');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.5');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.innerHTML = mastery ? stamp.mastery : stamp.story;
    const emblem = el('span', 'oc-back-emblem');
    emblem.append(svg);
    back.append(el('span', 'oc-back-series', 'Special collections'), emblem, el('span', 'oc-back-name', mastery ? 'Set seal' : 'Story archive'), el('span', 'oc-back-imprint', 'WikiTCG'));
    return back;
  }

  function setStrip(members) {
    const strip = el('div', 'oc-set-strip');
    strip.setAttribute('role', 'list');
    strip.setAttribute('aria-label', 'Articles in the completed set');
    for (const card of members) {
      const tile = el('div', 'oc-set-stamp');
      tile.setAttribute('role', 'listitem');
      const img = el('img', '');
      img.src = card.image;
      if (card.atlas) window.OddWorldAtlas.attachImage(img,card);
      img.alt = card.title;
      img.draggable = false;
      tile.style.setProperty('--oc-slot', String(strip.children.length));
      tile.append(img);
      strip.append(tile);
    }
    return strip;
  }

  function visibleRect(rect) {
    return rect && rect.width > 18 && rect.height > 18 && rect.top >= 0 && rect.left >= 0 &&
      rect.bottom <= window.innerHeight + 2 && rect.right <= window.innerWidth + 2;
  }
  function binderTarget() {
    for (const nav of document.querySelectorAll('.nav-link[data-page="binder"]')) {
      const rect = nav.getBoundingClientRect();
      if (visibleRect(rect)) {
        const icon = nav.querySelector('svg');
        const box = icon?.getBoundingClientRect() || rect;
        return { nav, icon, x: box.left + box.width / 2, y: box.top + box.height/2 };
      }
    }
    return { x: window.innerWidth / 2, y: window.innerHeight - 35 };
  }

  function acquireHistory() {
    try {
      if (!history.state?.[marker]) history.pushState({ ...(history.state || {}), [marker]: true }, '', location.href);
    } catch { /* A native dialog can also be dismissed using Escape or Close. */ }
  }
  // Changing the hash during a ceremony looks like pressing Back and files
  // the prize immediately. Return checkout to its binder only after the last
  // ceremony has released its history entry. Never persist a navigation.
  let pendingReturn;
  function afterRewards(callback) {
    if (!active && !restoringHistory) return callback();
    pendingReturn = callback;
  }
  function releaseHistory(after) {
    function finish() {
      after();
      if (active || !pendingReturn) return;
      const callback = pendingReturn;
      pendingReturn = undefined;
      callback();
    }
    if (!history.state?.[marker]) { finish(); return; }
    restoringHistory = true;
    let done = false;
    function restored() {
      if (done) return;
      done = true;
      window.removeEventListener('popstate', restored);
      restoringHistory = false;
      finish();
    }
    window.addEventListener('popstate', restored, { once: true });
    try { history.back(); } catch { restored(); }
    // An embedded host can withhold navigation events.
    window.setTimeout(restored, 700);
  }

  function showRewards(api, { after, overMarket=false } = {}) {
    const engine = window.OddEngine;
    if (!engine?.peekReward || !api || active) return Boolean(active);
    const reward = visibleReward(engine);
    if (!reward) return false;
    const card = reward.id ? cards().find(item => item.id === reward.id) : null;
    if (reward.id && (!card || !api.owned(card.id))) return false;
    const cashOnly = !card && Boolean(reward.deck) && !reward.refilled;
    const amount = cents => '$'+(cents/100).toLocaleString('en-US',{maximumFractionDigits:2});
    const prize = reward.cents ? amount(reward.cents) : '';
    const marketOpen = overMarket && !engine.opening && document.querySelector('.collector-market-room[open], .atlas-browser[open]');
    if (document.hidden || restoringHistory || (!marketOpen && document.querySelector('dialog[open]:not(#pack-dialog)'))) {
      deferred = { api, after, overMarket };
      return false;
    }
    deferred = undefined;
    const mastery = Boolean(reward.deck) || card?.source === 'mastery';
    const grand = card?.completesSet === 'midnight-index';
    const origin = reward.deck || (grand ? { id: 'midnight-index', title: 'Midnight Index' } : sets().find(item => item.id === card?.completesSet));
    const required = reward.deck?.cards || (mastery && origin ? cards().filter(item => grand ? !item.source && !item.packOnly : item.set === origin.id) : []);
    const members = reward.deck ? required : required.filter(item => api.owned(item.id));
    const goal = required.length;
    const montage = grand ? [...new Set(members.map(item => item.set))].map(id => members.find(item => item.set === id)) : members;
    const returnFocus = document.activeElement;
    const dialog = el('dialog', 'oc-ceremony ' + (mastery ? 'oc-mastery' : 'oc-story'));
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'oc-heading');
    const close = el('button', 'oc-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', reward.refilled ? 'Close binder celebration' : 'Close and file in binder');
    const center = el('div', 'oc-center');
    const heading = el('header', 'oc-heading');
    const kicker = el('p', 'oc-kicker', grand ? 'Album complete' : reward.refilled ? 'Binder refilled' : mastery ? 'Binder complete' : 'Story reward');
    const title = el('h2', 'oc-title', mastery && origin ? origin.title : 'From the archive');
    title.id = 'oc-heading';
    heading.append(kicker, title);
    const lastId=completed.get(engine.opening)?.get(reward.deck?.rewardKey) ||
      (reward.deck && api.finishingPull?.(reward.deck)?.id);
    const last=lastId && cards().find(c=>c.id===lastId);
    if (mastery && goal) {
      const photos=last ? [...montage.filter(c=>c.id!==last.id).slice(0,5),last] : montage.slice(0,6);
      heading.append(el('p', 'oc-total', members.length + ' of ' + goal + (last ? ' · Finished with '+last.title : ' articles collected')), setStrip(photos));
    }
    if(reward.refilled)heading.append(el('p','oc-total','All slots filled again. Binder cash is awarded once.'));
    if(reward.deck && !reward.refilled && !reward.previouslyPaid && engine.gear.qualifies(reward.deck))heading.append(el('p','oc-payout','Collector’s Edition booster earned · Collect in the Booster Shop'));
    // A receipt is shown for every binder ceremony, even if its cash was
    // already collected. Keep the new award separate from the live balance.
    let refreshPayout;
    if(reward.deck){
      const receipt=el('div','oc-wallet-receipt');
      const value=el('p',(prize?'oc-payout ':'')+'oc-cash-amount',prize ? '+'+prize+' game cash added to your wallet' : amount(reward.paidCents)+' previously credited');
      const balance=el('p','oc-wallet-balance');
      const status=el('p','oc-wallet-status');
      status.setAttribute('role','status');
      refreshPayout=()=>{
        balance.textContent='Wallet balance · '+window.OddExchange.cash(engine.state.wallet.cents);
        const account=window.OddAccount;
        status.textContent=!account?.signedIn?'Saved on this device':
          account.binderRewardSaved(reward.deck.rewardKey,reward.paidCents)?'Reward saved to your account':
            account.phase==='conflict'?'Reward on this device · resolve save conflict':
              'Reward saved on this device · account sync pending';
      };
      refreshPayout();
      receipt.append(value,balance,status);
      heading.append(receipt);
    }
    const plinth = el('div', 'oc-plinth');
    const stage = el('div', 'oc-stage');
    const surface = el('button', 'oc-surface-hit');
    surface.type = 'button';
    surface.setAttribute('aria-label', reward.refilled ? 'Continue' : cashOnly ? 'Reveal deck reward' : 'Turn your reward card face up');
    const folded = el('span', 'oc-turner');
    const reverse = el('span', 'oc-side oc-reverse');
    const back = rewardBack(mastery);
    if(reward.refilled)back.querySelector('.oc-back-name').textContent='Full again';
    reverse.append(back);
    const obverse = el('span', 'oc-side oc-obverse');
    folded.append(reverse, obverse);
    stage.append(surface, folded);
    plinth.append(stage);
    const actions = el('div', 'oc-commands');
    const read = el('button', 'oc-minor', 'Read entry');
    read.type = 'button';
    read.hidden = true;
    const primary = el('button', 'oc-main', reward.refilled ? 'Continue' : cashOnly ? 'Reveal reward' : 'Turn card');
    primary.type = 'button';
    actions.append(read, primary);
    const live = el('span', 'oc-sr');
    live.setAttribute('role', 'status');
    center.append(heading, plinth, actions);
    dialog.append(close, center, live);
    document.body.append(dialog);
    let flipped = false, filing = false, retired = false, reader = null, flight;
    let timer;
    const session = { key: reward.key, retire, api, after };
    active = session;
    if(refreshPayout){
      window.addEventListener('atlas:ledger',refreshPayout);
      document.addEventListener('atlas:account',refreshPayout);
    }

    function openArticle() {
      if (!flipped || filing || retired || reader) return;
      reader = window.OddBinder.inspect(card.id, api, 'Archive', { onDismiss(rect) {
        reader = null;
        if (!retired && !filing) file(rect);
      } }) || null;
    }
    function reveal() {
      if (filing || retired) return;
      if (reward.refilled) { file(); return; }
      if (flipped) { if (cashOnly) file(); else openArticle(); return; }
      flipped = true;
      if (cashOnly) {
        const seal = rewardBack(true);
        seal.classList.add('oc-cash-seal');
        seal.querySelector('.oc-back-series').textContent = 'Completion reward';
        seal.querySelector('.oc-back-name').textContent = '+'+prize;
        seal.querySelector('.oc-back-imprint').textContent = reward.deck.title;
        obverse.append(seal);
      } else obverse.append(window.OddBinder.cardFace(card.id, 'Archive', { interactive: false }));
      folded.getBoundingClientRect();
      dialog.classList.add('oc-up');
      surface.setAttribute('aria-label', cashOnly ? 'Continue' : 'Read ' + card.title);
      read.hidden = cashOnly;
      primary.textContent = cashOnly ? 'Continue' : 'File in binder';
      live.textContent = cashOnly ? prize+' game cash for completing '+reward.deck.title : card.title + '. Archive Edition.';
      api.signal?.('foil');
      particles(plinth, 'story');
    }
    function retire() {
      if (retired) return;
      retired = true;
      if (timer) clearTimeout(timer);
      flight?.cancel();
      if (reader) { const dismiss = reader; reader = null; dismiss(); }
      window.removeEventListener('popstate', backNavigation);
      window.removeEventListener('storage', checkOtherWindow);
      if(refreshPayout){
        window.removeEventListener('atlas:ledger',refreshPayout);
        document.removeEventListener('atlas:account',refreshPayout);
      }
      dialog.removeEventListener('close', nativeClose);
      if (dialog.open && dialog.close) dialog.close();
      dialog.remove();
      if (active === session) active = undefined;
      if (returnFocus?.isConnected) returnFocus.focus?.({ preventScroll: true });
    }

    function complete(target) {
      if (retired) return;
      if (document.hidden) {
        const resume = () => {
          if (document.hidden) return;
          document.removeEventListener('visibilitychange', resume);
          if (!retired) complete(target);
        };
        document.addEventListener('visibilitychange', resume);
        return;
      }
      // Holdings were granted by the engine before the seal appeared. Only
      // acknowledge this exact pending ceremony, once its exit reaches the binder.
      engine.dismissReward(reward.key,r=>r.key===reward.key);
      retire();
      if (target?.nav?.isConnected && !reduced()) {
        target.nav.animate?.([{ filter:'brightness(1)' }, { filter:'brightness(1.55)' }, { filter:'brightness(1)' }], { duration: 460 });
      }
      const follow = () => {
        after?.();
        const next = deferred || { api, after, overMarket };
        deferred = undefined;
        showRewards(next.api, next);
      };
      if (visibleReward(engine)) follow();
      else releaseHistory(follow);
    }

    function file(readerRect) {
      if (retired || filing) return;
      if (reader) { const dismiss = reader; reader = null; dismiss(); return; }
      filing = true;
      close.disabled = read.disabled = primary.disabled = surface.disabled = true;
      const target = binderTarget();
      const currentRect = stage.getBoundingClientRect();
      const from = visibleRect(readerRect) ? readerRect : currentRect;
      const fly = el('div', 'oc-fly');
      fly.setAttribute('aria-hidden', 'true');
      fly.inert = true;
      fly.style.left = from.left + 'px';
      fly.style.top = from.top + 'px';
      fly.style.width = from.width + 'px';
      fly.style.height = from.height + 'px';
      fly.append((flipped ? obverse.firstElementChild : back).cloneNode(true));
      if (target.icon && !reduced()) {
        const landing = el('span', 'oc-landing');
        landing.setAttribute('aria-hidden', 'true');
        landing.style.left = target.x + 'px';
        landing.style.top = target.y + 'px';
        landing.append(target.icon.cloneNode(true));
        dialog.append(landing);
      }
      dialog.append(fly);
      dialog.classList.add('oc-filing');
      const dx = target.x - from.left - from.width / 2;
      const dy = target.y - from.top - from.height / 2;
      const small = Math.min(.25, 20 / Math.max(50, from.width));
      api.signal?.('file');
      if (reduced() || !fly.animate) {
        timer = window.setTimeout(() => complete(target), reduced() ? 0 : 220);
        return;
      }
      const tilt = dx < 0 ? -6 : 6;
      flight = fly.animate([
        { transform:'translate(0,0) rotate(0deg) scale(1)', opacity:1 },
        { offset:.25, transform:'translate(0,-12px) rotate(' + (-tilt*.35) + 'deg) scale(1.065)', opacity:1 },
        { offset:.72, transform:'translate(' + dx*.73 + 'px,' + (dy*.67-16) + 'px) rotate(' + tilt + 'deg) scale(.38)', opacity:1 },
        { transform:'translate(' + dx + 'px,' + dy + 'px) rotate(0deg) scale(' + small + ')', opacity:.04 }
      ], {duration:680, easing:'cubic-bezier(.35,.02,.25,1)', fill:'forwards'});
      flight.finished.then(() => complete(target)).catch(() => {});
    }

    function backNavigation() {
      if (!history.state?.[marker] && !retired && !filing) file();
    }
    function nativeClose() {
      if (!retired && !filing) {
        if (dialog.showModal && !dialog.open) dialog.showModal();
        file();
      }
    }
    function checkOtherWindow(event) {
      if (event.key !== (window.OddAccount?.storageKey || 'odd-atlas.collection.v1') && event.key !== null) return;
      if (engine.peekReward(r=>r.key===reward.key)) return;
      retire();
      const next = () => { after?.(); showRewards(api, { after }); };
      if (visibleReward(engine)) next();
      else releaseHistory(next);
    }
    window.addEventListener('popstate', backNavigation);
    window.addEventListener('storage', checkOtherWindow);
    dialog.addEventListener('cancel', event => { event.preventDefault(); file(); });
    dialog.addEventListener('close', nativeClose);
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); file(); }
      else if (event.key === 'Tab') {
        const focusable = Array.from(dialog.querySelectorAll('button, a[href]')).filter(node => !node.hidden && !node.disabled && !node.closest('.oc-fly'));
        if (event.shiftKey && document.activeElement === focusable[0]) { event.preventDefault(); focusable.at(-1)?.focus(); }
        else if (!event.shiftKey && document.activeElement === focusable.at(-1)) { event.preventDefault(); focusable[0]?.focus(); }
      }
    });
    primary.onclick = () => flipped ? file() : reveal();
    close.onclick = () => file();
    surface.onclick = reveal;
    read.onclick = openArticle;
    acquireHistory();
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open','');
    primary.focus({ preventScroll: true });
    particles(dialog, mastery ? 'mastery' : 'story');
    if (mastery) api.signal?.('foil');
    return true;
  }

  document.addEventListener('close', () => {
    if (deferred && !active && !restoringHistory) {
      const request = deferred;
      queueMicrotask(() => showRewards(request.api, request));
    }
  }, true);
  window.addEventListener('pagehide', () => {
    pendingReturn = undefined;
    if (!active) return;
    deferred = { api: active.api, after: active.after };
    active.retire();
  });
  function resume() {
    if (!document.hidden && deferred) showRewards(deferred.api, deferred);
  }
  window.addEventListener('pageshow',resume);
  document.addEventListener('visibilitychange',resume);
  window.OddCelebration = { showRewards, newPull, afterRewards };
})();
