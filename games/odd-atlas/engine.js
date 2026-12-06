(() => {
  'use strict';

  const storageKey = window.OddAccount?.storageKey || 'odd-atlas.collection.v1';
  const pocket = window.OddPocket;
  const exchange = window.OddExchange;
  // Keep this key stable: old open tabs protect versions they cannot read.
  const version = 6;
  const packSize = 7;
  const backupPrefix = 'ODDATLAS6.';
  const supportedPrefixes = [backupPrefix, 'ODDATLAS5.', 'ODDATLAS4.', 'ODDATLAS3.', 'ODDATLAS2.', 'ODDATLAS1.'];
  const cards = window.ODD_CARDS;
  const isExclusive = card => card.source === 'story' || card.source === 'mastery';
  const baseCards = cards.filter(card => !card.source && !card.packOnly);
  const archiveIds = new Set(['chladni', 'camera', 'voyager', ...cards.filter(isExclusive).map(card => card.id)]);
  const packs = new Map(window.ODD_PACKS.map(pack => [pack.id, pack]));
  const packPools = new Map(window.ODD_PACKS.map(pack => {
    const paired = baseCards.filter(card => pack.sets.includes(card.set));
    const inserts = cards.filter(card => card.packOnly === (pack.parent || pack.id) && !isExclusive(card));
    return [pack.id, paired.concat(inserts)];
  }));
  const drawableIds = new Set([...packPools.values()].flat().map(card => card.id));
  const masteries = cards.filter(card => card.source === 'mastery').map(card => ({
    card, subjects: card.completesSet === 'midnight-index' ? baseCards : baseCards.filter(subject => subject.set === card.completesSet)
  }));
  const illustratorIds = new Set(['luna', 'aurora', 'nautilus', 'orrery']);
  const fullArtIds = new Set(['slinky', 'hotair', 'discoball', 'dodo', 'opal', 'pulsar']);
  const byId = new Map(cards.map(card => [card.id, card]));
  const weights = { Common: 12, Uncommon: 6, Rare: 2, Mythic: 1 };
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const isCount = value => Number.isSafeInteger(value) && value >= 0;
  const isFinish = (id, finish) => ((!byId.has(id) || !isExclusive(byId.get(id))) && (finish === 'Standard' || finish === 'Holographic')) ||
    (finish === 'Illustrator' && illustratorIds.has(id)) || (finish === 'Archive' && archiveIds.has(id)) ||
    (finish === 'Full Art' && fullArtIds.has(id));
  const safeKey = key => !['__proto__', 'constructor', 'prototype'].includes(key);
  const clone = value => JSON.parse(JSON.stringify(value));
  const validId = id => typeof id === 'string' && safeKey(id) && /^[a-z0-9][a-z0-9-]{0,63}$/.test(id);
  const validRewardKey = key => typeof key === 'string' && safeKey(key) && /^[a-zA-Z][a-zA-Z0-9:_.-]{0,95}$/.test(key);

  const state = { version, collection: {}, story: {}, packsOpened: 0, pending: null, sound: false,
    pocket: pocket.starter(), wallet: exchange.fresh(), rewards: {}, hunt: null };
  let storageAvailable = true;
  let protectedSave = false;
  let lastRaw;
  let savedStory = '{}';
  let savedSound = false;

  function safeStoryValue(value, depth = 0) {
    if (depth > 24) return false;
    if (Array.isArray(value)) return value.every(child => safeStoryValue(child, depth + 1));
    if (isObject(value)) return Object.entries(value).every(([key, child]) => safeKey(key) && safeStoryValue(child, depth + 1));
    return value === null || ['boolean', 'string'].includes(typeof value) || Number.isFinite(value);
  }

  function openingState(pack, savedVersion) {
    if (!Number.isInteger(pack.index) || pack.index < 0 || pack.index >= pack.cards.length || typeof pack.torn !== 'boolean') return null;
    const sealed = { index: 0, torn: false, edge: null, direction: null, extracted: false, faceUp: false };
    if (savedVersion === 1) {
      // The old reveal screen immediately showed the current face after tearing.
      if (pack.torn) return { index: pack.index, torn: true, edge: 'top', direction: 'right', extracted: true, faceUp: true };
      return pack.index === 0 ? sealed : null;
    }
    if (typeof pack.extracted !== 'boolean' || typeof pack.faceUp !== 'boolean') return null;
    if (!pack.torn) {
      return pack.index === 0 && !pack.extracted && !pack.faceUp && pack.edge === null && pack.direction === null ? sealed : null;
    }
    if (!['top', 'bottom'].includes(pack.edge) || !['left', 'right'].includes(pack.direction)) return null;
    if (!pack.extracted && (pack.index !== 0 || pack.faceUp)) return null;
    // V2 turned each card individually. A later index proves that the player
    // already turned the stack, even when their current card was still down.
    const faceUp = pack.faceUp || (savedVersion === 2 && pack.index > 0);
    if (pack.index > 0 && !faceUp) return null;
    return { index: pack.index, torn: true, edge: pack.edge, direction: pack.direction, extracted: pack.extracted, faceUp };
  }

  function parseSave(raw) {
    if (typeof raw !== 'string' || raw.length > 1_000_000) return null;
    try {
      const parsed = JSON.parse(raw);
      if (!isObject(parsed) || ![1, 2, 3, 4, 5, version].includes(parsed.version) || !isCount(parsed.packsOpened) || typeof parsed.sound !== 'boolean') return null;
      if (!isObject(parsed.collection) || !isObject(parsed.story) || !safeStoryValue(parsed.story)) return null;
      const collection = {};
      for (const [id, counts] of Object.entries(parsed.collection)) {
        if (!validId(id) || !isObject(counts)) return null;
        if (!isCount(counts.Standard) || !isCount(counts.Holographic)) return null;
        const illustrator = counts.Illustrator ?? 0;
        if (!isCount(illustrator) || (illustrator > 0 && byId.has(id) && !illustratorIds.has(id))) return null;
        const archive = counts.Archive ?? 0;
        if (!isCount(archive) || (archive > 0 && byId.has(id) && !archiveIds.has(id))) return null;
        const fullArt = counts['Full Art'] ?? 0;
        if (!isCount(fullArt) || (fullArt > 0 && byId.has(id) && !fullArtIds.has(id))) return null;
        collection[id] = { Standard: counts.Standard, Holographic: counts.Holographic, Illustrator: illustrator, Archive: archive, 'Full Art': fullArt };
      }
      const rewards = {};
      let hunt = null;
      let inventory = pocket.starter();
      if (parsed.version >= 4) {
        if (!isObject(parsed.rewards)) return null;
        if (parsed.version === 4) {
          if (!isCount(parsed.ink) || !isCount(parsed.inkSince)) return null;
          inventory = pocket.starter(parsed.ink, Math.min(parsed.inkSince, Date.now()));
        } else {
          if (!pocket.valid(parsed.pocket)) return null;
          inventory = parsed.pocket;
        }
        hunt = parsed.hunt ?? null;
        if (hunt !== null && !drawableIds.has(hunt)) return null;
        for (const [key, reward] of Object.entries(parsed.rewards)) {
          if (!validRewardKey(key) || !isObject(reward) || !validId(reward.id) || typeof reward.seen !== 'boolean') return null;
          if (!collection[reward.id]?.Archive) return null;
          rewards[key] = { id: reward.id, seen: reward.seen };
        }
      }
      let pending = null;
      if (parsed.pending !== null) {
        const p = parsed.pending;
        if (!isObject(p) || typeof p.ticket !== 'string' || p.ticket.length > 128 || !p.ticket.length) return null;
        if (!Array.isArray(p.cards) || (p.cards.length !== 3 && !(parsed.version >= 2 && p.cards.length === packSize))) return null;
        const packType = parsed.version < 4 ? 'midnight' : p.packType;
        const pool = packPools.get(packType);
        if (!pool || (p.cards.length !== packSize && packType !== 'midnight')) return null;
        const stages = openingState(p, parsed.version);
        if (!stages) return null;
        const ids = new Set();
        const pulls = [];
        for (const pull of p.cards) {
          if (!isObject(pull) || !pool.includes(byId.get(pull.id)) || ids.has(pull.id)) return null;
          if (pull.finish === 'Archive' || !isFinish(pull.id, pull.finish) || typeof pull.isNew !== 'boolean' || typeof pull.isNewFinish !== 'boolean') return null;
          ids.add(pull.id);
          pulls.push({ id: pull.id, finish: pull.finish, isNew: pull.isNew, isNewFinish: pull.isNewFinish });
        }
        const focusSet = packs.get(packType).focusSet;
        if (focusSet && pulls.filter(pull => byId.get(pull.id).set === focusSet).length !== 4) return null;
        pending = { ticket: p.ticket, packType, cards: pulls, ...stages };
      }
      const wallet=parsed.version<6 ? exchange.fresh() : parsed.wallet;
      if (!exchange.valid(wallet)) return null;
      return { version, wallet, collection, story: parsed.story, pending, packsOpened: parsed.packsOpened, sound: parsed.sound, pocket: inventory, rewards, hunt };
    } catch {
      return null;
    }
  }

  // Renderers may retain the story object between button presses.
  function setStory(story) {
    if (story === state.story) return;
    for (const key of Object.keys(state.story)) delete state.story[key];
    Object.assign(state.story, story);
  }

  function adopt(record) {
    state.collection = record.collection;
    state.pending = record.pending;
    state.packsOpened = record.packsOpened;
    state.sound = record.sound;
    state.pocket = record.pocket;
    state.wallet = record.wallet;
    state.rewards = record.rewards;
    state.hunt = record.hunt;
    setStory(record.story);
  }

  function preserveUnrecognized(raw) {
    if (!raw) return;
    protectedSave = true;
    storageAvailable = false;
  }

  function sync() {
    if (protectedSave) return;
    let raw;
    try {
      raw = window.localStorage.getItem(storageKey);
    } catch {
      storageAvailable = false;
      return;
    }
    if (raw === lastRaw) return;
    lastRaw = raw;
    const record = parseSave(raw);
    if (!record) {
      preserveUnrecognized(raw);
      return;
    }
    // Preserve a locally edited field until its caller invokes save(), even when
    // a second tab has just filed a pack or changed a different story field.
    const localStory = state.story;
    const previous = JSON.parse(savedStory);
    const nextStory = clone(record.story);
    for (const key of new Set([...Object.keys(localStory), ...Object.keys(previous)])) {
      if (JSON.stringify(localStory[key]) === JSON.stringify(previous[key])) continue;
      if (Object.hasOwn(localStory, key)) nextStory[key] = localStory[key];
      else delete nextStory[key];
    }
    const localSound = state.sound;
    const soundChanged = localSound !== savedSound;
    savedStory = JSON.stringify(record.story);
    savedSound = record.sound;
    adopt(record);
    setStory(nextStory);
    if (soundChanged) state.sound = localSound;
  }

  function persist(replace = false) {
    checkSets();
    exchange.payStories(state.wallet,state.story);
    if (protectedSave && !replace) return false;
    const raw = JSON.stringify(state);
    if (raw.length > 1_000_000) { storageAvailable = false; return false; }
    try {
      // Another tab can write after sync() but before this action commits.
      // Only an explicit, validated import may replace an unreadable save.
      const existing = window.localStorage.getItem(storageKey);
      if (!replace && existing && existing !== lastRaw && !parseSave(existing)) {
        preserveUnrecognized(existing);
        return false;
      }
      window.localStorage.setItem(storageKey, raw);
      if (raw !== lastRaw) window.OddAccount?.changed();
      protectedSave = false;
      storageAvailable = true;
      lastRaw = raw;
      savedStory = JSON.stringify(state.story);
      savedSound = state.sound;
      return true;
    } catch {
      storageAvailable = false;
      return false;
    }
  }

  function campaignTransaction(update) {
    sync();
    if (protectedSave) return false;
    const before = clone(state);
    try {
      const result = update(state, credit);
      if (result !== false && persist()) return result;
    } catch (error) {
      console.error('Unable to file the story reward.', error);
    }
    adopt(before);
    return false;
  }

  function save() {
    sync();
    return persist();
  }

  function owned(id) {
    const counts = state.collection[id];
    return Boolean(counts && (counts.Standard > 0 || counts.Holographic > 0 || counts.Illustrator > 0 || counts.Archive > 0 || counts['Full Art'] > 0));
  }

  function finish(id) {
    const counts = state.collection[id];
    if (counts?.['Full Art'] > 0) return 'Full Art';
    if (counts?.Illustrator > 0) return 'Illustrator';
    if (counts?.Archive > 0) return 'Archive';
    return counts?.Holographic > 0 ? 'Holographic' : 'Standard';
  }

  function credit(id, treatment) {
    const counts = state.collection[id] ?? (state.collection[id] = { Standard: 0, Holographic: 0, Illustrator: 0, Archive: 0, 'Full Art': 0 });
    counts[treatment] = Math.min(Number.MAX_SAFE_INTEGER, counts[treatment] + 1);
  }

  function grant(id, treatment = 'Standard') {
    if (!byId.has(id) || !isFinish(id, treatment)) return false;
    sync();
    credit(id, treatment);
    persist();
    return true;
  }

  function stock() { sync(); return pocket.view(state.pocket); }

  function equip(id) {
    sync();
    if (!packs.has(id)) return false;
    const bag=state.pocket;
    if (!bag.unlocked.includes(id)) {
      if (cards.filter(card=>owned(card.id)).length < pocket.unlockAt[id]) return false;
      bag.unlocked.push(id);
    }
    pocket.settle(bag);
    bag.equipped=id;
    return persist();
  }

  function upgrade() {
    sync();
    const next=pocket.nextUpgrade(state.pocket);
    if (!next || state.packsOpened<next.requirement) return false;
    pocket.settle(state.pocket);
    state.pocket.capacity=next.capacity;
    return persist();
  }

  function award(id, key) {
    if (Object.hasOwn(state.rewards, key) || state.collection[id]?.Archive) return false;
    credit(id, 'Archive');
    state.rewards[key] = { id, seen: false };
    return true;
  }

  function checkSets() {
    for (const { card, subjects } of masteries) {
      if (subjects.length && subjects.every(subject => owned(subject.id))) award(card.id, 'mastery:' + card.completesSet);
    }
  }

  function earnReward(id, key) {
    if (!validRewardKey(key) || !archiveIds.has(id) || byId.get(id)?.source === 'mastery') return false;
    sync();
    if (!award(id, key)) return false;
    persist();
    return true;
  }

  function peekReward() {
    sync();
    for (const [key, reward] of Object.entries(state.rewards)) {
      if (!reward.seen && byId.has(reward.id)) return { key, id: reward.id };
    }
    return null;
  }

  function dismissReward(key) {
    const first = peekReward();
    if (!first || first.key !== key) return false;
    state.rewards[key].seen = true;
    persist();
    return true;
  }

  function draw(pool) {
    const total = pool.reduce((sum, card) => sum + weights[card.rarity], 0);
    let cursor = Math.random() * total;
    for (const card of pool) {
      cursor -= weights[card.rarity];
      if (cursor < 0) return card;
    }
    return pool[pool.length - 1];
  }

  function pull(card, treatment) {
    return {
      id: card.id,
      finish: treatment,
      isNew: !owned(card.id),
      isNewFinish: !state.collection[card.id]?.[treatment]
    };
  }

  function choosePack(pool, focusSet) {
    const missing = pool.filter(card => !owned(card.id));
    const missingFoils = pool.filter(card => !state.collection[card.id]?.Holographic);
    const foilChase = missing.length === 0 && missingFoils.length > 0;
    const priority = missing.length ? missing : foilChase ? missingFoils : pool;
    const preferred = focusSet ? priority.filter(card => card.set === focusSet) : priority;
    const selected = [draw(preferred.length ? preferred : priority)];

    function fill(eligible, slots) {
      const alreadyDrawn = selected.filter(card => eligible.includes(card)).length;
      for (let i = alreadyDrawn; i < slots; i++) {
        selected.push(draw(eligible.filter(card => !selected.includes(card))));
      }
    }

    if (focusSet) {
      fill(pool.filter(card => card.set === focusSet), 4);
      fill(pool.filter(card => card.set !== focusSet), packSize - 4);
    } else {
      fill(pool, packSize);
    }
    const firstPackFoil = state.packsOpened === 0 ? Math.floor(Math.random() * selected.length) : -1;
    const pulls = selected.map((card, index) => {
      // The binder counts each finish separately. A guaranteed missing foil
      // must be a true holographic, never an Illustrator substitution.
      if (foilChase && index === 0) return pull(card, 'Holographic');
      if (illustratorIds.has(card.id) && Math.random() < 1 / 12) return pull(card, 'Illustrator');
      if (fullArtIds.has(card.id) && Math.random() < 1 / 16) return pull(card, 'Full Art');
      const holo = index === firstPackFoil || Math.random() < 1 / 8;
      return pull(card, holo ? 'Holographic' : 'Standard');
    });
    for (let i = pulls.length - 1; i > 0; i--) {
      const other = Math.floor(Math.random() * (i + 1));
      [pulls[i], pulls[other]] = [pulls[other], pulls[i]];
    }
    return pulls;
  }

  function setHunt(id) {
    if (id !== null && !drawableIds.has(id)) return false;
    sync();
    if (id === state.hunt) return true;
    state.hunt = id;
    persist();
    return true;
  }

  function poolFor(packId = 'midnight') {
    return (packPools.get(packId) || []).slice();
  }

  function deal(packId = 'midnight', quantity = 1) {
    sync();
    if (state.pending) return state.pending;
    const bag = state.pocket;
    if (bag.batch) packId = bag.batch.id;
    const type = packs.get(packId);
    const pool = packPools.get(packId);
    if (!type || pool.length < packSize || ![1,3].includes(quantity)) return null;
    if ((pocket.view(bag).stock[packId] || 0) < quantity) return null;
    pocket.settle(bag);
    if (bag.batch) { if (--bag.batch.left === 0) bag.batch = null; }
    else if (quantity === 3) bag.batch = {id:packId,left:2};
    bag.stock[packId]--;
    state.pending = {
      ticket: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${state.packsOpened}`,
      packType: packId, cards: choosePack(pool, type.focusSet), index: 0, torn: false, edge: null, direction: null, extracted: false, faceUp: false
    };
    persist();
    return state.pending;
  }

  function currentPack(expectedTicket = state.pending?.ticket) {
    sync();
    return expectedTicket && state.pending?.ticket === expectedTicket ? state.pending : null;
  }

  function tear(expectedTicket, edge = 'top', direction = 'right') {
    if (!['top', 'bottom'].includes(edge) || !['left', 'right'].includes(direction)) return null;
    const pack = currentPack(expectedTicket);
    if (pack && !pack.torn) {
      Object.assign(pack, { torn: true, edge, direction });
      persist();
    }
    return pack;
  }

  function extract(expectedTicket) {
    const pack = currentPack(expectedTicket);
    if (pack?.torn && !pack.extracted) {
      pack.extracted = true;
      persist();
    }
    return pack;
  }

  function flip(expectedTicket) {
    const pack = currentPack(expectedTicket);
    if (pack?.extracted && !pack.faceUp) {
      pack.faceUp = true;
      persist();
    }
    return pack;
  }

  function next(expectedTicket) {
    const pack = currentPack(expectedTicket);
    if (pack?.faceUp && pack.index < pack.cards.length - 1) {
      // cards[] stays in face-reading order for the whole life of this pack.
      pack.index++;
      persist();
    }
    return pack;
  }

  function file(expectedTicket) {
    const pack = currentPack(expectedTicket);
    if (!pack?.faceUp || pack.index !== pack.cards.length - 1) return null;
    const d=exchange.roll(state.wallet);
    d.packs++;
    if(!d.wraps.includes(pack.packType))d.wraps.push(pack.packType);
    for (const card of pack.cards) {
      credit(card.id, card.finish);
      const set=byId.get(card.id).set;
      if(!d.sets.includes(set))d.sets.push(set);
    }
    state.packsOpened = Math.min(Number.MAX_SAFE_INTEGER, state.packsOpened + 1);
    state.pending = null;
    persist();
    return pack;
  }

  function exportSave() {
    sync();
    const bytes = new TextEncoder().encode(JSON.stringify(state));
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return backupPrefix + btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  }

  function importSave(code) {
    if (typeof code !== 'string') return false;
    if (code.length > 2_000_000) return false;
    const compact = code.trim().replace(/\s/g, '');
    const prefix = supportedPrefixes.find(candidate => compact.startsWith(candidate));
    if (!prefix) return false;
    const payload = compact.slice(prefix.length);
    if (!/^[a-zA-Z0-9_-]+$/.test(payload)) return false;
    try {
      const binary = atob(payload.replaceAll('-', '+').replaceAll('_', '/'));
      const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
      const record = parseSave(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      if (!record) return false;
      adopt(record);
      // Even if persistent storage is blocked, the imported run is playable
      // in this tab and can be exported again.
      persist(true);
      return true;
    } catch {
      return false;
    }
  }

  function fieldwork() {sync();return exchange.roll(state.wallet);}

  function inspected(id) {
    sync();
    if(!byId.has(id))return;
    const d=exchange.roll(state.wallet);
    if(!d.seen.includes(id)){d.seen.push(id);persist();}
  }

  function collectGoal(key,date) {
    const d=fieldwork(), goal=exchange.today(d).find(g=>g.key===key);
    if(d.day!==date || !goal || d.claimed.includes(key) || exchange.progress(d,goal)<goal.n)return false;
    d.claimed.push(key);state.wallet.cents=Math.min(Number.MAX_SAFE_INTEGER,state.wallet.cents+goal.cash);persist();return true;
  }

  function buy(id) {
    sync();
    const bag=state.pocket, pack=packs.get(id);
    if(!pack || !bag.unlocked.includes(id) || pocket.view(bag).full)return false;
    const price=exchange.buyPrice(pack);if(state.wallet.cents<price)return false;
    pocket.settle(bag);bag.stock[id]=(bag.stock[id]||0)+1;state.wallet.cents-=price;persist();return true;
  }

  function sell(policy,order) {
    sync();
    if(!['each','best'].includes(policy) || !Array.isArray(order)||!order.length)return 0;
    const offers=new Map(exchange.offers(cards,state.collection,policy).map(row=>[row.id+'/'+row.finish,row]));
    let credit=0;
    for(const item of order){
      const key=item.id+'/'+item.finish, row=offers.get(key);
      if(!row || row.count!==item.count || !Number.isSafeInteger(item.quantity) || item.quantity<1 || item.quantity>row.available)return 0;
      offers.delete(key);credit+=row.unit*item.quantity;
    }
    if(!Number.isSafeInteger(state.wallet.cents+credit))return 0;
    for(const item of order)state.collection[item.id][item.finish]-=item.quantity;
    state.wallet.cents+=credit;persist();return credit;
  }

  function applySnapshot(raw) {
    const record = parseSave(raw);
    if (!record) return false;
    adopt(record);
    return persist(true);
  }

  sync();
  // Test writes at startup so the UI can flag a memory-only run before play.
  persist();
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) sync();
  });
  window.OddEngine = { state, save, campaignTransaction, grant, owned, finish, deal, tear, extract, flip, next, file, exportSave, importSave,
    earnReward, peekReward, dismissReward, stock, equip, upgrade, fieldwork, inspected, collectGoal, buy, sell, poolFor, setHunt, applySnapshot, parseSave,
    get storageAvailable() { return storageAvailable; } };
})();
