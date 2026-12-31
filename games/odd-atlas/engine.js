(() => {
  'use strict';

  const storageKey = window.OddAccount?.storageKey || 'odd-atlas.collection.v1';
  const pocket = window.OddPocket;
  const exchange = window.OddExchange;
  // Keep this key stable: old open tabs protect versions they cannot read.
  const version = 10;
  // Gameplay and expanded previews still use the v9 object schema.
  // Version 10 is exclusively the compact representation on the wire.
  const expandedVersion = 9;
  const codec = window.OASaveCodec;
  const packSize = 7;
  const backupPrefix = 'ODDATLAS'+version+'.';
  const supportedPrefixes = [backupPrefix, 'ODDATLAS9.', 'ODDATLAS8.', 'ODDATLAS7.', 'ODDATLAS6.', 'ODDATLAS5.', 'ODDATLAS4.', 'ODDATLAS3.', 'ODDATLAS2.', 'ODDATLAS1.'];
  const cards = window.ODD_CARDS;
  const isExclusive = card => card.source === 'story' || card.source === 'mastery';
  const baseCards = cards.filter(card => !card.source && !card.packOnly);
  const archiveIds = new Set(['cube', 'chladni', 'camera', 'voyager', ...cards.filter(isExclusive).map(card => card.id)]);
  const packs = new Map(window.ODD_PACKS.map(pack => [pack.id, pack]));
  const packPools = new Map(window.ODD_PACKS.map(pack => {
    if(pack.atlas)return [pack.id,pack.articles];
    const paired = baseCards.filter(card => pack.sets.includes(card.set));
    const inserts = cards.filter(card => card.packOnly === (pack.parent || pack.id) && !isExclusive(card));
    return [pack.id, paired.concat(inserts)];
  }));
  const shopEditions = window.OddMerch.editions;
  // Reconstruct expanded pools only for unfinished reveals from earlier releases.
  function legacyPool(pack) {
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
    function shuffleKey(text) {
      let hash = 2166136261;
      for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0),16777619);
      hash ^= hash >>> 16;
      return Math.imul(hash,2246822507) >>> 0;
    }
    const previous=shopEditions.filter(p=>!p.atlas||p.previousArticles);
    if(!previous.includes(pack))return [];
    const originals=new Map(previous.map(p=>[p.title,p.previousArticles||packPools.get(p.id)]));
      const core = originals.get(pack.title);
      if (pack.pocketSeries || (pack.fixedPool && pack.id!=='merch-women-of-science') || core.length >= 240 || pack.title === 'Top 25 • Issue One') return core;
      const titles = themes[pack.title] || previous.filter(p => p.merchTopic === pack.merchTopic).map(p => p.title);
      const added = new Set(), coreIds = new Set(core);
      const target = Math.max(175,Math.min(320,core.length*2));
      const neighbors = titles.filter(title=>title!==pack.title).map(title=>{
        const pool=originals.get(title);
        if (!pool) throw Error('Unknown companion pool: '+title);
        return pool.filter(c=>c.source==='catalog' && (c.atlas.poolTier ?? c.atlas.tier)<=7 && !coreIds.has(c))
          .map(c=>[shuffleKey(pack.id+'/'+c.id),c]).sort((a,b)=>a[0]-b[0]).map(pair=>pair[1]);
      });
      for (let i=0; core.length+added.size<target && neighbors.some(pool=>i<pool.length); i++) {
        for (const pool of neighbors) if (pool[i] && core.length+added.size<target) added.add(pool[i]);
      }
      return added.size>=7 ? core.concat([...added]) : core;
  }
  const drawableIds = new Set([...packPools.values()].flat().map(card => card.id));
  const catalogDecks=window.OddCatalogBrowser.collectingDecks();
  const binderChecklists=new Map(catalogDecks.filter(d=>d.binder).map(d=>[d.id,d.cards]));
  const masteries = cards.filter(card => card.source === 'mastery').map(card => ({
    card, subjects: card.completesSet === 'midnight-index' ? baseCards : binderChecklists.get(card.completesSet) || []
  }));
  const collectingDecks = new Map([...catalogDecks, ...window.OACampaignCollection.rewardDecks].map(deck=>[deck.rewardKey,deck]));

  // Price the current checklist. Count a chase only if even the best retail
  // pack makes it rare. Daily shop rotation and the player's inventory must
  // never change an earned prize. Story-only cards have no retail odds.
  const difficultyByDeck=new WeakMap();
  let bestOdds;
  function deckDifficulty(deck) {
    if (difficultyByDeck.has(deck)) return difficultyByDeck.get(deck);
    if (!bestOdds) {
      bestOdds=new Map();
      for (const pack of shopEditions) {
        for (const [id,p] of subjectPlan(pack).odds) {
          if (p>(bestOdds.get(id)||0)) bestOdds.set(id,p);
        }
      }
    }
    let underTwo=0, underOne=0, underHalf=0;
    for (const card of deck.cards) {
      const chance=bestOdds.get(card?.id);
      if (!chance) continue;
      if (chance<.02) underTwo++;
      if (chance<.01) underOne++;
      if (chance<.005) underHalf++;
    }
    const n=deck.cards.length;
    const tier=n>=75 || underOne>=10 || underHalf>=3 ? 20000 :
      n>=50 || underOne>=6 || underHalf>=2 ? 15000 :
      n>=36 || underOne>=3 || underHalf>=1 || underTwo>=10 ? 10000 :
      n>=12 ? 5000 : 2500;
    const result={underTwo,underOne,underHalf,cents:Math.max(tier,deck.prizeCents||0)};
    difficultyByDeck.set(deck,result);
    return result;
  }
  function deckPrize(deck) {
    return deck.campaign ? 10000 : deckDifficulty(deck).cents;
  }
  function deckRewardParts(deck) {
    const earned = state.wallet.deckHonors?.[deck.rewardKey];
    const amount = (earned?.cents ?? deckPrize(deck)) / 100;
    const value = '$' + (deck.edition ? amount.toLocaleString('en-US') : amount);
    const mastery = deck.binder && masteries.find(entry=>entry.card.completesSet===deck.id);
    const parts=[(earned ? 'Earned ' : 'Complete for ') + value];
    if (gear.qualifies(deck)) parts.push('Collector’s Edition booster');
    if (deck.bonus) parts.push(deck.bonus.title+' Full Art');
    if (mastery) parts.push(mastery.card.title+' (Archive)');
    return parts;
  }
  const deckRewardLabel=deck=>deckRewardParts(deck).join(' + ');
  const illustratorIds = new Set(['luna', 'aurora', 'nautilus', 'orrery']);
  const fullArtIds = new Set(window.WikiEditions.authoredFull);
  for(const id of window.WikiEditions.full)fullArtIds.add(id);
  for(const id of window.WikiEditions.illustrators)illustratorIds.add(id);
  const fullArtOdds = 1 / 8;
  const byId = new Map(cards.map(card => [card.id, card]));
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

  const setIds = new Set([...window.ODD_SETS.map(set => set.id), ...collectingDecks.keys()]);
  const state = { version:expandedVersion, collection: {}, story: {}, pinnedSets: [], pulledEditions: {}, packsOpened: 0, pending: null, sound: false,
    pocket: pocket.starter(), wallet: exchange.fresh(), rewards: {}, hunt: null };
  let storageAvailable = true;
  let opening = null;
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
  function completePrints(record, legacy){
    // Resolve counter-only inventories once. A v10 literal retained after
    // migration must never budget another 60,000 prints on each reload.
    let budget=legacy ? 60000 : 0;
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
      if(serials.length<filled.length){
        // Generated grades precede the real prints. Keep each issued serial
        // paired with its grade and leave purchased copies at the tail.
        const added=Array.from({length:filled.length-serials.length},(_,i)=>{
          const key=salt+i+'/'+filled[i];
          return 'l'+hash(key,2166136261).toString(16).padStart(8,'0')+hash(key,2246822519).toString(16).padStart(8,'0');
        });
        c.serials[f]=added.concat(serials);
      }
    }
    if(record.pending)for(const p of record.pending.cards){
      const key=record.pending.ticket+'/'+p.id;
      if(p.condition==null)p.condition=hash(key,2166136261)%1000000;
      if(!p.serial)p.serial='p'+hash(key,2166136261).toString(16).padStart(8,'0')+hash(key,2246822519).toString(16).padStart(8,'0');
    }
    return record;
  }
  function serializeSave(record=state) {
    if(record.version!==expandedVersion)throw new Error('Expected an expanded collection');
    const wire=codec.encode({...record,version});
    const raw=JSON.stringify(wire);
    if(!codec.fits(raw))throw new RangeError('Collection exceeds the available save space.');
    // The codec checks representation. Check game rules too, including
    // finish eligibility, rewards and inventory, before replacing a save.
    if(!parseSave(raw))throw new Error('Invalid collection');
    return raw;
  }

  function parseSave(raw) {
    if (typeof raw !== 'string' || raw.length > 3_000_000) return null;
    try {
      const parsed = codec.decode(JSON.parse(raw));
      if (!isObject(parsed) || ![1, 2, 3, 4, 5, 6, 7, 8, 9, version].includes(parsed.version) || !isCount(parsed.packsOpened) || typeof parsed.sound !== 'boolean') return null;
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
        // Pack eligibility only controls new rolls. A marketplace print can
        // exist outside that pool. Require its full serial and grade records.
        const issuedArt=fullArt>0 && counts.prints?.['Full Art']?.length===fullArt &&
          counts.serials?.['Full Art']?.length===fullArt && Array.isArray(counts.serials['Full Art']) &&
          Array.isArray(counts.prints['Full Art']);
        if (!isCount(fullArt) || (fullArt > 0 && byId.has(id) && !fullArtIds.has(id) && !issuedArt)) return null;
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
            if(!isCount(qty) || (!isFinish(id,finish) && !(finish==='Full Art' && (issuedArt || qty===0))) || (finish==='Archive' && id!=='cube') ||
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
          inventory = pocket.migrate(parsed.pocket);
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
        let legacy;
        const base=packs.get(packs.get(packType).collectorBase || packType);
        for (const pull of p.cards) {
          if (!isObject(pull) || (!pool.includes(byId.get(pull.id)) && !(legacy ??= legacyPool(base)).includes(byId.get(pull.id))) || ids.has(pull.id)) return null;
          if ((pull.finish === 'Archive' && pull.id !== 'cube') || !isFinish(pull.id, pull.finish) || typeof pull.isNew !== 'boolean' || typeof pull.isNewFinish !== 'boolean') return null;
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
      if (wallet.monthlyPrints!==undefined && (!isObject(wallet.monthlyPrints) ||
          Object.entries(wallet.monthlyPrints).some(([code,serial])=>
            !WikiMonthly.isSerial(serial) || serial.slice(-6)!==code || !WikiMonthly.edition(code)))) return null;
      if (wallet.deckHonors !== undefined && (!isObject(wallet.deckHonors) ||
          Object.values(wallet.deckHonors).some(mark=>!isObject(mark) || !isCount(mark.cents) || typeof mark.seen !== 'boolean'))) return null;
      const pinnedSets = Array.isArray(parsed.pinnedSets)
        ? [...new Set(parsed.pinnedSets.filter(id => setIds.has(id)))] : [];
      return completePrints({ version:expandedVersion, wallet, collection, story: parsed.story, pinnedSets, pending, pulledEditions:Object.fromEntries(Object.entries(parsed.pulledEditions||{}).filter(([name,n])=>name.length<=100&&isCount(n))), packsOpened: parsed.packsOpened, sound: parsed.sound, pocket: inventory, rewards, hunt },parsed.version<version);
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
    state.pending = null;
    state.packsOpened = record.packsOpened;
    state.pulledEditions = record.pulledEditions || {};
    state.sound = record.sound;
    state.pocket = record.pocket;
    state.wallet = record.wallet;
    state.rewards = record.rewards;
    state.hunt = record.hunt;
    setStory(record.story);
    // Older saves already deducted their active wrapper. The rest of a queue is still sealed stock.
    if (record.pending) creditPack(record.pending);
    state.pocket.batch = null;
    delete state.pocket.openAll;
    delete state.pocket.openAllPurchased;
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

  function persist(replace = false, purchase, expectedRaw) {
    // A timer or an already-open sheet can fire after a tab loses its
    // connection. Refuse the change at the same boundary as a failed write.
    if(!replace && window.OddAccount?.paused){
      const stored=parseSave(lastRaw);
      if(stored)adopt(stored);
      return false;
    }
    if (protectedSave && !replace) return false;
    try {
      window.WikiNightReply?.track(state);
      checkSets(purchase);
      exchange.roll(state.wallet);
      exchange.payStories(state.wallet,state.story);
      const raw=serializeSave();
      // Another tab can write after sync() but before this action commits.
      // Only an explicit, validated import may replace an unreadable save.
      const existing = window.localStorage.getItem(storageKey);
      if (expectedRaw!==undefined && existing!==expectedRaw)return false;
      if (!replace && existing !== lastRaw) {
        if(existing && !parseSave(existing))preserveUnrecognized(existing);
        return false;
      }
      window.localStorage.setItem(storageKey, raw);
      protectedSave = false;
      storageAvailable = true;
      const ledgerChanged=lastRaw!==raw;lastRaw = raw;
      if(ledgerChanged){
        // Notifications cannot roll back an already committed device write.
        try{window.OddAccount?.changed();window.dispatchEvent?.(new Event('atlas:ledger'));}catch{}
      }
      savedStory = JSON.stringify(state.story);
      savedSound = state.sound;
      return true;
    } catch {
      storageAvailable = false;
      window.dispatchEvent?.(new Event('atlas:save-failed'));
      return false;
    }
  }

  // The account sync loop already owns the revision check. Patch just the
  // private drafts on the last durable save, without settling the wallet,
  // dismissing an open pack or committing unrelated in-memory story edits.
  function storeDrafts(drafts,expectedRaw=lastRaw) {
    if (protectedSave || !lastRaw || expectedRaw!==lastRaw || !isObject(drafts)) return false;
    try {
      if (!safeStoryValue(drafts,1)) return false;
      // Keep compact field order and print references byte-for-byte. Parsing
      // then serializing an entire save can reorder fields and change its
      // sync digest. savedStory, by contrast, must contain expanded serials.
      const wire = JSON.parse(lastRaw);
      wire.story.archiveDrafts = drafts;
      let raw = JSON.stringify(wire);
      const record = parseSave(raw);
      if (!record) return false;
      if (wire.version!==version) raw=serializeSave(record);
      else if (!codec.fits(raw)) return false;
      if (window.localStorage.getItem(storageKey) !== expectedRaw) return false;
      if (raw !== lastRaw) window.localStorage.setItem(storageKey, raw);
      lastRaw = raw;
      state.story.archiveDrafts = drafts;
      savedStory = JSON.stringify(record.story);
      return true;
    } catch { return false; }
  }

  // Stamp the prize in the same write as the final objective. Claiming its
  // cash is independent. An issued print survives the period's reset.
  function awardMonthly() {
    const issue=window.WikiMonthly?.eligible(state.wallet);
    if(!issue)return;
    const held=state.collection[issue.subject]?.serials?.['Full Art']?.find(s=>
      WikiMonthly.isSerial(s) && s.endsWith(issue.code));
    const serial=held || mintSerial()+'z'+issue.key;
    (state.wallet.monthlyPrints??={})[issue.code]=serial;
    if(held)return;
    credit(issue.subject,'Full Art',mintGrade()%10000,false,serial);
    return issue;
  }
  function campaignTransaction(update, strict = false) {
    sync();
    if (protectedSave) return false;
    const before = clone(state);
    try {
      const result = update(state, credit, strict ? creditPack : undefined);
      if (result !== false) {
        const issue=strict && awardMonthly();
        if(persist()){
          if(issue && window.WikiInspectCard)queueMicrotask(()=>WikiMonthly.celebrate(issue));
          return result;
        }
      }
    } catch (error) {
      console.error('Unable to file the story reward.', error);
    }
    adopt(before);
    return false;
  }

  function save() {
    sync();
    if(persist())return true;
    if(lastRaw && !protectedSave){
      const prior=parseSave(lastRaw);
      if(prior)adopt(prior);
    }
    return false;
  }

  function filePrint(serial,deck,card,expected) {
    sync();
    if(protectedSave)return false;
    const before=clone(state);
    if(!window.WikiFiling.change(state,serial,deck,card,expected))return false;
    if(!persist()){
      adopt(before);
      sync();
      return false;
    }
    window.dispatchEvent?.(new Event('atlas:filing'));
    return true;
  }

  function setPinned(id, on) {
    if (!setIds.has(id) || typeof on !== 'boolean') return false;
    for (let attempt = 0; attempt < 2; attempt++) {
      sync();
      if (protectedSave) return false;
      if (state.pinnedSets.includes(id) === on) return true;
      const before=clone(state);
      state.pinnedSets = on ? [...state.pinnedSets, id] : state.pinnedSets.filter(key => key !== id);
      if (persist()) return true;
      adopt(before);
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
    return campaignTransaction(()=>{
      credit(id, treatment);
      return true;
    });
  }

  function stock() { sync(); return pocket.view(state.pocket); }

  function equip(id,slot=0) {
    sync();
    return gear.mount(id,slot);
  }

  function upgrade() {
    return gear.expand();
  }

  function award(id, key) {
    if (Object.hasOwn(state.rewards, key) || state.collection[id]?.Archive) return false;
    credit(id, 'Archive');
    state.rewards[key] = { id, seen: false };
    return true;
  }

  function checkSets(purchase) {
    const filing=window.WikiFiling.index(state,purchase);
    window.WikiFiling.write(state,filing);
    for (const { card, subjects } of masteries) {
      // The Midnight Index is an article encyclopedia, not a physical book.
      const deck=collectingDecks.get('set:'+card.completesSet);
      if (subjects.length && (deck ? filing.count(deck)===subjects.length : subjects.every(subject => owned(subject.id))))
        award(card.id, 'mastery:' + card.completesSet);
    }
    const honors = state.wallet.deckHonors ??= {};
    for (const [key,deck] of collectingDecks) {
      const honor = honors[key];
      const full = deck.cards.length>0 && filing.count(deck)===deck.cards.length;
      if (!honor && !full && !(deck.binder && state.rewards['mastery:'+deck.id])) continue;
      // A completed book can have a gap after a move or the serial migration.
      // Remember that transition separately from its one-time prize receipt.
      if (honor?.seen) {
        if (!full) honor.refill='open';
        else if (honor.refill==='open') honor.refill='ready';
      }
      const prize = deckPrize(deck);
      if (honor && honor.cents >= prize) continue;
      // The receipt is proof of completion, even after a card has been sold.
      const cents = prize - (honor?.cents || 0);
      if (!Number.isSafeInteger(state.wallet.cents+cents)) continue;
      state.wallet.cents+=cents;
      if(!honor&&deck.bonus)credit(deck.bonus.id,'Full Art');
      honors[key]={...honor,cents:prize,seen:honor?.seen ?? false};
    }
  }

  function earnReward(id, key) {
    if (!validRewardKey(key) || !archiveIds.has(id) || byId.get(id)?.source === 'mastery') return false;
    return campaignTransaction(()=>award(id,key));
  }

  function peekReward(matches) {
    sync();
    // Never announce a bounty from a failed device write. Wallet and honor
    // must have been committed together before a celebration can appear.
    if (!storageAvailable) return null;
    for (const [key,honor] of Object.entries(state.wallet.deckHonors || {})) {
      const deck=collectingDecks.get(key);
      if (!deck) continue;
      const sealKey='mastery:'+deck.id;
      const seal=deck.binder && state.rewards[sealKey];
      if (honor.seen) {
        if (honor.refill==='ready') {
          const refill={key:'refill:'+key,deck,cents:0,paidCents:honor.cents,refilled:true};
          if(seal && !seal.seen){refill.key=sealKey;refill.id=seal.id;}
          if (!matches || matches(refill)) return refill;
          continue;
        }
        // An old save can have an unseen Archive seal but an acknowledged
        // cash receipt. Link it to that receipt rather than implying a new payout.
        if(seal && !seal.seen){
          const archive={key:sealKey,id:seal.id,deck,cents:0,paidCents:honor.cents,previouslyPaid:true};
          if(!matches || matches(archive))return archive;
        }
        continue;
      }
      const reward=seal && !seal.seen ? {key:sealKey,id:seal.id,deck,cents:honor.cents,paidCents:honor.cents} :
        {key:'honor:'+key,deck,cents:honor.cents,paidCents:honor.cents};
      if (!matches || matches(reward)) return reward;
    }
    for (const [key,reward] of Object.entries(state.rewards)) {
      // A binder's Archive seal belongs to its cash receipt above. A filter
      // cannot turn that same reward into an unrelated, cashless ceremony.
      if(key.startsWith('mastery:') && state.wallet.deckHonors?.['set:'+key.slice(8)] &&
         collectingDecks.has('set:'+key.slice(8)))continue;
      const item={key,id:reward.id};
      if (!reward.seen && byId.has(reward.id) && (!matches || matches(item))) return item;
    }
    return null;
  }

  function dismissReward(key,matches) {
    const first = peekReward(matches);
    if (!first || first.key !== key) return false;
    if (first.id) state.rewards[key].seen = true;
    if (first.deck) {
      const honor=state.wallet.deckHonors[first.deck.rewardKey];
      honor.seen = true;
      delete honor.refill;
    }
    // Keep an acknowledgement in memory if local storage is full. Restoring
    // the unseen flag here would reopen the same dialog on every close.
    if (persist()) return true;
    sync();
    return false;
  }


  const subjectPlans = new Map();
  // Each probability is for the whole booster, across all finishes.
  const tierWeights = [1, .86, .72, .59, .48, .38, .30, .23, .17, .12];
  const tierCaps = [1, 1, 1, 1, 1, .65, .32, .14, .05, 1/75];

  const chaseSubjects=new Set(window.WikiDeckChases);
  function groupPlan(pool, slots) {
    const entries = pool.map(card => {
      const tier = card.popularityTier || card.atlas?.tier || 1;
      const cap=chaseSubjects.has(card.id)?Math.min(.009,tierCaps[tier-1]):tierCaps[tier-1];
      return {card, cap, weight:tierWeights[tier-1], p:0};
    });
    // Small, tightly themed pools sometimes require relaxing caps to deal distinct cards.
    // Give that extra capacity to the least-read eligible subjects first.
    let shortage = slots - entries.reduce((sum,e) => sum + e.cap, 0);
    if (shortage > 0) {
      const ascending = entries.slice().sort((a,b) => Number(chaseSubjects.has(a.card.id))-Number(chaseSubjects.has(b.card.id)) || (a.card.popularityTier||a.card.atlas?.tier||1)-(b.card.popularityTier||b.card.atlas?.tier||1) || (a.card.readership||0)-(b.card.readership||0));
      for (const e of ascending) {
        const extra = Math.min(shortage, 1-e.cap);
        e.cap += extra;
        shortage -= extra;
        if (shortage <= 0) break;
      }
    }
    let remaining = slots, weight = entries.reduce((sum,e) => sum + e.weight, 0);
    for (const e of entries.slice().sort((a,b) => a.cap/a.weight-b.cap/b.weight)) {
      e.p = Math.max(0, Math.min(e.cap, remaining*e.weight/weight));
      remaining -= e.p;
      weight -= e.weight;
    }
    return entries;
  }

  function subjectPlan(pack) {
    if (!subjectPlans.has(pack.id)) {
      const pool = packPools.get(pack.id);
      const groups = pack.focusSet && !pack.atlas
        ? [groupPlan(pool.filter(c => c.set===pack.focusSet),4),groupPlan(pool.filter(c => c.set!==pack.focusSet),packSize-4)]
        : [groupPlan(pool,packSize)];
      subjectPlans.set(pack.id,{groups,odds:new Map(groups.flat().map(e => [e.card.id,e.p]))});
    }
    return subjectPlans.get(pack.id);
  }

  function shuffleDraw(items) {
    for (let i=items.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [items[i],items[j]]=[items[j],items[i]];
    }
    return items;
  }

  function dealSubjects(pack) {
    const selected=[];
    for (const group of subjectPlan(pack).groups) {
      let boundary=Math.random(), cumulative=0;
      const entries=shuffleDraw(group.slice());
      for (let i=0;i<entries.length;i++) {
        cumulative+=entries[i].p;
        if (i===entries.length-1) cumulative=Math.round(cumulative);
        if (boundary<cumulative) {
          selected.push(entries[i].card);
          boundary++;
        }
      }
    }
    return shuffleDraw(selected);
  }

  function chooseAtlasPack(pack) {
    const selected=dealSubjects(pack);
    const firstFoil=state.packsOpened===0?Math.floor(Math.random()*packSize):-1;
    return selected.map((card,i)=>drawPrint(card,i===firstFoil));
  }

  function drawPrint(card, guaranteedFoil) {
    if (guaranteedFoil) return pull(card,'Holographic');
    if (card.id === 'cube' && Math.random() < 1/48) return pull(card,'Archive');
    if (illustratorIds.has(card.id) && Math.random() < 1/12) return pull(card,'Illustrator');
    if (fullArtIds.has(card.id) && Math.random() < fullArtOdds) return pull(card,'Full Art');
    return pull(card,Math.random() < 1/8 ? 'Holographic' : 'Standard');
  }

  // With 90+ Cube finishes an exact stamp could otherwise take more than
  // 100,000 packs. The most recent pin with an empty Cube pocket gets first pick.
  function cubeFocus() {
    for (let i=state.pinnedSets.length-1;i>=0;i--) {
      const deck=collectingDecks.get(state.pinnedSets[i]);
      if (!deck?.edition || state.story.binderFiles?.books?.[deck.rewardKey]?.cube) continue;
      const cube=deck.cards.find(c=>c.id==='cube');
      if (cube) return cube.editionKeys;
    }
  }

  function pull(card, treatment) {
    return {
      id: card.id,
      condition: mintGrade(), serial:window.WikiSpecialPrints.stamp(mintSerial(),card,treatment,undefined,card.id==='cube'?cubeFocus():undefined),
      finish: treatment,
      isNew: !owned(card.id),
      isNewFinish: !state.collection[card.id]?.[treatment]
    };
  }

  function choosePack(pool, pack) {
    const selected=dealSubjects(pack);
    const firstPackFoil = state.packsOpened === 0 ? Math.floor(Math.random() * selected.length) : -1;
    const pulls = selected.map((card,index)=>drawPrint(card,index===firstPackFoil));
    for (let i = pulls.length - 1; i > 0; i--) {
      const other = Math.floor(Math.random() * (i + 1));
      [pulls[i], pulls[other]] = [pulls[other], pulls[i]];
    }
    return pulls;
  }

  // Preserve the 20-character base and edition suffix across trades.
  const epoch=18262;
  const packCodes=new Map();
  function code(id){return (hash(id,2166136261)>>>0).toString(36).padStart(7,'0').slice(-4);}
  const nightTitles={
    'night-rejects':'Factory Rejects','night-evidence':'The Evidence Bag','night-links':'See Also',
    'night-wreck':'The Shipwreck','night-sheet':'The Uncut Sheet','night-regret':'The Dealer’s Regret',
    'night-stock':'Dead Stock'
  };
  function identifyPulls(packId,drawn){
      const prefix='p'+(Math.floor(Date.now()/86400000)-epoch).toString(36).padStart(3,'0')+code(packId);
      for(const c of drawn){
        const random=BigInt('0x'+crypto.randomUUID().replaceAll('-','').slice(-16));
        c.serial=prefix+random.toString(36).padStart(12,'0').slice(-12)+c.serial.slice(20);
      }
  }
  function origin(serial){
    if(!/^p[a-z0-9]{19}(z[a-z0-9]+)?$/.test(serial))return null;
    if(!packCodes.size)for(const p of [...packs.values(),...Object.entries(nightTitles).map(([id,title])=>({id,title}))]){
      const key=code(p.id);
      packCodes.set(key,packCodes.has(key)?null:p.title);
    }
    return {date:new Date((epoch+parseInt(serial.slice(1,4),36))*86400000),pack:packCodes.get(serial.slice(4,8))};
  }
  // Only change the finish of a subject actually drawn. Never add a card,
  // roll extra subjects, or replace a rarer finish with an ordinary foil.
  function enhance(drawn,source){
    if(!source||!['foil','foundry','observatory'].includes(source.kind))return '';
    const {kind,level}=source;
    const chance=kind==='foil' ? .25+.025*(level-1) : kind==='foundry' ? .5 : 1;
    if(Math.random()>=chance)return '';
    const eligible=drawn.filter(c=>c.finish==='Standard');
    if(!eligible.length)return '';
    const special=eligible.filter(c=>fullArtIds.has(c.id)&&window.WikiSpecialPrints.pool(byId.get(c.id)).length);
    const stamp=special.length&&Math.random()<(kind==='foil' ? .08+.01*level : kind==='observatory' ? .02*level : 0);
    const pool=stamp?special:eligible, target=pool[Math.floor(Math.random()*pool.length)];
    const card=byId.get(target.id), print=pull(card,stamp?'Full Art':'Holographic');
    if(stamp){
      const choices=window.WikiSpecialPrints.pool(card);
      const preferred=choices.filter(item=>source.style==='motion'?item.group==='Animated':
        source.style==='material'?item.group==='Materials'||item.group==='Handcrafted'||['ice','wood','metal','stone','glass'].includes(item.key):false);
      const list=preferred.length?preferred:choices;
      print.serial=print.serial.slice(0,20)+'z'+list[Math.floor(Math.random()*list.length)].key;
    }
    drawn[drawn.indexOf(target)]=print;
    return gear.specs[kind].name+(stamp?' · special edition':' · bonus foil');
  }
  function surprise(drawn){
    const ticket=Math.floor(Math.random()*100000);
    const roll=ticket===0?0:1+Math.floor((ticket-1)/100);
    if(roll>6)return '';
    const names=['God Pack','Time Capsule · preserved pair','Misprint','Double Exposure','Golden Ticket','Factory Fresh','Lost Shipment · twin foils'];
    if(roll===0)drawn.forEach((c,i)=>{if(c.finish==='Standard')drawn[i]=pull(byId.get(c.id),'Holographic');});
    // A surprise changes the print or condition, never the subject.
    if(roll===1)for(const c of drawn.slice(0,2))c.condition=0;
    if(roll===6)for(let i=0;i<2;i++)drawn[i]=pull(byId.get(drawn[i].id),'Holographic');
    if(roll===2){
      drawn[0]=pull(byId.get(drawn[0].id),'Holographic');
      drawn[0].serial+='zmisprint';
    }
    if(roll===3){
      drawn[0]=pull(byId.get(drawn[0].id),'Holographic');
      drawn[0].serial+='zdouble';
    }
    if(roll===4)state.story.goldTickets=(state.story.goldTickets||0)+1;
    if(roll===5)for(const c of drawn)c.condition%=1000;
    return names[roll];
  }
  function setHunt(id) {
    if (id !== null && !drawableIds.has(id)) return false;
    sync();
    if (id === state.hunt) return true;
    return campaignTransaction(s => { s.hunt = id; return true; }, true);
  }

  function poolFor(packId = 'midnight') {
    return (packPools.get(packId) || []).slice();
  }

  async function deal(packId, signal) {
    return withPocketLock(() => {
      if (signal?.aborted) return null;
      if (opening) return opening;
      sync();
      const bag = state.pocket;
      const type = packs.get(packId);
      const pool = packPools.get(packId);
      if (protectedSave || !type || pool.length < packSize || !(pocket.view(bag).stock[packId] > 0)) return null;

      const before = clone(state);
      pocket.settle(bag);
      const purchased = bag.stock[packId] === (bag.purchased?.[packId] || 0);
      const base=type.collectorBase?packs.get(type.collectorBase):type;
      const drawn=base.atlas?chooseAtlasPack(base):choosePack(pool,base);
      if(type.collectorBase){
        const i=Math.floor(Math.random()*drawn.length);
        drawn[i]=pull(byId.get(drawn[i].id),'Holographic');
        drawn[i].serial+='zcollectorfoil';
      }
      const source=gear.take(bag,packId);
      const bonus=enhance(drawn,source);
      const event=state.packsOpened&&!type.collectorBase?surprise(drawn)||bonus:bonus;
      identifyPulls(packId,drawn);
      const pack = {
        ticket: crypto.randomUUID(), packType: packId, purchased,event,
        cards: drawn,
        index: 0, torn: false, edge: null, direction: null, extracted: false, faceUp: false
      };
      if (purchased && --bag.purchased[packId] === 0) delete bag.purchased[packId];
      bag.stock[packId]--;
      creditPack(pack);
      // A paper invitation rides in the stack but never enters the seven-card ledger.
      if(window.WikiNightClues?.deal(state))pack.invitation=true;
      if (!persist()) {
        adopt(before);
        sync();
        return null;
      }
      opening = pack;
      return pack;
    });
  }

  // Purchased night prints already have a receipt, serials and wallet entry.
  // Replaying them never draws, credits, charges or touches the pack shelf.
  function revealNight(id,receipt,replay=false){
    const packType='night-'+id;
    if(opening||!Object.hasOwn(nightTitles,packType))return null;
    sync();
    const current=state.story.redLink?.packs?.[id];
    if(!state.story.redLink?.found||current?.cards?.length!==7||receipt?.cards?.length!==7||
       current.week!==receipt.week||!current.cards.every((c,i)=>byId.has(c.id)&&validFloat(c.condition)&&
         typeof c.serial==='string'&&receipt.cards[i]?.serial===c.serial))return null;
    opening={ticket:crypto.randomUUID(),packType,title:nightTitles[packType],night:true,replay,
      index:0,torn:false,edge:null,direction:null,extracted:false,faceUp:false,purchased:true,
      cards:current.cards.map(p=>({...p,isNew:!replay&&!!p.isNew,isNewFinish:!replay&&!!p.isNewFinish}))};
    return opening;
  }

  function currentPack(ticket) {
    return opening?.ticket === ticket ? opening : null;
  }

  function dismissOpening() {
    opening = null;
  }

  function tear(expectedTicket, edge = 'top', direction = 'right') {
    if (!['top', 'bottom'].includes(edge) || !['left', 'right'].includes(direction)) return null;
    const pack = currentPack(expectedTicket);
    if (pack && !pack.torn) {
      Object.assign(pack, { torn: true, edge, direction });
    }
    return pack;
  }

  function extract(expectedTicket) {
    const pack = currentPack(expectedTicket);
    if (pack?.torn && !pack.extracted) {
      pack.extracted = true;
    }
    return pack;
  }

  function flip(expectedTicket) {
    const pack = currentPack(expectedTicket);
    if (pack?.extracted && !pack.faceUp) {
      pack.faceUp = true;
    }
    return pack;
  }

  function next(expectedTicket) {
    const pack = currentPack(expectedTicket);
    if (pack?.faceUp && pack.index < pack.cards.length - 1) {
      // cards[] stays in face-reading order for the whole life of this pack.
      pack.index++;
    }
    return pack;
  }

  function file(expectedTicket) {
    const pack = currentPack(expectedTicket);
    if (!pack?.faceUp || pack.index !== pack.cards.length - 1) return null;
    dismissOpening();
    return pack;
  }

  function creditPack(pack) {
    if(Object.hasOwn(nightTitles,pack.packType))identifyPulls(pack.packType,pack.cards);
    // Only a local tear proves first ownership. An exchanged serial also has a
    // pack prefix. Never infer ownership from that prefix on existing saves.
    const kept=new Set(state.story.myPackPrints||[]);
    if(kept.size>1000 && state.packsOpened%25===0){
      const held=new Set(Object.values(state.collection).flatMap(c=>Object.values(c.serials||{}).flat()));
      for(const serial of kept)if(!held.has(serial))kept.delete(serial);
    }
    for(const card of pack.cards)kept.add(card.serial);
    state.story.myPackPrints=[...kept];
    exchange.onFile(state.wallet,pack.packType,pack.cards);
    for (const card of pack.cards) {
      credit(card.id, card.finish, card.condition, pack.purchased,card.serial);
      const edition=window.WikiPrintTreatment?.(card.id,card.finish,card.condition,card.serial)||card.finish;
      state.pulledEditions[edition]=(state.pulledEditions[edition]||0)+1;
    }
    state.packsOpened = Math.min(Number.MAX_SAFE_INTEGER, state.packsOpened + 1);
  }

  function exportSave() {
    sync();
    const bytes = new TextEncoder().encode(serializeSave());
    let binary = '';
    for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return backupPrefix + btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  }

  // File uploads and pasted codes must agree about which editions we read.
  // Previewing a file never adopts it or writes to the player account.
  function readBackup(code) {
    if (typeof code !== 'string' || code.length > 4_100_000) return null;
    const compact = code.replace(/\s/g, '');
    const prefix = supportedPrefixes.find(candidate => compact.startsWith(candidate));
    if (!prefix) return null;
    const payload = compact.slice(prefix.length);
    if (!/^[a-zA-Z0-9_-]+$/.test(payload)) return null;
    try {
      const binary = atob(payload.replaceAll('-', '+').replaceAll('_', '/'));
      const bytes = new Uint8Array(binary.length);
      for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
      return parseSave(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    } catch { return null; }
  }

  function importSave(code) {
    if (window.OddAccount?.paused) return false;
    const record = readBackup(code);
    if (!record) return false;
    sync();
    if (window.OddAccount?.signedIn && (record.wallet.marketHold || (state.wallet.marketStamp||null)!==(record.wallet.marketStamp||null))) return false;
    const before=clone(state);
    const sessionOnly=!storageAvailable && !lastRaw && !window.OddAccount?.signedIn;
    try {
      adopt(record);
      // Keep session-only play available in browsers without local storage.
      // A failed replacement of an existing save must leave that run intact.
      if (persist(true,undefined,lastRaw) || (sessionOnly && serializeSave())) {
        dismissOpening();
        return true;
      }
    } catch { /* Restore the original in-memory copy as well as the saved one. */ }
    adopt(before);
    return false;
  }

  function fieldwork(cadence='daily') {
    sync();exchange.roll(state.wallet);
    // A current, already completed snapshot from an earlier client.
    if(cadence==='monthly' && window.WikiMonthly?.eligible(state.wallet))campaignTransaction(()=>true,true);
    return exchange.cadences.includes(cadence)?state.wallet[cadence]:null;
  }
  function inspected(id) {
    sync();
    if(!byId.has(id))return;
    if(!exchange.onInspect(clone(state.wallet),id))return;
    if(!campaignTransaction(s=>exchange.onInspect(s.wallet,id),true))return;
    window.dispatchEvent?.(new Event('atlas:fieldwork'));
  }
  // Use the same marginal inclusion probabilities that dealSubjects samples.
  function pullChance(packId,id) {
    const pack=packs.get(packId);
    return pack ? subjectPlan(pack.collectorBase?packs.get(pack.collectorBase):pack).odds.get(id) || 0 : 0;
  }

  // Estimate a normal pack, before the first-pack foil or a surprise replacement.
  function editionChance(packId,card) {
    const {id,editionKeys}=card;
    const chance=pullChance(packId,id);
    if (!chance || !editionKeys) return chance;
    const press=window.WikiSpecialPrints, options=press.pool(card);
    if (!options.length) return 0;
    const wanted=item=>editionKeys.includes(item.key);
    let share=options.filter(wanted).length/options.length;
    if (new Date().getMonth()===9 && options.some(item=>item.key==='smoke')) share*=.75;
    const focus=id==='cube' && cubeFocus();
    if (focus) share=(share+focus.filter(key=>editionKeys.includes(key)).length/focus.length)/2;
    return chance * (id==='cube'?47/48:1) * (illustratorIds.has(id)?11/12:1) *
      fullArtOdds * press.pressRate * share * (packs.get(packId).collectorBase?6/7:1);
  }

  const challengePacks=new Map();
  // The Gazette and the claim transaction must agree even when an issue spans two days.
  function pressStatus(issue,day,s=state) {
    const today=Math.floor(Date.now()/86400000);
    const age=today-Date.parse(issue+'T00:00:00Z')/86400000;
    if(day!==today||day!==s.wallet.daily.day)return 'reset';
    if(s.story.pressDay===day)return 'today';
    if(s.story.lastPressIssue>=issue)return 'issue';
    if(!Number.isInteger(age)||age<1||age>3)return 'expired';
    return s.wallet.daily.packs<3?'opening':'ready';
  }
  async function claimPress(issue,day,id) {
    return withPocketLock(()=>campaignTransaction(s=>{
      exchange.roll(s.wallet);
      if(pressStatus(issue,day,s)!=='ready'||!shopEditions.some(p=>p.id===id&&!p.collectorBase)||
         !pocket.addReward(s.pocket,id))return false;
      s.story.lastPressIssue=issue;s.story.pressDay=day;
      return true;
    },true));
  }

  const matchesFoundry = answer => typeof answer==='string' && answer.replace(/[^a-z]/gi,'').toUpperCase()==='EADGBE';
  async function claimFoundry(answer) {
    if (!matchesFoundry(answer)) return false;
    return withPocketLock(()=>campaignTransaction((s,credit)=>{
      if(s.story.foundryGuitar) return false;
      const card=cards.find(c=>c.article==='Guitar');
      if(!card || !fullArtIds.has(card.id))return false;
      const serial=mintSerial()+'zguitarcut';
      credit(card.id,'Full Art',mintGrade(),false,serial);
      s.story.foundryGuitar=serial;
      return serial;
    }));
  }

  function challengePack(goal){
    if(!goal.deck)return null;
    if(!challengePacks.has(goal.deck)){
      const members=new Set(window.OddWorldAtlas.decks.find(d=>d.title===goal.deck)?.cards.map(c=>c.id));
      let best=null,score=0;
      for(const p of shopEditions){
        const core=packPools.get(p.id);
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
    const before=clone(state);
    if(reward && !pocket.addReward(bag,reward.id))return false;
    period.claimed.push(key);
    state.wallet.cents=Math.min(Number.MAX_SAFE_INTEGER,state.wallet.cents+goal.cash);
    if(persist())return true;
    adopt(before);
    return false;
  }
  async function claimChallenge(key,date,cadence) {
    return withPocketLock(()=>collectGoal(key,date,cadence));
  }

  function checkout(id, quantity, price, expectedPurchased) {
    sync();
    const bag = state.pocket;
    const pack = packs.get(id);
    const now = Date.now();
    if (protectedSave || (!pack.atlas && !bag.unlocked.includes(id)) ||
        (bag.purchased?.[id] || 0) !== expectedPurchased || state.wallet.cents < price ||
        !Number.isSafeInteger(pocket.view(bag,now).total+quantity)) return false;
    const before = clone(state);
    pocket.settle(bag, now);
    if (!bag.unlocked.includes(id)) bag.unlocked.push(id);
    bag.stock[id] = (bag.stock[id] || 0) + quantity;
    (bag.purchased ??= {})[id] = expectedPurchased + quantity;
    state.wallet.cents -= price;
    if (persist()) return true;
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

  function withPocketLock(action) {
    if (window.navigator?.locks?.request) return window.navigator.locks.request(storageKey + ':checkout', action);
    return checkoutWithDatabaseLock(action);
  }

  let purchasePending = false;
  async function buy(id, quantity = 1) {
    const price = exchange.buyPrice(packs.get(id), quantity);
    if (packs.get(id)?.collectorBase || purchasePending || price === null) return false;
    sync();
    const expectedPurchased = state.pocket.purchased?.[id] || 0;
    const action = () => checkout(id, quantity, price, expectedPurchased);
    purchasePending = true;
    try {
      return await withPocketLock(action);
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
      const chosen=row.copies.slice(0,item.quantity);
      if(item.copies && chosen.some((c,i)=>c.serial!==item.copies[i]?.serial))return 0;
      offersForSale.set(key,new Set(chosen.map(c=>c.serial)));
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
    if(persist())return credit;
    adopt(before);return 0;
  }

  function applySnapshot(raw,purchase,expectedRaw) {
    const record = parseSave(raw);
    if (!record) return false;
    const before=clone(state);
    if(purchase?.nightPocket){
      const held=state.collection[purchase.id]?.serials;
      if(!exchange.finishes.some(f=>held?.[f]?.includes(purchase.serial)) &&
          window.WikiNightBooks?.filePurchase(record,purchase)){
        adopt(record);
        // If the extra slot and exchange lock won't fit, keep the purchase itself.
        if(persist(true,purchase,expectedRaw)){dismissOpening();return true;}
        adopt(before);
        return applySnapshot(raw,undefined,expectedRaw);
      }
      purchase=undefined;
    }
    adopt(record);
    if(persist(true,purchase,expectedRaw)){dismissOpening();return true;}
    adopt(before);
    return false;
  }

  const gear=window.createCollectorGear({state,pocket,packs,pools:packPools,editionChance,editions:shopEditions,decks:collectingDecks,owned,
    change:action=>withPocketLock(()=>{
      sync();if(protectedSave)return false;
      const before=clone(state);
      if(action(state.pocket)&&persist())return true;
      adopt(before);return false;
    })});
  sync();
  const startRaw=lastRaw;
  if(lastRaw===null&&storageAvailable&&!protectedSave)window.WikiDiscovery?.seed(state);
  // Test writes at startup so the UI can flag a memory-only run before play.
  if(persist())window.OddAccount?.booted?.(startRaw,lastRaw);
  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) sync();
  });
  window.OddEngine = { saveVersion:version, state, save, storeDrafts, campaignTransaction, filePrint, grant, owned, finish, deal, revealNight, dismissOpening, get opening() { return opening; }, tear, extract, flip, next, file, exportSave, readBackup, importSave,
    earnReward, peekReward, dismissReward, deckPrize, deckDifficulty, deckRewardParts, deckRewardLabel, stock, equip, upgrade, fieldwork, inspected, collectGoal, claimChallenge, claimFoundry, challengePack, pullChance, editionChance, buy, sell, poolFor, featuredFor:id=>packPools.get(id)||[], setHunt, applySnapshot, parseSave, serializeSave,
    packTitle:id=>packs.get(id)?.title || (Object.hasOwn(nightTitles,id) ? nightTitles[id] : undefined),
    honorValue:key=>collectingDecks.has(key)?deckPrize(collectingDecks.get(key)):undefined,
    claimPress,pressStatus,matchesFoundry,gear,origin,drawable:id=>drawableIds.has(id),setPinned, get storageAvailable() { return storageAvailable; } };
})();


