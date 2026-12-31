import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const window = {};
vm.runInNewContext(readFileSync(new URL('../games/odd-atlas/race-pass.js', import.meta.url), 'utf8'), {window});
const {rule, courses} = window.WikiRacePass;
const examples = [
  ['Double take', ['Otter'], ['Orbit', 'Tea', 'Art']],
  ['Vowel smuggler', ['Asia', 'Europe'], ['Asia', 'Rome']],
  ['Initial suspects', ['Lime', 'Paris', 'London'], ['Lime', 'Paris', 'Lime']],
  ['Pocket edition', ['Lima'], ['Red', 'Paris']],
  ['Up the stairs', ['Rome', 'Cairo', 'London'], ['Rome', 'Paris', 'Cairo', 'London']],
  ['Runaway headline', ['House of the Sun'], ['New York City']],
  ['Bookends', ['Alaska'], ['Alps', 'A']],
  ['Three signatures', ['Paris', 'Tokyo', 'London'], ['Paris', 'Palermo', 'Tokyo']],
  ['Perfect fit', ['Rome', 'Lima'], ['Rome', 'London', 'Rome']],
  ['Word sandwich', ['Rome', 'New York', 'Rome'], ['Rome', 'New York', 'San Diego', 'Lima']],
  ['Open wide', ['Athens', 'Oslo'], ['Athens', 'London', 'Athens']],
  ['Tongue twister', ['Mathematics'], ['Washington', 'United States']],
  ['Stuck key', ['Banana'], ['Book', 'Otter']],
];

examples.forEach(([title, yes, no], index) => {
  test(title, () => {
    const task = rule(index);
    assert.equal(task.title, title);
    assert.match(task.detail, /before the finish\.$/);
    assert.equal(task.met([]), false);
    assert.equal(task.met(no), false);
    assert.equal(task.met(yes), true);
    assert.equal(task.met([...yes, 'Bricks']), true);
    assert.equal(rule(index + examples.length), task);
  });
});

test('punctuation and numbers are not letters, and repeats cannot supply a second title', () => {
  assert.equal(rule(0).met(['Route 66']), false);
  assert.equal(rule(2).met(['1999', '1984']), false);
  assert.equal(rule(3).met(['São 2']), false);
  assert.equal(rule(3).met(['Café']), true);
  assert.equal(rule(8).met(['Rome', 'ROME']), false);
  assert.equal(rule(10).met(['Oslo', 'Évora']), true);
});

test('each circuit changes opponents, with independent weekly and monthly pools', () => {
  const weekly = new Set(), monthly = new Set();
  for (const [cadence, count, pool, endpoints] of [['weekly', 3, 15, weekly], ['monthly', 12, 24, monthly]]) {
    const pairs = new Set(), starts = new Set(), tasks = new Set();
    for (let index = 4000; index < 4000 + pool * pool / count; index++) {
      const board = courses(cadence, index);
      assert.deepEqual(board, courses(cadence, index));
      assert.equal(board.length, count);
      const stops = new Set();
      for (const {pair, rule: task} of board) {
        assert.equal(pair.length, 2);
        for (const name of pair) {
          assert.ok(name && name.trim() === name);
          stops.add(name);
          endpoints.add(name);
        }
        pairs.add(pair.join(' → '));
        starts.add(pair[0]);
        if (cadence === 'weekly') assert.equal(task, null);
        else tasks.add(task.title);
      }
      assert.equal(stops.size, count * 2);
      if (cadence === 'monthly') assert.equal(new Set(board.map(c => c.rule)).size, count);
    }
    assert.equal(pairs.size, pool * pool);
    assert.equal(starts.size, pool);
    assert.equal(tasks.size, cadence === 'weekly' ? 0 : examples.length);
  }
  for (const title of weekly) assert.equal(monthly.has(title), false);
});
