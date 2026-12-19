// Original synth music: a step sequencer per song, restaurant ambience, talking blips and SFX.
// Beat times come from the same clock, so rhythm notes line up with the music.

// ---------- instruments
// osc: [type, frequency ratio, detune cents, relative gain]; a/d/s/r: envelope (d, r are time constants);
// lp/q: lowpass; fe/fd: filter starts at lp*fe and glides to lp; vib: [Hz, cents]; bp: extra bandpass;
// bend: start this many semitones off and slide in; strum: seconds between chord notes; lvl: loudness trim.
export const INST = {
  epiano:    { osc: [['sine', 1, 0, 1], ['sine', 2, 3, 0.18], ['triangle', 1, -4, 0.25]], a: 0.006, d: 0.5, s: 0.35, r: 0.35, lp: 3000 },
  vibes:     { osc: [['sine', 1, 0, 1], ['sine', 4, 0, 0.12]], a: 0.002, d: 0.5, s: 0.05, r: 0.5, lp: 5000, vib: [5, 6] },
  piano:     { osc: [['triangle', 1, 0, 1], ['square', 1, 6, 0.15], ['sine', 2, 0, 0.2]], a: 0.003, d: 0.35, s: 0.1, r: 0.25, lp: 2600, fe: 2, fd: 0.1 },
  sax:       { osc: [['sawtooth', 1, 0, 1]], a: 0.04, d: 0.4, s: 0.7, r: 0.1, lp: 2200, bp: [1100, 1.2], vib: [5, 15], lvl: 1.4 },
  upright:   { osc: [['triangle', 1, 0, 1], ['sine', 1, 0, 0.6]], a: 0.004, d: 0.3, s: 0.2, r: 0.1, lp: 900, fe: 2, fd: 0.05 },
  pizz:      { osc: [['triangle', 1, 0, 1], ['sine', 2, 0, 0.2]], a: 0.002, d: 0.15, s: 0, r: 0.1, lp: 800 },
  synthBass: { osc: [['sawtooth', 1, 0, 0.7], ['square', 0.5, 0, 0.4]], a: 0.004, d: 0.15, s: 0.5, r: 0.06, lp: 700, q: 4, fe: 3, fd: 0.06, lvl: 0.7 },
  tuba:      { osc: [['square', 1, 0, 0.6], ['triangle', 1, 0, 0.5]], a: 0.025, d: 0.2, s: 0.7, r: 0.08, lp: 500, lvl: 0.9 },
  strum:     { osc: [['sawtooth', 1, 0, 0.5], ['triangle', 1, 7, 0.5]], a: 0.002, d: 0.18, s: 0.05, r: 0.1, lp: 2400, fe: 2.5, fd: 0.05, strum: 0.015, lvl: 0.8 },
  trumpet:   { osc: [['sawtooth', 1, 0, 1], ['sawtooth', 1, 6, 0.3]], a: 0.03, d: 0.3, s: 0.75, r: 0.08, lp: 1800, fe: 0.35, fd: 0.06, vib: [5.5, 12], lvl: 0.7 },
  koto:      { osc: [['triangle', 1, 0, 1], ['sawtooth', 2, 0, 0.15], ['sine', 3, 0, 0.1]], a: 0.002, d: 0.28, s: 0, r: 0.35, lp: 3500, fe: 1.8, fd: 0.08, bend: -0.6, bendT: 0.03 },
  sho:       { osc: [['sine', 1, 0, 0.6], ['sine', 2, 0, 0.3], ['sine', 3, 3, 0.15]], a: 0.6, d: 1, s: 1, r: 0.9, lp: 2500, vib: [3, 4], lvl: 0.7 },
  strings:   { osc: [['sawtooth', 1, -7, 0.5], ['sawtooth', 1, 7, 0.5]], a: 0.4, d: 1, s: 0.85, r: 0.9, lp: 1600, vib: [5, 7], lvl: 0.6 },
  harpsi:    { osc: [['square', 1, 0, 0.5], ['sawtooth', 2, 0, 0.3]], a: 0.001, d: 0.22, s: 0.02, r: 0.15, lp: 5500, lvl: 0.55 },
  accordion: { osc: [['square', 1, -14, 0.4], ['square', 1, 14, 0.4], ['square', 0.5, 0, 0.2]], a: 0.03, d: 0.3, s: 0.85, r: 0.06, lp: 2200, vib: [4.5, 6], lvl: 0.55 },
  mandolin:  { osc: [['sawtooth', 1, 0, 0.6], ['triangle', 2, 4, 0.3]], a: 0.001, d: 0.09, s: 0.1, r: 0.05, lp: 3200, fe: 1.5, fd: 0.03, lvl: 0.7 },
  tanpura:   { osc: [['sawtooth', 1, 0, 0.5], ['sawtooth', 1, 4, 0.4]], a: 0.3, d: 1, s: 0.9, r: 1.2, lp: 900, q: 5, lvl: 0.6 },
  sitar:     { osc: [['sawtooth', 1, 0, 1]], a: 0.003, d: 0.45, s: 0.15, r: 0.2, lp: 2400, q: 7, bend: -1, bendT: 0.06, vib: [6, 10], lvl: 0.6 },
  bell:      { osc: [['sine', 1, 0, 1], ['sine', 3, 0, 0.3], ['triangle', 2, 0, 0.2]], a: 0.002, d: 0.3, s: 0.15, r: 0.2, lp: 6000 },
  supersaw:  { osc: [['sawtooth', 1, -12, 0.35], ['sawtooth', 1, 12, 0.35], ['square', 0.5, 0, 0.2]], a: 0.01, d: 0.2, s: 0.4, r: 0.12, lp: 2600, fe: 1.6, fd: 0.1, lvl: 0.6 },
  bouzouki:  { osc: [['sawtooth', 1, 0, 0.6], ['sawtooth', 2, 3, 0.25], ['square', 1, -3, 0.15]], a: 0.001, d: 0.16, s: 0.08, r: 0.08, lp: 4000, q: 5, fe: 1.2, fd: 0.04, lvl: 0.6 },
  nylon:     { osc: [['triangle', 1, 0, 1], ['sine', 2, 0, 0.25]], a: 0.003, d: 0.35, s: 0.1, r: 0.15, lp: 1800, strum: 0.02 },
  flute:     { osc: [['sine', 1, 0, 1], ['triangle', 2, 0, 0.08]], a: 0.06, d: 0.5, s: 0.8, r: 0.12, lp: 3000, vib: [5, 12] },
};

