import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULTS, parseStore, sanitizeName } from '../js/settings.js';

test('parseStore falls back to defaults on missing or corrupt data', () => {
  assert.deepEqual(parseStore(null), DEFAULTS);
  assert.deepEqual(parseStore('{not json'), DEFAULTS);
  assert.deepEqual(parseStore('[1,2]'), DEFAULTS);
});
test('parseStore keeps valid fields and drops invalid ones', () => {
  const s = parseStore('{"scene":"mars","theme":"light","volume":5,"flashing":false,"best":{"easy":900,"hard":"x"}}');
  assert.equal(s.scene, 'blossom');
  assert.equal(s.theme, 'light');
  assert.equal(s.volume, 0.7);
  assert.equal(s.flashing, false);
  assert.deepEqual(s.best, { burger: 900 }); // old difficulty bests move to that difficulty's restaurant
});
test('sanitizeName trims, caps at 16, defaults when empty', () => {
  assert.equal(sanitizeName('   '), 'The Critic');
  assert.equal(sanitizeName(null), 'The Critic');
  assert.equal(sanitizeName('  Gordon  '), 'Gordon');
  assert.equal(sanitizeName('abcdefghijklmnopqrstuvwxyz').length, 16);
  assert.equal(sanitizeName('a\u0000b\nc'), 'abc');
});
