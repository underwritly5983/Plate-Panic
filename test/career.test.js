import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RESTAURANTS, diffFor, coinMultiplier } from '../js/restaurants.js';
import { DISHES } from '../js/dishes.js';
import { coinsFor } from '../js/shop.js';

test('each restaurant is its own level, 1 to 10, with its own cuisine', () => {
  assert.deepEqual(RESTAURANTS.map((r) => r.level).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  for (const r of RESTAURANTS) {
    assert.ok(r.dishes.length >= 1, r.id);
    for (const d of r.dishes) assert.ok(DISHES[d], `${r.id} serves unknown dish ${d}`);
  }
  const michelin = RESTAURANTS.find((r) => r.id === 'michelin');
  assert.ok(!michelin.dishes.includes('ramen'));
  assert.ok(michelin.dishes.includes('bisque'));
});

test('harder restaurants: less time, tighter zones, faster beat, bigger rewards', () => {
  const byLevel = [...RESTAURANTS].sort((a, b) => a.level - b.level).map(diffFor);
  for (let i = 1; i < byLevel.length; i++) {
    assert.ok(byLevel[i].seconds <= byLevel[i - 1].seconds);
    assert.ok(byLevel[i].zoneScale < byLevel[i - 1].zoneScale);
    assert.ok(byLevel[i].bpm > byLevel[i - 1].bpm);
  }
  const easy = RESTAURANTS.find((r) => r.level === 1), hard = RESTAURANTS.find((r) => r.level === 10);
  assert.ok(Math.round(coinsFor('A+') * coinMultiplier(hard)) > Math.round(coinsFor('A+') * coinMultiplier(easy)));
  assert.equal(coinMultiplier(easy), 1);
});

test('every dish step uses a known minigame and swipe steps say what they cut', () => {
  const games = ['knob', 'type', 'number', 'beat', 'swipe', 'pour', 'flip', 'off', 'stir'];
  for (const [id, d] of Object.entries(DISHES)) {
    assert.ok(d.steps.length >= 6, id);
    assert.equal(new Set(d.steps.map((s) => s.id)).size, d.steps.length, `${id} has duplicate step ids`);
    for (const s of d.steps) { assert.ok(games.includes(s.game), `${id}.${s.id}`); if (s.game === 'swipe') assert.ok(s.params.item && s.params.cuts >= 1, `${id}.${s.id}`); }
  }
});

test('every ingredient a drawn dish names exists in the food library', async () => {
  const { FOOD_KINDS } = await import('../js/foods.js');
  for (const [id, d] of Object.entries(DISHES)) {
    if (!d.look) continue;
    const kinds = [...(d.look.board ?? []), ...(d.look.cook?.items ?? []).map((i) => i.kind), ...(d.look.serve?.layers ?? []).map((l) => l[0]),
      ...d.steps.filter((s) => s.game === 'swipe').map((s) => s.params.item)];
    for (const k of kinds) assert.ok(FOOD_KINDS.includes(k), `${id} uses unknown food "${k}"`);
    for (const ref of [...(d.look.cook?.items ?? []).map((i) => i.from), ...(d.look.serve?.layers ?? []).map((l) => l[1])]) assert.ok(d.steps.some((s) => s.id === ref), `${id} refers to missing step ${ref}`);
  }
});

test('settings keep low graphics, the freestyle dish and a best score per restaurant', async () => {
  const { parseStore } = await import('../js/settings.js');
  const s = parseStore(JSON.stringify({ low: true, freeDish: 'bisque', best: { kbbq: 812, freestyle: 500, bogus: 3 } }));
  assert.equal(s.low, true); assert.equal(s.freeDish, 'bisque');
  assert.deepEqual(s.best, { kbbq: 812, freestyle: 500 });
  const bad = parseStore(JSON.stringify({ low: 'yes', freeDish: 'pizza' }));
  assert.equal(bad.low, false); assert.equal(bad.freeDish, 'burger');
});

test('food fight settings: defaults, valid values kept, junk rejected', async () => {
  const { parseStore } = await import('../js/settings.js');
  const { FIGHT_LEVELS, GLOVES } = await import('../js/fight.js');
  const mem = (data) => JSON.stringify(data);
  const d = parseStore(mem({}));
  assert.equal(d.freeMode, 'cook'); assert.equal(d.fightDiff, 'easy'); assert.equal(d.gloves, 'red');
  const ok = parseStore(mem({ freeMode: 'fight', fightDiff: 'hard', gloves: 'gold' }));
  assert.deepEqual([ok.freeMode, ok.fightDiff, ok.gloves], ['fight', 'hard', 'gold']);
  const bad = parseStore(mem({ freeMode: 'box', fightDiff: 'insane', gloves: 'plaid' }));
  assert.deepEqual([bad.freeMode, bad.fightDiff, bad.gloves], ['cook', 'easy', 'red']);
  // each level has its own critic, harder hits and more slaps to win
  assert.deepEqual(Object.values(FIGHT_LEVELS).map((l) => [l.restaurant, l.hits]), [['burger', 10], ['bistro', 15], ['curry', 20]]);
  assert.ok(FIGHT_LEVELS.easy.dmg < FIGHT_LEVELS.normal.dmg && FIGHT_LEVELS.normal.dmg < FIGHT_LEVELS.hard.dmg);
  assert.ok(FIGHT_LEVELS.easy.size < FIGHT_LEVELS.hard.size);
  assert.ok(Object.keys(GLOVES).length >= 4);
});
