import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const root = new URL('../games/odd-atlas/', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const firstDay = month => Date.UTC(2027, month, 1) / 86400000;
const standalone = {window:{}};
vm.runInNewContext(read('monthly-hunt.js'), standalone);
const build = month => standalone.window.WikiMonthlyHunt.build(firstDay(month));

test('the launch route is stable across reloads and independent of catalogue order', () => {
  const january = build(0);
  assert.equal(january.title, 'The Twelve Witnesses of Midnight');
  assert.deepEqual(Array.from(january.steps, s => s.id), [
    'q2307829','q538786','q835894','q19362881','q179744','q83165',
    'q36117','q189764','q2157202','q320341','q959646','q720515'
  ]);
  const original = JSON.stringify(january);
  january.steps.reverse();
  january.steps[0].clue = 'changed';
  build(47);
  assert.equal(JSON.stringify(build(0)), original);
});

test('all 144 riddles lead to real article slots in browseable binders on an empty save', () => {
  const context = vm.createContext({
    crypto, console, structuredClone, TextEncoder, TextDecoder, addEventListener() {},
    navigator:{}, localStorage:{getItem:()=>null, setItem() {}}
  });
  context.window = context;
  for (const [,file] of read('index.html').matchAll(/data-game="([^"]+)"/g)) {
    vm.runInContext(read(file), context, {filename:file});
    if (file === 'engine.js') break;
  }
  const all = new Map(context.ODD_CARDS.map(card => [card.id, card]));
  const books = context.OddCatalogBrowser.collectingDecks();
  const clues = new Set(), hints = new Set(), decks = new Set(), labels = new Set();
  for (let month = 0; month < 12; month++) {
    for (const {deck,id,label,clue,hint} of build(month).steps) {
      const card = all.get(id);
      assert.equal(card?.article, label, id);
      assert.ok(card.atlas && card.url, label);
      assert.ok(!context.OddEngine.owned(id), label);
      for (const source of [context.OddWorldAtlas.decks, books]) {
        const book = source.find(b => b.title === deck);
        assert.ok(book?.cards.some(c => c.atlas && c.id === id && c.article === label), deck+' / '+id);
      }
      const name = label.split(' (')[0].toLowerCase();
      assert.ok(!(clue+' '+hint).toLowerCase().includes(name), label);
      assert.ok(clue.length > 45 && clue.length <= 160 && hint.length > 15 && hint.length <= 100, label);
      clues.add(clue);
      hints.add(hint);
      decks.add(deck);
      labels.add(label);
    }
  }
  assert.equal(decks.size, 24);
  for (const bank of [labels, clues, hints]) assert.equal(bank.size, 144);
});

test('each year uses every answer once and consecutive months visit disjoint binders', () => {
  const routes = new Set(), last = new Map(), year = new Set(), titles = new Set();
  let previous = new Set();
  for (let month = 0; month < 1200; month++) {
    const {title,steps} = build(month);
    assert.equal(steps.length, 12);
    const decks = new Set(steps.map(s => s.deck));
    assert.equal(decks.size, 12);
    for (const deck of decks) assert.ok(!previous.has(deck), deck);
    previous = decks;
    const route = steps.map(s => s.id).join(',');
    assert.ok(!routes.has(route), month);
    routes.add(route);
    titles.add(title);
    for (const {id} of steps) {
      if (last.has(id)) assert.ok(month - last.get(id) >= 10, id);
      last.set(id, month);
      year.add(id);
    }
    if (month % 12 === 11) {
      assert.equal(titles.size, 12);
      assert.equal(year.size, 144);
      assert.equal(last.size, 144);
      year.clear();
      titles.clear();
    }
  }
});
