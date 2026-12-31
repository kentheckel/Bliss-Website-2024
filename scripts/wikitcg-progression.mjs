// Offline progression diagnostic. Run with node scripts/wikitcg-progression.mjs [trials].
// Each seed replays identical starter packs under each policy. Time advances
// only for free production. Assume instant reveals, immediate tray collection,
// and a fresh press decision after each draw. No purchases, moves, sales,
// inspections, or story rewards in the draws. Test a separate card hunt after
// all 24 packs. One run per seed and policy, with new players
// spread across seven challenge days. Results describe those boards only.
// All four policies get 24 packs. Also compare the number of actual occupied
// pockets after 20 minutes of production, including any unfinished timer.
// A target that finishes early falls back to Midnight for the remaining draws.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';

const game = new URL('../games/odd-atlas/', import.meta.url);
const read = file => readFileSync(new URL(file, game), 'utf8');
const epoch = Date.parse('2026-12-21T00:00:00Z');
const minute = 60_000;
const cap = 24;
const firstSeed = 20261231;

function sandbox() {
  let now = epoch, seed = firstSeed;
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  // Mulberry32. The simulated browser uses the same seeded stream for random
  // grades, IDs, and draws. No account, browser storage, or network is used.
  function word() {
    let x = seed = (seed + 0x6d2b79f5) >>> 0;
    x = Math.imul(x ^ x >>> 15, x | 1);
    x ^= x + Math.imul(x ^ x >>> 7, x | 61);
    return (x ^ x >>> 14) >>> 0;
  }
  const storage = new Map();
  const g = vm.createContext({
    Date: Clock, Math: Object.assign(Object.create(Math), {random: () => word() / 2 ** 32}),
    crypto: {
      randomUUID: () => Array.from({length: 4}, () => word().toString(16).padStart(8, '0')).join(''),
      getRandomValues(array) {
        for (let i = 0; i < array.length; i++) array[i] = word();
        return array;
      }
    },
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key)
    },
    navigator: {locks: {request: async (_, fn) => fn()}},
    console, structuredClone, TextEncoder, TextDecoder, addEventListener() {}
  });
  g.window = g;
  for (const [, file] of read('index.html').matchAll(/data-game="([^"]+)"/g)) {
    vm.runInContext(read(file), g, {filename: file});
    if (file === 'engine.js') break;
  }
  vm.runInContext(read('storefront.js'), g, {filename: 'storefront.js'});
  const e = g.OddEngine;
  const fresh = JSON.stringify(e.state);
  return {
    g, e,
    reset(trial) {
      now = epoch + trial % 7 * 1440 * minute;
      seed = firstSeed + trial;
      const initial = JSON.parse(fresh);
      initial.pocket = g.OddPocket.starter();
      initial.wallet = g.OddExchange.fresh();
      assert.ok(e.applySnapshot(JSON.stringify(initial)));
      assert.deepEqual({...e.stock().stock}, {midnight: 3, transit: 1});
      assert.equal(e.state.packsOpened, 0);
      assert.equal(e.state.wallet.cents, 0);
    },
    async print(id) {
      assert.equal(e.stock().total, 0);
      if (e.state.pocket.equipped !== id) assert.ok(await e.equip(id), id);
      const ms = e.gear.interval(e.state.pocket, 0);
      now += ms;
      assert.ok(await e.gear.refill(), id);
      assert.equal(e.stock().total, 1);
      return ms / minute;
    }
  };
}

// This is an optimistic coverage bound. It allows every valid subject
// substitute and ignores competition between binders and finish requirements.
function coverage({g, e}, decks) {
  const sources = Object.keys(e.stock().stock);
  const results = decks.map(deck => {
    const covered = deck.cards.filter(c => g.WikiFiling.subjects(deck, c)
      .some(id => sources.some(pack => e.pullChance(pack, id) > 0))).length;
    return {title: deck.title, covered, total: deck.cards.length};
  });
  return {
    sources, checked: results.length, fullyCovered: results.filter(r => r.covered === r.total).length,
    examples: results.filter(r => ['After Dark', 'Natural History', 'Desk Drawer', 'Press Inserts'].includes(r.title))
  };
}

