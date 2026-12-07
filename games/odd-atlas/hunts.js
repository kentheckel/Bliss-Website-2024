(() => {
  'use strict';

  let active = null;
  const engine = () => window.OddEngine;
  const packs = () => window.OddMerch.editions;
  const setTitle = id => window.ODD_SETS.find(set => set.id === id)?.title || '';
  const poolFor = pack => engine().poolFor(pack.id);
  const owned = card => Boolean(engine().owned(card.id));

  function subjects() {
    const eligible = new Set(packs().flatMap(pack => poolFor(pack).map(card => card.id)));
    return window.ODD_CARDS.filter(card => eligible.has(card.id));
  }

  function routes(card) {
    const available = packs().map(pack => ({ pack, pool: poolFor(pack) }))
      .filter(({ pool }) => pool.some(item => item.id === card.id));
    for (const route of available) {
      const missing = route.pool.filter(item => !owned(item));
      const priority = route.pack.focusSet ? missing.filter(item => item.set === route.pack.focusSet) : [];
      const first = priority.length ? priority : missing;
      route.certain = !route.pack.atlas && first.length === 1 && first[0].id === card.id;
    }
    function order(route) {
      if (route.certain) return route.pack.price;
      // An insert belongs to its whole press. All focus packs also carry it,
      // but their reserved slots favor a base set, never the press insert.
      if (card.packOnly) return route.pack.id === card.packOnly ? 10 : 30;
      if (route.pack.focusSet === card.set) return 10;
      if (!route.pack.price) return 20;
      return route.pack.focusSet ? 40 : 30;
    }
    return available.sort((a, b) => order(a) - order(b) || a.pack.price - b.pack.price);
  }

  function recommend(id) {
    const card = subjects().find(subject => subject.id === id);
    return card ? routes(card)[0]?.pack || null : null;
  }

  const clean = text => String(text).normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const price = pack => engine().stock().stock[pack.id] ? 'In pocket' : engine().state.pocket.unlocked.includes(pack.id) ? 'Available to equip' : 'Store unlock';
  function element(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function button(cls, name, fn) {
    const node = element('button', cls, name);
    node.type = 'button';
    node.addEventListener('click', fn);
    return node;
  }

  function open(api, options = {}) {
    if (active) return active;
    const catalog = subjects().sort((a, b) => a.title.localeCompare(b.title));
    const byId = new Map(catalog.map(card => [card.id, card]));
    const norm = new Map(catalog.map(card => [card.id, [clean(card.title), clean(card.article)]]));
    const current = () => byId.get(engine().state.hunt);
    const trigger = document.activeElement;
    let query = '', filter = 'All', listVisible = false, selected = null, limit=40;
    let focusOnReturn = null, disposed = false, closing = false, afterClose = null, backTimer = 0;
    const dialog = element('dialog', 'oh-dialog');
    dialog.setAttribute('aria-labelledby', 'oh-title');
    const frame = element('div', 'oh-frame');
    const head = element('header', 'oh-head');
    const title = element('h2', 'oh-title', 'Article hunt');
    title.id = 'oh-title';
    title.tabIndex = -1;
    const dismiss = button('oh-close', '×', () => close());
    dismiss.setAttribute('aria-label', 'Close article hunt');
    head.append(title, dismiss);
    const body = element('div', 'oh-body');
    const announce = element('p', 'oh-sr');
    announce.setAttribute('role', 'status');
    announce.setAttribute('aria-live', 'polite');
    frame.append(head, body, announce);
    dialog.append(frame);
    document.body.append(dialog);

    // A same-URL entry lets iPhone's Back gesture dismiss only the sheet.
    const handle = 'odd-hunt-' + Date.now();
    let pushed = false;
    try {
      history.pushState({ ...history.state, oddHunt: handle }, '', location.href);
      pushed = true;
    } catch { /* Native dialog dismissal still works. */ }

    function finishClose() {
      if (disposed) return;
      disposed = true;
      clearTimeout(backTimer);
      window.removeEventListener('popstate', back);
      window.removeEventListener('storage', storageChanged);
      dialog.remove();
      active = null;
      const destination = afterClose;
      if (destination) destination();
      else if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      else document.querySelector('[data-hunt], [data-open-hunt], #main')?.focus({ preventScroll: true });
    }
    function close(action) {
      if (disposed || closing) return;
      closing = true;
      afterClose = action || null;
      if (dialog.open) dialog.close();
      if (pushed && history.state?.oddHunt === handle) {
        backTimer = setTimeout(finishClose, 500);
        try { history.back(); } catch { finishClose(); }
      } else finishClose();
    }
    function back() {
      if (history.state?.oddHunt === handle) return;
      pushed = false;
      if (dialog.open) dialog.close();
      finishClose();
    }
    function storageChanged() {
      if (!closing && !disposed) {
        if (selected) detail(selected, false);
        else search(false);
      }
    }
    window.addEventListener('popstate', back);
    window.addEventListener('storage', storageChanged);
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    dialog.addEventListener('close', () => { if (!closing && !disposed) close(); });
    dialog.addEventListener('click', event => { if (event.target === dialog) close(); });

    function setGoal(card) {
      const next = card?.id ?? null;
      engine().setHunt(next);
      if ((engine().state.hunt || null) !== next) {
        announce.textContent = 'The hunt could not be updated.';
        return false;
      }
      options.onChange?.();
      announce.textContent = card ? 'Now tracking ' + card.title + '.' : 'Article hunt cleared.';
      return true;
    }

    function showCard(card) {
      focusOnReturn = card.id;
      detail(card, true);
    }

    function search(focus = false) {
      selected = null;
      title.textContent = 'Article hunt';
      body.replaceChildren();
      const tracked = current();
      if (tracked) {
        const goal = element('section', 'oh-goal');
        const copy = element('div');
        copy.append(element('span', 'oh-eyebrow', owned(tracked) ? 'Tracked · collected' : 'Current hunt'));
        const inspect = button('oh-goal-title', tracked.title, () => showCard(tracked));
        copy.append(inspect);
        const clear = button('oh-quiet', 'Clear', () => {
          if (setGoal(null)) search(true);
        });
        clear.setAttribute('aria-label', 'Clear hunt for ' + tracked.title);
        goal.append(copy, clear);
        body.append(goal);
      }
      const found = catalog.filter(owned).length;
      const label = element('label', 'oh-label', 'Find an article');
      label.htmlFor = 'oh-query';
      const input = element('input', 'oh-query');
      input.id = 'oh-query';
      input.type = 'search';
      input.placeholder = 'Search by article name';
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.enterKeyHint = 'search';
      input.value = query;
      const count = element('p', 'oh-count', found + ' collected · ' + (catalog.length - found) + ' missing from packs');
      const filterBar = element('div', 'oh-filters');
      filterBar.setAttribute('role', 'group');
      filterBar.setAttribute('aria-label', 'Filter articles');
      const results = element('div', 'oh-results');
      const resultCount = element('p', 'oh-sr');
      resultCount.setAttribute('role', 'status');
      const controls = new Map();
      for (const name of ['All','Missing','Collected']) {
        const control = button('oh-filter', name, () => { filter = name; renderResults(); });
        controls.set(name, control);
        filterBar.append(control);
      }
      body.append(label, input, count, filterBar, results, resultCount);

      function renderResults() {
        const q = clean(query), revealed = Boolean(q) || listVisible;
        for (const [name, control] of controls) control.setAttribute('aria-pressed', String(name === filter));
        filterBar.hidden = !revealed;
        results.replaceChildren();
        if (!revealed) {
          const reveal = button('oh-browse', 'Reveal all ' + catalog.length + ' article names', () => {
            listVisible = true;
            renderResults();
            filterBar.querySelector('button')?.focus({ preventScroll: true });
          });
          results.append(reveal);
          resultCount.textContent = '';
          return;
        }
        const matches = catalog.filter(card => {
          const fields = norm.get(card.id);
          return (!q || fields.some(s => s.includes(q))) && (filter === 'All' || (filter === 'Collected') === owned(card));
        });
        resultCount.textContent = matches.length + (matches.length === 1 ? ' article found.' : ' articles found.');
        if (!matches.length) {
          results.append(element('p','oh-empty', q ? 'No matching pack articles. Try a different name or filter.' : 'No articles in this filter yet.'));
        }
        for (const card of matches.slice(0,limit)) {
          const row = button('oh-result', '', () => showCard(card));
          row.dataset.subject = card.id;
          const copy = element('div', 'oh-result-copy');
          copy.append(element('strong', '', card.title), element('small', '', card.packOnly
            ? packs().find(pack => pack.id === card.packOnly).title + ' press insert' : setTitle(card.set)));
          row.append(copy, element('span', 'oh-status', current()?.id === card.id ? 'Tracking' : owned(card) ? 'Collected' : 'Missing'));
          results.append(row);
        }
        if(matches.length>limit)results.append(button('oh-browse','Show more articles',()=>{limit+=40;renderResults();}));
        if (listVisible) {
          results.append(button('oh-browse', 'Hide article list', () => {
            listVisible = false; query = ''; filter = 'All'; input.value = '';
            renderResults(); input.focus({ preventScroll: true });
          }));
        }
      }
      input.addEventListener('input', () => { query = input.value; limit=40; renderResults(); });
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
          const first = results.querySelector('.oh-result');
          if (first) { event.preventDefault(); first.click(); }
        }
      });
      renderResults();
      if (focus) {
        const last = focusOnReturn && results.querySelector('[data-subject="' + focusOnReturn + '"]');
        (last || input).focus({ preventScroll: true });
      }
    }

    function routeReason(card, route) {
      const { pack, pool } = route;
      if (pack.atlas) return pack.family+' shelf · '+pool.length+' eligible articles.';
      if (route.certain) return 'This is the only possible new article in the pack’s guaranteed discovery slot.';
      if (card.packOnly && !pack.parent) return 'This pack carries the exclusive article.';
      if (card.packOnly) return 'Shares this press insert with ' + packs().find(p => p.id === pack.parent).title + '.';
      if (pack.focusSet === card.set) {
        const group = pool.filter(item => item.set === card.set);
        return 'Four distinct articles from the ' + group.length + ' in ' + setTitle(card.set) + '.';
      }
      if (pack.id === 'transit') return 'Mixes the Lost in Transit collection with inventions and desk-drawer finds.';
      if (pack.id === 'midnight') return 'Draws from all six regular sets.';
      if (pack.focusSet) return 'This article can appear in the three slots outside ' + setTitle(pack.focusSet) + '.';
      return 'Both family sets and their press insert share the seven slots.';
    }

    function detail(card, focus) {
      selected = card;
      body.replaceChildren();
      title.textContent = 'Article hunt';
      const returnToSearch = button('oh-back', 'Back to article search', () => search(true));
      const heading = element('h3', 'oh-article', card.title);
      heading.tabIndex = -1;
      const label = (card.packOnly ? 'Press insert' : setTitle(card.set)) + ' · ' + (owned(card) ? 'Collected' : 'Missing');
      const marker = element('p','oh-eyebrow',label);
      const isTracked = current()?.id === card.id;
      const track = button('oh-track', isTracked ? 'Clear hunt' : 'Track article', () => {
        if (setGoal(isTracked ? null : card)) {
          detail(card, false);
          body.querySelector('.oh-track')?.focus({ preventScroll: true });
        }
      });
      const article = element('a', 'oh-source', 'Wikipedia article');
      article.href = card.url;
      article.target = '_blank';
      article.rel = 'noopener noreferrer';
      const actions = element('div','oh-actions');
      actions.append(track, article);
      body.append(returnToSearch, marker, heading, actions);

      const eligible = routes(card);
      const list = element('div','oh-routes');
      for (const [index, route] of eligible.entries()) {
        const { pack } = route;
        if (index === 1) list.append(element('h4', 'oh-other-heading', 'Also found in'));
        const entry = element('section', index === 0 ? 'oh-route oh-best' : 'oh-route');
        const desc = element('div', 'oh-route-copy');
        if (index === 0) desc.append(element('span','oh-eyebrow','Recommended pack'));
        const name = element('strong','oh-pack-name',pack.title);
        const tag = element('span','oh-price',price(pack));
        const line = element('div','oh-route-title');
        line.append(name,tag);
        desc.append(line,element('p','oh-reason',routeReason(card,route)));
        const choose = button(index === 0 ? 'oh-choose oh-primary' : 'oh-choose', index === 0 ? 'Choose pack' : 'Choose', () => {
          close(() => options.selectPack?.(pack.id));
        });
        choose.setAttribute('aria-label', 'Choose ' + pack.title + ', ' + price(pack));
        entry.append(desc,choose);
        list.append(entry);
      }
      body.append(list);
      body.scrollTop = 0;
      if (focus) heading.focus({ preventScroll: true });
    }

    search();
    dialog.showModal();
    // Keeping the keyboard closed leaves the current goal and reveal choice
    // visible on small phones. The search input follows the close button.
    title.focus({ preventScroll: true });
    active = close;
    return close;
  }
  window.OddHunts = { open, recommend };
})();
