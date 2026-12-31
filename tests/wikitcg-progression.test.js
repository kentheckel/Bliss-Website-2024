import test from 'node:test';
import assert from 'node:assert/strict';
import { simulate } from '../scripts/wikitcg-progression.mjs';

test('Paired progression trials replay the same starts and keep cash, time and completion counts distinct', async () => {
  const result = await simulate(2);
  assert.deepEqual(await simulate(2), result);
  assert.equal(Object.values(result.bestAfterFour).reduce((a, b) => a + b, 0), 2);
  assert.equal(Object.values(result.firstRecommendation).reduce((a, b) => a + b, 0), 2);
  assert.equal(result.firstRecommendation.None, undefined);
  assert.deepEqual(result.starterCoverage.sources, ['midnight', 'transit']);
  assert.equal(result.starterCoverage.examples.find(d => d.title === 'Desk Drawer').covered, 8);
  for (const target of result.targets) {
    const {paths, size, prizeCents} = target;
    assert.equal(paths.default.medianRefillMinutes, result.packsPerTrial - 4);
    assert.equal(paths.pinOnly.medianRefillMinutes, paths.default.medianRefillMinutes);
    assert.equal(paths.default.completedAny, 0);
    assert.equal(paths.pinOnly.totalBinderCents, 0);
    for (const p of Object.values(paths)) {
      assert.equal(p.trials, 2);
      assert.ok(p.halfwayBy20RefillMinutes <= p.halfway);
      assert.ok(p.onlyCubeMissing <= p.exactlyOneLeft);
      assert.ok(p.exactlyOneLeft + p.completedTarget <= p.halfway);
      assert.ok(p.completedTarget <= p.completedAny && p.completedAny <= p.trials);
      assert.ok(p.totalBinderCents >= p.completedTarget * prizeCents);
      assert.equal(p.medianChallengeCents, 0);
      assert.equal(p.medianWeeklyHuntCents, 125);
      assert.ok(p.medianTargetAt20Minutes <= p.medianTargetAfter24Packs);
      assert.ok(p.medianTargetAfter24Packs <= size);
    }
  }
  const puzzles = result.targets.find(d => d.title === 'Pocket Puzzles').paths;
  assert.ok(puzzles.perMinute.medianTargetAt20Minutes > puzzles.pinOnly.medianTargetAt20Minutes);
});

test('The study rejects fractional and unbounded trial counts', async () => {
  for (const n of [0, -2, 1.5, NaN, Infinity, 5001]) await assert.rejects(simulate(n), /trials/);
});