// ---------- songs
// root: MIDI note. chords: semitones from root, one per bar. steps: steps per bar. div: steps per beat (4, or 3 for triplet feel).
// swing: delay of off-beat 8ths (swingUnit 2) or 16ths (swingUnit 1), as a fraction of the gap.
// Patterns: 'x' hit, 'o' ghost (drums), '-' hold, '.' rest. Bass: '1'-'4' chord tone, '5'/'6'/'7' root+7/9/10, 'o' octave, 'a' approach to next bar.
// lead.mode: 'walk' (seeded stepwise melody, strong beats snap to chord tones) or 'arp' (chord arpeggio).
const MAJ = [0, 2, 4, 5, 7, 9, 11, 12, 14], HARM_MIN = [0, 2, 3, 5, 7, 8, 11, 12, 14, 15];
export const SONGS = {
  menu: { root: 53, steps: 16, swing: 0.33, scale: [0, 2, 4, 7, 9, 11, 12, 14, 16],
    chords: [[0, 4, 7, 11], [-3, 0, 4, 7, 11], [2, 5, 9, 12, 16], [-5, -1, 5, 9]],
    comp: { inst: 'epiano', pat: 'x-------..x-----', oct: 0 },
    bass: { inst: 'upright', pat: '1...2...5...a...', oct: -12 },
    lead: { inst: 'vibes', pat: 'x.....x-x---......x-x.....x-----', mode: 'walk', oct: 12 },
    drums: [['ride', 'x...x.x.x...x.x.'], ['brush', '....x.......x...'], ['softKick', 'o.......o.......']], mix: { lead: 0.8, drums: 0.8 } },
  burger: { root: 57, steps: 16, swing: 0.22, scale: [0, 3, 4, 7, 9, 10, 12, 15],
    chords: [[0, 4, 7, 10], [0, 4, 7, 10], [5, 9, 12, 15], [0, 4, 7, 10], [7, 11, 14, 17], [5, 9, 12, 15], [0, 4, 7, 10], [7, 11, 14, 17]],
    comp: { inst: 'piano', pat: '..x...x...x...x.', oct: -12 },
    bass: { inst: 'upright', pat: '1.2.5.6.7.6.5.2.', oct: -24 },
    lead: { inst: 'sax', pat: 'x.x.x---....x.x-x---x.x.x-------', mode: 'walk', oct: 0 },
    drums: [['kick', 'x.....x.x.......'], ['snare', '....x.......x...'], ['hat', 'x.x.x.x.x.x.x.x.']] },
  taco: { root: 60, steps: 12, scale: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16],
    chords: [[0, 4, 7], [-5, -1, 2, 5], [-5, -1, 2, 5], [0, 4, 7], [0, 4, 7], [5, 9, 12], [-5, -1, 2, 5], [0, 4, 7]],
    comp: { inst: 'strum', pat: '....x...x...', oct: 0 },
    bass: { inst: 'tuba', pat: '1...........5...........', oct: -24 },
    lead: { inst: 'trumpet', pat: 'x-..x.x.x.x.x-----x.x.x.', mode: 'walk', oct: 12, harm: -2 },
    drums: [['shaker', 'x.x.x.x.x.x.'], ['softKick', 'x...........'], ['rim', '....x...x...']] },
  sushi: { root: 62, steps: 16, scale: [0, 1, 5, 7, 8, 12, 13, 17],
    chords: [[0, 7], [1, 8], [-4, 5], [0, 7]],
    comp: { inst: 'sho', pat: 'x---------------', oct: -12 },
    bass: { inst: 'koto', pat: '1...........5...', oct: -12 },
    lead: { inst: 'koto', pat: 'x...x.x.....x...x-..x...x.x.x---', mode: 'walk', oct: 12 },
    drums: [['taiko', 'x.......x.x.....'], ['block', '....x.......x..x'], ['chappa', '............x...']], mix: { pad: 0.8 } },
  michelin: { root: 62, steps: 16, scale: MAJ,
    chords: [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-8, -5, -1], [-7, -3, 0], [0, 4, 7], [-7, -3, 0], [-5, -1, 2]],
    comp: { inst: 'strings', pat: 'x---------------', oct: -12 },
    bass: { inst: 'pizz', pat: '1.......5.......', oct: -24 },
    lead: { inst: 'harpsi', pat: 'xxxxxxxxxxxxxxxx', mode: 'arp', oct: 0 },
    drums: [], mix: { lead: 0.8 } },
  bistro: { root: 57, steps: 12, scale: HARM_MIN,
    chords: [[0, 3, 7], [-5, -1, 2, 5], [0, 3, 7], [0, 3, 7], [5, 8, 12], [0, 3, 7], [-5, -1, 2, 5], [0, 3, 7]],
    comp: { inst: 'accordion', pat: '....x-..x-..', oct: 0 },
    bass: { inst: 'upright', pat: '1...........5...........', oct: -12 },
    lead: { inst: 'accordion', pat: 'x-x.x.x---x.x---x-x-x---', mode: 'walk', oct: 12 },
    drums: [['brush', '....x...x...']], mix: { drums: 0.6, pad: 0.8 } },
  trattoria: { root: 57, steps: 12, div: 3, scale: HARM_MIN,
    chords: [[0, 3, 7], [-5, -1, 2], [0, 3, 7], [-5, -1, 2], [5, 8, 12], [0, 3, 7], [-5, -1, 2], [0, 3, 7]],
    comp: { inst: 'mandolin', pat: '...x-....x-.', oct: 0 },
    bass: { inst: 'upright', pat: '1.....5.....', oct: -12 },
    lead: { inst: 'mandolin', pat: 'x-----x--x--x--x--x-----', mode: 'walk', oct: 12, trem: true },
    drums: [['tamb', 'x.ox.ox.ox.o'], ['softKick', 'x.....x.....']] },
  curry: { root: 60, steps: 16, scale: [0, 1, 4, 5, 7, 8, 11, 12, 13],
    chords: [[0, 7, 12]],
    comp: { inst: 'tanpura', pat: 'x---------------', oct: -12 },
    lead: { inst: 'sitar', pat: 'x.x.x-x-x---x.xxx-x.x.x.x-------', mode: 'walk', oct: 0 },
    drums: [['ge', 'x.....x.x.......'], ['na', 'x.x.x.x.x...x.x.'], ['tit', '...x...x.....x.x']] },
  kbbq: { root: 64, steps: 16, scale: [0, 2, 4, 7, 9, 12, 14, 16],
    chords: [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-7, -3, 0]],
    comp: { inst: 'supersaw', pat: '..x-..x-..x-..x-', oct: -12 },
    bass: { inst: 'synthBass', pat: '1.o.1.o.1.o.1.o.', oct: -24 },
    lead: { inst: 'bell', pat: 'x.x.x.x-x.x.x---x.x.x-x.x.x.x---', mode: 'walk', oct: 12 },
    drums: [['kick', 'x...x...x...x...'], ['clap', '....x.......x...'], ['hat', 'oxoxoxoxoxoxoxox']] },
  taverna: { root: 62, steps: 16, scale: [0, 1, 4, 5, 7, 8, 10, 12, 13],
    chords: [[0, 4, 7], [0, 4, 7], [-2, 1, 5], [0, 4, 7], [5, 8, 12], [-2, 1, 5], [0, 4, 7], [0, 4, 7]],
    comp: { inst: 'bouzouki', pat: '....x.......x...', oct: -12 },
    bass: { inst: 'upright', pat: '1.......5.......', oct: -24 },
    lead: { inst: 'bouzouki', pat: 'x.xxx.x.x-x-xxx-x.x.xxx-x---x---', mode: 'walk', oct: 12 },
    drums: [['kick', 'x.......x.......'], ['clap', '....x.......x...']] },
  churrasco: { root: 55, steps: 16, swing: 0.08, swingUnit: 1, scale: MAJ,
    chords: [[0, 4, 7, 11], [0, 4, 7, 11], [2, 5, 9, 12], [-5, -1, 2, 5]],
    comp: { inst: 'nylon', pat: 'x-.x-.x-..x-.x-.', oct: 0 },
    bass: { inst: 'upright', pat: '1-----5-1-----5-', oct: -12 },
    lead: { inst: 'flute', pat: 'x---..x.x---....x-x-x---x-------', mode: 'walk', oct: 12 },
    drums: [['rim', 'x..x..x...x..x..'], ['shaker', 'oxoooxoooxoooxoo'], ['softKick', 'x.......x.......']] },
};
export const SONG_IDS = Object.keys(SONGS);
export const SONG_LABELS = {
  menu: 'Lounge Jazz', burger: 'American Diner', taco: 'Mexican Food Truck', sushi: 'Japanese Sushi Bar',
  michelin: 'Fine Dining', bistro: 'French Bistro', trattoria: 'Italian Trattoria', curry: 'Indian Curry House',
  kbbq: 'Korean BBQ', taverna: 'Greek Taverna', churrasco: 'Brazilian Churrascaria',
};

