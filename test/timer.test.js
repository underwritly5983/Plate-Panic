import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoundTimer } from '../js/timer.js';

test('round timer pauses, resumes and expires', () => {
  let t = 0;
  const rt = createRoundTimer({ limit: 30, now: () => t });
  rt.start(); t = 10; rt.pause(); rt.pause(); t = 25; rt.resume(); t = 30;
  assert.equal(rt.elapsed(), 15);
  assert.equal(rt.remaining(), 15);
  assert.equal(rt.expired(), false);
  t = 46;
  assert.equal(rt.expired(), true);
  assert.equal(rt.remaining(), 0);
});
test('freestyle timer has no limit', () => {
  let t = 0;
  const free = createRoundTimer({ limit: null, now: () => t });
  free.start(); t = 500;
  assert.equal(free.remaining(), null);
  assert.equal(free.expired(), false);
  assert.equal(free.elapsed(), 500);
});
