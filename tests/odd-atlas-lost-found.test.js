import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import vm from 'node:vm';

const root = new URL('../games/odd-atlas/', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const context = vm.createContext({addEventListener() {}});
context.window = context;
for (const [,file] of read('index.html').matchAll(/data-game="([^"]+)"/g)) {
  vm.runInContext(read(file), context, {filename:file});
  if (file === 'world-atlas.js') break;
}
vm.runInContext(read('lost-found.js'), context);
const {ODD_CARDS, OddWorldAtlas, WikiLostFound: {round}} = context;
const start = Date.UTC(2026, 11, 31) / 86400000;

test('the expansion keeps the opening ticket, its three clues and its printed positions', () => {
  const ticket = round(start);
  assert.equal(ticket.title, 'Confiscated at the moon’s customs desk');
  assert.deepEqual(Array.from(ticket.clues, c=>c.id), ['sailingstones','paperclip','funicular']);
  assert.deepEqual(Array.from(ticket.choices), ['paperclip','theremin','funicular','bubblewrap','orrery','ammonite','chladni','sailingstones','greatwave']);
});

test('all 180 distinct clues lead to real cards, local art and field notes', () => {
  const catalog = new Map(ODD_CARDS.map(card => [card.id, card]));
  const texts = new Set(), facts = new Map(), titles = new Set();
  for (let day = start; day < start + 60; day++) {
    const ticket = round(day);
    titles.add(ticket.title);
    for (const {id, text, fact} of ticket.clues) {
      const card = catalog.get(id);
      assert.ok(card?.title, id);
      const src = OddWorldAtlas.localArt(card)?.src || card.image;
      assert.match(src, /^assets\/(cards|atlas)\//);
      assert.ok(existsSync(new URL(src, root)), src);
      assert.ok(text.trim() && fact.trim() && text !== fact);
      texts.add(text);
      facts.set(id, fact);
    }
  }
  assert.equal(titles.size, 48);
  assert.equal(texts.size, 180);
  assert.equal(new Set(facts.values()).size, 60);
});

test('each 20-day run balances answers and decoys, with a cooldown across run boundaries', () => {
  const lastSeen = new Map(), lastClue = new Map();
  for (let run = -3; run < 20; run++) {
    const targets = new Set(), boards = new Map();
    for (let i = 0; i < 20; i++) {
      const day = start + run * 20 + i;
      const ticket = round(day);
      assert.deepEqual(ticket, round(day));
      assert.equal(ticket.clues.length, 3);
      assert.equal(ticket.choices.length, 9);
      assert.equal(new Set(ticket.choices).size, 9);
      for (const id of ticket.choices) boards.set(id, (boards.get(id) || 0) + 1);
      for (const {id, text} of ticket.clues) {
        assert.ok(ticket.choices.includes(id));
        if (lastSeen.has(id)) assert.ok(day - lastSeen.get(id) >= 16);
        if (lastClue.has(text)) assert.ok(day - lastClue.get(text) >= 56);
        targets.add(id);
        lastSeen.set(id, day);
        lastClue.set(text, day);
      }
    }
    assert.equal(targets.size, 60);
    assert.equal(boards.size, 60);
    assert.ok([...boards.values()].every(n => n === 3));
  }
});