// Two formants per vowel (Hz), used by talking blips and background chatter.
export const FORMANTS = { a: [730, 1090], e: [530, 1840], i: [270, 2290], o: [570, 840], u: [300, 870] };

// Which layers play at each intensity: [pad, bass, drums, lead]
const INTENSITY = { menu: [0.6, 0.55, 0.45, 0.45], walk: [0.5, 0.6, 0.45, 0.35], counter: [0.45, 0.8, 0.9, 0.4], focus: [0.4, 0.9, 1, 0.7] };
const LAYERS = ['pad', 'bass', 'drums', 'lead'], LOOKAHEAD = 0.15, FADE = 0.4;

let ctx = null, master = null, buses = null, noiseBuf = null, timerId = null;
let cur = null, pending = null, bpm = 100, t0 = 0;
let amb = null, ambPending = null;

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const makeRand = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export async function initAudio() {
  if (ctx) { await ctx.resume().catch(() => {}); return true; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.49; master.connect(ctx.destination);
    buses = ['pad', 'bass', 'drums', 'lead', 'sfx', 'amb'].reduce((o, k) => { const g = ctx.createGain(); g.connect(master); o[k] = g; return o; }, {});
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    timerId = setInterval(schedule, 25); // the only scheduler; it plays whatever `cur` is
    if (pending) { const [id, b] = pending; pending = null; playSong(id, b); }
    if (ambPending != null) { const l = ambPending; ambPending = null; startAmbience(l); }
    await ctx.resume();
    return true;
  } catch { ctx = null; clearInterval(timerId); return false; }
}

