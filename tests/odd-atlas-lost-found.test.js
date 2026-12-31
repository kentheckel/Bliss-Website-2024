import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import vm from 'node:vm';

const root = new URL('../games/odd-atlas/', import.meta.url);
const context = vm.createContext({window: {}});
for (const file of ['catalog.js', 'lost-found.js']) {
  vm.runInContext(readFileSync(new URL(file, root), 'utf8'), context, {filename: file});
}
const {ODD_CARDS, WikiLostFound: {round}} = context.window;

test('each daily ticket offers three solvable clues and six different decoys with local art', () => {
  const catalog = new Map(ODD_CARDS.map(card => [card.id, card]));
  const clues = new Map();
  for (let day = 21000; day < 21012; day++) {
    const ticket = round(day);
    assert.equal(ticket.clues.length, 3);
    assert.equal(ticket.choices.length, 9);
    assert.equal(new Set(ticket.choices).size, 9);
    for (const id of ticket.choices) {
      assert.ok(catalog.has(id), id);
      assert.ok(existsSync(new URL(catalog.get(id).image, root)), id);
    }
    for (const {id, text} of ticket.clues) {
      assert.ok(ticket.choices.includes(id));
      assert.ok(text.trim());
      clues.set(id, text);
    }
  }
  assert.equal(clues.size, catalog.size);
  assert.equal(new Set(clues.values()).size, clues.size);
});

test('the same day replays exactly, and each clue rests at least six days between appearances', () => {
  let previous;
  const lastSeen = new Map();
  for (let day = 21000; day < 21366; day++) {
    const current = round(day);
    assert.deepEqual(current, round(day));
    assert.notEqual(current.title, previous?.title);
    assert.notDeepEqual(current.choices, previous?.choices);
    for (const {id} of current.clues) {
      if (lastSeen.has(id)) assert.ok(day - lastSeen.get(id) >= 7);
      lastSeen.set(id, day);
    }
    previous = current;
  }
});
