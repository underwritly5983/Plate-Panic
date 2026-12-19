const clamp01 = (x) => Math.min(1, Math.max(0, x));

export const zoneAccuracy = (value, center, halfWidth) => clamp01(1 - Math.abs(value - center) / (2 * halfWidth));
export const typeAccuracy = (correct, pressed) => (pressed ? clamp01(correct / pressed) : 0);
export const numberPartial = (target, typed, wrongKeys) => clamp01((typed.length / target.length) * (1 - 0.2 * wrongKeys));
export const numberAccuracy = (target, typed, wrongKeys) => (typed === target ? clamp01(1 - 0.2 * wrongKeys) : 0);

export function judgeBeat(offsetMs, { perfect, good }) {
  const d = Math.abs(offsetMs);
  return d <= perfect ? 'perfect' : d <= good ? 'good' : 'miss';
}
const BEAT_VALUE = { perfect: 1, good: 0.6, miss: 0 };
export const beatAccuracy = (js) => (js.length ? js.reduce((a, j) => a + BEAT_VALUE[j], 0) / js.length : 0);

export const swipeAccuracy = (avgDev, completed, tol) => (completed ? clamp01(1 - avgDev / (2 * tol)) : 0);
export const averageCuts = (accs) => (accs.length ? accs.reduce((a, b) => a + b, 0) / accs.length : 0);