// A suspended or interrupted context's clock is frozen: use the page clock then, so beat notes still move.
export const clockFor = (c, page = () => performance.now() / 1000) => (c?.state === 'running' ? c.currentTime : page());
export const audioNow = () => clockFor(ctx);
const stepDur = () => 60 / bpm / (cur?.def.div ?? 4);

export function playSong(id, newBpm = 100) {
  const key = SONGS[id] ? id : 'menu';
  if (ctx && cur && cur.key === key && bpm === newBpm) return; // already playing exactly this
  bpm = newBpm || 100;
  t0 = audioNow() + 0.1;
  if (!ctx) { pending = [key, bpm]; return; }
  pending = null;
  stopSong();
  const out = {}, now = ctx.currentTime;
  for (const k of LAYERS) {
    out[k] = ctx.createGain(); out[k].gain.setValueAtTime(0, now); out[k].gain.linearRampToValueAtTime(1, now + 0.08);
    out[k].connect(buses[k]);
  }
  const def = SONGS[key], srcs = new Set();
  const reg = (s) => { srcs.add(s); s.onended = () => srcs.delete(s); };
  cur = { key, def, out, srcs, reg, step: 0, nextTime: t0, arp: 0, phrase: buildPhrase(def, makeRand([...key].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 2147483646 + 1)) };
}

// Fade the current song out and stop every source it scheduled, including notes queued ahead and long tails.
function stopSong() {
  const old = cur; cur = null;
  if (!old) return;
  const now = ctx.currentTime;
  for (const g of Object.values(old.out)) { g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(g.gain.value, now); g.gain.linearRampToValueAtTime(0, now + FADE); }
  setTimeout(() => {
    for (const s of old.srcs) { s.onended = null; try { s.stop(); } catch { /* already stopped */ } }
    old.srcs.clear();
    for (const g of Object.values(old.out)) g.disconnect();
  }, FADE * 1000 + 100);
}

export function setIntensity(level) {
  if (!ctx) return;
  const [pad, bass, drums, lead] = INTENSITY[level] ?? INTENSITY.menu;
  const now = ctx.currentTime;
  for (const [k, v] of Object.entries({ pad, bass, drums, lead })) buses[k].gain.setTargetAtTime(v, now, 0.3);
}

// the slider is linear but hearing isn't: square it so halfway sounds about half as loud
export function setVolume(v) { if (master) master.gain.setTargetAtTime(v * v, ctx.currentTime, 0.03); }

// Next n beat (quarter-note) times, starting at least `leadIn` seconds from now.
export function nextBeatTimes(n, leadIn = 0.8) {
  const beat = 60 / bpm, from = audioNow() + leadIn;
  const k = Math.ceil((from - t0) / beat);
  return Array.from({ length: n }, (_, i) => t0 + (k + i) * beat);
}

function schedule() {
  if (!cur || ctx.state !== 'running') return;
  const now = ctx.currentTime, sd = stepDur();
  // t0 was taken from the page clock while the context was suspended: restart the song on the audio clock.
  if (cur.nextTime > now + 1) { t0 = now + 0.05; cur.step = 0; cur.nextTime = t0; }
  // The main thread stalled (3D loading, background tab): skip missed steps instead of firing them all at once.
  if (cur.nextTime < now - 0.05) { cur.step = Math.ceil((now - t0) / sd); cur.nextTime = t0 + cur.step * sd; }
  while (cur.nextTime < now + LOOKAHEAD) { playStep(cur, cur.step, cur.nextTime); cur.step++; cur.nextTime = t0 + cur.step * sd; }
}

function buildPhrase(def, rnd) {
  const L = def.lead; if (!L || L.mode === 'arp') return null;
  const n = def.scale.length; let idx = Math.floor(n / 2);
  return [...L.pat].map((c) => {
    if (c !== 'x') return null;
    idx = Math.max(0, Math.min(n - 1, idx + [-2, -1, -1, 0, 1, 1, 2][Math.floor(rnd() * 7)]));
    return idx;
  });
}

