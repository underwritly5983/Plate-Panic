// Step lists per dish, in the order you'd really cook it. `game` picks the minigame runner in counter.js.
// steak / ramen / pancakes have hand-drawn stations; every other dish is drawn from `look`:
//   look.board  — garnish on the cutting board; the swipe steps' params.item is what gets cut
//   look.prep   — a bowl at the pass before plating (whisked eggs, sushi rice)
//   look.cook   — vessel on the stove and what's in it (each item shown from step `from` on), liquid = pot contents
//   look.serve  — vessel at the pass and the layers [kind, step, count] that build up during that step
// `plated` describes the finished dish; world2d.js draws it on the plate from `look.serve`.
const s = (id, game, station, label, hint, params = {}) => ({ id, game, station, label, hint, params });
const CUT = 'Press, drag, let go to chop', CUTS = 'Press, drag, let go on each line', TYPE5 = 'Type 5 food words';

export const DISHES = {
  // ---------------------------------------------------------------- level 1 · Big Stack Burgers
  burger: { name: 'Smash Burger', icon: '🍔', steps: [
    s('griddle', 'knob', 'stove', 'Fire up the griddle', 'Drag the knob to HIGH'),
    s('onion', 'swipe', 'board', 'Slice the onion', CUTS, { cuts: 2, item: 'onion' }),
    s('tomato', 'swipe', 'board', 'Slice the tomato', CUTS, { cuts: 2, item: 'tomato' }),
    s('smash', 'beat', 'stove', 'Smash the patties', 'Hit SPACE on the beat', { notes: 6 }),
    s('flip', 'flip', 'stove', 'Flip the patty', 'Click in the green'),
    s('cheese', 'number', 'stove', 'Melt the cheese', 'Type the slices', { value: '2', unit: 'cheese slices' }),
    s('stack', 'type', 'prep', 'Stack the burger', TYPE5, { word: 'BURGER', pool: ['BUN', 'PATTY', 'PICKLE', 'ONION', 'TOMATO', 'LETTUCE', 'KETCHUP', 'MUSTARD', 'CHEDDAR', 'SESAME', 'SMASH'] }),
  ], look: {
    board: ['lettuce', 'bunT'],
    cook: { vessel: 'griddle', items: [{ kind: 'patty', from: 'smash', n: 2 }, { kind: 'cheese', from: 'cheese', n: 2 }] },
    serve: { vessel: 'basket', layers: [['bunB', 'stack'], ['lettuce', 'stack'], ['patty', 'stack'], ['cheese', 'stack'], ['tomatoSlice', 'stack'], ['onionRings', 'stack'], ['bunT', 'stack']] },
  }, plated: { vessel: 'basket', color: 0xd62828, parts: [
    { shape: 'disc', color: 0xe0a050, size: 0.06 }, { shape: 'leaf', color: 0x5fae42, size: 0.065 }, { shape: 'disc', color: 0x5a2e1a, size: 0.058 },
    { shape: 'disc', color: 0xffc83a, size: 0.06 }, { shape: 'disc', color: 0xd63a2a, size: 0.05 }, { shape: 'ball', color: 0xe0a050, size: 0.06 },
    { shape: 'stick', color: 0xf0c048, size: 0.05, n: 8, spread: 0.07 } ] } },

  pancakes: { name: 'Pancakes', icon: '🥞', steps: [
    s('whisk', 'beat', 'prep', 'Crack & whisk', 'Hit SPACE on the beat', { notes: 8 }),
    s('batter', 'pour', 'stove', 'Pour the batter', 'Hold, release in the band'),
    s('heat', 'knob', 'stove', 'Medium heat', 'Drag the knob to MED', { target: 'med' }),
    s('flip', 'flip', 'stove', 'Flip the pancake', 'Click in the green'),
    s('off', 'off', 'stove', 'Kill the heat', 'Turn to OFF, steady speed'),
    s('butter', 'swipe', 'board', 'Cut a butter pat', CUT, { cuts: 1, item: 'butter' }),
    s('syrup', 'pour', 'prep', 'Drizzle syrup', 'Hold, release in the band', { liquid: 'syrup' }),
  ] },

  // ---------------------------------------------------------------- level 2 · La Troquita
  tacos: { name: 'Tacos al Pastor', icon: '🌮', steps: [
    s('comal', 'knob', 'stove', 'Heat the comal', 'Drag the knob to MED', { target: 'med' }),
    s('pork', 'swipe', 'board', 'Shave the pastor', CUTS, { cuts: 3, item: 'pork' }),
    s('sear', 'beat', 'stove', 'Sear the pork', 'Hit SPACE on the beat', { notes: 8 }),
    s('pina', 'swipe', 'board', 'Cut the pineapple', CUTS, { cuts: 2, item: 'pineapple' }),
    s('tortilla', 'flip', 'stove', 'Warm the tortillas', 'Click in the green'),
    s('lime', 'number', 'prep', 'Lime wedges', 'Type the number', { value: '3', unit: 'lime wedges' }),
    s('serve', 'type', 'prep', 'Build the tacos', TYPE5, { word: 'TACO', pool: ['PASTOR', 'CILANTRO', 'CEBOLLA', 'SALSA', 'LIMON', 'PINA', 'TORTILLA', 'CHILE', 'AGUACATE', 'COMAL'] }),
  ], look: {
    board: ['cilantro', 'lime'],
    cook: { vessel: 'comal', items: [{ kind: 'pastor', from: 'sear', n: 9, spread: 0.5 }, { kind: 'tortilla', from: 'tortilla', n: 1 }] },
    serve: { vessel: 'plate', color: '#2a9d8f', layers: [['tortilla3', 'serve'], ['pastor', 'serve', 9], ['pineBits', 'serve', 8], ['onionBits', 'serve', 10], ['cilantro', 'serve', 3], ['lime', 'lime', 3], ['salsa', 'serve']] },
  }, plated: { vessel: 'plate', color: 0x2a9d8f, parts: [
    { shape: 'disc', color: 0xf3e2b0, size: 0.05, n: 3, spread: 0.06 }, { shape: 'box', color: 0xb5401e, size: 0.012, n: 14, spread: 0.06, y: 0.01 },
    { shape: 'box', color: 0xf7c843, size: 0.01, n: 8, spread: 0.06, y: 0.015 }, { shape: 'leaf', color: 0x3f8a3a, size: 0.012, n: 10, spread: 0.06, y: 0.018 }, { shape: 'ball', color: 0x7cc242, size: 0.014, n: 3, spread: 0.11 } ] } },

  // ---------------------------------------------------------------- level 3 · Trattoria Nonna
  carbonara: { name: 'Spaghetti Carbonara', icon: '🍝', steps: [
    s('boil', 'knob', 'stove', 'Boil the water', 'Drag the knob to HIGH'),
    s('salt', 'number', 'stove', 'Salt the water', 'Type the grams', { value: '15', unit: 'g salt' }),
    s('guanciale', 'swipe', 'board', 'Cut the guanciale', CUTS, { cuts: 3, item: 'guanciale' }),
    s('pasta', 'beat', 'stove', 'Drop the spaghetti', 'Hit SPACE on the beat', { notes: 8 }),
    s('toss', 'stir', 'stove', 'Toss with egg & pecorino', 'Circle the pot, steady'),
    s('off', 'off', 'stove', 'Off the heat', 'Turn to OFF, steady speed'),
    s('serve', 'type', 'prep', 'Plate it', TYPE5, { word: 'CARBONARA', pool: ['PECORINO', 'GUANCIALE', 'PEPE', 'UOVO', 'SPAGHETTI', 'ROMA', 'NONNA', 'TUORLO', 'PASTA', 'BASTA'] }),
  ], look: {
    board: ['egg', 'pecorino'],
    cook: { vessel: 'pot', liquid: '#cfe6ee', items: [{ kind: 'spaghetti', from: 'pasta' }, { kind: 'creamy', from: 'toss' }, { kind: 'guancialeBits', from: 'toss', n: 10, spread: 0.5 }] },
    serve: { vessel: 'plate', layers: [['spaghettiNest', 'serve'], ['guancialeBits', 'serve', 10], ['pecorino', 'serve'], ['pepper', 'serve'], ['yolk', 'serve']] },
  }, plated: { vessel: 'plate', parts: [
    { shape: 'strands', color: 0xf2d27a, size: 0.07 }, { shape: 'box', color: 0xc9706a, size: 0.012, n: 10, spread: 0.05, y: 0.02 },
    { shape: 'ball', color: 0xffb020, size: 0.016, y: 0.03 }, { shape: 'ball', color: 0xf5f0dc, size: 0.004, n: 20, spread: 0.06, y: 0.03 } ] } },

  // ---------------------------------------------------------------- level 4 · Chez Fourchette
  omelette: { name: 'Omelette aux Fines Herbes', icon: '🍳', steps: [
    s('whisk', 'beat', 'prep', 'Whisk the eggs', 'Hit SPACE on the beat', { notes: 10 }),
    s('heat', 'knob', 'stove', 'Medium heat', 'Drag the knob to MED', { target: 'med' }),
    s('butter', 'number', 'stove', 'Butter the pan', 'Type the grams', { value: '20', unit: 'g butter' }),
    s('eggs', 'pour', 'stove', 'Pour the eggs', 'Hold, release in the band', { color: '#f6d365' }),
    s('scramble', 'stir', 'stove', 'Stir — never stop', 'Circle the pan, steady'),
    s('fold', 'flip', 'stove', 'Fold the omelette', 'Click in the green'),
    s('chives', 'swipe', 'board', 'Chop the chives', CUTS, { cuts: 3, item: 'chives' }),
    s('serve', 'type', 'prep', 'Plate it', TYPE5, { word: 'OMELETTE', pool: ['BEURRE', 'CIBOULETTE', 'OEUF', 'CERFEUIL', 'ESTRAGON', 'BAVEUSE', 'BISTRO', 'POIVRE', 'FINES', 'HERBES'] }),
  ], look: {
    board: ['egg', 'butter'],
    prep: { vessel: 'bowl', liquid: '#f6d365', from: 'whisk', until: 'eggs' },
    cook: { vessel: 'pan', items: [{ kind: 'eggsWet', from: 'eggs' }, { kind: 'omelette', from: 'fold' }] },
    serve: { vessel: 'plate', layers: [['omelette', 'serve'], ['butterGloss', 'serve'], ['chivesBits', 'serve', 14], ['pepper', 'serve']] },
  }, plated: { vessel: 'plate', parts: [
    { shape: 'roll', color: 0xf6d365, size: 0.07 }, { shape: 'leaf', color: 0x3f8a3a, size: 0.006, n: 14, spread: 0.05, y: 0.035 } ] } },

  // ---------------------------------------------------------------- level 5 · Taverna Ola
  souvlaki: { name: 'Pork Souvlaki', icon: '🍢', steps: [
    s('pork', 'swipe', 'board', 'Cube the pork', CUTS, { cuts: 3, item: 'pork' }),
    s('oregano', 'number', 'board', 'Season it', 'Type the grams', { value: '5', unit: 'g oregano', show: 'pastor' }),
    s('skewer', 'beat', 'board', 'Thread the skewers', 'Hit SPACE on the beat', { notes: 8, show: 'skewer' }),
    s('grill', 'knob', 'stove', 'Light the grill', 'Drag the knob to HIGH'),
    s('turn', 'flip', 'stove', 'Turn the skewers', 'Click in the green'),
    s('tomato', 'swipe', 'board', 'Slice the tomato', CUTS, { cuts: 2, item: 'tomato' }),
    s('tzatziki', 'pour', 'prep', 'Spoon the tzatziki', 'Hold, release in the band', { color: '#f1f3ea' }),
    s('serve', 'type', 'prep', 'Plate it', TYPE5, { word: 'SOUVLAKI', pool: ['PITA', 'TZATZIKI', 'OREGANO', 'FETA', 'ELIA', 'LEMONI', 'OPA', 'HORIATIKI', 'GRILL', 'KALAMATA'] }),
  ], look: {
    board: ['lemon', 'feta'],
    cook: { vessel: 'grill', items: [{ kind: 'skewer', from: 'grill', n: 3 }] },
    serve: { vessel: 'plate', color: '#1d5fa8', layers: [['pita', 'serve'], ['skewer', 'serve', 2], ['tomatoSlice', 'serve', 3], ['feta', 'serve', 5], ['tzatziki', 'tzatziki'], ['olive', 'serve', 4]] },
  }, plated: { vessel: 'plate', color: 0x1d5fa8, parts: [
    { shape: 'disc', color: 0xf0d9a0, size: 0.075 }, { shape: 'stick', color: 0x6b3e1f, size: 0.13, n: 2, spread: 0.03, y: 0.02 },
    { shape: 'box', color: 0x8a4a22, size: 0.018, n: 10, spread: 0.05, y: 0.025 }, { shape: 'pool', color: 0xf1f3ea, size: 0.03, y: 0.02 }, { shape: 'ball', color: 0x3b2140, size: 0.009, n: 4, spread: 0.07 } ] } },

  // ---------------------------------------------------------------- level 6 · Masala House
  butterchicken: { name: 'Butter Chicken', icon: '🍛', steps: [
    s('onion', 'swipe', 'board', 'Dice the onion', CUTS, { cuts: 3, item: 'onion' }),
    s('chicken', 'swipe', 'board', 'Cut the chicken', CUTS, { cuts: 3, item: 'chicken' }),
    s('heat', 'knob', 'stove', 'Heat the ghee', 'Drag the knob to MED', { target: 'med' }),
    s('masala', 'number', 'stove', 'Garam masala', 'Type the grams', { value: '8', unit: 'g garam masala' }),
    s('simmer', 'stir', 'stove', 'Simmer the makhani', 'Circle the pot, steady'),
    s('cream', 'pour', 'stove', 'Swirl in the cream', 'Hold, release in the band', { color: '#fff4e0' }),
    s('off', 'off', 'stove', 'Off the heat', 'Turn to OFF, steady speed'),
    s('serve', 'type', 'prep', 'Serve with naan', TYPE5, { word: 'MAKHANI', pool: ['NAAN', 'GHEE', 'MASALA', 'JEERA', 'ELAICHI', 'TAMATAR', 'MALAI', 'MURGH', 'CHAWAL', 'TANDOOR'] }),
  ], look: {
    board: ['garlic', 'chili'],
    cook: { vessel: 'pot', liquid: '#d9692a', items: [{ kind: 'onionBits', from: 'heat', n: 12, spread: 0.5 }, { kind: 'chickenBits', from: 'masala', n: 10, spread: 0.5 }, { kind: 'creamSwirl', from: 'cream' }] },
    serve: { vessel: 'bowl', color: '#c9a227', layers: [['curry', 'serve'], ['chickenBits', 'serve', 8], ['creamSwirl', 'serve'], ['cilantro', 'serve', 2], ['naan', 'serve'], ['rice', 'serve']] },
  }, plated: { vessel: 'bowl', color: 0xc9a227, parts: [
    { shape: 'pool', color: 0xd9692a, size: 0.1 }, { shape: 'box', color: 0xe08a3a, size: 0.016, n: 8, spread: 0.06, y: 0.01 },
    { shape: 'leaf', color: 0x3f8a3a, size: 0.01, n: 6, spread: 0.05, y: 0.02 } ] } },

  // ---------------------------------------------------------------- level 7 · Seoul Grill
  bulgogi: { name: 'Bulgogi', icon: '🥩', steps: [
    s('beef', 'swipe', 'board', 'Slice the beef paper-thin', CUTS, { cuts: 4, item: 'beef' }),
    s('marinade', 'number', 'board', 'Marinade', 'Type the millilitres', { value: '45', unit: 'ml soy-pear marinade', show: 'beefStrips' }),
    s('grill', 'knob', 'stove', 'Fire the grill', 'Drag the knob to HIGH'),
    s('lay', 'beat', 'stove', 'Lay the beef on', 'Hit SPACE on the beat', { notes: 10 }),
    s('flip', 'flip', 'stove', 'Flip it fast', 'Click in the green'),
    s('scallion', 'swipe', 'board', 'Cut the scallions', CUTS, { cuts: 3, item: 'scallion' }),
    s('off', 'off', 'stove', 'Off the grill', 'Turn to OFF, steady speed'),
    s('serve', 'type', 'prep', 'Serve with banchan', TYPE5, { word: 'BULGOGI', pool: ['KIMCHI', 'GOCHUJANG', 'SSAM', 'SESAME', 'MANEUL', 'BANCHAN', 'BAP', 'PA', 'SAMGYEOP', 'SOJU'] }),
  ], look: {
    board: ['lettuce', 'garlic'],
    cook: { vessel: 'grill', round: true, items: [{ kind: 'beefStrips', from: 'lay', n: 7, spread: 0.55 }] },
    serve: { vessel: 'board', layers: [['rice', 'serve'], ['beefStrips', 'serve', 7], ['scallionBits', 'serve', 12], ['sesame', 'serve'], ['kimchi', 'serve'], ['lettuce', 'serve']] },
  }, plated: { vessel: 'board', parts: [
    { shape: 'box', color: 0x5a2a14, size: 0.03, n: 8, spread: 0.06, y: 0.01 }, { shape: 'ball', color: 0xffffff, size: 0.03, spread: 0, y: 0 },
    { shape: 'pool', color: 0xd0402a, size: 0.025, y: 0.005 }, { shape: 'leaf', color: 0x6cbf4a, size: 0.012, n: 10, spread: 0.06, y: 0.02 } ] } },

  // ---------------------------------------------------------------- level 8 · Fogo Brasa
  picanha: { name: 'Picanha', icon: '🔥', steps: [
    s('score', 'swipe', 'board', 'Score the fat cap', CUTS, { cuts: 3, item: 'picanha' }),
    s('salt', 'number', 'board', 'Rock salt', 'Type the grams', { value: '20', unit: 'g rock salt', show: 'picanha' }),
    s('fire', 'knob', 'stove', 'Build the fire', 'Drag the knob to HIGH'),
    s('sear', 'beat', 'stove', 'Sear the fat side', 'Hit SPACE on the beat', { notes: 10 }),
    s('turn', 'flip', 'stove', 'Turn the skewer', 'Click in the green'),
    s('rest', 'off', 'stove', 'Pull it & rest', 'Turn to OFF, steady speed'),
    s('carve', 'swipe', 'board', 'Carve against the grain', CUTS, { cuts: 4, item: 'picanhaCooked' }),
    s('serve', 'type', 'prep', 'Serve it', TYPE5, { word: 'PICANHA', pool: ['FAROFA', 'CHIMICHURRI', 'VINAGRETE', 'CHURRASCO', 'BRASA', 'SAL', 'FEIJAO', 'ARROZ', 'MANDIOCA', 'GAUCHO'] }),
  ], look: {
    board: ['chimichurri'],
    cook: { vessel: 'grill', fire: true, items: [{ kind: 'picanha', from: 'sear', n: 1 }] },
    serve: { vessel: 'board', layers: [['picanhaSlices', 'serve', 5], ['chimichurri', 'serve'], ['farofa', 'serve'], ['rocksalt', 'serve']] },
  }, plated: { vessel: 'board', parts: [
    { shape: 'box', color: 0x9c3b2e, size: 0.04, n: 5, spread: 0.05, y: 0.01 }, { shape: 'box', color: 0xf3e3c0, size: 0.012, n: 5, spread: 0.05, y: 0.03 },
    { shape: 'pool', color: 0x4c7a2a, size: 0.025, y: 0.004 }, { shape: 'ball', color: 0xe0c88a, size: 0.005, n: 18, spread: 0.07 } ] } },

  // ---------------------------------------------------------------- level 9 · Sakura-tei
  maki: { name: 'Salmon Maki', icon: '🍣', steps: [
    s('vinegar', 'number', 'prep', 'Season the rice', 'Type the millilitres', { value: '30', unit: 'ml rice vinegar' }),
    s('fold', 'stir', 'prep', 'Fold the rice gently', 'Circle the bowl, steady'),
    s('salmon', 'swipe', 'board', 'Slice the salmon', CUTS, { cuts: 4, item: 'salmon' }),
    s('cucumber', 'swipe', 'board', 'Cut the cucumber', CUTS, { cuts: 2, item: 'cucumber' }),
    s('roll', 'beat', 'board', 'Roll it tight', 'Hit SPACE on the beat', { notes: 10, show: 'roll' }),
    s('cut', 'swipe', 'board', 'Cut the roll in six', CUTS, { cuts: 5, item: 'roll' }),
    s('serve', 'type', 'prep', 'Plate the maki', TYPE5, { word: 'MAKI', pool: ['NORI', 'WASABI', 'SHOYU', 'GARI', 'SHARI', 'SAKE', 'KYURI', 'TOBIKO', 'ITAMAE', 'OMAKASE'] }),
  ], look: {
    board: ['nori', 'wasabi'],
    prep: { vessel: 'hangiri', liquid: '#f8f6ef', from: 'vinegar', until: 'serve', grains: true },
    serve: { vessel: 'slate', layers: [['makiRow', 'serve'], ['wasabi', 'serve'], ['gari', 'serve'], ['shoyu', 'serve']] },
  }, plated: { vessel: 'board', color: 0x2a2a2a, parts: [
    { shape: 'disc', color: 0x1d2a1a, size: 0.022, n: 6, spread: 0.07, y: 0.01 }, { shape: 'ball', color: 0xff8a50, size: 0.008, n: 6, spread: 0.07, y: 0.03 },
    { shape: 'ball', color: 0x8fc93a, size: 0.012, spread: 0 }, { shape: 'leaf', color: 0xf7b8c4, size: 0.015, n: 3, spread: 0.02 } ] } },

  ramen: { name: 'Ramen', icon: '🍜', steps: [
    s('boil', 'knob', 'stove', 'Boil the water', 'Drag the knob to HIGH'),
    s('onions', 'swipe', 'board', 'Chop green onions', CUTS, { cuts: 3, item: 'onion' }),
    s('noodles', 'beat', 'stove', 'Drop the noodles', 'Hit SPACE on the beat', { notes: 8 }),
    s('stir', 'stir', 'stove', 'Stir the noodles', 'Circle the pot, steady'),
    s('broth', 'pour', 'prep', 'Pour the broth', 'Hold, release in the band'),
    s('egg', 'swipe', 'board', 'Halve the egg', CUT, { cuts: 1, item: 'egg' }),
    s('serve', 'type', 'prep', 'Name the bowl', TYPE5, { word: 'TONKOTSU', pool: ['NOODLE', 'BROTH', 'NORI', 'MISO', 'CHASHU', 'SCALLION', 'SHOYU', 'UMAMI', 'BAMBOO', 'SESAME', 'GINGER', 'DASHI'] }),
  ] },

  // ---------------------------------------------------------------- level 10 · Maison Étoile
  bisque: { name: 'Lobster Bisque', icon: '🦞', steps: [
    s('lobster', 'swipe', 'board', 'Split the lobster', CUTS, { cuts: 2, item: 'lobster' }),
    s('heat', 'knob', 'stove', 'High heat', 'Drag the knob to HIGH'),
    s('shells', 'stir', 'stove', 'Roast the shells', 'Circle the pot, steady'),
    s('cognac', 'number', 'stove', 'Flambé with cognac', 'Type the millilitres', { value: '60', unit: 'ml cognac' }),
    s('stock', 'pour', 'stove', 'Add the stock', 'Hold, release in the band', { color: '#e07a3c' }),
    s('cream', 'pour', 'stove', 'Finish with cream', 'Hold, release in the band', { color: '#fff4e0' }),
    s('off', 'off', 'stove', 'Off the heat', 'Turn to OFF, steady speed'),
    s('ladle', 'pour', 'prep', 'Ladle into the bowl', 'Hold, release in the band', { color: '#e8834a' }),
    s('serve', 'type', 'prep', 'Garnish it', TYPE5, { word: 'BISQUE', pool: ['HOMARD', 'COGNAC', 'ESTRAGON', 'CREME', 'CIBOULETTE', 'FUMET', 'ETOILE', 'VELOUTE', 'BEURRE', 'CORAIL'] }),
  ], look: {
    board: ['tarragon', 'shallot'],
    cook: { vessel: 'pot', liquid: '#2b1d1a', items: [{ kind: 'shells', from: 'shells', n: 8, spread: 0.55 }, { kind: 'bisquePool', from: 'stock' }, { kind: 'creamSwirl', from: 'cream' }] },
    serve: { vessel: 'bowl', color: '#ffffff', layers: [['bisquePool', 'ladle'], ['creamSwirl', 'serve'], ['lobsterBits', 'serve', 5], ['chivesBits', 'serve', 10], ['caviar', 'serve']] },
  }, plated: { vessel: 'bowl', parts: [
    { shape: 'pool', color: 0xe8834a, size: 0.1 }, { shape: 'pool', color: 0xfff4e0, size: 0.035, y: 0.003 },
    { shape: 'box', color: 0xd9452b, size: 0.014, n: 5, spread: 0.04, y: 0.01 }, { shape: 'leaf', color: 0x3f8a3a, size: 0.006, n: 8, spread: 0.05, y: 0.012 } ] } },

  steak: { name: 'Steak', icon: '🥩', steps: [
    s('stove', 'knob', 'stove', 'Fire up the stove', 'Drag the knob to HIGH'),
    s('butter', 'swipe', 'board', 'Slice the butter', CUT, { cuts: 1, item: 'butter' }),
    s('sear', 'beat', 'stove', 'Lay the steak in', 'Hit SPACE on the beat', { notes: 8 }),
    s('salt', 'number', 'stove', 'Salt it', 'Type the grams', { value: '12', unit: 'g salt' }),
    s('flip', 'flip', 'stove', 'Flip the steak', 'Click in the green'),
    s('off', 'off', 'stove', 'Kill the heat', 'Turn to OFF, steady speed'),
    s('plate', 'type', 'prep', 'Plate it', TYPE5, { word: 'PLATE', pool: ['SEAR', 'RIBEYE', 'GARLIC', 'THYME', 'BUTTER', 'SIZZLE', 'PEPPER', 'GRILL', 'JUICY', 'MARBLE', 'ROSEMARY', 'CRUST'] }),
  ] },
};
export const DISH_IDS = Object.keys(DISHES);
