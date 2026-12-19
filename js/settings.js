import { SCENES, BAR_STYLES, DIFFICULTIES } from './config.js';

const KEY = 'chefcritic.v1';
export const DEFAULTS = { theme: 'light', flashing: true, scene: 'blossom', song: 'scene', barStyle: 'scene', volume: 0.7, best: {} };

const VALID = {
  theme: (v) => v === 'light' || v === 'dark',
  flashing: (v) => typeof v === 'boolean',
  scene: (v) => SCENES.includes(v),
  song: (v) => v === 'scene' || SCENES.includes(v),
  barStyle: (v) => BAR_STYLES.includes(v),
  volume: (v) => typeof v === 'number' && v >= 0 && v <= 1,
};

export function parseStore(raw) {
  let data;
  try { data = JSON.parse(raw); } catch { data = null; }
  const out = { ...DEFAULTS, best: {} };
  if (!data || typeof data !== 'object' || Array.isArray(data)) return out;
  for (const [k, ok] of Object.entries(VALID)) if (ok(data[k])) out[k] = data[k];
  if (data.best && typeof data.best === 'object')
    for (const m of Object.keys(DIFFICULTIES))
      if (Number.isFinite(data.best[m])) out.best[m] = data.best[m];
  return out;
}

export function loadStore() {
  try { return parseStore(localStorage.getItem(KEY)); } catch { return parseStore(null); }
}
export function saveStore(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: settings just don't persist */ }
}

export function sanitizeName(raw) {
  const name = String(raw ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 16).trim();
  return name || 'The Critic';
}