function selectPress(sim, empty, policy) {
  if (policy === 'pinOnly' || !empty.length) return 'midnight';
  const {g, e} = sim;
  const bag = e.state.pocket;
  const options = g.OddCatalogBrowser.retailOptions(empty, e);
  if (policy === 'perMinute') {
    // Take the same free recommendation that the live finder displays. A
    // tie with the current press keeps it running rather than remounting.
    const plan = g.OddStore.refillPlan(empty, options);
    assert.ok(plan?.next || plan?.covered, 'Missing press route');
    return plan.next?.pack.id ?? bag.equipped;
  }
  const eligible = options.filter(r => r.available && r.ready && !r.pack.collectorBase);
  eligible.sort((a, b) => b.score - a.score);
  assert.ok(eligible.length, 'Missing target route');
  return eligible[0].pack.id;
}

function summarize(rows) {
  const median = key => {
    const values = rows.map(r => r[key]).sort((a, b) => a - b);
    const i = Math.floor(values.length / 2);
    return (values[i] + values[values.length - 1 - i]) / 2;
  };
  const count = key => rows.filter(r => r[key]).length;
  return {
    trials: rows.length,
    medianRefillMinutes: median('wait'),
    medianBestFilledPercent: median('best'),
    medianTargetAt20Minutes: median('early'),
    medianTargetAfter24Packs: median('target'),
    halfwayBy20RefillMinutes: count('halfwayEarly'),
    halfway: count('halfway'),
    exactlyOneLeft: count('oneLeft'),
    onlyCubeMissing: count('cubeLast'),
    completedTarget: count('won'),
    completedAny: count('completed'),
    medianChallengeCents: median('challenges'),
    medianWeeklyHuntCents: median('weeklyHunt'),
    totalBinderCents: rows.reduce((sum, r) => sum + r.binderCash, 0)
  };
}

async function open(e, id) {
  const pack = await e.deal(id);
  assert.ok(pack, id);
  assert.equal(pack.cards.length, 7);
  e.dismissOpening();
  return pack;
}

async function collectChallenges({g, e}) {
  const before = e.state.wallet.cents;
  for (const cadence of g.OddExchange.cadences) {
    const period = e.fieldwork(cadence);
    for (const goal of g.OddExchange.goalsFor(cadence, period)) {
      if (g.OddExchange.progress(period, goal) >= goal.n) {
        assert.ok(await e.claimChallenge(goal.key, period.day, cadence));
      }
    }
  }
  return e.state.wallet.cents - before;
}

