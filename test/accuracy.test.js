import test from 'node:test';
import assert from 'node:assert/strict';
import { zoneAccuracy, typeAccuracy, numberAccuracy, judgeBeat, beatAccuracy, swipeAccuracy, averageCuts } from '../js/accuracy.js';

test('zoneAccuracy: 1 at center, 0 at twice the half width', () => {
  assert.equal(zoneAccuracy(50, 50, 10), 1);
  assert.equal(zoneAccuracy(65, 50, 10), 0.25);
  assert.equal(zoneAccuracy(500, 50, 10), 0);
});
test('typeAccuracy: mashing lowers it, never outside 0..1', () => {
  assert.equal(typeAccuracy(0, 0), 0);
  assert.equal(typeAccuracy(4, 40), 0.1);
  assert.equal(typeAccuracy(5, 5), 1);
});
test('numberAccuracy: exact = 1, minus 0.2 per wrong key, unmatched = 0', () => {
  assert.equal(numberAccuracy('12', '12', 0), 1);
  assert.equal(numberAccuracy('12', '12', 2), 0.6);
  assert.equal(numberAccuracy('12', '1', 9), 0);
  assert.equal(numberAccuracy('12', '12', 9), 0);
});
test('judgeBeat and beatAccuracy', () => {
  const w = { perfect: 70, good: 140 };
  assert.equal(judgeBeat(-60, w), 'perfect');
  assert.equal(judgeBeat(100, w), 'good');
  assert.equal(judgeBeat(200, w), 'miss');
  assert.equal(beatAccuracy(['perfect', 'good', 'miss', 'perfect']), 0.65);
});
test('swipeAccuracy: incomplete swipe is 0; averageCuts averages', () => {
  assert.equal(swipeAccuracy(5, false, 20), 0);
  assert.equal(swipeAccuracy(0, true, 20), 1);
  assert.equal(swipeAccuracy(40, true, 20), 0);
  assert.equal(averageCuts([1, 0.5, 0]), 0.5);
  assert.equal(averageCuts([]), 0);
});

test('numberPartial: digits typed so far count on timeout', async () => {
  const { numberPartial } = await import('../js/accuracy.js');
  assert.equal(numberPartial('12', '1', 0), 0.5);
  assert.equal(numberPartial('12', '1', 1), 0.4);
  assert.equal(numberPartial('12', '', 0), 0);
});

test('strokeFit: only the part of the swipe over the line counts toward deviation', async () => {
  const { strokeFit } = await import('../js/accuracy.js');
  const line = { ax: 0, ay: 0, bx: 100, by: 0 };
  // a perfect cut that starts far left and swings in from below before reaching the line
  const stroke = [[-80, 60], [-40, 30], [0, 0], [25, 0], [50, 0], [75, 0], [100, 0]];
  const { coverage, avgDev } = strokeFit(stroke, line);
  assert.equal(coverage, 1);
  assert.equal(avgDev, 0);
  assert.equal(strokeFit([[0, 10], [100, 10]], line).avgDev, 10);
});
