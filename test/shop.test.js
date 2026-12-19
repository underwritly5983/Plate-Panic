import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, DEFAULT_OWNED, coinsFor, dailyOffers, buy, equip, itemById } from '../js/shop.js';
import { RESTAURANTS, DIFF_RESTAURANT, restaurantFor } from '../js/restaurants.js';
import { parseStore, DEFAULTS } from '../js/settings.js';

test('coins scale with the grade and cap at 100', () => {
  assert.equal(coinsFor('A+'), 100);
  assert.equal(coinsFor('A'), 75);
  assert.equal(coinsFor('B'), 50);
  assert.equal(coinsFor('C'), 25);
  assert.equal(coinsFor('D'), 10);
  assert.ok(Object.values({ a: coinsFor('A+') }).every((c) => c <= 100));
});

test('daily offers: 10 buyable items, same all day, different another day', () => {
  const a = dailyOffers('2026-12-18'), b = dailyOffers('2026-12-18'), c = dailyOffers('2026-12-19');
  assert.equal(a.length, 10);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a.map((o) => o.id), c.map((o) => o.id));
  assert.ok(a.every((o) => !DEFAULT_OWNED.includes(o.id)));
  assert.equal(new Set(a.map((o) => o.id)).size, 10);
});

test('three daily offers are 25% off, rounded', () => {
  const deals = dailyOffers('2026-12-18').filter((o) => o.price < itemById(o.id).price);
  assert.equal(deals.length, 3);
  for (const d of deals) assert.equal(d.price, Math.round(itemById(d.id).price * 0.75));
});

test('catalog prices average about 150 and every item has an icon and type', () => {
  const paid = CATALOG.filter((i) => i.price > 0);
  const avg = paid.reduce((s, i) => s + i.price, 0) / paid.length;
  assert.ok(avg > 130 && avg < 175, `average ${avg}`);
  for (const i of CATALOG) { assert.ok(i.icon, i.id); assert.ok(['knife', 'color', 'trail', 'attire', 'atmosphere'].includes(i.type), i.id); }
});

test('buy spends coins once and refuses when broke or already owned', () => {
  const s = { coins: 200, owned: [...DEFAULT_OWNED] };
  const offer = { id: 'trail-fire', price: 135 };
  assert.equal(buy(s, offer), true);
  assert.equal(s.coins, 65);
  assert.ok(s.owned.includes('trail-fire'));
  assert.equal(buy(s, offer), false);
  assert.equal(buy(s, { id: 'knife-cleaver', price: 160 }), false);
  assert.equal(s.coins, 65);
});

test('equip only works for owned items and fills the right slot', () => {
  const s = parseStore(null);
  assert.equal(equip(s, 'trail-fire'), false);
  s.owned.push('trail-fire', 'attire-hard-wave');
  assert.equal(equip(s, 'trail-fire'), true);
  assert.equal(s.equipped.trail, 'trail-fire');
  assert.equal(equip(s, 'attire-hard-wave'), true);
  assert.equal(s.equipped.attire.hard, 'attire-hard-wave');
  assert.equal(s.equipped.attire.easy, DEFAULTS.equipped.attire.easy);
});

test('10 restaurants; each difficulty has its own, with its own critic', () => {
  assert.equal(RESTAURANTS.length, 10);
  assert.deepEqual(DIFF_RESTAURANT, { easy: 'burger', medium: 'taco', hard: 'sushi', nightmare: 'michelin' });
  const critics = new Set(Object.values(DIFF_RESTAURANT).map((id) => restaurantFor(id).critic.name));
  assert.equal(critics.size, 4);
  for (const r of RESTAURANTS) { assert.ok(r.critic && r.icon && r.flag && r.name, r.id); }
});

test('parseStore validates coins, inventory, equipment and the custom chef', () => {
  const s = parseStore(JSON.stringify({ coins: -5, owned: ['trail-fire', 'nope'], equipped: { trail: 'trail-fire', knife: 'knife-cleaver' }, chef: { name: '  Remy  ', pitch: 9999, vowel: 'x' } }));
  assert.equal(s.coins, 0);
  assert.ok(s.owned.includes('trail-fire') && !s.owned.includes('nope'));
  assert.equal(s.equipped.trail, 'trail-fire');
  assert.equal(s.equipped.knife, DEFAULTS.equipped.knife); // not owned
  assert.equal(s.chef.name, 'Remy');
  assert.equal(s.chef.pitch, DEFAULTS.chef.pitch);
  assert.equal(s.chef.vowel, DEFAULTS.chef.vowel);
});