async function trial(sim, decks, targets, policy, focus) {
  const {g, e} = sim;
  if (focus) assert.ok(e.setPinned(focus.binder ? focus.id : focus.rewardKey, true));
  const filled = d => e.state.story.binderFiles.books[d.rewardKey] || {};
  const captured = () => targets.map(d => Object.keys(filled(d)).length);
  let wait = 0, early = captured();
  while (e.state.packsOpened < cap) {
    const empty = focus ? focus.cards.filter(c => !filled(focus)[c.id]) : [];
    const id = selectPress(sim, empty, policy);
    wait += await sim.print(id);
    await open(e, id);
    if (wait <= 20) early = captured();
  }
  const filing = g.WikiFiling.index();
  const best = Math.max(...decks.map(d => filing.count(d) / d.cards.length));
  const honors = e.state.wallet.deckHonors;
  const binderCash = Object.values(honors).reduce((s, h) => s + h.cents, 0);
  assert.equal(e.state.wallet.cents, binderCash);
  // Collect at the end so bonus boosters never alter the refill comparison.
  const challenges = await collectChallenges(sim);
  // Test a separate, explicitly completed weekly article hunt. Never
  // attribute the cash or its extra booster to merely opening the packs.
  const week = e.fieldwork('weekly');
  const hunt = g.OddExchange.goalsFor('weekly', week).find(goal => goal.key === 'readingList');
  const before = e.state.wallet.cents, boosters = e.stock().total;
  for (const step of hunt.steps) e.inspected(step.id);
  assert.ok(await e.claimChallenge(hunt.key, week.day, 'weekly'));
  const weeklyHunt = e.state.wallet.cents - before;
  assert.equal(weeklyHunt, hunt.cash);
  assert.equal(e.stock().total, boosters + 1);
  assert.equal(await e.claimChallenge(hunt.key, week.day, 'weekly'), false);
  return targets.map((d, i) => {
    const n = filing.count(d), size = d.cards.length;
    assert.equal(Boolean(honors[d.rewardKey]), n === size);
    return {weeklyHunt, wait, best: Math.round(best * 1000) / 10, target: n, early: early[i],
      halfwayEarly: early[i] * 2 >= size, halfway: n * 2 >= size, oneLeft: n === size - 1,
      cubeLast: n === size - 1 && d.cards.some(c => c.id === 'cube' && !filing.slot(d, c)),
      won: n === size, completed: best === 1, challenges, binderCash};
  });
}

export async function simulate(trials = 14) {
  if (!Number.isInteger(trials) || trials < 1 || trials > 5000) throw Error('Use 1 to 5000 trials.');
  const sim = sandbox(), {e, g} = sim;
  const decks = [...g.OddCatalogBrowser.collectingDecks(), ...g.OACampaignCollection.rewardDecks];
  const targets = ['set:desk-drawer', 'atlas:Collector favorites/Pocket Puzzles'].map(key => {
    const deck = decks.find(d => d.rewardKey === key);
    assert.ok(deck, key);
    return deck;
  });
  const starterCoverage = coverage(sim, decks);
  const paths = targets.map(() => ({default: [], pinOnly: [], perPack: [], perMinute: []}));
  const bestAfterFour = {}, firstRecommendation = {};
  for (let i = 0; i < trials; i++) {
    const restart = async (record = false) => {
      sim.reset(i);
      // No time elapses during a reveal. Use the initial shelf as displayed.
      const first = await open(e, 'transit');
      if (record) {
        const title = g.WikiPackProgress.changes(first.cards, e).rows[0]?.deck.title ?? 'None';
        firstRecommendation[title] = (firstRecommendation[title] || 0) + 1;
      }
      for (let j = 0; j < 3; j++) await open(e, 'midnight');
      return JSON.stringify(e.state);
    };
    const opening = await restart(true);
    const filing = g.WikiFiling.index();
    const best = Math.max(...decks.map(d => filing.count(d)));
    bestAfterFour[best] = (bestAfterFour[best] || 0) + 1;
    const baseline = await trial(sim, decks, targets, 'default');
    for (const [index, target] of targets.entries()) {
      paths[index].default.push(baseline[index]);
      for (const policy of ['pinOnly', 'perPack', 'perMinute']) {
        assert.equal(await restart(), opening, 'Paired starter draws must match');
        const result = await trial(sim, decks, targets, policy, target);
        paths[index][policy].push(result[index]);
      }
    }
  }
  return {
    firstSeed, firstDayUTC: new Date(epoch).toISOString(), daysInRotation: 7,
    packsPerTrial: cap, starterCoverage, firstRecommendation, bestAfterFour,
    targets: targets.map((d, i) => ({
      title: d.title, size: d.cards.length, prizeCents: e.deckPrize(d),
      paths: Object.fromEntries(Object.entries(paths[i]).map(([key, rows]) => [key, summarize(rows)]))
    }))
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(await simulate(Number(process.argv[2] ?? 14)), null, 2));
}