const holdLen = (pat, i) => { let n = 1; while (n < pat.length && pat[(i + n) % pat.length] === '-') n++; return n; };
const swingAt = (d, s, sd) => !d.swing ? 0 : (d.swingUnit ?? 2) === 2 ? (s % 4 === 2 ? d.swing * 2 * sd : 0) : (s % 2 === 1 ? d.swing * sd : 0);
const near = (n, ref) => { while (n - ref > 6) n -= 12; while (n - ref < -6) n += 12; return n; };
const snap = (note, chord) => chord.map((c) => near(c, note)).reduce((a, b) => (Math.abs(b - note) < Math.abs(a - note) ? b : a));

function bassNote(ch, chord, next) {
  if (ch >= '1' && ch <= '4') return chord[Math.min(+ch - 1, chord.length - 1)];
  return chord[0] + ({ 5: 7, 6: 9, 7: 10, o: 12 }[ch] ?? (near(next[0], chord[0]) - 1 - chord[0]));
}

function playStep(c, i, t) {
  const d = c.def, s = i % d.steps, bar = Math.floor(i / d.steps) % d.chords.length, chord = d.chords[bar];
  const sd = stepDur(), tt = t + swingAt(d, s, sd), mix = d.mix ?? {};
  const at = (layer) => (layer ? layer.pat[i % layer.pat.length] : '.');
  if (s === 0) c.arp = 0;

  if (at(d.comp) === 'x') {
    const p = INST[d.comp.inst], len = holdLen(d.comp.pat, i % d.comp.pat.length) * sd;
    chord.forEach((n, k) => voice(c.out.pad, p, mtof(d.root + d.comp.oct + n), tt + k * (p.strum ?? 0), len, 0.055 * (mix.pad ?? 1), c.reg));
  }
  const b = at(d.bass);
  if (b !== '.' && b !== '-') {
    const n = bassNote(b, chord, d.chords[(bar + 1) % d.chords.length]);
    voice(c.out.bass, INST[d.bass.inst], mtof(d.root + d.bass.oct + n), tt, holdLen(d.bass.pat, i % d.bass.pat.length) * sd * 0.9, 0.22 * (mix.bass ?? 1), c.reg);
  }
  for (const [name, pat] of d.drums) {
    const ch = pat[i % pat.length];
    if (ch === 'x' || ch === 'o') DRUMS[name](c.out.drums, tt, (ch === 'x' ? 1 : 0.45) * (mix.drums ?? 1), c.reg);
  }
  if (at(d.lead) === 'x') {
    const L = d.lead, p = INST[L.inst], pi = i % L.pat.length, len = holdLen(L.pat, pi) * sd * 0.95, vol = 0.1 * (mix.lead ?? 1);
    let notes;
    if (L.mode === 'arp') {
      const up = [...chord, ...chord.map((n) => n + 12)], seq = up.concat(up.slice(1, -1).reverse());
      notes = [seq[c.arp++ % seq.length]];
    } else {
      let n = d.scale[c.phrase[pi]];
      if (s % 4 === 0) n = snap(n, chord);
      notes = [n];
      if (L.harm) { const hi = d.scale.findIndex((x) => x >= n); const h = d.scale[hi + L.harm]; if (h != null) notes.push(h); }
    }
    notes.forEach((n, k) => {
      const f = mtof(d.root + L.oct + n), v = k ? vol * 0.6 : vol;
      if (!L.trem) return voice(c.out.lead, p, f, tt, len, v, c.reg);
      for (let r = 0; r * sd / 2 < len; r++) voice(c.out.lead, p, f, tt + r * sd / 2, sd * 0.45, r ? v * 0.75 : v, c.reg);
    });
  }
}

// ---------- synthesis helpers (reg: optional callback that records each source so it can be stopped)
function voice(dest, p, freq, t, dur, vol, reg) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter(), peak = vol * (p.lvl ?? 1), stopAt = t + Math.max(dur, p.a) + p.r * 5 + 0.05;
  f.type = 'lowpass'; f.Q.value = p.q ?? 0.7;
  if (p.fe) { f.frequency.setValueAtTime(Math.min(p.lp * p.fe, 18000), t); f.frequency.setTargetAtTime(p.lp, t + p.a, p.fd); } else f.frequency.value = p.lp;
  let tail = f;
  if (p.bp) { const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = p.bp[0]; bp.Q.value = p.bp[1]; tail = f.connect(bp); }
  tail.connect(g).connect(dest);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + p.a);
  if (p.s < 1) g.gain.setTargetAtTime(peak * p.s, t + p.a, p.d);
  g.gain.setTargetAtTime(0, t + Math.max(dur, p.a), p.r);
  let vibGain = null;
  if (p.vib) {
    const lfo = ctx.createOscillator(); vibGain = ctx.createGain();
    lfo.frequency.value = p.vib[0]; vibGain.gain.value = p.vib[1]; lfo.connect(vibGain); lfo.start(t); lfo.stop(stopAt); reg?.(lfo);
  }
  const sum = p.osc.reduce((a, o) => a + o[3], 0);
  for (const [type, ratio, det, gn] of p.osc) {
    const o = ctx.createOscillator(), og = ctx.createGain(), fr = freq * ratio;
    o.type = type; o.detune.value = det; og.gain.value = gn / sum;
    if (p.bend) { o.frequency.setValueAtTime(fr * 2 ** (p.bend / 12), t); o.frequency.exponentialRampToValueAtTime(fr, t + p.bendT); } else o.frequency.value = fr;
    vibGain?.connect(o.detune);
    o.connect(og).connect(f); o.start(t); o.stop(stopAt); reg?.(o);
  }
}
function tone(bus, type, freq, t, dur, vol, cutoff = 2000, attack = 0.005, reg) {
  const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = type; o.frequency.value = freq; f.type = 'lowpass'; f.frequency.value = cutoff;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f).connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.05); reg?.(o);
}
// Pitched percussive hit with a pitch glide from f0 to f1.
function hit(bus, t, f0, f1, dur, vol, type = 'sine', reg) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.5);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.03); reg?.(o);
}
function noise(bus, t, dur, vol, freq, type = 'highpass', q = 1, reg, attack = 0) {
  const src = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  src.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(attack ? 0 : vol, t); if (attack) g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(bus); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02); reg?.(src);
}

