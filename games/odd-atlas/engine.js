(() => {
  'use strict';

  const storageKey = window.OddAccount?.storageKey || 'odd-atlas.collection.v1';
  const pocket = window.OddPocket;
  const exchange = window.OddExchange;
  // Keep this key stable: old open tabs protect versions they cannot read.
  const version = 7;
  const packSize = 7;
  const backupPrefix = 'ODDATLAS7.';
  const supportedPrefixes = [backupPrefix, 'ODDATLAS6.', 'ODDATLAS5.', 'ODDATLAS4.', 'ODDATLAS3.', 'ODDATLAS2.', 'ODDATLAS1.'];
  const cards = window.ODD_CARDS;
  const isExclusive = card => card.source === 'story' || card.source === 'mastery';
  const baseCards = cards.filter(card => !card.source && !card.packOnly);
  const archiveIds = new Set(['chladni', 'camera', 'voyager', ...cards.filter(isExclusive).map(card => card.id)]);
  const packs = new Map(window.ODD_PACKS.map(pack => [pack.id, pack]));
  const packPools = new Map(window.ODD_PACKS.map(pack => {
    if(pack.atlas)return [pack.id,pack.articles];
    const paired = baseCards.filter(card => pack.sets.includes(card.set));
    const inserts = cards.filter(card => card.packOnly === (pack.parent || pack.id) && !isExclusive(card));
    return [pack.id, paired.concat(inserts)];
  }));
  // The shop shares its draw pools with the binder and pack finder. Use snapshots
  // of the original pools so expansion never spills from one wrapper into another.
  const themes = {
    'Midnight Edition':['Midnight Archive','Mechanical Wonders','Animal Kingdom','Stars & Galaxies','The Art Museum','Sports & Games'],
    'Nightglass':['The Midnight Ocean','Stars & Galaxies','Animal Kingdom','Botanical Cabinet'],
    'Workshop':['Mechanical Wonders','Engineering & Invention','Machines & Industry','Image & Sound Archives'],
    'Detour':['Off the Map','Wild Places','Sports & Games','Architecture & Landmarks'],
    'Return to Sender':['Messages Across Time','Signals & Screens','Getting There','Image & Sound Archives'],
    'Night Signals':['Stars & Galaxies','The Midnight Ocean','Planet Earth'],
    'Fossil Cabinet':['Animal Kingdom','Before Written History','The Living World'],
    'Instruments':['How We Measure','Mechanical Wonders','Engineering & Invention'],
    'Desk Treasures':['Mechanical Wonders','Life at Home','Machines & Industry'],
    'Field Notes':['Wild Places','Animal Kingdom','Mountains, Rivers & Maps'],
    'Arts & Play':['Sports & Games','The Art Museum','Music Around the World'],
    'Coastal Waters':['Reef & Open Ocean','The Midnight Ocean','Animal Kingdom','Ecosystems'],
    'Raptor Watch':["Birdwatcher's Field Guide",'Animal Kingdom','Ecosystems'],
    'Mammal Cabinet':['From Pooch to Panther','Animal Kingdom','Ecosystems'],
    "Birdwatcher's Field Guide":['Raptor Watch','Animal Kingdom','Ecosystems'],
    'From Pooch to Panther':['Mammal Cabinet','Animal Kingdom','Ecosystems'],
    'Reef & Open Ocean':['Coastal Waters','The Midnight Ocean','Animal Kingdom','Ecosystems'],
    'The Midnight Ocean':['Reef & Open Ocean','Coastal Waters','Animal Kingdom','Ecosystems'],
    'Botanical Cabinet':['Farms & Harvests','Ecosystems','The Living World'],
    'Jazz Players':['Jazz & the Jazz Age','The Jazz Room','Music Around the World','Musicians & Artists'],
    'Jazz & the Jazz Age':['The Jazz Room','Jazz Players','Music Around the World','Musicians & Artists'],
    'The Jazz Room':['Jazz Players','Jazz & the Jazz Age','Music Around the World','Musicians & Artists'],
    'Film Directors':['The Filmmakers','Behind the Camera','How Movies Move','Photography & Moving Images','Stage & Screen Stars'],
    'The Filmmakers':['Film Directors','Behind the Camera','How Movies Move','Stage & Screen Stars'],
    'Behind the Camera':['Film Directors','How Movies Move','Photography & Moving Images','Stage & Screen Stars'],
    'The Animation Studio':['How Movies Move','Behind the Camera','Fictional Characters','Photography & Moving Images','The Art Museum'],
    'Fictional Characters':['The Animation Studio','Books That Shaped the World'],
    'How Movies Move':['Behind the Camera','Photography & Moving Images','The Animation Studio','Stage & Screen Stars'],
    'Screen Actors':['Stage & Screen Stars','Behind the Camera'],
    'The Architect’s Studio':['Architecture & Landmarks','Building a City','The Art Museum'],
    'Legends of the Pitch':['Sporting Greats','Sporting Lives','Sports & Games'],
    'Court Champions':['Sporting Greats','Sporting Lives','Sports & Games'],
    'On Thin Ice':['Sporting Greats','Sports & Games'],
    'Game Night':['Sports & Games','Patterns & Proofs'],
    'Business Leaders':['Business Empires','Money & Power'],
    'Business Empires':['Business Leaders','Money & Power'],
    'Expeditions':['Explorers & Travelers','Off the Map','Mountains, Rivers & Maps'],
    'Explorers & Travelers':['Expeditions','Off the Map','Mountains, Rivers & Maps'],
    'Women of Science':['Inventors & Scientists','Lives in Science'],
    'Inventors at Work':['Inventors & Scientists','Engineering & Invention'],
    'Rulers of the Ancient World':['The Ancient World','Rulers & Statespeople'],
    'Japan in Maps':['Cities of the World','Nations & Regions','Mountains, Rivers & Maps'],
    'Synths, Strings & Keys':['Music Around the World','Musicians & Artists'],
    'Founding the Web':['Computers & Circuits','Signals & Screens','Inventors at Work'],
    'Mechanical Wonders':['Engineering & Invention','Machines & Industry'],
    'Off the Map':['Getting There','Explorers & Travelers','Mountains, Rivers & Maps'],
    'Messages Across Time':['Signals & Screens','Press & Broadcasting','Getting There'],
    'Midnight Archive':['Mechanical Wonders','Stars & Galaxies','Animal Kingdom'],
    'Image & Sound Archives':['Photography & Moving Images','How Movies Move','Signals & Screens','Music Around the World'],
    'Spaceflight':['Stars & Galaxies','Getting There'],
    'Wild Places':['Mountains, Rivers & Maps','Ecosystems']
  };
  const shopEditions = window.OddMerch.editions;
  const originals = new Map(shopEditions.map(pack => [pack.title, packPools.get(pack.id)]));
  const signaturePools = new Map();
  function shuffleKey(text) {
    let hash = 2166136261;
    for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0),16777619);
    hash ^= hash >>> 16;
    return Math.imul(hash,2246822507) >>> 0;
  }
  for (const pack of shopEditions) {
    const core = originals.get(pack.title);
    if (pack.pocketSeries || core.length >= 240 || pack.title === 'Top 25 • Issue One') continue;
    const titles = themes[pack.title] || shopEditions.filter(p => p.merchTopic === pack.merchTopic).map(p => p.title);
    const added = new Set(), coreIds = new Set(core);
    const target = Math.max(175,Math.min(320,core.length*2));
    const neighbors = titles.filter(title=>title!==pack.title).map(title=>{
      const pool=originals.get(title);
      if (!pool) throw Error('Unknown companion pool: '+title);
      return pool.filter(c=>c.source==='catalog' && c.atlas.tier<=7 && !coreIds.has(c))
        .map(c=>[shuffleKey(pack.id+'/'+c.id),c]).sort((a,b)=>a[0]-b[0]).map(pair=>pair[1]);
    });
    for (let i=0; core.length+added.size<target && neighbors.some(pool=>i<pool.length); i++) {
      for (const pool of neighbors) if (pool[i] && core.length+added.size<target) added.add(pool[i]);
    }
    if (added.size<7) continue;
    signaturePools.set(pack.id,core);
    const expanded=core.concat([...added]);
    packPools.set(pack.id,expanded);
    pack.signatureSlots = pack.focusSet ? 4 : core.length<24 ? 1 : 2;
    pack.description = expanded.length+' possible subjects, including '+core.length+' featured in this edition.';
  }
  const drawableIds = new Set([...packPools.values()].flat().map(card => card.id));
  const masteries = cards.filter(card => card.source === 'mastery').map(card => ({
    card, subjects: card.completesSet === 'midnight-index' ? baseCards : baseCards.filter(subject => subject.set === card.completesSet)
  }));
  const collectingDecks = new Map([...window.OddCatalogBrowser.collectingDecks(), ...window.OACampaignCollection.rewardDecks].map(deck=>[deck.rewardKey,deck]));
  const storyEditions = cards.filter(card=>card.canonicalId && card.canonicalId!==card.id);
  function deckPrize(deck) {
    if (deck.campaign) return 10000;
    const size = deck.cards.length;
    if (size < 12) return 2500;
    if (size < 36) return 5000;
    if (size < 75) return 10000;
    return 20000;
  }
  function deckRewardLabel(deck) {
    const earned = state.wallet.deckHonors?.[deck.rewardKey];
    const value = '$' + ((earned?.cents ?? deckPrize(deck)) / 100);
    const mastery = deck.binder && masteries.find(entry=>entry.card.completesSet===deck.id);
    return (earned ? 'Earned ' : 'Complete for ') + value + (deck.bonus?' + '+deck.bonus.title+' Full Art':'') + (mastery ? ' + ' + mastery.card.title + ' (Archive)' : '');
  }
  const illustratorIds = new Set(['luna', 'aurora', 'nautilus', 'orrery']);
  const fullArtIds = new Set(window.WikiEditions.authoredFull);
  for(const id of window.WikiEditions.full)fullArtIds.add(id);
  for(const id of window.WikiEditions.illustrators)illustratorIds.add(id);
  const fullArtOdds = 1 / 8;
  const byId = new Map(cards.map(card => [card.id, card]));
  const weights = { Common: 12, Uncommon: 6, Rare: 2, Mythic: 1 };
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const isCount = value => Number.isSafeInteger(value) && value >= 0;
  const validFloat=n=>Number.isInteger(n)&&n>=0&&n<1000000;
  const isFinish = (id, finish) => ((!byId.has(id) || !isExclusive(byId.get(id))) && (finish === 'Standard' || finish === 'Holographic')) ||
    (finish === 'Illustrator' && illustratorIds.has(id)) || (finish === 'Archive' && archiveIds.has(id)) ||
    (finish === 'Full Art' && fullArtIds.has(id));
  const safeKey = key => !['__proto__', 'constructor', 'prototype'].includes(key);
  const clone = value => JSON.parse(JSON.stringify(value));
  const validId = id => typeof id === 'string' && safeKey(id) && /^[a-z0-9][a-z0-9-]{0,63}$/.test(id);
  const validRewardKey = key => typeof key === 'string' && safeKey(key) && /^[a-zA-Z][a-zA-Z0-9:_.-]{0,95}$/.test(key);

  const setIds = new Set(window.ODD_SETS.map(set => set.id));
  const state = { version, collection: {}, story: {}, pinnedSets: [], packsOpened: 0, pending: null, sound: false,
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

  function mintGrade() {
    const word=new Uint32Array(1);
    do {crypto.getRandomValues(word);} while(word[0]>=4294000000);
    return word[0]%1000000;
  }
  function mintSerial(){return crypto.randomUUID().replaceAll('-','').slice(0,20);}
  function hash(text,seed) {
    for(let i=0;i<text.length;i++){seed=Math.imul(seed^text.charCodeAt(i),16777619)>>>0;}
    return seed>>>0;
  }
  function legacyNamespace(){
    if(storageKey!=='odd-atlas.guest'&&storageKey!=='odd-atlas.collection.v1')return storageKey;
    const key=storageKey+'.print-namespace';
    try{const saved=localStorage.getItem(key);if(saved)return saved;const fresh=mintSerial();localStorage.setItem(key,fresh);return fresh;}catch{return storageKey;}
  }
  const legacySeed=legacyNamespace();
  function completePrints(record){
    let budget=60000;
    for(const [id,c] of Object.entries(record.collection))for(const f of exchange.finishes){
      if(!c[f])continue;
      const grades=(c.prints||={})[f]||=[],serials=(c.serials||={})[f]||=[];
      const missing=c[f]-grades.length;
      const salt=legacySeed+'/'+id+'/'+f+'/';
      // Very large imported counters stay readable even when expanding them would exceed the save limit.
      if(missing>0 && missing<=budget){
        const added=Array.from({length:missing},(_,i)=>hash(salt+'legacy/'+i,2166136261)%1000000);
        c.prints[f]=added.concat(grades);budget-=missing;
      }
      const filled=c.prints[f];
      for(let i=serials.length;i<filled.length;i++){
        const key=salt+i+'/'+filled[i];
        serials.push('l'+hash(key,2166136261).toString(16).padStart(8,'0')+hash(key,2246822519).toString(16).padStart(8,'0'));
      }
    }
    if(record.pending)for(const p of record.pending.cards){
      const key=record.pending.ticket+'/'+p.id;
      if(p.condition==null)p.condition=hash(key,2166136261)%1000000;
      if(!p.serial)p.serial='p'+hash(key,2166136261).toString(16).padStart(8,'0')+hash(key,2246822519).toString(16).padStart(8,'0');
    }
    return record;
  }
  function parseSave(raw) {
    if (typeof raw !== 'string' || raw.length > 3_000_000) return null;
    try {
      const parsed = JSON.parse(raw);
      if (!isObject(parsed) || ![1, 2, 3, 4, 5, 6, version].includes(parsed.version) || !isCount(parsed.packsOpened) || typeof parsed.sound !== 'boolean') return null;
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
        if (counts.prints!==undefined) {
          if(!isObject(counts.prints))return null;
          const prints={};
          for(const [finish,values] of Object.entries(counts.prints)){
            if(!Object.hasOwn(collection[id],finish) || !Array.isArray(values) || values.length>collection[id][finish] || !values.every(validFloat))return null;
            prints[finish]=values;
          }
          collection[id].prints=prints;
        }
        if(counts.serials!==undefined){
          if(!isObject(counts.serials))return null;
          const serials={};
          for(const [f,ids] of Object.entries(counts.serials)){
            if(!exchange.finishes.includes(f)||!Array.isArray(ids)||ids.length!==(collection[id].prints?.[f]?.length||0)||
              !ids.every(x=>typeof x==='string'&&/^[a-z0-9]{12,36}$/.test(x))||new Set(ids).size!==ids.length)return null;
            serials[f]=ids;
          }
          collection[id].serials=serials;
        }
        if (counts.purchased!==undefined) {
          if (!isObject(counts.purchased))return null;
          for(const [finish,qty] of Object.entries(counts.purchased)){
            if(!isCount(qty) || !isFinish(id,finish) || finish==='Archive' ||
              qty>(collection[id].prints?.[finish]?.length||0))return null;
          }
          collection[id].purchased=counts.purchased;
        }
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
          if(pull.condition!==undefined && !validFloat(pull.condition))return null;
          const restored={id:pull.id,finish:pull.finish,isNew:pull.isNew,isNewFinish:pull.isNewFinish};
          if(pull.condition!==undefined)restored.condition=pull.condition;
          if(pull.serial!==undefined){if(typeof pull.serial!=='string'||!/^[a-z0-9]{12,36}$/.test(pull.serial))return null;restored.serial=pull.serial;}
          pulls.push(restored);
        }
        const focusSet = packs.get(packType).focusSet;
        if (focusSet && pulls.filter(pull => byId.get(pull.id).set === focusSet).length !== 4) return null;
        if (p.purchased!==undefined && (typeof p.purchased!=='boolean' || (p.purchased && pulls.some(pull=>pull.condition===undefined))))return null;
        pending = { ticket: p.ticket, packType, cards: pulls, ...stages };
        if(p.purchased)pending.purchased=true;
      }
      const wallet=parsed.version<6 ? exchange.fresh() : parsed.wallet;
      if (!exchange.valid(wallet)) return null;
      if (wallet.deckHonors !== undefined && (!isObject(wallet.deckHonors) ||
          Object.values(wallet.deckHonors).some(mark=>!isObject(mark) || !isCount(mark.cents) || typeof mark.seen !== 'boolean'))) return null;
      const pinnedSets = Array.isArray(parsed.pinnedSets)
        ? [...new Set(parsed.pinnedSets.filter(id => setIds.has(id)))] : [];
      return completePrints({ version, wallet, collection, story: parsed.story, pinnedSets, pending, packsOpened: parsed.packsOpened, sound: parsed.sound, pocket: inventory, rewards, hunt });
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
    state.pinnedSets = record.pinnedSets;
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

  function persist(replace = false, requireUnchanged = false) {
    checkSets();
    exchange.roll(state.wallet);
    exchange.payStories(state.wallet,state.story);
    if (protectedSave && !replace) return false;
    const raw = JSON.stringify(state);
    if (raw.length > 3_000_000) {
      storageAvailable = false;
      return false;
    }
    try {
      // Another tab can write after sync() but before this action commits.
      // Only an explicit, validated import may replace an unreadable save.
      const existing = window.localStorage.getItem(storageKey);
      if (requireUnchanged && existing !== lastRaw) return false;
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

  function setPinned(id, on) {
    if (!setIds.has(id) || typeof on !== 'boolean') return false;
    for (let attempt = 0; attempt < 2; attempt++) {
      sync();
      if (protectedSave) return false;
      const before = state.pinnedSets;
      if (before.includes(id) === on) return true;
      state.pinnedSets = on ? [...before, id] : before.filter(key => key !== id);
      if (persist(false, true)) return true;
      state.pinnedSets = before;
    }
    return false;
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

  function credit(id, treatment, condition=mintGrade(), purchased=false, serial=mintSerial()) {
    const counts = state.collection[id] ?? (state.collection[id] = { Standard: 0, Holographic: 0, Illustrator: 0, Archive: 0, 'Full Art': 0 });
    counts[treatment] = Math.min(Number.MAX_SAFE_INTEGER, counts[treatment] + 1);
    if(validFloat(condition)){
      counts.prints??={};
      const grades=counts.prints[treatment]??=[], shop=counts.purchased?.[treatment]||0;
      const ids=(counts.serials||={})[treatment]||=[];
      if(purchased){
        ids.push(serial);
        grades.push(condition);
        (counts.purchased??={})[treatment]=shop+1;
      }else{
        ids.splice(grades.length-shop,0,serial);
        grades.splice(grades.length-shop,0,condition);
      }
    }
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
    if (bag.equipped !== id) bag.since=Date.now();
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
    const honors = state.wallet.deckHonors ??= {};
    const filedEditions = new Set(storyEditions.filter(card=>owned(card.id)).map(card=>card.canonicalId));
    for (const [key,deck] of collectingDecks) {
      const honor = honors[key];
      const prize = deckPrize(deck);
      if (honor && honor.cents >= prize) continue;
      if (!honor) {
        const historicSeal = deck.binder && state.rewards['mastery:'+deck.id];
        const completed = historicSeal || (deck.campaign ? deck.isComplete(owned) :
          deck.cards.every(card=>owned(card.id) || (!deck.binder && filedEditions.has(card.id))));
        if (!completed) continue;
      }
      // The receipt is proof of completion, even after a card has been sold.
      const cents = prize - (honor?.cents || 0);
      if (!Number.isSafeInteger(state.wallet.cents+cents)) continue;
      state.wallet.cents+=cents;
      if(!honor&&deck.bonus)credit(deck.bonus.id,'Full Art');
      honors[key]={cents:prize,seen:honor?.seen ?? false};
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
    for (const [key,honor] of Object.entries(state.wallet.deckHonors || {})) {
      const deck=collectingDecks.get(key);
      if (honor.seen || !deck) continue;
      const sealKey='mastery:'+deck.id;
      const seal=deck.binder && state.rewards[sealKey];
      if (seal && !seal.seen) return {key:sealKey,id:seal.id,deck,cents:honor.cents};
      return {key:'honor:'+key,deck,cents:honor.cents};
    }
    for (const [key,reward] of Object.entries(state.rewards)) {
      if (!reward.seen && byId.has(reward.id)) return {key,id:reward.id};
    }
    return null;
  }

  function dismissReward(key) {
    const first = peekReward();
    if (!first || first.key !== key) return false;
    if (first.id) state.rewards[key].seen = true;
    if (first.deck) state.wallet.deckHonors[first.deck.rewardKey].seen = true;
    return persist();
  }

  function chooseAtlasPack(pack) {
    const selected = new Set();
    function pick(tier,pool=pack.articles) {
      const eligible = pool.filter(card => !selected.has(card) && (!tier || card.atlas.tier===tier));
      let remaining = Math.random()*eligible.reduce((sum,card)=>sum+11-card.atlas.tier,0);
      for(const card of eligible){
        remaining-=11-card.atlas.tier;
        if(remaining<0){selected.add(card);return;}
      }
    }
    if(pack.title==='Top 25 • Issue One'){
      [8,8,8,8,8,9].forEach(tier=>pick(tier));
      const roll=Math.random();pick(roll<.84?8:roll<.99?9:10);
    } else if (signaturePools.has(pack.id)) {
      const featured=signaturePools.get(pack.id), pool=packPools.get(pack.id);
      for(let slot=0;slot<packSize;slot++)pick(null,slot<pack.signatureSlots ? featured : pool);
    } else {
      for(let slot=0;slot<packSize;slot++)pick();
    }
    const firstFoil=state.packsOpened===0?Math.floor(Math.random()*packSize):-1;
    return [...selected].map((card,i)=>{
      if(i!==firstFoil){
        if(illustratorIds.has(card.id) && Math.random()<1/12)return pull(card,'Illustrator');
        if(fullArtIds.has(card.id) && Math.random()<fullArtOdds)return pull(card,'Full Art');
      }
      const foil=i===firstFoil || Math.random()<1/8;
      return pull(card,foil?'Holographic':'Standard');
    });
  }

  const weight = card => weights[card.rarity] || (11-card.atlas.tier);
  function draw(pool) {
    const total = pool.reduce((sum, card) => sum + weight(card), 0);
    let cursor = Math.random() * total;
    for (const card of pool) {
      cursor -= weight(card);
      if (cursor < 0) return card;
    }
    return pool[pool.length - 1];
  }

  function pull(card, treatment) {
    return {
      id: card.id,
      condition: mintGrade(), serial:mintSerial(),
      finish: treatment,
      isNew: !owned(card.id),
      isNewFinish: !state.collection[card.id]?.[treatment]
    };
  }

  function choosePack(pool, pack) {
    const focusSet=pack.focusSet, featured=signaturePools.get(pack.id)||pool;
    const missing = featured.filter(card => !owned(card.id));
    const missingFoils = featured.filter(card => !state.collection[card.id]?.Holographic);
    const foilChase = missing.length === 0 && missingFoils.length > 0;
    const priority = missing.length ? missing : foilChase ? missingFoils : featured;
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
      if(pack.signatureSlots)fill(featured,pack.signatureSlots);
      fill(pool, packSize);
    }
    const firstPackFoil = state.packsOpened === 0 ? Math.floor(Math.random() * selected.length) : -1;
    const pulls = selected.map((card, index) => {
      // The binder counts each finish separately. A guaranteed missing foil
      // must be a true holographic, never an Illustrator substitution.
      if(index===firstPackFoil)return pull(card,'Holographic');
      if (foilChase && index === 0) return pull(card, 'Holographic');
      if (illustratorIds.has(card.id) && Math.random() < 1 / 12) return pull(card, 'Illustrator');
      if (fullArtIds.has(card.id) && Math.random() < fullArtOdds) return pull(card, 'Full Art');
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

  function stopOpenAll() {
    sync();
    const bag=state.pocket;
    if (!bag.openAll) return true;
    const before=clone(bag);
    delete bag.openAll;
    delete bag.openAllPurchased;
    if (persist(false,true)) return true;
    state.pocket=before;
    sync();
    return false;
  }

  function startOpenAll(preferred) {
    sync();
    const bag=state.pocket;
    if (!bag.openAll) {
      pocket.settle(bag);
      const first=state.pending?.packType || bag.batch?.id || preferred;
      const order=new Set([first,...Object.keys(bag.stock)]);
      const entries=[];
      for (const id of order) {
        if (bag.stock[id]>0 && packPools.get(id)?.length>=packSize) entries.push([id,bag.stock[id]]);
      }
      if (!entries.length) return state.pending;
      const before=clone(bag);
      bag.batch=null;
      bag.openAll=Object.fromEntries(entries);
      const paid=entries.filter(([id])=>bag.purchased?.[id]>0).map(([id])=>[id,bag.purchased[id]]);
      if (paid.length) bag.openAllPurchased=Object.fromEntries(paid);
      if (!persist(false,true)) {
        state.pocket=before;
        sync();
        return null;
      }
    }
    return deal();
  }

  function deal(packId = 'midnight', quantity = 1, openSingle = false) {
    sync();
    if (state.pending) return state.pending;
    const bag = state.pocket;
    const before=bag.openAll || (openSingle && bag.batch) ? clone(bag) : null;
    if (openSingle) {
      if (!(pocket.view(bag).stock[packId]>0) || !(packPools.get(packId)?.length>=packSize) || quantity!==1) return null;
      bag.batch=null;
      delete bag.openAll;
      delete bag.openAllPurchased;
    } else if (bag.openAll) {
      // A previously saved queue is a fixed list. New purchases and generated packs wait for another opening.
      for (const id of Object.keys(bag.openAll)) {
        bag.openAll[id]=Math.min(bag.openAll[id],bag.stock[id] || 0);
        if (!bag.openAll[id]) delete bag.openAll[id];
        if (bag.openAllPurchased?.[id]) {
          const paid=Math.min(bag.openAllPurchased[id],bag.purchased?.[id] || 0,bag.openAll[id] || 0);
          if (paid) bag.openAllPurchased[id]=paid;
          else delete bag.openAllPurchased[id];
        }
      }
      packId=Object.keys(bag.openAll)[0];
      if (!packId) { stopOpenAll(); return null; }
      quantity=1;
    } else if (bag.batch) packId = bag.batch.id;
    const type = packs.get(packId);
    const pool = packPools.get(packId);
    if (!type || pool.length < packSize || ![1,3].includes(quantity)) return null;
    if ((pocket.view(bag).stock[packId] || 0) < quantity) return null;
    pocket.settle(bag);
    // File earned copies first within the inventory the player selected.
    const purchased=bag.openAll ? bag.openAll[packId]===(bag.openAllPurchased?.[packId] || 0) : bag.stock[packId]===(bag.purchased?.[packId] || 0);
    if (bag.openAll) {
      if (purchased && --bag.openAllPurchased[packId]===0) delete bag.openAllPurchased[packId];
      if (bag.openAllPurchased && !Object.keys(bag.openAllPurchased).length) delete bag.openAllPurchased;
      if (--bag.openAll[packId]===0) delete bag.openAll[packId];
      if (!Object.keys(bag.openAll).length) delete bag.openAll;
    } else if (bag.batch) { if (--bag.batch.left === 0) bag.batch = null; }
    else if (quantity === 3) bag.batch = {id:packId,left:2};
    if(purchased && --bag.purchased[packId]===0)delete bag.purchased[packId];
    bag.stock[packId]--;
    state.pending = {
      ticket: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${state.packsOpened}`,
      ...(purchased?{purchased:true}:{}),packType: packId, cards: type.atlas ? chooseAtlasPack(type) : choosePack(pool, type), index: 0, torn: false, edge: null, direction: null, extracted: false, faceUp: false
    };
    if (before && !persist(false,true)) {
      state.pocket=before;
      state.pending=null;
      sync();
      return state.pending;
    }
    if (!before) persist();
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
    exchange.onFile(state.wallet,pack.packType,pack.cards.map(pull=>byId.get(pull.id)));
    for (const card of pack.cards) credit(card.id, card.finish, card.condition, pack.purchased,card.serial);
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
    if (code.length > 4_100_000) return false;
    const compact = code.trim().replace(/\s/g, '');
    const prefix = supportedPrefixes.find(candidate => compact.startsWith(candidate));
    if (!prefix) return false;
    const payload = compact.slice(prefix.length);
    if (!/^[a-zA-Z0-9_-]+$/.test(payload)) return false;
    try {
      const binary = atob(payload.replaceAll('-', '+').replaceAll('_', '/'));
      const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
      const record = parseSave(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      if (!record || window.OddAccount?.signedIn && (state.wallet.marketStamp||null)!==(record.wallet.marketStamp||null)) return false;
      adopt(record);
      // Even if persistent storage is blocked, the imported run is playable
      // in this tab and can be exported again.
      persist(true);
      return true;
    } catch {
      return false;
    }
  }

  function fieldwork(cadence='daily') {
    sync();exchange.roll(state.wallet);
    return exchange.cadences.includes(cadence)?state.wallet[cadence]:null;
  }
  function inspected(id) {
    sync();
    if(byId.has(id) && exchange.onInspect(state.wallet,id)){
      persist();window.dispatchEvent?.(new Event('atlas:fieldwork'));
    }
  }
  // Estimate the chance of at least one copy, conditional on missing the target
  // in preceding slots. Track expected remaining counts by weight and slot pool.
  function pullChance(packId,id){
    const pack=packs.get(packId),card=byId.get(id),pool=packPools.get(packId);
    if(!card||!pool?.includes(card))return 0;
    if(pack.title==='Top 25 • Issue One'){
      const tier=card.atlas.tier,count=pool.filter(c=>c.atlas.tier===tier).length;
      const fixed=tier===8?5:tier===9?1:0,bonus=tier===8?.84:tier===9?.15:tier===10?.01:0;
      return (Math.min(count,fixed)+(count>fixed?bonus:0))/count;
    }
    const featured=signaturePools.get(packId)||pool;
    const slots=[];
    if(!pack.atlas){
      const missing=featured.filter(c=>!owned(c.id));
      const foils=missing.length?[]:featured.filter(c=>!state.collection[c.id]?.Holographic);
      const priority=missing.length?missing:foils.length?foils:featured;
      const preferred=pack.focusSet?priority.filter(c=>c.set===pack.focusSet):priority;
      slots.push(preferred.length?preferred:priority);
    }
    if(pack.focusSet&&!pack.atlas){
      const inside=pool.filter(c=>c.set===pack.focusSet),outside=pool.filter(c=>c.set!==pack.focusSet);
      const firstInside=slots[0].every(c=>c.set===pack.focusSet);
      while(slots.length<(firstInside?4:5))slots.push(inside);
      while(slots.length<7)slots.push(outside);
    }else{
      while(slots.length<(pack.signatureSlots||0))slots.push(featured);
      while(slots.length<7)slots.push(pool);
    }
    const distinct=[...new Set(slots)],sets=distinct.map(s=>new Set(s));
    const groups=new Map(),targetWeight=pack.atlas?11-card.atlas.tier:weight(card);
    for(const c of pool){
      if(c===card)continue;
      const mask=sets.reduce((m,s,i)=>m|(s.has(c)?1<<i:0),0),w=pack.atlas?11-c.atlas.tier:weight(c),key=mask+'/'+w;
      if(!groups.has(key))groups.set(key,{mask,w,n:0});groups.get(key).n++;
    }
    let miss=1;
    for(const slot of slots){
      const index=distinct.indexOf(slot),eligible=[...groups.values()].filter(g=>g.mask&(1<<index));
      const other=eligible.reduce((s,g)=>s+g.n*g.w,0);
      if(sets[index].has(card)){if(other<1e-10)return 1;miss*=other/(other+targetWeight);}
      if(other>0)for(const g of eligible)g.n=Math.max(0,g.n-g.n*g.w/other);
    }
    return 1-miss;
  }

  const challengePacks=new Map();
  function challengePack(goal){
    if(!goal.deck)return null;
    if(!challengePacks.has(goal.deck)){
      const members=new Set(window.OddWorldAtlas.decks.find(d=>d.title===goal.deck)?.cards.map(c=>c.id));
      let best=null,score=0;
      for(const p of shopEditions){
        const core=signaturePools.get(p.id)||packPools.get(p.id);
        const matches=core.reduce((n,c)=>n+Number(members.has(c.id)),0);
        const fit=matches/Math.sqrt(core.length);
        if(fit>score){score=fit;best=p;}
      }
      challengePacks.set(goal.deck,best||packs.get('midnight'));
    }
    return challengePacks.get(goal.deck);
  }

  function collectGoal(key,date,cadence='daily') {
    const period=fieldwork(cadence);
    if(!period || period.day!==date || period.claimed.includes(key))return false;
    const goal=exchange.goalsFor(cadence,period).find(item=>item.key===key);
    if(!goal || exchange.progress(period,goal)<goal.n)return false;
    const reward=challengePack(goal),bag=state.pocket;
    if(reward && pocket.view(bag).full)return false;
    const oldBag=reward?clone(bag):null;
    if(reward){
      pocket.settle(bag);
      if(!bag.unlocked.includes(reward.id))bag.unlocked.push(reward.id);
      bag.stock[reward.id]=(bag.stock[reward.id]||0)+1;
    }
    const before=state.wallet.cents;
    period.claimed.push(key);
    state.wallet.cents=Math.min(Number.MAX_SAFE_INTEGER,before+goal.cash);
    if(persist(false,true))return true;
    if(oldBag)state.pocket=oldBag;
    state.wallet.cents=before;period.claimed.pop();return false;
  }
  async function claimChallenge(key,date,cadence) {
    const claim=()=>collectGoal(key,date,cadence);
    if(window.navigator?.locks?.request){
      return window.navigator.locks.request(storageKey+':fieldwork',claim);
    }
    return claim();
  }

  function checkout(id, quantity, price, expectedPurchased) {
    sync();
    const bag = state.pocket;
    const pack = packs.get(id);
    const now = Date.now();
    if (protectedSave || (!pack.atlas && !bag.unlocked.includes(id)) ||
        (bag.purchased?.[id] || 0) !== expectedPurchased || state.wallet.cents < price ||
        bag.capacity - pocket.view(bag, now).total < quantity) return false;
    const before = clone(state);
    pocket.settle(bag, now);
    if (!bag.unlocked.includes(id)) bag.unlocked.push(id);
    bag.stock[id] = (bag.stock[id] || 0) + quantity;
    (bag.purchased ??= {})[id] = expectedPurchased + quantity;
    state.wallet.cents -= price;
    if (persist(false, true)) return true;
    adopt(before);
    return false;
  }

  // A read-write IndexedDB transaction runs exclusively across tabs, including
  // on browsers without Web Locks. The save stays in its existing account slot.
  function checkoutWithDatabaseLock(action) {
    return new Promise((resolve, reject) => {
      const open = window.indexedDB.open('odd-atlas-checkout-lock', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('locks');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        let tx;
        try {
          tx = db.transaction('locks', 'readwrite');
        } catch (error) {
          db.close();
          reject(error);
          return;
        }
        const request = tx.objectStore('locks').get(storageKey);
        let outcome = false;
        request.onsuccess = () => { outcome = action(); };
        tx.oncomplete = () => { db.close(); resolve(outcome); };
        tx.onabort = () => { db.close(); resolve(outcome); };
      };
    });
  }

  let purchasePending = false;
  async function buy(id, quantity = 1) {
    const price = exchange.buyPrice(packs.get(id), quantity);
    if (purchasePending || price === null) return false;
    sync();
    const expectedPurchased = state.pocket.purchased?.[id] || 0;
    const action = () => checkout(id, quantity, price, expectedPurchased);
    purchasePending = true;
    try {
      if (window.navigator?.locks?.request) {
        return await window.navigator.locks.request(storageKey + ':checkout', action);
      }
      return await checkoutWithDatabaseLock(action);
    } catch {
      return false;
    } finally {
      purchasePending = false;
    }
  }

  function sell(policy,order) {
    sync();
    if(!['each','best'].includes(policy) || !Array.isArray(order)||!order.length)return 0;
    const offers=new Map(exchange.offers(cards,state.collection,policy).map(row=>[row.id+'/'+row.finish,row]));
    let credit=0;const offersForSale=new Map();
    for(const item of order){
      const key=item.id+'/'+item.finish, row=offers.get(key);
      if(!row || row.count!==item.count || !Number.isSafeInteger(item.quantity) || item.quantity<1 || item.quantity>row.available)return 0;
      const counts=state.collection[item.id],best=exchange.finishes.find(f=>counts[f]>0);
      offersForSale.set(key,new Set(exchange.eligibleCopies(counts,item.finish,policy!=='best'||item.finish===best).slice(0,item.quantity).map(c=>c.serial)));
      offers.delete(key);credit+=row.unit*item.quantity;
    }
    if(protectedSave||!Number.isSafeInteger(state.wallet.cents+credit))return 0;
    const before=clone(state);
    for(const item of order){
      const counts=state.collection[item.id];
      const eligible=offersForSale.get(item.id+'/'+item.finish);
      counts[item.finish]-=item.quantity;
      const graded=counts.prints?.[item.finish];
      if(graded && graded.length>counts[item.finish]){
        const shop=counts.purchased?.[item.finish]||0;
        const ids=counts.serials[item.finish], split=graded.length-shop;
        const earned=graded.slice(0,split).map((grade,i)=>({grade,id:ids[i]})).filter(c=>!eligible.has(c.id));
        counts.prints[item.finish]=earned.map(x=>x.grade).concat(graded.slice(split));
        counts.serials[item.finish]=earned.map(x=>x.id).concat(ids.slice(split));
      }
    }
    state.wallet.cents+=credit;
    if(persist(false,true))return credit;
    adopt(before);return 0;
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
  window.OddEngine = { state, save, campaignTransaction, grant, owned, finish, deal, startOpenAll, stopOpenAll, tear, extract, flip, next, file, exportSave, importSave,
    earnReward, peekReward, dismissReward, deckPrize, deckRewardLabel, stock, equip, upgrade, fieldwork, inspected, collectGoal, claimChallenge, challengePack, pullChance, buy, sell, poolFor, featuredFor:id=>signaturePools.get(id)||packPools.get(id)||[], setHunt, applySnapshot, parseSave,
    setPinned, get storageAvailable() { return storageAvailable; } };
})();
