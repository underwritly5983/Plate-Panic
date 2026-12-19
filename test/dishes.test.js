import test from 'node:test';
import assert from 'node:assert/strict';
import { DISHES } from '../js/dishes.js';

test('each dish has 7 steps from the minigame library', () => {
  for (const id of ['steak', 'ramen', 'pancakes']) assert.equal(DISHES[id].steps.length, 7);
  assert.equal(DISHES.ramen.steps[1].params.cuts, 3);
  const games = ['knob', 'type', 'number', 'beat', 'swipe', 'pour', 'flip', 'off', 'stir'];
  for (const d of Object.values(DISHES)) for (const s of d.steps) assert.ok(games.includes(s.game), s.id);
});
