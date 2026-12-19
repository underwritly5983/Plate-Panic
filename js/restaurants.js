// Every restaurant: its look (palette + style), its song, its chef and its critic.
// style picks the props world2d draws; colors are hex ints. body: round | slim | tall | muscle | chap.

const R = (id, name, flag, icon, country, style, look, chef, critic) => ({ id, name, flag, icon, country, style, song: id, look, chef, critic });
const person = (name, voice, skin, hair, coat, extra = {}) => ({ name, voice, skin, hair, coat, ...extra });

export const RESTAURANTS = [
  R('burger', 'Big Stack Burgers', '🇺🇸', '🍔', 'USA', 'diner',
    { walls: [0xf4d35e, 0xb8860b], floor: 'checker', trim: 0xd62828, accent: 0xd62828, light: 0xfff1d6, sky: 0x8ecae6 },
    person('Dusty', { pitch: 150, vowel: 'a', wave: 'square' }, 0xf1c27d, 0x6b3e1f, 0xd62828, { hat: 'cap' }),
    person('Chip McCrumb', { pitch: 120, vowel: 'o', wave: 'sawtooth' }, 0xffdbac, 0x2b2b2b, 0x2a6f97,
      { hat: 'cap', body: 'round', expects: 'Fast and hot. Don\'t overthink it.', strict: 0.9 })),
  R('taco', 'La Troquita', '🇲🇽', '🌮', 'Mexico', 'truck',
    { walls: [0x2ec4b6, 0x167a72], floor: 'tile', trim: 0xff9f1c, accent: 0xe71d36, light: 0xffe8c2, sky: 0xffbf69 },
    person('Lupita', { pitch: 330, vowel: 'e', wave: 'triangle' }, 0xc68642, 0x2b1a10, 0xff9f1c, { hairdo: 'bun', hat: 'bandana' }),
    person('Don Ramiro', { pitch: 105, vowel: 'o', wave: 'sawtooth' }, 0xa86b3c, 0x1b1b1b, 0x8d5524,
      { hat: 'sombrero', mustache: true, body: 'tall', expects: 'Flavour first. Bring the heat.', strict: 1 })),
  R('sushi', 'Sakura-tei', '🇯🇵', '🍣', 'Japan', 'sushi',
    { walls: [0xe9dcc3, 0x5b4636], floor: 'tatami', trim: 0x3a2a1f, accent: 0xc1121f, light: 0xffe3c4, sky: 0xf7c6d9 },
    person('Kenji', { pitch: 140, vowel: 'u', wave: 'triangle' }, 0xf0c8a0, 0x111111, 0xffffff, { hat: 'hachimaki' }),
    person('Madame Aiko', { pitch: 380, vowel: 'i', wave: 'sine' }, 0xf3d2b3, 0x0d0d0d, 0x6a0d2b,
      { hairdo: 'bun', glasses: true, body: 'slim', expects: 'Precision. Every cut must be clean.', strict: 1.1 })),
  R('michelin', 'Maison Étoile', '🇺🇸', '⭐', 'USA', 'fine',
    { walls: [0x2b2d42, 0x14151f], floor: 'marble', trim: 0xc9a227, accent: 0xc9a227, light: 0xfff4dc, sky: 0x1d1e33 },
    person('Chef Celeste', { pitch: 360, vowel: 'a', wave: 'sine' }, 0xe8beac, 0xf5deb3, 0xffffff, { hat: 'toque', hairdo: 'long' }),
    person('Sir Reginald Pomp', { pitch: 95, vowel: 'o', wave: 'sawtooth' }, 0xffe0bd, 0x9e9e9e, 0x111111,
      { hat: 'tophat', monocle: true, mustache: true, body: 'round', expects: 'Perfection, or nothing at all.', strict: 1.25 })),
  R('bistro', 'Chez Fourchette', '🇫🇷', '🥐', 'France', 'bistro',
    { walls: [0x9b2226, 0x5c1418], floor: 'wood', trim: 0xf2e8cf, accent: 0x9b2226, light: 0xffe0b0, sky: 0xa8dadc },
    person('Amélie', { pitch: 340, vowel: 'e', wave: 'triangle' }, 0xffe0bd, 0x8b4513, 0xffffff, { hat: 'toque', hairdo: 'bob' }),
    person('Monsieur Gaston', { pitch: 110, vowel: 'o', wave: 'sawtooth' }, 0xffdbac, 0xd9d9d9, 0x3b1f2b,
      { hat: 'beret', monocle: true, mustache: true, body: 'chap', bowtie: true, expects: 'Elegance and butter. Lots of butter.', strict: 1 })),
  R('trattoria', 'Trattoria Nonna', '🇮🇹', '🍝', 'Italy', 'trattoria',
    { walls: [0xf2cc8f, 0xb5835a], floor: 'terracotta', trim: 0x386641, accent: 0xbc4749, light: 0xffe6b8, sky: 0x90e0ef },
    person('Marco', { pitch: 135, vowel: 'a', wave: 'square' }, 0xe0ac69, 0x3b2314, 0xffffff, { hat: 'toque', mustache: true }),
    person('Nonna Rosa', { pitch: 300, vowel: 'a', wave: 'triangle' }, 0xf1c27d, 0xdddddd, 0x4a4e69,
      { hairdo: 'bun', glasses: true, body: 'round', expects: 'Like my mamma made it.', strict: 1 })),
  R('curry', 'Masala House', '🇮🇳', '🍛', 'India', 'curry',
    { walls: [0xe76f51, 0x8a3b2a], floor: 'tile', trim: 0xf4a261, accent: 0x2a9d8f, light: 0xffd9a0, sky: 0xf4a261 },
    person('Priya', { pitch: 350, vowel: 'i', wave: 'triangle' }, 0x8d5524, 0x111111, 0xf4a261, { hairdo: 'long' }),
    person('Mr. Kapoor', { pitch: 95, vowel: 'o', wave: 'sawtooth' }, 0x9c6644, 0x222222, 0x264653,
      { mustache: true, body: 'muscle', expects: 'Spice balance is everything.', strict: 1 })),
  R('kbbq', 'Seoul Grill', '🇰🇷', '🥩', 'South Korea', 'kbbq',
    { walls: [0x3d405b, 0x23253a], floor: 'wood', trim: 0xf2cc8f, accent: 0xe07a5f, light: 0xfff0d6, sky: 0x81b29a },
    person('Min-jun', { pitch: 160, vowel: 'u', wave: 'square' }, 0xf3d2b3, 0x111111, 0x111111, { hat: 'cap' }),
    person('Ms. Park', { pitch: 400, vowel: 'e', wave: 'sine' }, 0xf6d5bc, 0x2b1d14, 0xe07a5f,
      { hairdo: 'bob', expects: 'Crispy edges, juicy middle.', strict: 1 })),
  R('taverna', 'Taverna Ola', '🇬🇷', '🫒', 'Greece', 'taverna',
    { walls: [0xf8f9fa, 0xadb5bd], floor: 'stone', trim: 0x1d5fbf, accent: 0x1d5fbf, light: 0xfffbe8, sky: 0x48cae4 },
    person('Yannis', { pitch: 125, vowel: 'o', wave: 'square' }, 0xe0ac69, 0x2b2b2b, 0xffffff, { mustache: true }),
    person('Kyria Eleni', { pitch: 320, vowel: 'o', wave: 'triangle' }, 0xf1c27d, 0x3b2a1a, 0x1d5fbf,
      { hairdo: 'long', expects: 'Fresh, simple, sunny.', strict: 0.95 })),
  R('churrasco', 'Fogo Brasa', '🇧🇷', '🔥', 'Brazil', 'churrasco',
    { walls: [0x2d6a4f, 0x143628], floor: 'wood', trim: 0xffd166, accent: 0xffd166, light: 0xffe2a8, sky: 0x52b788 },
    person('Rafael', { pitch: 145, vowel: 'a', wave: 'sawtooth' }, 0xa86b3c, 0x111111, 0x2d6a4f, { hat: 'bandana' }),
    person('Senhora Bia', { pitch: 370, vowel: 'a', wave: 'sine' }, 0x8d5524, 0x2b1a10, 0xffd166,
      { hairdo: 'long', glasses: true, expects: 'Big flavour, big portions.', strict: 0.95 })),
];

