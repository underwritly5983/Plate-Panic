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

// How well a swipe follows a line segment: coverage (0..1 of its length crossed) and the
// average sideways distance of the samples that are over the segment (wind-up and follow-through don't count).
export function strokeFit(stroke, { ax, ay, bx, by }) {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
  let lo = 1, hi = 0, dev = 0, n = 0;
  for (const [x, y] of stroke) {
    const t = ((x - ax) * dx + (y - ay) * dy) / (len * len);
    if (t < -0.05 || t > 1.05) continue;
    lo = Math.min(lo, Math.max(0, t)); hi = Math.max(hi, Math.min(1, t));
    dev += Math.abs((x - ax) * dy - (y - ay) * dx) / len; n++;
  }
  return { coverage: n ? hi - lo : 0, avgDev: n ? dev / n : Infinity };
}

// Rhythm on top of accuracy: each press scored by onGrid (1 on the beat). A press counts as on beat at 0.6+
// (within a fifth of an 8th note); every off-beat press shaves a share of up to 15% off the step.
export function grooveFactor(qs) {
  if (!qs.length) return 1;
  return 0.85 + 0.15 * (qs.filter((q) => q >= 0.6).length / qs.length);
}
