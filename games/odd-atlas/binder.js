(() => {
  'use strict';

  const illustratorIds = new Set(['luna', 'aurora', 'nautilus', 'orrery']);
  const legacyArchiveIds = new Set(['chladni', 'camera', 'voyager']);
  const fullArtIds = ['slinky', 'hotair', 'discoball', 'dodo', 'opal', 'pulsar'];
  const finishNames = { Standard: 'Standard', Holographic: 'Holographic', Illustrator: 'Illustrator Edition', Archive: 'Archive Edition', 'Full Art': 'Full Art' };
  const rarityColors = { Common: '#808a92', Uncommon: '#498b65', Rare: '#477fc4', Mythic: '#9567be', Exclusive: '#ad925d' };
  const glyphs = {
    archive: '<path d="M5.5 7.5 12 4.2l6.5 3.3v8.9L12 20l-6.5-3.6z"/><path d="m5.7 8.2 6.3 3.3 6.3-3.3M12 11.5v7.9M8.7 6l6.7 3.5"/>',
    book: '<path d="M3.5 5.8c3.4-.8 6.2-.1 8.5 1.6 2.3-1.7 5.1-2.4 8.5-1.6v13c-3.3-.8-6.1-.1-8.5 1.6-2.4-1.7-5.2-2.4-8.5-1.6z"/><path d="M12 7.4v13"/>',
    'after-dark': '<path d="m12 2 1.6 6.3L20 10l-6.4 1.7L12 18l-1.7-6.3L4 10l6.3-1.7z"/><path d="m19 15 .7 2.4L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.6z"/>',
    'natural-history': '<path d="M5.3 19.3c5.5.3 12.7-3.3 13.3-14.5C11.8 6.3 3.3 8.4 5.3 19.3Z"/><path d="M4 21c2.5-4.4 6.9-8.4 11.5-12.8M7.9 15.8l-.4-4m3.2.9 3.8-.3"/>',
    'human-ingenuity': '<circle cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="2.3"/><path d="m16.4 6.5-2.5 4.1m-3.7 2.8-2.7 4M12 2v2m10 8h-2M12 22v-2M2 12h2"/>',
    'special-collections': '<circle cx="12" cy="10" r="6.4"/><path d="m8 15-1.5 7 5.5-2.6 5.5 2.6-1.5-7m-4-8 .8 2.2 2.4.2-1.9 1.5.6 2.4-1.9-1.3-2 1.3.7-2.4L8.8 9.4l2.4-.2z"/>',
    'press-inserts': '<rect x="5" y="3.4" width="12" height="15.5" rx="1.2"/><path d="m17 6.6 2.5.5-.3 14-11.2-1.3M8 8h6M8 11h6M8 14h3"/>',
    'desk-drawer': '<path d="M3 10h18v9H3zM3 10l2.5-5h13L21 10m-11 4h4"/>',
    'field-trip': '<path d="m2 18 6-10 4 7 3-5 7 8z"/><circle cx="16.5" cy="5.5" r="2"/>',
    'side-quests': '<circle cx="12" cy="12" r="9"/><path d="m15.8 7.5-2.1 6-5.5 3 2.1-6z"/>',
    lock: '<rect x="5.7" y="10.7" width="12.6" height="9.5" rx="2"/><path d="M8.3 10.5V7.7a3.7 3.7 0 1 1 7.4 0v2.8"/>',
    exit: '<path d="m6 6 12 12M18 6 6 18"/>',
    'empty-mark': '<path d="m12 1.5 8.7 10.2L12 22.5 3.3 11.7z"/><path d="m12 6.8 3.9 5L12 17.2l-3.9-5.4z"/><path d="M12 1.5v5.3m8.7 4.9h-4.8M12 22.5v-5.3m-8.7-5.5h4.8"/>',
    foil: '<path d="m13 3 1.8 6.2L21 11l-6.2 1.8L13 19l-1.8-6.2L5 11l6.2-1.8z"/><path d="m5.3 16 .7 2.2 2.2.7-2.2.6-.7 2.2-.6-2.2-2.2-.6 2.2-.7z"/>'
  };

  function el(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function glyph(name, className) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.4');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    if (className) svg.setAttribute('class', className);
    svg.innerHTML = glyphs[name] || glyphs.book;
    return svg;
  }

  const sets = () => window.ODD_SETS || [];
  const cards = () => window.ODD_CARDS || [];
  const cardById = id => cards().find(card => card.id === id);
  const exclusive = card => card?.source === 'story' || card?.source === 'mastery';
  const archiveEligible = () => new Set([...legacyArchiveIds, ...cards().filter(exclusive).map(card => card.id)]);
  const serial = card => String(card.number).padStart(3, '0');
  const owned = (api, id) => api.owned(id);
  const holdings = (api, id) => api.state.collection[id] || {};

  // A typeset print has room for one sentence; its reader carries the full lead.
  const printLeads = {
    luna: 'The long tails of this green silk moth can deflect a hunting bat’s strike.',
    aurora: 'Charged particles excite gases high in the atmosphere, lighting the polar sky.',
    firefly: 'Many fireflies use the timing of a flash to recognize a potential mate.',
    pulsar: 'A telescope detects a pulse each time this spinning star’s beam crosses Earth.',
    chladni: 'Sand gathers along the still lines of a vibrating metal plate.',
    lighthouse: 'Stepped rings of glass focus a beam with less glass than a thick lens.',
    ammonite: 'Chambered fossil shells are the remains of ancient relatives of squid.',
    axolotl: 'This aquatic salamander usually keeps its feathery gills into adulthood.',
    coelacanth: 'Known first from fossils, a living coelacanth was caught off South Africa in 1938.',
    nautilus: 'The animal lives in its newest shell chamber. Older chambers help it float.',
    opal: 'Orderly silica spheres give precious opal colors that change as it turns.',
    amber: 'Ancient tree resin can preserve the insects it trapped while still sticky.',
    astrolabe: 'A rotating star chart relates the height of a star to the time of night.',
    orrery: 'Gears move model planets around a miniature Sun at different speeds.',
    cyanotype: 'Sunlight turns exposed paper blue, leaving a pale print under an object.',
    camera: 'A pinhole projects an upside-down view of the outdoors onto a dark wall.',
    labyrinth: 'A classical labyrinth winds a single continuous path to its center.',
    voyager: 'Two spacecraft carry records of Earth’s images, music, voices, and sounds.',
    slinky: 'Gravity pulls one end of this spring after the other as it walks down steps.',
    bubblewrap: 'Sealed air bubbles cushion fragile objects inside a package.',
    cube: 'Turns of the cube scramble the colored squares on its six faces.',
    fortunecookie: 'A baker tucks a paper fortune into a warm, soft wafer before it hardens.',
    lavalamp: 'Wax rises through the liquid as it warms, then cools and sinks.',
    paperclip: 'Bent wire presses pages together, letting friction hold the stack in place.',
    wombat: 'A backward-facing pouch keeps dirt away from the young as a wombat digs.',
    sailingstones: 'Wind pushes thin sheets of ice against rocks, moving them across a lakebed.',
    hotair: 'Heated air lifts the balloon. A vent lets the pilot release it to descend.',
    discoball: 'Mirrored tiles scatter moving spots of light as the globe turns.',
    greatwave: 'Hokusai framed distant Mount Fuji beneath the crest of a towering wave.',
    funicular: 'Linked by a cable, a descending car helps pull another car uphill.',
    curling: 'Players sweep the ice to steer a sliding granite stone toward the house.',
    theremin: 'A player controls pitch and volume by moving their hands near two antennas.',
    moai: 'Rapa Nui sculptors carved these stone figures to represent ancestors.',
    dodo: 'This flightless relative of pigeons lived on the Indian Ocean island of Mauritius.',
    origami: 'A sequence of folds transforms a flat sheet into a three-dimensional figure.',
    jackalope: 'North American folklore gives this imaginary jackrabbit a pair of antlers.'
  };

  function factList(facts, className) {
    const list = el('dl', className);
    for (const [label, value] of facts) {
      const row = el('div', 'ob-fact-row');
      row.append(el('dt', '', label), el('dd', '', value));
      list.append(row);
    }
    return list;
  }

  function countCopies(copies) {
    return Object.keys(finishNames).reduce((total, kind) => total + (copies[kind] || 0), 0);
  }

  function finishFor(api, id) {
    const preferred = api.finish(id);
    return finishNames[preferred] ? preferred : 'Standard';
  }

  function addTilt(node) {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const reset = () => {
      node.classList.remove('ob-touching');
      for (const property of ['--ob-rx', '--ob-ry', '--ob-gx', '--ob-gy']) {
        node.style.removeProperty(property);
      }
    };
    const move = event => {
      const rect = node.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
      node.style.setProperty('--ob-rx', ((0.5 - y) * 10).toFixed(1) + 'deg');
      node.style.setProperty('--ob-ry', ((x - 0.5) * 12).toFixed(1) + 'deg');
      node.style.setProperty('--ob-gx', (x * 100).toFixed(1) + '%');
      node.style.setProperty('--ob-gy', (y * 100).toFixed(1) + '%');
      node.classList.add('ob-touching');
    };
    node.addEventListener('pointerdown', move, { passive: true });
    node.addEventListener('pointermove', move, { passive: true });
    node.addEventListener('pointerleave', reset);
    node.addEventListener('pointerup', reset);
    node.addEventListener('pointercancel', reset);
  }

  /** Create a scalable printed card. The caller owns its width and surrounding controls. */
  function cardFace(id, finish = 'Standard', opts = {}) {
    const card = cardById(id);
    if (!card) return el('div', 'ob-unavailable', 'Card unavailable');
    if (card.campaignFinish) return window.OACampaignCollection.cardFace(card,opts);
    const illustrator = finish === 'Illustrator' && illustratorIds.has(id);
    const holographic = finish === 'Holographic';
    const archive = finish === 'Archive' && (legacyArchiveIds.has(id) || exclusive(card));
    const fullArt = finish === 'Full Art' && fullArtIds.includes(id);
    const editionKey = fullArt ? 'Full Art' : illustrator ? 'Illustrator' : archive ? 'Archive' : holographic ? 'Holographic' : 'Standard';
    const set = sets().find(item => item.id === card.set);
    const name = set?.title || 'Odd Atlas';
    const face = el('div', 'ob-card' + (holographic ? ' ob-holographic' : '') + (illustrator ? ' ob-illustrator' : '') + (archive ? ' ob-archive' : '') + (fullArt ? ' ob-fullart' : '') + (opts.compact ? ' ob-compact' : ''));
    face.dataset.finish = editionKey;
    face.dataset.subject = id;
    face.dataset.rarity = card.rarity;
    if (exclusive(card)) face.dataset.origin = card.source;
    face.style.setProperty('--ob-rarity', rarityColors[card.rarity] || rarityColors.Common);

    const print = el('div', 'ob-print');
    const band = el('div', 'ob-band');
    const family = el('span', 'ob-family', name);
    family.prepend(glyph(card.set));
    const printNumber = fullArt ? 'FA.' + String(fullArtIds.indexOf(id) + 1).padStart(2, '0') + ' / ' : '';
    band.append(family, el('span', 'ob-card-serial', printNumber + '№ ' + serial(card)));
    const art = el('div', 'ob-art');
    const img = el('img', 'ob-illustration');
    img.src = fullArt ? 'assets/fullart/' + id + '.webp' : illustrator ? 'assets/illustrator/' + id + '.webp' : card.image;
    img.alt = (fullArt ? 'Full Art print of ' : illustrator ? 'Alternate illustration of ' : 'Illustration of ') + card.title;
    img.decoding = 'async';
    img.draggable = false;
    art.append(img);
    if (holographic) art.append(el('div', 'ob-art-foil'));
    if (illustrator) {
      if (!opts.compact) window.OddLivingArt?.animate(art, id);
      art.append(el('div', 'ob-alternate-light'));
    }
    if (archive) {
      const seal = el('div', 'ob-archive-seal');
      seal.setAttribute('aria-hidden', 'true');
      seal.append(glyph('archive'));
      art.append(seal);
    }
    const body = el('div', 'ob-card-body');
    const rarity = el('div', 'ob-card-rarity', card.rarity);
    rarity.prepend(el('i', 'ob-rarity-pip'));
    const note = window.ODD_ARTICLE_NOTES?.[id];
    const kicker = el('div', 'ob-print-kicker');
    kicker.append(rarity);
    if (note?.kind && note.kind.length <= 32) kicker.append(el('span', 'ob-print-kind', note.kind));
    body.append(kicker, el('div', 'ob-card-name', card.title),
      el('div', 'ob-card-desc', note?.shortLead || card.printLead || printLeads[id] || card.desc));
    if (note?.facts?.length) body.append(factList(note.facts.slice(0,2), 'ob-print-facts'));
    const bottom = el('div', 'ob-bottom');
    const edition = el('span', 'ob-finish', finishNames[editionKey]);
    if (holographic) edition.prepend(glyph('foil'));
    const source = el('a', 'ob-card-source', 'Wikipedia');
    source.href = card.url;
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    source.setAttribute('aria-label', 'Read ' + card.article + ' on Wikipedia (opens in a new tab)');
    const mark = el('span', 'ob-source-mark', '↗');
    mark.setAttribute('aria-hidden', 'true');
    source.append(mark);
    for (const type of ['pointerdown', 'pointerup', 'click']) source.addEventListener(type, event => event.stopPropagation());
    bottom.append(source, edition);
    print.append(band, art, body, bottom);
    face.append(print);
    if (opts.interactive !== false) addTilt(face);
    return face;
  }

  let activeSet;
  let filter = 'all';

  function setTab(set, api, selected, onClick) {
    const button = el('button', 'ob-set-tab' + (selected ? ' is-current' : ''));
    button.type = 'button';
    button.setAttribute('aria-pressed', String(selected));
    button.dataset.obSet = set.id;
    const list = cards().filter(c => c.set === set.id);
    const amount = list.filter(c => owned(api, c.id)).length;
    const count = el('span', 'ob-set-count', amount + ' / ' + list.length);
    button.append(glyph(set.id), el('span', 'ob-tab-label', set.title), count);
    button.onclick = onClick;
    return button;
  }

  function pocket(card, api) {
    const slot = el('div', 'ob-pocket');
    const number = '№ ' + serial(card);
    if (owned(api, card.id)) {
      slot.classList.add('is-filled');
      const button = el('button', 'ob-pocket-button');
      button.type = 'button';
      const finish = finishFor(api, card.id);
      const copies = countCopies(holdings(api, card.id));
      button.setAttribute('aria-label', card.title + ', ' + card.rarity + ', ' + finishNames[finish] + ', ' + copies + (copies === 1 ? ' copy. Inspect card.' : ' copies. Inspect card.'));
      const stack = el('div', 'ob-pocket-stack');
      const face = cardFace(card.id, finish, { interactive: false, compact: true });
      stack.append(button, face);
      if (copies > 1) stack.append(el('span', 'ob-copies', '×' + copies));
      button.addEventListener('click', () => api.inspect(card.id));
      slot.append(stack);
    } else {
      const cardback = el('div', 'ob-card-back');
      cardback.setAttribute('role', 'img');
      cardback.setAttribute('aria-label', 'Card ' + serial(card) + ', undiscovered');
      const middle = el('span', 'ob-back-center');
      middle.append(glyph('empty-mark'), el('span', '', 'Undiscovered'));
      cardback.append(el('span', 'ob-back-number', number), middle);
      slot.append(cardback);
    }
    return slot;
  }

  function render(container, api) {
    const allSets = sets();
    if (!allSets.length) return;
    let set = allSets.find(item => item.id === activeSet) || allSets[0];
    activeSet = set.id;
    const group = cards().filter(c => c.set === set.id);
    const acquired = group.filter(c => owned(api, c.id)).length;
    const totalOwned = window.OACampaignCollection.subjectCount(cards(),api.owned);
    const book = el('section', 'ob-binder');
    book.setAttribute('aria-label', 'Collection binder');

    const top = el('div', 'ob-binder-heading');
    const label = el('h1', 'ob-page-title', 'Collection binder');
    const total = el('div', 'ob-binder-total');
    total.append(el('b', '', String(totalOwned)), el('span', '', ' / ' + window.OACampaignCollection.subjectCount(cards())), el('small', '', 'Collected'));
    const decks = el('button','btn btn-line','My decks');
    decks.type='button'; decks.onclick=()=>window.OddDecks.open(api);
    const tools=el('div','binder-tools');const sell=el('button','btn btn-line','Sell extras');sell.type='button';sell.onclick=()=>window.OddCounter.open('sale',()=>render(container,api));
    tools.append(total,decks,sell);
    const campaignLink=el('a','btn btn-line','Story collection');
    campaignLink.href='#binder/campaign';
    tools.append(campaignLink);
    top.append(label, tools);

    const previousTabScroll = container.querySelector('.ob-set-tabs')?.scrollLeft || 0;
    const tabs = el('div', 'ob-set-tabs');
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', 'Choose a set');
    allSets.forEach(item => tabs.append(setTab(item, api, item.id === set.id, () => {
      activeSet = item.id;
      render(container, api);
      Array.from(container.querySelectorAll('[data-ob-set]')).find(b => b.dataset.obSet === item.id)?.focus({ preventScroll: true });
    })));

    const page = el('section', 'ob-sheet');
    page.setAttribute('aria-label', set.title);
    const rail = el('div', 'ob-rail');
    rail.setAttribute('aria-hidden', 'true');
    rail.append(el('i'), el('i'), el('i'));
    const sheetHead = el('div', 'ob-sheet-head');
    const titles = el('div', 'ob-sheet-titles');
    const heading = el('div', 'ob-set-heading');
    heading.append(el('h2', '', set.title));
    if (acquired === group.length && group.length) heading.append(el('span', 'ob-mastered', 'Complete'));
    titles.append(heading);
    if (set.description) titles.append(el('p', '', set.description));
    const filters = el('div', 'ob-filters');
    filters.setAttribute('role', 'group');
    filters.setAttribute('aria-label', 'Show pockets');
    for (const [key, text] of [['all', 'All pockets'], ['owned', 'Collected']]) {
      const btn = el('button', key === filter ? 'is-current' : '', text);
      btn.type = 'button';
      btn.dataset.obFilter = key;
      btn.setAttribute('aria-pressed', String(key === filter));
      btn.onclick = () => {
        filter = key;
        render(container, api);
        container.querySelector('[data-ob-filter="' + key + '"]')?.focus({ preventScroll: true });
      };
      filters.append(btn);
    }
    sheetHead.append(titles, filters);
    page.append(rail, sheetHead);
    const visible = filter === 'owned' ? group.filter(c => owned(api, c.id)) : group;
    if (visible.length) {
      const grid = el('div', 'ob-grid');
      visible.forEach(card => grid.append(pocket(card, api)));
      page.append(grid);
    } else {
      const empty = el('div', 'ob-no-cards');
      empty.append(glyph('book'), el('p', '', 'Your first ' + set.title + ' card will appear here.'));
      const button = el('button', '', 'Show all pockets');
      button.type = 'button';
      button.onclick = () => {
        filter = 'all';
        render(container, api);
        container.querySelector('[data-ob-filter="all"]')?.focus({ preventScroll: true });
      };
      empty.append(button);
      page.append(empty);
    }
    const foot = el('div', 'ob-sheet-footer');
    const pips = el('span', 'ob-page-dots');
    pips.setAttribute('aria-hidden', 'true');
    group.forEach(c => pips.append(el('i', owned(api, c.id) ? 'is-filled' : '')));
    foot.append(pips, el('span', '', acquired + ' of ' + group.length + ' collected'));
    page.append(foot);
    const core = cards().filter(item => !item.source && !item.packOnly);
    const indexed = core.filter(item => owned(api, item.id)).length;
    const album = el('div', 'ob-index-meter');
    album.setAttribute('aria-label', 'Midnight Index album, ' + indexed + ' of ' + core.length + ' articles');
    const indexHead = el('span', 'ob-index-head');
    indexHead.append(el('strong', '', 'Midnight Index'), el('span', '', indexed + ' / ' + core.length));
    const gauge = el('progress', '');
    gauge.max = core.length || 1;
    gauge.value = indexed;
    gauge.setAttribute('aria-label', 'Midnight Index album progress');
    album.append(indexHead, gauge);
    const editions = el('div', 'ob-edition-counts');
    editions.setAttribute('aria-label', 'Special editions across all sets');
    for (const [kind, eligible] of [['Illustrator', illustratorIds], ['Archive', archiveEligible()], ['Full Art', fullArtIds]]) {
      const count = [...eligible].filter(id => (holdings(api, id)[kind] || 0) > 0).length;
      const value = el('span', 'ob-edition-count');
      value.append(el('span', '', kind + ' editions'), el('b', '', count + '/' + (eligible.size || eligible.length)));
      editions.append(value);
    }
    const setNavigator = el('div', 'ob-set-navigator');
    const setCaption = el('div', 'ob-set-caption');
    setCaption.append(el('span', '', 'Sets'), el('span', '', String(allSets.indexOf(set) + 1) + ' of ' + allSets.length));
    setNavigator.append(setCaption, tabs);
    book.append(top, album, editions, setNavigator, page);
    container.replaceChildren(book);
    if (tabs.scrollWidth > tabs.clientWidth) {
      tabs.scrollLeft = previousTabScroll;
      const current = tabs.querySelector('.is-current').getBoundingClientRect();
      const view = tabs.getBoundingClientRect();
      if (current.right > view.right) tabs.scrollLeft += current.right - view.right + 6;
      else if (current.left < view.left) tabs.scrollLeft -= view.left - current.left + 6;
    }
  }

  let dismissActive;

  function isRevealedPull(id, finish, pending, ticket) {
    if (!pending?.torn || !pending.extracted || !pending.faceUp) return false;
    if (ticket != null && pending.ticket !== ticket) return false;
    const pull = pending.cards[pending.index];
    return pull?.id === id && pull.finish === finish;
  }

  function inspect(id, api, requestedFinish, options = {}) {
    const card = cardById(id);
    const fromPack = options.pending === true;
    const canRead = () => fromPack
      ? isRevealedPull(id, requestedFinish, api.state.pending, options.ticket)
      : owned(api, id);
    if (!card || !canRead()) return;
    if (card.campaignFinish || card.campaignCompanion) return window.OACampaignCollection.inspect(id,api,requestedFinish,options);
    if (dismissActive) dismissActive();
    const copies = holdings(api, id);
    const returnFocus = document.activeElement;
    const dialog = el('dialog', 'ob-inspector');
    window.OddEngine.inspected(id);
    dialog.setAttribute('aria-labelledby', 'ob-inspector-heading');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('role', 'dialog');
    const panel = el('div', 'ob-inspector-panel');
    const close = el('button', 'ob-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close card details');
    close.append(glyph('exit'));

    const holder = el('div', 'ob-inspector-face');
    let finish = fromPack || copies[requestedFinish] > 0 ? requestedFinish : finishFor(api, id);
    const credit = el('div', 'ob-art-credit');
    const faceFrame = el('div', 'ob-face-frame');
    const zoom = el('button', 'ob-zoom', 'Enlarge card');
    zoom.type = 'button';
    zoom.setAttribute('aria-expanded', 'false');
    zoom.onclick = () => {
      const expanded = panel.classList.toggle('is-art-expanded');
      zoom.setAttribute('aria-expanded', String(expanded));
      zoom.textContent = expanded ? 'Reduce card' : 'Enlarge card';
    };
    holder.append(faceFrame, zoom, credit);
    const display = () => {
      faceFrame.replaceChildren(cardFace(id, finish));
      credit.textContent = finish === 'Full Art' ? 'Full Art · Original AI-illustrated collector’s print' : finish === 'Illustrator' ? 'AI-illustrated alternate art' : 'Original illustration';
    };
    display();
    const details = el('div', 'ob-details');
    const head = el('header', 'ob-article-head');
    const set = sets().find(item => item.id === card.set);
    const setLabel = el('div', 'ob-detail-set', (set?.title || 'Odd Atlas') + ' · № ' + serial(card));
    setLabel.prepend(glyph(card.set));
    const title = el('h2', 'ob-detail-title', card.title);
    title.id = 'ob-inspector-heading';
    const note = window.ODD_ARTICLE_NOTES?.[id];
    head.append(setLabel, title);
    if (note?.kind) head.append(el('p', 'ob-kind', note.kind));
    details.append(el('p', 'ob-detail-desc', card.desc));
    if (note?.facts?.length) details.append(factList(note.facts, 'ob-article-facts'));
    if (note?.section && note.text) {
      const section = el('section', 'ob-article-section');
      section.append(el('h3', '', note.section), el('p', '', note.text));
      details.append(section);
    }
    if (card.fact) {
      const fact = el('div', 'ob-fact');
      fact.append(el('h3', '', 'Field note'), el('p', '', card.fact));
      details.append(fact);
    }

    const link = el('a', 'ob-wiki', 'Read on Wikipedia');
    link.setAttribute('aria-label', 'Read ' + card.article + ' on Wikipedia (opens a new tab)');
    link.href = note?.fragment ? card.url.split('#')[0] + '#' + encodeURIComponent(note.fragment.replaceAll(' ', '_')) : card.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.prepend(glyph('book'));
    details.append(link);

    const data = window.ODD_READERSHIP;
    if (exclusive(card)) {
      const source = el('div', 'ob-acquisition');
      const origin = card.completesSet === 'midnight-index' ? { title: 'Midnight Index' } : sets().find(item => item.id === card.completesSet);
      source.append(el('span', 'ob-detail-label', 'Acquisition'), el('span', '', card.source === 'mastery' && origin ? 'Earned by completing ' + origin.title + '.' : 'Earned in the story.'));
      details.append(source);
    }
    if (!exclusive(card) && data?.verified && Number.isFinite(card.readership) && data.period) {
      const stat = el('div', 'ob-reader-stat');
      stat.append(el('span', 'ob-detail-label', 'Article readership · ' + card.rarity));
      const value = el(card.readershipUrl ? 'a' : 'span', '', card.readership.toLocaleString('en-US') + ' views');
      if (card.readershipUrl) {
        value.href = card.readershipUrl;
        value.target = '_blank';
        value.rel = 'noopener noreferrer';
      }
      stat.append(value, el('small', '', card.readershipPeriod || data.period));
      if (!card.packOnly && Number.isInteger(card.readershipRank)) {
        const ranked = cards().filter(item => !exclusive(item) && !item.packOnly && Number.isInteger(item.readershipRank)).length;
        stat.append(el('small', 'ob-reader-rank', 'Ranked ' + card.readershipRank + ' of ' + ranked + ' by views in this edition.'));
      }
      details.append(stat);
    }
    const visibleFinishes = Object.keys(finishNames).filter(type => copies[type] > 0 || (fromPack && requestedFinish === type));
    const tray = el('div', 'ob-finish-tray');
    const ownership = el('div', 'ob-ownership');
    const updateOwnership = () => {
      const inBinder = copies[finish] || 0;
      const readingPull = fromPack && finish === requestedFinish;
      ownership.textContent = readingPull
        ? 'In the open pack · ' + (inBinder ? inBinder + ' already in binder' : 'awaiting filing')
        : inBinder + (inBinder === 1 ? ' copy' : ' copies') + ' in your binder';
    };
    updateOwnership();
    if (visibleFinishes.length > 1) {
      tray.append(el('div', 'ob-detail-label', 'Printings'));
      const controls = el('div', 'ob-finish-choices');
      controls.setAttribute('role', 'group');
      controls.setAttribute('aria-label', 'Select a printing');
      for (const kind of visibleFinishes) {
        const b = el('button', '', finishNames[kind]);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(kind === finish));
        b.onclick = () => {
          finish = kind;
          display();
          updateOwnership();
          for (const button of controls.children) button.setAttribute('aria-pressed', String(button === b));
        };
        controls.append(b);
      }
      tray.append(controls);
    } else {
      tray.append(el('span', 'ob-detail-label', 'Printing'), el('div', 'ob-one-finish', finishNames[finish]));
    }
    tray.append(ownership);
    details.append(tray);
    panel.append(close, head, holder, details);
    dialog.append(panel);
    document.body.append(dialog);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    let closed = false;
    function dismiss() {
      if (closed) return;
      closed = true;
      const cardRect = options.onDismiss ? faceFrame.getBoundingClientRect() : undefined;
      dialog.removeEventListener('close', dismiss);
      window.removeEventListener('storage', closeOnSaveChange);
      if (dialog.open && typeof dialog.close === 'function') dialog.close();
      dialog.remove();
      document.body.style.overflow = previousOverflow;
      dismissActive = undefined;
      if (returnFocus?.isConnected) returnFocus.focus?.({ preventScroll: true });
      options.onDismiss?.(cardRect);
    }
    // Another window can file a pack or replace its save while this reader is open.
    function closeOnSaveChange(event) {
      if (event.key !== 'odd-atlas.collection.v1' && event.key !== null) return;
      const updated = holdings(api, id);
      if (!canRead() || Object.keys(finishNames).some(type => (updated[type] || 0) !== (copies[type] || 0))) dismiss();
    }
    window.addEventListener('storage', closeOnSaveChange);
    dismissActive = dismiss;
    close.onclick = dismiss;
    dialog.addEventListener('close', dismiss);
    dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
    dialog.addEventListener('click', event => { if (event.target === dialog) dismiss(); });
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); dismiss(); return; }
      if (event.key !== 'Tab') return;
      const items = Array.from(dialog.querySelectorAll('button:not([disabled]), a[href]'));
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    close.focus({ preventScroll: true });
    return dismiss;
  }

  function selectSet(id) {
    if (!sets().some(set => set.id === id)) return false;
    activeSet = id;
    filter = 'all';
    return true;
  }

  window.OddBinder = { render, inspect, cardFace, selectSet };
})();