// Career: every restaurant is its own level. Harder places cook harder food in less time and pay more.
const CAREER = {
  burger:    { level: 1,  seconds: 80, food: 'Burgers & breakfast', dishes: ['burger', 'pancakes'] },
  taco:      { level: 2,  seconds: 75, food: 'Street tacos', dishes: ['tacos'] },
  trattoria: { level: 3,  seconds: 72, food: 'Pasta', dishes: ['carbonara'] },
  bistro:    { level: 4,  seconds: 70, food: 'French classics', dishes: ['omelette'] },
  taverna:   { level: 5,  seconds: 68, food: 'Grill & mezze', dishes: ['souvlaki'] },
  curry:     { level: 6,  seconds: 66, food: 'Curries', dishes: ['butterchicken'] },
  kbbq:      { level: 7,  seconds: 62, food: 'Korean BBQ', dishes: ['bulgogi'] },
  churrasco: { level: 8,  seconds: 60, food: 'Churrasco', dishes: ['picanha'] },
  sushi:     { level: 9,  seconds: 56, food: 'Sushi & ramen', dishes: ['maki', 'ramen'] },
  michelin:  { level: 10, seconds: 52, food: 'Haute cuisine', dishes: ['bisque', 'steak'] },
};
const TIER = (l) => (l <= 2 ? 'easy' : l <= 5 ? 'medium' : l <= 8 ? 'hard' : 'nightmare');
for (const r of RESTAURANTS) Object.assign(r, CAREER[r.id], { tier: TIER(CAREER[r.id].level) });

// Minigame tuning for a restaurant's level (1 = gentle, 10 = brutal).
export function diffFor(r) {
  const u = (r.level - 1) / 9;
  return {
    label: `Level ${r.level}`, seconds: r.seconds, bpm: Math.round(88 + u * 64), stepLimit: +(11 - u * 6).toFixed(1), zoneScale: +(1.35 - u * 0.75).toFixed(3),
    beatWindowMs: { perfect: Math.round(95 - u * 50), good: Math.round(190 - u * 100) },
  };
}
// Coins scale with the level: level 1 pays 1×, level 10 pays 2.8×.
export const coinMultiplier = (r) => +(1 + (r.level - 1) * 0.2).toFixed(2);
export const BY_LEVEL = [...RESTAURANTS].sort((a, b) => a.level - b.level);
export const DIFF_RESTAURANT = { easy: 'burger', medium: 'taco', hard: 'sushi', nightmare: 'michelin' };
export const restaurantFor = (id) => RESTAURANTS.find((r) => r.id === id) ?? RESTAURANTS[0];