const DRUMS = {
  kick: (b, t, v, r) => hit(b, t, 140, 42, 0.22, 0.5 * v, 'sine', r),
  softKick: (b, t, v, r) => hit(b, t, 90, 50, 0.18, 0.3 * v, 'sine', r),
  snare: (b, t, v, r) => { noise(b, t, 0.14, 0.22 * v, 1800, 'highpass', 1, r); hit(b, t, 190, 150, 0.08, 0.12 * v, 'triangle', r); },
  clap: (b, t, v, r) => { for (const dt of [0, 0.011, 0.023]) noise(b, t + dt, dt ? 0.12 : 0.03, 0.18 * v, 1500, 'bandpass', 1.2, r); },
  brush: (b, t, v, r) => noise(b, t, 0.22, 0.07 * v, 3500, 'bandpass', 0.8, r, 0.04),
  ride: (b, t, v, r) => { noise(b, t, 0.28, 0.04 * v, 6500, 'highpass', 1, r); hit(b, t, 3300, 3200, 0.2, 0.012 * v, 'sine', r); },
  hat: (b, t, v, r) => noise(b, t, 0.035, 0.07 * v, 7000, 'highpass', 1, r),
  shaker: (b, t, v, r) => noise(b, t, 0.05, 0.06 * v, 6500, 'bandpass', 2, r, 0.01),
  tamb: (b, t, v, r) => { noise(b, t, 0.12, 0.08 * v, 8000, 'bandpass', 3, r); noise(b, t, 0.03, 0.05 * v, 5000, 'highpass', 1, r); },
  rim: (b, t, v, r) => { hit(b, t, 1700, 1600, 0.03, 0.08 * v, 'square', r); noise(b, t, 0.02, 0.05 * v, 3000, 'highpass', 1, r); },
  block: (b, t, v, r) => hit(b, t, 950, 900, 0.06, 0.18 * v, 'sine', r),
  taiko: (b, t, v, r) => { hit(b, t, 75, 48, 0.6, 0.6 * v, 'sine', r); noise(b, t, 0.08, 0.15 * v, 400, 'lowpass', 1, r); },
  chappa: (b, t, v, r) => noise(b, t, 0.15, 0.06 * v, 5200, 'bandpass', 4, r),
  ge: (b, t, v, r) => hit(b, t, 85, 125, 0.4, 0.35 * v, 'sine', r), // bayan: low drum that bends up
  na: (b, t, v, r) => { hit(b, t, 520, 510, 0.18, 0.12 * v, 'sine', r); hit(b, t, 1040, 1040, 0.08, 0.04 * v, 'sine', r); },
  tit: (b, t, v, r) => { hit(b, t, 700, 650, 0.04, 0.08 * v, 'triangle', r); noise(b, t, 0.02, 0.03 * v, 4000, 'highpass', 1, r); },
};

