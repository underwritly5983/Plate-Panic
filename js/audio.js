// Original synth music: a 16-step sequencer per song, plus a few SFX.
// Beat times come from the same clock, so rhythm notes line up with the music.

const SONGS = {
  // root = MIDI note, chords = semitone offsets from root (one chord per bar), scale for the lead
  blossom:  { root: 62, chords: [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 7]], scale: [0, 2, 4, 7, 9, 12, 14],
              lead: 'triangle', bass: 'sine', pad: 'sine', kick: 'x.......x.x.....', snare: '....x.......x...', hat: '..x...x...x...x.', arp: false, cutoff: 1800 },
  autumn:   { root: 55, chords: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]], scale: [0, 2, 4, 7, 9, 12],
              lead: 'triangle', bass: 'triangle', pad: 'triangle', kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', arp: true, cutoff: 2400 },
  japanese: { root: 57, chords: [[0, 7], [1, 8], [0, 7], [-2, 5]], scale: [0, 2, 3, 7, 8, 12, 14],
              lead: 'sawtooth', bass: 'triangle', pad: 'triangle', kick: 'x.......x...x...', snare: '........x.......', hat: '....x.......x...', arp: true, cutoff: 1400 },
  urban:    { root: 57, chords: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]], scale: [0, 3, 5, 7, 10, 12, 15],
              lead: 'square', bass: 'sawtooth', pad: 'sawtooth', kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...xx', arp: false, cutoff: 1600 },
  rural:    { root: 60, chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]], scale: [0, 2, 4, 7, 9, 12],
              lead: 'square', bass: 'triangle', pad: 'triangle', kick: 'x.......x.......', snare: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx', arp: true, cutoff: 2200 },
};

// Which layers play at each intensity: [pad, bass, drums, lead]
const INTENSITY = { menu: [0.6, 0.5, 0, 0.25], walk: [0.5, 0.6, 0.45, 0.25], counter: [0.45, 0.8, 0.9, 0.35], focus: [0.4, 0.9, 1, 0.7] };

let ctx = null, master = null, buses = null, noiseBuf = null;
let song = null, bpm = 100, t0 = 0, step = 0, nextTime = 0, timerId = null, seed = 1;

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export async function initAudio() {
  if (ctx) { await ctx.resume().catch(() => {}); return true; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
    buses = ['pad', 'bass', 'drums', 'lead', 'sfx'].reduce((o, k) => { const g = ctx.createGain(); g.connect(master); o[k] = g; return o; }, {});
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    await ctx.resume();
    return true;
  } catch { ctx = null; return false; }
}

// A suspended or interrupted context's clock is frozen: use the page clock then, so beat notes still move.
export const clockFor = (c, page = () => performance.now() / 1000) => (c?.state === 'running' ? c.currentTime : page());
export const audioNow = () => clockFor(ctx);
const stepDur = () => 60 / bpm / 4;

export function playSong(id, newBpm) {
  song = SONGS[id] ?? SONGS.blossom;
  bpm = newBpm;
  seed = [...id].reduce((a, c) => a + c.charCodeAt(0), 7);
  t0 = audioNow() + 0.1; step = 0; nextTime = t0;
  if (!ctx) return;
  clearInterval(timerId);
  timerId = setInterval(schedule, 25);
}

export function setIntensity(level) {
  if (!ctx) return;
  const [pad, bass, drums, lead] = INTENSITY[level] ?? INTENSITY.menu;
  const now = ctx.currentTime;
  for (const [k, v] of Object.entries({ pad, bass, drums, lead })) buses[k].gain.setTargetAtTime(v, now, 0.3);
}

export function setVolume(v) { if (master) master.gain.value = v; }

// Next n beat (quarter-note) times, starting at least `leadIn` seconds from now.
export function nextBeatTimes(n, leadIn = 0.8) {
  const beat = 60 / bpm, from = audioNow() + leadIn;
  const k = Math.ceil((from - t0) / beat);
  return Array.from({ length: n }, (_, i) => t0 + (k + i) * beat);
}

function schedule() {
  while (nextTime < ctx.currentTime + 0.12) { playStep(step, nextTime); step++; nextTime = t0 + step * stepDur(); }
}

function playStep(i, t) {
  const s = i % 16, bar = Math.floor(i / 16) % song.chords.length, chord = song.chords[bar], sd = stepDur();
  if (s === 0) for (const n of chord) tone(buses.pad, song.pad, mtof(song.root + n), t, sd * 15, 0.05, song.cutoff * 0.6, 0.3);
  if (s % (song === SONGS.urban ? 2 : 4) === 0) tone(buses.bass, song.bass, mtof(song.root - 24 + chord[0]), t, sd * 1.8, 0.22, 600);
  if (song.kick[s] === 'x') kick(t);
  if (song.snare[s] === 'x') noise(buses.drums, t, 0.14, 0.25, 1800);
  if (song.hat[s] === 'x') noise(buses.drums, t, 0.035, 0.08, 7000);
  if (song.arp && s % 2 === 0) tone(buses.lead, song.lead, mtof(song.root + 12 + chord[(s / 2) % chord.length]), t, sd * 0.9, 0.06, song.cutoff);
  if (!song.arp && s % 2 === 0 && rand() < 0.55) {
    const note = song.scale[Math.floor(rand() * song.scale.length)];
    tone(buses.lead, song.lead, mtof(song.root + 12 + note), t, sd * (rand() < 0.3 ? 3 : 1.6), 0.07, song.cutoff);
  }
}

function tone(bus, type, freq, t, dur, vol, cutoff = 2000, attack = 0.005) {
  const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = type; o.frequency.value = freq; f.type = 'lowpass'; f.frequency.value = cutoff;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f).connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.05);
}
function kick(t) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15);
  g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
  o.connect(g).connect(buses.drums); o.start(t); o.stop(t + 0.25);
}
function noise(bus, t, dur, vol, freq, type = 'highpass') {
  const src = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  src.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(bus); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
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
}
