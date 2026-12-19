import { DIFFICULTIES, GRADES } from './config.js';

// seconds: the restaurant's own time limit (null = untimed freestyle); defaults to the mode's
export function speedScore({ mode, elapsed, finished, seconds }) {
  if (!finished) return 0;
  const total = seconds !== undefined ? seconds : DIFFICULTIES[mode].seconds;
  if (total == null) {
    const s = 300 * (120 - elapsed) / 95; // 25s → 300, 120s → 0
    return Math.round(Math.min(300, Math.max(0, s)));
  }
  return Math.round(Math.max(60, Math.max(0, total - elapsed) / total * 300));
}

// fires: failed minigames that set the stove ablaze, -100 each
export function totalScore(stepAccuracies, totalSteps, speed, fires = 0) {
  const sum = stepAccuracies.reduce((a, b) => a + b, 0);
  return Math.max(0, Math.round(Math.min(1000, (totalSteps ? sum / totalSteps : 0) * 700 + speed) - 100 * fires));
}

export const gradeFor = (score) => {
  const { letter, line } = GRADES.find((g) => score >= g.min) ?? GRADES.at(-1);
  return { letter, line };
};
