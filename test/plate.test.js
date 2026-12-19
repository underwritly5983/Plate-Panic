import test from 'node:test';
import assert from 'node:assert/strict';
import { makePlate, edgeAt, carve, PLATE_R, PLATE_MIN } from '../js/fight.js';

test('a fresh plate is round', () => {
  const p = makePlate();
  for (const a of [0, 1, 2.5, 4]) assert.ok(Math.abs(edgeAt(p, a) - PLATE_R) < 1e-9);
});

test('a fork bite takes a chunk out of one side only', () => {
  const p = makePlate(); carve(p, 'fork', 0, 1);
  assert.ok(Math.abs(edgeAt(p, 0) - (PLATE_R - 1)) < 0.02);
  assert.equal(edgeAt(p, Math.PI), PLATE_R);
});

test('a knife slice cuts a straight edge, and the plate never shrinks below its minimum', () => {
  const p = makePlate(); carve(p, 'knife', Math.PI / 2, 1);
  const flat = PLATE_R - 1;
  assert.ok(Math.abs(edgeAt(p, Math.PI / 2) - flat) < 0.02);
  assert.ok(Math.abs(edgeAt(p, Math.PI / 2 + 0.3) - flat / Math.cos(0.3)) < 0.05);
  for (let i = 0; i < 10; i++) carve(p, 'knife', Math.PI / 2, 1);
  assert.ok(Math.min(...p) >= PLATE_MIN);
});
