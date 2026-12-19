import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playSong, beatPos, beatLen, onGrid } from '../js/audio.js';
import { grooveFactor } from '../js/accuracy.js';

test('beat grid: 1 on a beat or 8th, 0 halfway between', () => {
  playSong('rock', 120); // no audio context in node: the song clock runs on the page clock
  assert.equal(beatLen(), 0.5);
  const now = 1000, at0 = now - beatPos(now) * beatLen() + 3 * beatLen(); // a moment exactly on a beat
  assert.ok(Math.abs(onGrid(at0) - 1) < 1e-6);
  assert.ok(Math.abs(onGrid(at0 + beatLen() / 2) - 1) < 1e-6); // the "and" (8th note)
  assert.ok(Math.abs(onGrid(at0 + beatLen() / 4)) < 1e-6);
});

test('groove: on-beat presses keep full marks, off-beat ones cost up to 15%', () => {
  assert.equal(grooveFactor([]), 1);
  assert.equal(grooveFactor([1, 0.9, 0.7]), 1);
  assert.equal(grooveFactor([0, 0.1]), 0.85);
  assert.ok(Math.abs(grooveFactor([1, 0]) - 0.925) < 1e-9);
});
