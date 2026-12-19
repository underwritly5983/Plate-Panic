import test from 'node:test';
import assert from 'node:assert/strict';
import { clockFor } from '../js/audio.js';

test('clockFor uses the audio clock only while the context is running', () => {
  const page = () => 42;
  assert.equal(clockFor({ state: 'running', currentTime: 7 }, page), 7);
  assert.equal(clockFor({ state: 'suspended', currentTime: 7 }, page), 42);
  assert.equal(clockFor({ state: 'interrupted', currentTime: 7 }, page), 42);
  assert.equal(clockFor(null, page), 42);
});