// ---------- restaurant ambience: distant chatter + cutlery on plates
export function startAmbience(level = 1) {
  if (!ctx) { ambPending = level; return; }
  const now = ctx.currentTime;
  if (amb) { amb.level = level; amb.out.gain.setTargetAtTime(0.35 * level, now, 0.3); return; }
  const out = ctx.createGain(); out.gain.setValueAtTime(0, now); out.gain.setTargetAtTime(0.35 * level, now, 0.6); out.connect(buses.amb);
  const far = ctx.createBiquadFilter(); far.type = 'lowpass'; far.frequency.value = 2400; far.connect(out); // distance
  // a short room echo so the voices sit in a space instead of in your ear
  const d1 = ctx.createDelay(0.2), d2 = ctx.createDelay(0.2), fb = ctx.createGain(), wet = ctx.createGain(); d1.delayTime.value = 0.037; d2.delayTime.value = 0.071; fb.gain.value = 0.35; wet.gain.value = 0.5;
  far.connect(d1); d1.connect(d2); d2.connect(fb).connect(d1); d1.connect(wet); d2.connect(wet); wet.connect(out);
  const a = amb = { level, out, srcs: [], timers: new Set() };
  // Room tone: a low wash under the voices.
  const room = ctx.createBufferSource(), rf = ctx.createBiquadFilter(), rg = ctx.createGain();
  room.buffer = noiseBuf; room.loop = true; rf.type = 'lowpass'; rf.frequency.value = 350; rg.gain.value = 0.05;
  room.connect(rf).connect(rg).connect(out); room.start(); a.srcs.push(room);
  // Talkers: a buzzy source through two moving formants, with syllable-shaped loudness and pauses.
  for (let k = 0; k < 8; k++) {
    const osc = ctx.createOscillator(), f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), f3 = ctx.createBiquadFilter(), f2g = ctx.createGain(), f3g = ctx.createGain(), g = ctx.createGain(), pan = ctx.createStereoPanner();
    const female = k % 2 === 1, pitch = female ? 175 + Math.random() * 70 : 90 + Math.random() * 45;
    osc.type = 'sawtooth'; osc.frequency.value = pitch;
    // a slow wobble in pitch: real voices never hold a perfectly steady note
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 4.5 + Math.random() * 2; lg.gain.value = pitch * 0.012; lfo.connect(lg).connect(osc.frequency); lfo.start(); a.srcs.push(lfo);
    // breath: a little noise through the same mouth shapes
    const br = ctx.createBufferSource(), brg = ctx.createGain(); br.buffer = noiseBuf; br.loop = true; brg.gain.value = 0.18; br.connect(brg); br.start(Math.random()); a.srcs.push(br);
    f1.type = f2.type = f3.type = 'bandpass'; f1.Q.value = 4; f2.Q.value = 6; f3.Q.value = 8; f2g.gain.value = 0.55; f3g.gain.value = 0.25; f3.frequency.value = female ? 2900 : 2500;
    g.gain.value = 0; pan.pan.value = Math.random() * 1.6 - 0.8;
    for (const src of [osc, brg]) { src.connect(f1); src.connect(f2); src.connect(f3); }
    f1.connect(g); f2.connect(f2g).connect(g); f3.connect(f3g).connect(g); g.connect(pan).connect(far);
    // consonants: short hisses between syllables
    const cs = ctx.createBufferSource(), chp = ctx.createBiquadFilter(), cg = ctx.createGain(); cs.buffer = noiseBuf; cs.loop = true; chp.type = 'highpass'; chp.frequency.value = 3200; cg.gain.value = 0; cs.connect(chp).connect(cg).connect(pan); cs.start(Math.random()); a.srcs.push(cs);
    osc.start(); a.srcs.push(osc);
    const tk = { osc, f1, f2, g, cg, pitch, fs: female ? 1.15 : 1, vol: (0.16 + Math.random() * 0.08) * (k < 3 ? 1 : 0.6) }; // farther tables are quieter
    later(a, () => talk(a, tk), Math.random() * 2000);
  }
  later(a, () => cutlery(a), 800 + Math.random() * 1500);
}

export function stopAmbience() {
  ambPending = null;
  const a = amb; amb = null;
  if (!a) return;
  for (const id of a.timers) clearTimeout(id);
  const now = ctx.currentTime;
  a.out.gain.cancelScheduledValues(now); a.out.gain.setValueAtTime(a.out.gain.value, now); a.out.gain.linearRampToValueAtTime(0, now + FADE);
  setTimeout(() => { for (const s of a.srcs) { try { s.stop(); } catch { /* already stopped */ } } a.out.disconnect(); }, FADE * 1000 + 100);
}

function later(a, fn, ms) { const id = setTimeout(() => { a.timers.delete(id); if (amb === a) fn(); }, ms); a.timers.add(id); }

function talk(a, tk) {
  let t = ctx.currentTime + 0.05; const start = t;
  if (ctx.state === 'running') {
    const vowels = Object.values(FORMANTS), laugh = Math.random() < 0.08, n = laugh ? 4 + Math.floor(Math.random() * 4) : 4 + Math.floor(Math.random() * 14);
    const question = Math.random() < 0.25;
    for (let k = 0; k < n; k++) {
      const u = k / Math.max(1, n - 1), len = laugh ? 0.11 : 0.07 + Math.random() * 0.14, [v1, v2] = laugh ? FORMANTS.a : vowels[Math.floor(Math.random() * vowels.length)];
      // sentence melody: starts up, drifts down, questions lift at the end; a laugh is high and bouncy
      const contour = laugh ? 1.35 - u * 0.25 : (1.08 - u * 0.2 + (question && u > 0.8 ? 0.3 : 0)) * (0.94 + Math.random() * 0.12);
      if (!laugh && Math.random() < 0.55) { tk.cg.gain.setTargetAtTime(tk.vol * 0.12, t, 0.005); tk.cg.gain.setTargetAtTime(0, t + 0.035, 0.01); t += 0.035; }
      tk.f1.frequency.setTargetAtTime(v1 * tk.fs, t, 0.03); tk.f2.frequency.setTargetAtTime(v2 * tk.fs, t, 0.03);
      tk.osc.frequency.setTargetAtTime(tk.pitch * contour, t, 0.05);
      tk.g.gain.setTargetAtTime(tk.vol * (laugh ? 0.9 : 0.55 + Math.random() * 0.45), t, 0.02); tk.g.gain.setTargetAtTime(0, t + len * 0.7, 0.03);
      t += len + (laugh ? 0.06 : Math.random() < 0.12 ? 0.08 + Math.random() * 0.15 : 0.015);
    }
  }
  later(a, () => talk(a, tk), (t - start + 0.3 + Math.random() * 2.2) * 1000);
}

