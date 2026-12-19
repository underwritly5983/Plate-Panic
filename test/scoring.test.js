import test from 'node:test';
import assert from 'node:assert/strict';
import { speedScore, totalScore, gradeFor } from '../js/scoring.js';

test('speedScore: timed modes scale by time left, floor 60, timeout 0', () => {
  assert.equal(speedScore({ mode: 'easy', elapsed: 30, finished: true }), 150);
  assert.equal(speedScore({ mode: 'easy', elapsed: 59, finished: true }), 60);
  assert.equal(speedScore({ mode: 'easy', elapsed: 60, finished: false }), 0);
});
test('speedScore: freestyle 300 under 25s, linear to 0 at 120s', () => {
  assert.equal(speedScore({ mode: 'freestyle', elapsed: 20, finished: true }), 300);
  assert.equal(speedScore({ mode: 'freestyle', elapsed: 72.5, finished: true }), 150);
  assert.equal(speedScore({ mode: 'freestyle', elapsed: 200, finished: true }), 0);
});
test('totalScore: accuracy 700 + speed, skipped steps count 0', () => {
  assert.equal(totalScore([1, 1, 1, 1, 1, 1], 6, 300), 1000);
  assert.equal(totalScore([1, 1, 1], 6, 0), 350);
});
test('gradeFor: band edges', () => {
  assert.deepEqual(gradeFor(950), { letter: 'A+', line: 'Employee of the month!' });
  assert.equal(gradeFor(949).letter, 'A'); assert.equal(gradeFor(850).letter, 'A');
  assert.equal(gradeFor(849).letter, 'B'); assert.equal(gradeFor(700).letter, 'B');
  assert.equal(gradeFor(699).letter, 'C'); assert.equal(gradeFor(500).letter, 'C');
  assert.equal(gradeFor(499).line, 'Bro...'); assert.equal(gradeFor(0).letter, 'D');
});

test('customer count per difficulty', async () => {
  const { CUSTOMERS } = await import('../js/config.js');
  assert.deepEqual(CUSTOMERS, { easy: 8, medium: 10, hard: 14, nightmare: 18, freestyle: 12 });
});

test('totalScore: each kitchen fire costs 100, never below 0', () => {
  assert.equal(totalScore([1, 1, 1, 1, 1, 1], 6, 300, 1), 900);
  assert.equal(totalScore([1, 1, 1, 1, 1, 1], 6, 300, 2), 800);
  assert.equal(totalScore([0, 0], 6, 60, 3), 0);
});

test('speedScore uses a restaurant time limit when given one', () => {
  assert.equal(speedScore({ mode: 'easy', elapsed: 40, finished: true, seconds: 80 }), 150);
  assert.equal(speedScore({ mode: 'easy', elapsed: 25, finished: true, seconds: null }), 300);
});
