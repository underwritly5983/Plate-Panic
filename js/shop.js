// Shop catalog, coin rewards, daily offers, buying and equipping. Pure logic: no DOM.

// knife.phys: how the blade trails the cursor. lag 0..1 (how slowly it follows), wobble (spring overshoot), len (size).
const K = (id, name, icon, price, phys) => ({ id, type: 'knife', name, icon, price, phys });
const C = (id, name, icon, price, color) => ({ id, type: 'color', name, icon, price, color });
const T = (id, name, icon, price, fx) => ({ id, type: 'trail', name, icon, price, fx });
const A = (id, name, icon, price, forDiff, coat, hat) => ({ id, type: 'attire', name, icon, price, for: forDiff, coat, hat });
const M = (id, name, icon, price, mood) => ({ id, type: 'atmosphere', name, icon, price, mood });

export const CATALOG = [
  K('knife-classic', "Chef's Knife", '🔪', 0, { lag: 0, wobble: 0, len: 1 }),
  K('knife-cleaver', 'Heavy Cleaver', '🪓', 160, { lag: 0.55, wobble: 0.1, len: 0.9 }),
  K('knife-santoku', 'Santoku', '🗡️', 140, { lag: 0.1, wobble: 0, len: 1.05 }),
  K('knife-katana', 'Sushi Katana', '⚔️', 220, { lag: 0.25, wobble: 0.05, len: 1.45 }),
  K('knife-fillet', 'Wobbly Fillet', '🐟', 150, { lag: 0.35, wobble: 0.6, len: 1.15 }),
  K('knife-butter', 'Butter Knife', '🧈', 90, { lag: 0, wobble: 0.2, len: 0.8 }),
  C('color-steel', 'Steel', '⚪', 0, '#d9dee4'),
  C('color-gold', 'Gold', '🟡', 180, '#f2c94c'),
  C('color-ruby', 'Ruby', '🔴', 130, '#e5383b'),
  C('color-emerald', 'Emerald', '🟢', 130, '#2dc653'),
  C('color-sapphire', 'Sapphire', '🔵', 130, '#3a86ff'),
  C('color-obsidian', 'Obsidian', '⚫', 150, '#2b2d42'),
  C('color-rainbow', 'Prism', '🌈', 210, 'rainbow'),
  T('trail-none', 'No Trail', '➖', 0, null),
  T('trail-fire', 'Fire', '🔥', 135, 'fire'),
  T('trail-sparkle', 'Sparkles', '✨', 120, 'sparkle'),
  T('trail-bubbles', 'Bubbles', '🫧', 110, 'bubbles'),
  T('trail-leaves', 'Leaves', '🍃', 115, 'leaves'),
  T('trail-lightning', 'Lightning', '⚡', 190, 'lightning'),
  T('trail-hearts', 'Hearts', '💖', 125, 'hearts'),
  A('attire-easy-default', 'Diner Red', '👕', 0, 'easy', 0xd62828, 'cap'),
  A('attire-easy-retro', 'Retro Stripes', '🧢', 140, 'easy', 0x2a9df4, 'paper'),
  A('attire-easy-gold', 'Golden Grill', '🏅', 200, 'easy', 0xe9c46a, 'toque'),
  A('attire-medium-default', 'Truck Orange', '👕', 0, 'medium', 0xff9f1c, 'bandana'),
  A('attire-medium-fiesta', 'Fiesta', '🪅', 150, 'medium', 0xe71d36, 'sombrero'),
  A('attire-medium-lucha', 'Luchador', '🤼', 190, 'medium', 0x7209b7, 'mask'),
  A('attire-hard-default', 'Itamae White', '👘', 0, 'hard', 0xffffff, 'hachimaki'),
  A('attire-hard-wave', 'Great Wave', '🌊', 170, 'hard', 0x1d3557, 'hachimaki'),
  A('attire-hard-sakura', 'Sakura', '🌸', 160, 'hard', 0xffafcc, 'toque'),
  A('attire-nightmare-default', 'Classic Whites', '🤍', 0, 'nightmare', 0xffffff, 'toque'),
  A('attire-nightmare-noir', 'Noir', '🖤', 210, 'nightmare', 0x111111, 'toque'),
  A('attire-nightmare-royal', 'Royal Gold', '👑', 250, 'nightmare', 0xc9a227, 'crown'),
  M('atmo-default', 'House Lights', '💡', 0, 'default'),
  M('atmo-candle', 'Candlelit', '🕯️', 120, 'candle'),
  M('atmo-neon', 'Neon Night', '🌃', 160, 'neon'),
  M('atmo-snow', 'First Snow', '❄️', 140, 'snow'),
  M('atmo-petals', 'Petal Fall', '🌸', 130, 'petals'),
  M('atmo-disco', 'Disco', '🪩', 180, 'disco'),
  M('atmo-sunset', 'Golden Hour', '🌅', 120, 'sunset'),
];

export const TYPES = [
  { id: 'all', label: 'All', icon: '🗂️' }, { id: 'knife', label: 'Knives', icon: '🔪' }, { id: 'color', label: 'Colors', icon: '🎨' },
  { id: 'trail', label: 'Trails', icon: '✨' }, { id: 'attire', label: 'Attire', icon: '👕' }, { id: 'atmosphere', label: 'Atmosphere', icon: '💡' },
];

export const itemById = (id) => CATALOG.find((i) => i.id === id);
export const DEFAULT_OWNED = CATALOG.filter((i) => i.price === 0).map((i) => i.id);
export const DEFAULT_EQUIPPED = {
  knife: 'knife-classic', color: 'color-steel', trail: 'trail-none', atmosphere: 'atmo-default',
  attire: { easy: 'attire-easy-default', medium: 'attire-medium-default', hard: 'attire-hard-default', nightmare: 'attire-nightmare-default' },
};

const COINS = { 'A+': 100, A: 75, B: 50, C: 25, D: 10 };
export const coinsFor = (letter) => COINS[letter] ?? 0;

// Same 10 offers all day for everyone; 3 of them 25% off.
export function dailyOffers(day) {
  let seed = [...day].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7) || 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pool = CATALOG.filter((i) => i.price > 0);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, 10).map((it, k) => ({ id: it.id, price: k < 3 ? Math.round(it.price * 0.75) : it.price }));
}
export const today = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export function buy(s, offer) {
  if (s.owned.includes(offer.id) || s.coins < offer.price || !itemById(offer.id)) return false;
  s.coins -= offer.price;
  s.owned.push(offer.id);
  return true;
}

export function equip(s, id) {
  const it = itemById(id);
  if (!it || !s.owned.includes(id)) return false;
  if (it.type === 'attire') s.equipped.attire[it.for] = id; else s.equipped[it.type] = id;
  return true;
}