function cutlery(a) {
  if (ctx.state === 'running') {
    const t = ctx.currentTime + 0.02, pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.8 - 0.9; pan.connect(a.out);
    if (Math.random() < 0.75) { clink(pan, t); if (Math.random() < 0.3) clink(pan, t + 0.08 + Math.random() * 0.12); } else scrape(pan, t);
  }
  later(a, () => cutlery(a), (1200 + Math.random() * 3500) / Math.max(0.3, a.level));
}
// Fork/knife on a plate: a few inharmonic high partials with a fast decay.
function clink(dest, t) {
  const base = 2000 + Math.random() * 1800, vol = 0.03 + Math.random() * 0.03;
  [1, 1.52, 2.28, 3.11].forEach((r, k) => tone(dest, 'sine', base * r, t, 0.04 + 0.18 / (k + 1), vol / (k + 1), 14000, 0.001));
}
function scrape(dest, t) {
  const dur = 0.25 + Math.random() * 0.3, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = 10;
  f.frequency.setValueAtTime(2800 + Math.random() * 800, t); f.frequency.linearRampToValueAtTime(3800 + Math.random() * 1200, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.08, t + 0.05); g.gain.linearRampToValueAtTime(0.05, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur);
  src.connect(f).connect(g).connect(dest); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
}

// ---------- talking blips (Undertale-style): one short vowel-coloured beep per call
export function blip(voice, when) {
  if (!ctx || !voice) return;
  const t = when ?? ctx.currentTime, pitch = Math.max(50, Math.min(1200, voice.pitch ?? 200)) * (1 + (Math.random() * 2 - 1) * 0.04);
  const [f1, f2] = FORMANTS[voice.vowel] ?? FORMANTS.a, fs = 1 + Math.max(0, Math.min(1, (pitch - 150) / 450)) * 0.2; // higher voices, higher formants
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = voice.wave ?? 'square'; o.frequency.value = pitch;
  for (const [type, fr, q, gain] of [['bandpass', f1 * fs, 5, 1], ['bandpass', f2 * fs, 7, 0.6], ['lowpass', f2 * fs, 0.7, 0.15]]) {
    const f = ctx.createBiquadFilter(), fg = ctx.createGain();
    f.type = type; f.frequency.value = fr; f.Q.value = q; fg.gain.value = gain;
    o.connect(f).connect(fg).connect(g);
  }
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35, t + 0.005); g.gain.setValueAtTime(0.35, t + 0.035); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
  g.connect(buses.sfx); o.start(t); o.stop(t + 0.07);
}

export function previewVoice(voice, seconds = 1) {
  if (!ctx || !voice) return;
  const end = ctx.currentTime + seconds;
  for (let t = ctx.currentTime + 0.02; t < end; t += 0.07 + Math.random() * 0.02) blip(voice, t);
}

export function sfx(name) {
  if (!ctx) return;
  const t = ctx.currentTime, b = buses.sfx;
  if (name === 'chop') { noise(b, t, 0.08, 0.5, 2500); tone(b, 'square', 180, t, 0.06, 0.15, 900); }
  else if (name === 'sizzle') noise(b, t, 1.2, 0.18, 5000);
  else if (name === 'click') tone(b, 'square', 900, t, 0.04, 0.12, 4000);
  else if (name === 'ding') { tone(b, 'sine', 1320, t, 0.8, 0.25); tone(b, 'sine', 1980, t, 0.6, 0.1); }
  else if (name === 'whoosh') noise(b, t, 0.35, 0.2, 900, 'bandpass');
  else if (name === 'hit') tone(b, 'triangle', 660, t, 0.1, 0.25, 5000);
  else if (name === 'miss') tone(b, 'sawtooth', 120, t, 0.18, 0.15, 800);
  else if (name === 'tick') clockClick(b, t, 2100, 1);
  else if (name === 'tock') clockClick(b, t, 1500, 1);
  else if (name === 'tickUrgent') { clockClick(b, t, 2600, 1.8); clockClick(b, t + 0.012, 2600, 0.8); }
  // food fight
  else if (name === 'punch') { noise(b, t, 0.09, 0.55, 1400, 'lowpass'); hit(b, t, 160, 60, 0.12, 0.5); }
  else if (name === 'slapMiss') noise(b, t, 0.16, 0.18, 1600, 'bandpass');
  else if (name === 'block') { hit(b, t, 900, 500, 0.08, 0.3, 'square'); noise(b, t, 0.05, 0.3, 3000); }
  else if (name === 'ouch') { hit(b, t, 220, 90, 0.18, 0.5, 'sawtooth'); noise(b, t, 0.1, 0.4, 900, 'lowpass'); }
  else if (name === 'bell') { for (let i = 0; i < 3; i++) { tone(b, 'sine', 1180, t + i * 0.28, 0.9, 0.3, 6000); tone(b, 'sine', 2950, t + i * 0.28, 0.5, 0.08, 8000); } }
  else if (name === 'cheer') { noise(b, t, 1.4, 0.32, 1200, 'bandpass', 0.6, undefined, 0.15); noise(b, t + 0.1, 1.2, 0.2, 2400, 'bandpass', 0.8, undefined, 0.2); }
  else if (name === 'ooh') { for (let i = 0; i < 6; i++) tone(b, 'sawtooth', 180 + i * 37, t, 0.7, 0.03, 700, 0.12); }
}
// Mechanical clock: a sharp noise transient, a short ring and a little body thump.
function clockClick(b, t, freq, loud) {
  noise(b, t, 0.018, 0.22 * loud, freq * 1.6, 'highpass');
  hit(b, t, freq, freq * 0.92, 0.035, 0.12 * loud, 'sine');
  hit(b, t, freq * 0.4, freq * 0.36, 0.02, 0.05 * loud, 'triangle');
}
