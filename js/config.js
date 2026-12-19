export const DIFFICULTIES = {
  easy:      { label: 'Easy',      seconds: 60,   bpm: 90,  stepLimit: 10,  zoneScale: 1.3, beatWindowMs: { perfect: 90, good: 180 } },
  medium:    { label: 'Medium',    seconds: 50,   bpm: 110, stepLimit: 8,   zoneScale: 1,   beatWindowMs: { perfect: 70, good: 140 } },
  hard:      { label: 'Hard',      seconds: 40,   bpm: 130, stepLimit: 6.5, zoneScale: 0.8, beatWindowMs: { perfect: 55, good: 110 } },
  nightmare: { label: 'Nightmare', seconds: 30,   bpm: 150, stepLimit: 5,   zoneScale: 0.6, beatWindowMs: { perfect: 45, good: 90 } },
  freestyle: { label: 'Freestyle', seconds: null, bpm: 110, stepLimit: null, zoneScale: 1,  beatWindowMs: { perfect: 70, good: 140 } },
};

export const GRADES = [
  { min: 950, letter: 'A+', line: 'Employee of the month!' },
  { min: 850, letter: 'A',  line: 'Good job!' },
  { min: 700, letter: 'B',  line: 'Nice!' },
  { min: 500, letter: 'C',  line: 'Meh.' },
  { min: 0,   letter: 'D',  line: 'Bro...' },
];

export const SCENES = ['blossom', 'autumn', 'japanese', 'urban', 'rural'];
export const SCENE_LABELS = { blossom: 'Cherry Blossom', autumn: 'Autumn', japanese: 'Japanese', urban: 'Urban', rural: 'Rural' };
export const SONGS = SCENES;
export const BAR_STYLES = ['scene', 'pink', 'wood', 'paper', 'midnight'];
export const CUSTOMERS = { easy: 8, medium: 10, hard: 14, nightmare: 18, freestyle: 12 };
export const RESTAURANT = 'Chez Fourchette';
