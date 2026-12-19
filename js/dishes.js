// Step lists per dish. `game` picks the minigame runner in counter.js.
const s = (id, game, station, label, hint, params = {}) => ({ id, game, station, label, hint, params });

export const DISHES = {
  steak: { name: 'Steak', steps: [
    s('stove', 'knob', 'stove', 'Fire up the stove', 'Drag the knob to HIGH'),
    s('butter', 'swipe', 'board', 'Slice the butter', 'Press, drag, let go to chop', { cuts: 1, item: 'butter' }),
    s('sear', 'beat', 'stove', 'Lay the steak in', 'Hit SPACE on the beat', { notes: 8 }),
    s('salt', 'number', 'stove', 'Salt it', 'Type the grams', { value: '12', unit: 'g salt' }),
    s('flip', 'flip', 'stove', 'Flip the steak', 'Click in the green'),
    s('off', 'off', 'stove', 'Kill the heat', 'Turn to OFF, steady speed'),
    s('plate', 'type', 'prep', 'Plate it', 'Type 5 food words', { word: 'PLATE', pool: ['SEAR', 'RIBEYE', 'GARLIC', 'THYME', 'BUTTER', 'SIZZLE', 'PEPPER', 'GRILL', 'JUICY', 'MARBLE', 'ROSEMARY', 'CRUST'] }),
  ] },
  ramen: { name: 'Ramen', steps: [
    s('boil', 'knob', 'stove', 'Boil the water', 'Drag the knob to HIGH'),
    s('onions', 'swipe', 'board', 'Chop green onions', 'Press, drag, let go on each line', { cuts: 3, item: 'onion' }),
    s('noodles', 'beat', 'stove', 'Drop the noodles', 'Hit SPACE on the beat', { notes: 8 }),
    s('stir', 'stir', 'stove', 'Stir the noodles', 'Circle the pot, steady'),
    s('broth', 'pour', 'prep', 'Pour the broth', 'Hold, release in the band'),
    s('egg', 'swipe', 'board', 'Halve the egg', 'Press, drag, let go to chop', { cuts: 1, item: 'egg' }),
    s('serve', 'type', 'prep', 'Name the bowl', 'Type 5 food words', { word: 'TONKOTSU', pool: ['NOODLE', 'BROTH', 'NORI', 'MISO', 'CHASHU', 'SCALLION', 'SHOYU', 'UMAMI', 'BAMBOO', 'SESAME', 'GINGER', 'DASHI'] }),
  ] },
  pancakes: { name: 'Pancakes', steps: [
    s('whisk', 'beat', 'prep', 'Crack & whisk', 'Hit SPACE on the beat', { notes: 8 }),
    s('batter', 'pour', 'stove', 'Pour the batter', 'Hold, release in the band'),
    s('heat', 'knob', 'stove', 'Medium heat', 'Drag the knob to MED', { target: 'med' }),
    s('flip', 'flip', 'stove', 'Flip the pancake', 'Click in the green'),
    s('off', 'off', 'stove', 'Kill the heat', 'Turn to OFF, steady speed'),
    s('butter', 'swipe', 'board', 'Cut a butter pat', 'Press, drag, let go to chop', { cuts: 1, item: 'butter' }),
    s('syrup', 'pour', 'prep', 'Drizzle syrup', 'Hold, release in the band', { liquid: 'syrup' }),
  ] },
};
