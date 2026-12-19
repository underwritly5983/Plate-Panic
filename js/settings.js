import { SCENES, BAR_STYLES } from './config.js';
import { RESTAURANTS, DIFF_RESTAURANT } from './restaurants.js';
import { DEFAULT_OWNED, DEFAULT_EQUIPPED, itemById } from './shop.js';
import { DISHES } from './dishes.js';

const SONG_CHOICES = ['auto', 'menu', ...RESTAURANTS.map((x) => x.id)];
export const VOWELS = ['a', 'e', 'i', 'o', 'u'];

const KEY = 'platepanic.v1';
export const DEFAULTS = { theme: 'light', flashing: true, scene: 'blossom', song: 'auto', coins: 0, owned: DEFAULT_OWNED, equipped: DEFAULT_EQUIPPED, freeRestaurant: 'bistro', freeDish: 'burger', low: false, freeMode: 'cook', fightDiff: 'easy', gloves: 'red',
  chef: { name: 'Chef', pitch: 220, vowel: 'a', coat: '#ffffff' }, barStyle: 'scene', volume: 0.7, best: {} };

const VALID = {
  theme: (v) => v === 'light' || v === 'dark',
  flashing: (v) => typeof v === 'boolean',
  scene: (v) => SCENES.includes(v),
  song: (v) => SONG_CHOICES.includes(v),
  coins: (v) => Number.isInteger(v) && v >= 0,
  freeRestaurant: (v) => RESTAURANTS.some((x) => x.id === v),
  freeDish: (v) => typeof v === 'string' && Object.hasOwn(DISHES, v),
  low: (v) => typeof v === 'boolean',
  freeMode: (v) => v === 'cook' || v === 'fight',
  fightDiff: (v) => ['easy', 'normal', 'hard'].includes(v),
  gloves: (v) => ['red', 'blue', 'gold', 'teal', 'pink', 'black'].includes(v), // keys of fight.js GLOVES
  barStyle: (v) => BAR_STYLES.includes(v),
  volume: (v) => typeof v === 'number' && v >= 0 && v <= 1,
};

export function parseStore(raw) {
  let data;
  try { data = JSON.parse(raw); } catch { data = null; }
  const out = { ...DEFAULTS, best: {}, owned: [...DEFAULT_OWNED], equipped: { ...DEFAULT_EQUIPPED, attire: { ...DEFAULT_EQUIPPED.attire } }, chef: { ...DEFAULTS.chef } };
  if (!data || typeof data !== 'object' || Array.isArray(data)) return out;
  for (const [k, ok] of Object.entries(VALID)) if (ok(data[k])) out[k] = data[k];
  if (data.best && typeof data.best === 'object') {
    for (const [old, id] of Object.entries(DIFF_RESTAURANT)) if (Number.isFinite(data.best[old]) && !Number.isFinite(data.best[id])) out.best[id] = data.best[old];
    for (const m of ['freestyle', ...RESTAURANTS.map((x) => x.id)]) // best score per restaurant (each is its own level)
      if (Number.isFinite(data.best[m])) out.best[m] = data.best[m];
  }
  if (Array.isArray(data.owned)) for (const id of data.owned) if (itemById(id) && !out.owned.includes(id)) out.owned.push(id);
  const eq = data.equipped && typeof data.equipped === 'object' ? data.equipped : {};
  const fits = (id, type, forDiff) => { const it = itemById(id); return it && it.type === type && (!forDiff || it.for === forDiff) && out.owned.includes(id); };
  for (const slot of ['knife', 'color', 'trail', 'atmosphere']) if (fits(eq[slot], slot)) out.equipped[slot] = eq[slot];
  for (const d of Object.keys(out.equipped.attire)) if (fits(eq.attire?.[d], 'attire', d)) out.equipped.attire[d] = eq.attire[d];
  const ch = data.chef && typeof data.chef === 'object' ? data.chef : {};
  if (typeof ch.name === 'string') out.chef.name = sanitizeName(ch.name, 'Chef');
  if (Number.isFinite(ch.pitch) && ch.pitch >= 80 && ch.pitch <= 600) out.chef.pitch = ch.pitch;
  if (VOWELS.includes(ch.vowel)) out.chef.vowel = ch.vowel;
  if (/^#[0-9a-f]{6}$/i.test(ch.coat)) out.chef.coat = ch.coat;
  return out;
}

export function loadStore() {
  try { return parseStore(localStorage.getItem(KEY)); } catch { return parseStore(null); }
}
export function saveStore(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: settings just don't persist */ }
}

export function sanitizeName(raw, fallback = 'The Critic') {
  const name = [...String(raw ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim()].slice(0, 16).join('').trim(); // by code point: never splits an emoji
  return name || fallback;
}
