// 2D first-person counter: three stations the chef pans between, one minigame per step.
import { DISHES } from './dishes.js';
import { DIFFICULTIES } from './config.js';
import { createRoundTimer } from './timer.js';
import { zoneAccuracy, typeAccuracy, numberAccuracy, numberPartial, judgeBeat, beatAccuracy, swipeAccuracy, averageCuts } from './accuracy.js';
import { nextBeatTimes, audioNow, setIntensity, sfx } from './audio.js';
import { impact } from './fx.js';

const $ = (id) => document.getElementById(id);
const STATION = { board: 0, stove: 1, prep: 2 };
const KNIFE = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><path d="M3 29 L20 12 L23 15 L6 32 Z" fill="#5a3a22"/><path d="M20 12 L30 1 L31 3 L23 15 Z" fill="#dfe6ec" stroke="#333" stroke-width="1"/></svg>')}") 30 2, crosshair`;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function runCounter(canvas, dishId, mode, { flashing }) {
  const dish = DISHES[dishId], diff = DIFFICULTIES[mode];
  const g = canvas.getContext('2d');
  let W = 0, H = 0;
  const resize = () => { const d = Math.min(devicePixelRatio, 2); W = innerWidth; H = innerHeight; canvas.width = W * d; canvas.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); };
  resize(); addEventListener('resize', resize);
  canvas.hidden = false; $('hud').hidden = false; $('stepBar').hidden = diff.stepLimit == null;

  // --- timers that pause together (pans, pops, impact frames, hidden tab)
  const round = createRoundTimer({ limit: diff.seconds });
  let stepT = createRoundTimer({ limit: diff.stepLimit });
  let holds = 0;
  const hold = () => { if (holds++ === 0) { round.pause(); stepT.pause(); } };
  const release = () => { if (--holds === 0) { round.resume(); stepT.resume(); } };
  let hiddenHeld = false; // only release a hold we took, even if events arrive unpaired
  const onVis = () => { if (document.hidden && !hiddenHeld) { hiddenHeld = true; hold(); } else if (!document.hidden && hiddenHeld) { hiddenHeld = false; release(); } };
  document.addEventListener('visibilitychange', onVis); onVis();

  const state = { camX: STATION[dish.steps[0].station], done: new Set(), banner: null, runner: null, knobAngle: -135 };
  const hit = async (sound = 'hit') => {
    sfx(sound);
    if (!flashing) return impact(false, $('stepBox'));
    hold(); await impact(true); release();
  };

  // --- render loop
  let raf = 0;
  const frame = () => {
    const now = audioNow();
    drawStations(g, W, H, state, dishId);
    state.runner?.draw(g, now);
    if (state.banner) drawBanner(g, W, H, state.banner);
    if (state.runner && (stepT.expired() || round.expired())) state.runner.forceEnd();
    updateHud();
    raf = requestAnimationFrame(frame);
  };
  const timeEl = $('roundTime'), fillEl = $('stepFill');
  const fmt = (s) => (s < 10 && diff.seconds ? s.toFixed(1) : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`);
  const updateHud = () => {
    const rem = round.remaining();
    timeEl.textContent = fmt(rem ?? round.elapsed());
    timeEl.classList.toggle('low', rem != null && rem < 10);
    if (diff.stepLimit) fillEl.style.width = `${(stepT.remaining() / diff.stepLimit) * 100}%`;
  };

  // --- input routing to the active minigame
  const pt = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const onDown = (e) => { canvas.setPointerCapture?.(e.pointerId); state.runner?.down?.(...pt(e)); };
  const onMove = (e) => state.runner?.move?.(...pt(e));
  const onUp = (e) => state.runner?.up?.(...pt(e));
  const onKey = (e) => { if (state.runner?.key && !e.repeat) state.runner.key(e); };
  const onKeyUp = (e) => state.runner?.keyUp?.(e);
  canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerup', onUp);
  addEventListener('keydown', onKey); addEventListener('keyup', onKeyUp);

  const banner = async (text, ms, color = '#fff') => { state.banner = { text, color, t0: performance.now(), ms }; await sleep(ms); state.banner = null; };
  const pan = async (to) => {
    const from = state.camX; if (from === to) return;
    hold(); sfx('whoosh');
    const t0 = performance.now();
    while (true) { const u = Math.min(1, (performance.now() - t0) / 400); state.camX = from + (to - from) * ease(u); if (u >= 1) break; await sleep(16); }
    release();
  };

  raf = requestAnimationFrame(frame);
  round.start(); stepT.start(); hold(); // clock doesn't run during the countdown
  await banner('Ready...', 700); await banner('GO!', 450, '#ffd166');
  release();

  const accuracies = [];
  let timedOut = false;
  for (const step of dish.steps) {
    if (round.expired()) { timedOut = true; break; }
    $('stepLabel').textContent = step.label; $('stepHint').textContent = step.hint;
    await pan(STATION[step.station]);
    stepT = createRoundTimer({ limit: diff.stepLimit }); stepT.start(); if (holds) stepT.pause();
    const focus = ['beat', 'type', 'number'].includes(step.game);
    setIntensity(focus ? 'focus' : 'counter');
    canvas.style.cursor = step.game === 'swipe' ? KNIFE : step.game === 'knob' ? 'grab' : 'pointer';
    const acc = await new Promise((resolve) => { state.runner = RUNNERS[step.game](step, { W: () => W, H: () => H, diff, hit, state, finish: resolve }); });
    state.runner = null;
    if (round.expired()) timedOut = true;
    accuracies.push(acc); state.done.add(step.id);
    setIntensity('counter');
    hold();
    await banner(acc >= 0.9 ? 'PERFECT' : acc >= 0.6 ? 'GOOD' : 'SLOPPY', 600, acc >= 0.9 ? '#ffd166' : acc >= 0.6 ? '#8ef0a0' : '#ff8a80');
    release();
    if (timedOut) break;
  }
  const finished = !timedOut && accuracies.length === dish.steps.length;
  const elapsed = diff.seconds ? Math.min(round.elapsed(), diff.seconds) : round.elapsed();
  hold();
  sfx('ding');
  await banner(finished ? 'Order up!' : "Time's up!", 900, finished ? '#ffd166' : '#ff8a80');

  cancelAnimationFrame(raf);
  removeEventListener('resize', resize); removeEventListener('keydown', onKey); removeEventListener('keyup', onKeyUp);
  canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerup', onUp);
  document.removeEventListener('visibilitychange', onVis);
  canvas.hidden = true; $('hud').hidden = true; canvas.style.cursor = '';
  return { accuracies, totalSteps: dish.steps.length, elapsed, finished };
}

// ---------------------------------------------------------------- minigames
// Each returns { draw(g, now), down/move/up/key?, forceEnd() } and calls env.finish(accuracy) once.
function once(env, partial) {
  let ended = false;
  const end = (acc) => { if (!ended) { ended = true; env.finish(clamp(acc, 0, 1)); } };
  return { end, forceEnd: () => end(partial()) };
}

const RUNNERS = {
  knob(step, env) {
    const target = step.params.target === 'med' ? 0 : 100, hw = 14 * env.diff.zoneScale;
    let angle = -135, dragging = false, moved = false;
    const { end, forceEnd } = once(env, () => (moved ? zoneAccuracy(angle, target, hw) * 0.5 : 0));
    const geo = () => ({ cx: env.W() / 2, cy: env.H() * 0.68, R: Math.min(env.W(), env.H()) * 0.13 });
    return {
      forceEnd,
      down(x, y) { const { cx, cy, R } = geo(); if (Math.hypot(x - cx, y - cy) < R * 1.8) dragging = true; },
      move(x, y) { if (!dragging) return; const { cx, cy } = geo(); angle = clamp((Math.atan2(x - cx, cy - y) * 180) / Math.PI, -135, 135); moved = true; env.state.knobAngle = angle; },
      up() { if (!dragging || !moved) return; dragging = false; sfx('click'); end(zoneAccuracy(angle, target, hw)); },
      draw(g) {
        const { cx, cy, R } = geo(), rad = (d) => ((d - 90) * Math.PI) / 180;
        dim(g, env);
        g.lineWidth = R * 0.22; g.lineCap = 'round';
        g.strokeStyle = '#ffffff33'; g.beginPath(); g.arc(cx, cy, R * 1.45, rad(-135), rad(135)); g.stroke();
        g.strokeStyle = '#5ee27a'; g.beginPath(); g.arc(cx, cy, R * 1.45, rad(target - hw), rad(target + hw)); g.stroke();
        g.fillStyle = '#fff'; g.font = `700 ${R * 0.24}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (const [l, d] of [['OFF', -135], ['LOW', -60], ['MED', 0], ['HIGH', 100]]) g.fillText(l, cx + Math.cos(rad(d)) * R * 1.95, cy + Math.sin(rad(d)) * R * 1.95);
        g.fillStyle = '#2b2b2b'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
        g.strokeStyle = '#888'; g.lineWidth = 6; g.stroke();
        g.strokeStyle = '#ff7a59'; g.lineWidth = R * 0.14; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(rad(angle)) * R * 0.85, cy + Math.sin(rad(angle)) * R * 0.85); g.stroke();
        hint(g, env, 'Drag the knob into the green');
      },
    };
  },

  type(step, env) {
    const word = step.params.word; let idx = 0, pressed = 0, correct = 0, wobble = 0;
    const { end, forceEnd } = once(env, () => typeAccuracy(correct, pressed) * (idx / word.length));
    return {
      forceEnd,
      key(e) {
        if (!/^[a-z]$/i.test(e.key)) return;
        pressed++;
        if (e.key.toUpperCase() === word[idx]) { correct++; idx++; env.hit('chop'); if (idx === word.length) end(typeAccuracy(correct, pressed)); }
        else { sfx('miss'); wobble = performance.now(); }
      },
      draw(g) {
        dim(g, env);
        const W = env.W(), H = env.H(), size = Math.min(W / (word.length + 2), 90);
        const x0 = W / 2 - (word.length * size) / 2, y = H * 0.62, shake = performance.now() - wobble < 200 ? Math.sin(performance.now() / 15) * 6 : 0;
        g.font = `900 ${size * 0.8}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
        [...word].forEach((ch, i) => {
          const x = x0 + i * size + size / 2 + (i === idx ? shake : 0);
          g.fillStyle = i < idx ? '#5ee27a' : '#ffffff22'; roundRect(g, x - size * 0.45, y - size * 0.5, size * 0.9, size, 10); g.fill();
          g.fillStyle = i < idx ? '#0b3b16' : i === idx ? '#ffd166' : '#fff'; g.fillText(ch, x, y + 2);
        });
        hint(g, env, 'Type the word');
      },
    };
  },

  number(step, env) {
    const target = step.params.value; let typed = '', wrong = 0;
    const { end, forceEnd } = once(env, () => numberPartial(target, typed, wrong));
    return {
      forceEnd,
      key(e) {
        if (!/^[0-9]$/.test(e.key)) return;
        if (e.key === target[typed.length]) { typed += e.key; env.hit('click'); if (typed === target) end(numberAccuracy(target, typed, wrong)); }
        else { wrong++; sfx('miss'); }
      },
      draw(g) {
        dim(g, env);
        const W = env.W(), H = env.H();
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
        g.font = `800 ${Math.min(W, H) * 0.06}px system-ui`; g.fillText(`${target} ${step.params.unit}`, W / 2, H * 0.5);
        const size = 80;
        [...target].forEach((ch, i) => {
          const x = W / 2 + (i - (target.length - 1) / 2) * (size + 12);
          g.fillStyle = i < typed.length ? '#5ee27a' : '#ffffff22'; roundRect(g, x - size / 2, H * 0.62, size, size, 12); g.fill();
          g.fillStyle = '#0b3b16'; g.font = `900 ${size * 0.7}px system-ui`; if (i < typed.length) g.fillText(ch, x, H * 0.62 + size / 2 + 3);
        });
        if (wrong) { g.fillStyle = '#ff8a80'; g.font = '700 18px system-ui'; g.fillText(`${wrong} wrong key${wrong > 1 ? 's' : ''}`, W / 2, H * 0.62 + size + 26); }
        hint(g, env, 'Type the number');
      },
    };
  },

  beat(step, env) {
    const times = nextBeatTimes(step.params.notes, 0.9), judged = times.map(() => null), w = env.diff.beatWindowMs;
    const hardEnd = performance.now() + (times.at(-1) - audioNow() + 1.5) * 1000; // backstop if the audio clock stalls
    let flashJ = null;
    const result = () => beatAccuracy(judged.map((j) => j ?? 'miss'));
    const { end, forceEnd } = once(env, result);
    const press = () => {
      const now = audioNow();
      let best = -1, bestD = Infinity;
      judged.forEach((j, i) => { const d = Math.abs(now - times[i]); if (j === null && d < bestD) { best = i; bestD = d; } });
      if (best < 0 || bestD * 1000 > w.good * 1.8) return; // too far from any note: ignored
      const j = judgeBeat((now - times[best]) * 1000, w);
      judged[best] = j; flashJ = { j, t: performance.now() };
      if (j === 'miss') sfx('miss'); else env.hit(j === 'perfect' ? 'hit' : 'click');
      check();
    };
    const check = () => { if (judged.every((j) => j !== null)) end(result()); };
    return {
      forceEnd,
      key(e) { if (e.code === 'Space') { e.preventDefault(); press(); } },
      down: press,
      draw(g, now) {
        judged.forEach((j, i) => { if (j === null && (now - times[i]) * 1000 > w.good) { judged[i] = 'miss'; flashJ = { j: 'miss', t: performance.now() }; } });
        check();
        if (performance.now() > hardEnd) end(result());
        dim(g, env);
        const W = env.W(), H = env.H(), y = H * 0.74, hitX = W * 0.28, speed = W * 0.32;
        g.fillStyle = '#00000088'; roundRect(g, W * 0.1, y - 46, W * 0.8, 92, 46); g.fill();
        g.strokeStyle = '#ffd166'; g.lineWidth = 5; g.beginPath(); g.arc(hitX, y, 34, 0, 7); g.stroke();
        times.forEach((t, i) => {
          if (judged[i] !== null) return;
          const x = hitX + (t - now) * speed; if (x > W * 0.92) return;
          g.fillStyle = '#ff7a59'; g.beginPath(); g.arc(x, y, 26, 0, 7); g.fill();
          g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 7, y - 7, 7, 0, 7); g.fill();
        });
        if (flashJ && performance.now() - flashJ.t < 400) {
          g.font = '900 34px system-ui'; g.textAlign = 'center'; g.fillStyle = { perfect: '#ffd166', good: '#8ef0a0', miss: '#ff8a80' }[flashJ.j];
          g.fillText(flashJ.j.toUpperCase(), hitX, y - 70);
        }
        hint(g, env, 'Press SPACE (or click) when a note hits the ring');
      },
    };
  },

  swipe(step, env) {
    const n = step.params.cuts, tol = 18 * env.diff.zoneScale, accs = [];
    let stroke = null;
    const line = (k) => {
      const W = env.W(), H = env.H(), L = Math.min(W, H) * 0.26, cx = W / 2 + (k - (n - 1) / 2) * L * 0.55, cy = H * 0.58, tilt = 0.25 * (k % 2 ? -1 : 1);
      return { ax: cx - Math.sin(tilt) * L / 2, ay: cy - Math.cos(tilt) * L / 2, bx: cx + Math.sin(tilt) * L / 2, by: cy + Math.cos(tilt) * L / 2 };
    };
    const { end, forceEnd } = once(env, () => accs.reduce((a, b) => a + b, 0) / n);
    return {
      forceEnd,
      down(x, y) { stroke = [[x, y]]; },
      move(x, y) { stroke?.push([x, y]); },
      up() {
        if (!stroke || stroke.length < 3) { stroke = null; return; }
        const { ax, ay, bx, by } = line(accs.length), dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
        let lo = 1, hi = 0, dev = 0;
        for (const [x, y] of stroke) {
          const t = clamp(((x - ax) * dx + (y - ay) * dy) / (len * len), 0, 1);
          lo = Math.min(lo, t); hi = Math.max(hi, t);
          dev += Math.abs((x - ax) * dy - (y - ay) * dx) / len;
        }
        const coverage = hi - lo, avgDev = dev / stroke.length; stroke = null;
        if (coverage < 0.3) return; // a tap or tiny scratch isn't a cut
        accs.push(swipeAccuracy(avgDev, coverage >= 0.75, tol));
        env.hit('chop');
        if (accs.length === n) end(averageCuts(accs));
      },
      draw(g) {
        g.setLineDash([12, 10]); g.lineWidth = 4;
        for (let k = accs.length; k < n; k++) {
          const { ax, ay, bx, by } = line(k);
          g.strokeStyle = k === accs.length ? '#ffffff' : '#ffffff44';
          g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
        }
        g.setLineDash([]);
        if (stroke?.length > 1) { g.strokeStyle = '#ffd166'; g.lineWidth = 3; g.beginPath(); g.moveTo(...stroke[0]); for (const p of stroke) g.lineTo(...p); g.stroke(); }
        hint(g, env, n > 1 ? `Swipe along each line (${accs.length}/${n})` : 'Swipe along the line');
      },
    };
  },

  pour(step, env) {
    const center = 0.62 + Math.random() * 0.2, hw = 0.07 * env.diff.zoneScale, rate = 0.42 / env.diff.zoneScale;
    const color = step.params.liquid === 'syrup' ? '#c8741e' : step.id === 'batter' ? '#f3dca0' : '#d9a066';
    let fill = 0, holding = false, started = false, last = 0;
    const { end, forceEnd } = once(env, () => (started ? zoneAccuracy(fill, center, hw) * 0.5 : 0));
    const start = () => { if (!holding) { holding = started = true; last = performance.now(); sfx('sizzle'); } };
    const stop = () => { if (holding) { holding = false; sfx('click'); end(zoneAccuracy(fill, center, hw)); } };
    return {
      forceEnd,
      down: start, up: stop,
      key(e) { if (e.code === 'Space') { e.preventDefault(); start(); } },
      keyUp(e) { if (e.code === 'Space') stop(); },
      draw(g) {
        if (holding) { const t = performance.now(); fill += ((t - last) / 1000) * rate; last = t; if (fill >= 1) { fill = 1; holding = false; sfx('miss'); end(0); } }
        const W = env.W(), H = env.H(), x = W * 0.8, top = H * 0.25, h = H * 0.5;
        g.fillStyle = '#00000099'; roundRect(g, x - 26, top - 6, 52, h + 12, 14); g.fill();
        g.fillStyle = '#5ee27a55'; g.fillRect(x - 20, top + h * (1 - center - hw), 40, h * hw * 2);
        g.strokeStyle = '#5ee27a'; g.lineWidth = 2; g.strokeRect(x - 20, top + h * (1 - center - hw), 40, h * hw * 2);
        g.fillStyle = color; g.fillRect(x - 16, top + h * (1 - fill), 32, h * fill);
        if (holding) { g.fillStyle = color; g.fillRect(W / 2 - 6, H * 0.2, 12, H * 0.38); }
        hint(g, env, 'Hold (mouse or SPACE), release in the green band');
      },
    };
  },

  flip(step, env) {
    const center = (Math.random() - 0.5) * 70, hw = 9 * env.diff.zoneScale, speed = (Math.PI * env.diff.bpm) / 60;
    const t0 = performance.now(); let angle = 0;
    const { end, forceEnd } = once(env, () => 0);
    const go = () => { env.hit('sizzle'); end(zoneAccuracy(angle, center, hw)); };
    return {
      forceEnd,
      down: go,
      key(e) { if (e.code === 'Space') { e.preventDefault(); go(); } },
      draw(g) {
        angle = Math.sin(((performance.now() - t0) / 1000) * speed) * 60;
        const W = env.W(), H = env.H(), cx = W / 2, cy = H * 0.86, R = Math.min(W, H) * 0.22, rad = (d) => ((d - 90) * Math.PI) / 180;
        g.lineWidth = 26; g.strokeStyle = '#000000aa'; g.beginPath(); g.arc(cx, cy, R, rad(-62), rad(62)); g.stroke();
        g.strokeStyle = '#5ee27a'; g.beginPath(); g.arc(cx, cy, R, rad(center - hw), rad(center + hw)); g.stroke();
        g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(rad(angle)) * R * 1.08, cy + Math.sin(rad(angle)) * R * 1.08); g.stroke();
        hint(g, env, 'Click (or SPACE) when the needle is in the green');
      },
    };
  },
};

// ---------------------------------------------------------------- drawing
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function dim(g, env) { /* light vignette so overlays read on any food */ const W = env.W(), H = env.H(); const gr = g.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, H * 0.9); gr.addColorStop(0, '#0000'); gr.addColorStop(1, '#0006'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
function hint(g, env, text) { g.font = '700 18px system-ui'; g.textAlign = 'center'; g.fillStyle = '#ffffffcc'; g.fillText(text, env.W() / 2, env.H() - 26); }

function drawBanner(g, W, H, b) {
  const u = Math.min(1, (performance.now() - b.t0) / 180), s = 0.7 + 0.3 * u;
  g.save(); g.translate(W / 2, H * 0.42); g.scale(s, s);
  g.font = `900 ${Math.min(W, H) * 0.12}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 10; g.strokeStyle = '#000a'; g.strokeText(b.text, 0, 0); g.fillStyle = b.color; g.fillText(b.text, 0, 0);
  g.restore();
}

function drawStations(g, W, H, st, dishId) {
  // wall + counter
  g.fillStyle = '#e9e4dc'; g.fillRect(0, 0, W, H * 0.3);
  g.strokeStyle = '#d4cdc2'; g.lineWidth = 2;
  const off = (-st.camX * W) % 60;
  for (let x = off; x < W; x += 60) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H * 0.3); g.stroke(); }
  for (let y = 30; y < H * 0.3; y += 30) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  const top = g.createLinearGradient(0, H * 0.3, 0, H); top.addColorStop(0, '#9a9fa6'); top.addColorStop(1, '#c9ced4');
  g.fillStyle = top; g.fillRect(0, H * 0.3, W, H * 0.7);
  g.fillStyle = '#7d8289'; g.fillRect(0, H * 0.3, W, 10);
  const d = st.done, S = Math.min(W, H);
  for (let i = 0; i < 3; i++) {
    const cx = (i - st.camX) * W + W / 2, cy = H * 0.58;
    if (cx < -W || cx > 2 * W) continue;
    g.save(); g.translate(cx, cy);
    if (i === 0) drawBoard(g, S, dishId, d);
    if (i === 1) drawStove(g, S, dishId, d, st.knobAngle);
    if (i === 2) drawPrep(g, S, dishId, d);
    g.restore();
  }
  // chef sleeves in the corners (first person)
  g.fillStyle = '#ffffff'; g.strokeStyle = '#d8d8d8'; g.lineWidth = 3;
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(W / 2 + s * W * 0.46, H * 1.02, S * 0.13, S * 0.2, s * 0.5, 0, 7); g.fill(); g.stroke(); }
}

const blob = (g, x, y, rx, ry, c, rot = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); g.fill(); };

function drawBoard(g, S, dish, d) {
  g.fillStyle = '#c89660'; roundRect(g, -S * 0.36, -S * 0.22, S * 0.72, S * 0.44, 18); g.fill();
  g.fillStyle = '#b5834f'; g.fillRect(-S * 0.33, -S * 0.19, S * 0.66, 4);
  if (dish === 'steak') {
    if (!d.has('sear')) { blob(g, -S * 0.1, 0, S * 0.14, S * 0.1, '#c0393b', 0.2); blob(g, -S * 0.06, -S * 0.02, S * 0.05, S * 0.03, '#f2d0c8'); }
    butter(g, S * 0.18, 0, S, d.has('butter'));
  }
  if (dish === 'ramen') {
    if (!d.has('onions')) for (let k = 0; k < 3; k++) { g.fillStyle = '#5fae42'; g.fillRect(-S * 0.22, -S * 0.1 + k * S * 0.07, S * 0.36, S * 0.03); g.fillStyle = '#f4f4e8'; g.fillRect(-S * 0.24, -S * 0.1 + k * S * 0.07, S * 0.06, S * 0.03); }
    else for (let k = 0; k < 14; k++) blob(g, -S * 0.2 + (k % 7) * S * 0.05, -S * 0.05 + Math.floor(k / 7) * S * 0.07, S * 0.015, S * 0.015, '#5fae42');
    blob(g, S * 0.22, 0, S * 0.06, S * 0.08, '#fff8ec');
    if (d.has('egg')) { g.fillStyle = '#c89660'; g.fillRect(S * 0.215, -S * 0.09, S * 0.012, S * 0.18); blob(g, S * 0.22, 0, S * 0.025, S * 0.03, '#ffb52e'); }
  }
  if (dish === 'pancakes') butter(g, 0, 0, S, d.has('butter'));
}
function butter(g, x, y, S, cut) {
  g.fillStyle = '#ffe58a'; g.fillRect(x - S * 0.09, y - S * 0.05, S * 0.18, S * 0.1);
  g.fillStyle = '#f5d466'; g.fillRect(x - S * 0.09, y + S * 0.03, S * 0.18, S * 0.02);
  if (cut) { g.fillStyle = '#c89660'; g.fillRect(x + S * 0.02, y - S * 0.06, S * 0.012, S * 0.12); }
}

function drawStove(g, S, dish, d, knobAngle) {
  g.fillStyle = '#2b2b2e'; roundRect(g, -S * 0.36, -S * 0.25, S * 0.72, S * 0.5, 16); g.fill();
  const heatOn = knobAngle > -100;
  for (const [x, y] of [[-0.17, -0.11], [0.17, -0.11], [-0.17, 0.11], [0.17, 0.11]]) {
    g.strokeStyle = '#555'; g.lineWidth = 5; g.beginPath(); g.arc(x * S, y * S, S * 0.07, 0, 7); g.stroke();
  }
  if (heatOn) for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.28; blob(g, Math.cos(a) * S * 0.12, Math.sin(a) * S * 0.12, S * 0.012, S * 0.02, '#3d8bff', a); }
  if (dish === 'ramen') {
    blob(g, 0, 0, S * 0.17, S * 0.17, '#9aa0a8'); blob(g, 0, 0, S * 0.15, S * 0.15, d.has('boil') ? '#9fd0e8' : '#bfe3f2');
    if (d.has('boil')) for (let k = 0; k < 8; k++) blob(g, Math.sin(k * 2.3 + performance.now() / 300) * S * 0.1, Math.cos(k * 1.7) * S * 0.09, S * 0.012, S * 0.012, '#ffffffaa');
    if (d.has('noodles')) for (let k = 0; k < 6; k++) { g.strokeStyle = '#f3d98a'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, S * (0.04 + k * 0.016), k, k + 3); g.stroke(); }
  } else {
    blob(g, 0, 0, S * 0.17, S * 0.17, '#1b1b1d'); g.fillStyle = '#1b1b1d'; g.fillRect(S * 0.15, -S * 0.02, S * 0.2, S * 0.04);
    if (dish === 'steak' && d.has('sear') && !d.has('plate')) {
      blob(g, 0, 0, S * 0.12, S * 0.085, d.has('flip') ? '#6b3417' : '#a4452f', 0.2);
      if (d.has('butter')) blob(g, S * 0.07, -S * 0.05, S * 0.03, S * 0.02, '#ffe58a');
      if (d.has('salt')) for (let k = 0; k < 20; k++) blob(g, Math.sin(k * 7.1) * S * 0.08, Math.cos(k * 3.3) * S * 0.05, 1.5, 1.5, '#fff');
    }
    if (dish === 'pancakes' && d.has('batter') && !d.has('flip')) blob(g, 0, 0, S * 0.12, S * 0.12, d.has('heat') ? '#ecc777' : '#f3dca0');
  }
}

function drawPrep(g, S, dish, d) {
  if (dish === 'steak') {
    blob(g, 0, 0, S * 0.2, S * 0.2, '#ffffff'); blob(g, 0, 0, S * 0.15, S * 0.15, '#f1f1f1');
    if (d.has('plate')) { blob(g, 0, 0, S * 0.12, S * 0.085, '#6b3417', 0.2); blob(g, S * 0.05, -S * 0.04, S * 0.03, S * 0.02, '#ffe58a'); blob(g, -S * 0.1, S * 0.08, S * 0.04, S * 0.02, '#5fae42'); }
    g.fillStyle = '#eee'; roundRect(g, S * 0.26, -S * 0.12, S * 0.07, S * 0.14, 8); g.fill(); g.fillStyle = '#888'; g.fillRect(S * 0.26, -S * 0.13, S * 0.07, S * 0.03);
  }
  if (dish === 'ramen') {
    blob(g, 0, 0, S * 0.2, S * 0.2, '#c8321f'); blob(g, 0, 0, S * 0.17, S * 0.17, '#111');
    if (d.has('broth')) blob(g, 0, 0, S * 0.15, S * 0.15, '#d9a066');
    if (d.has('serve')) {
      for (let k = 0; k < 6; k++) { g.strokeStyle = '#f3d98a'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, S * (0.03 + k * 0.015), k, k + 3); g.stroke(); }
      blob(g, S * 0.06, -S * 0.05, S * 0.04, S * 0.05, '#fff8ec'); blob(g, S * 0.06, -S * 0.05, S * 0.02, S * 0.025, '#ffb52e');
      for (let k = 0; k < 8; k++) blob(g, -S * 0.08 + (k % 4) * S * 0.025, S * 0.05 + Math.floor(k / 4) * S * 0.03, S * 0.012, S * 0.012, '#5fae42');
    }
  }
  if (dish === 'pancakes') {
    if (!d.has('flip')) { blob(g, -S * 0.12, 0, S * 0.14, S * 0.14, '#d9d2c5'); blob(g, -S * 0.12, 0, S * 0.11, S * 0.11, d.has('whisk') ? '#f3dca0' : '#fff'); if (!d.has('whisk')) { blob(g, -S * 0.15, 0, S * 0.04, S * 0.05, '#f6e7cf'); blob(g, -S * 0.08, S * 0.02, S * 0.04, S * 0.05, '#f6e7cf'); } }
    blob(g, S * 0.12, 0, S * 0.18, S * 0.18, '#fff');
    if (d.has('flip')) {
      for (let k = 0; k < 3; k++) blob(g, S * 0.12, S * 0.03 - k * S * 0.03, S * 0.12, S * 0.06, k % 2 ? '#d9a04a' : '#c98d3a');
      if (d.has('butter')) blob(g, S * 0.12, -S * 0.07, S * 0.03, S * 0.02, '#ffe58a');
      if (d.has('syrup')) { g.strokeStyle = '#a8561a'; g.lineWidth = 6; g.beginPath(); g.moveTo(S * 0.03, -S * 0.05); g.quadraticCurveTo(S * 0.12, S * 0.02, S * 0.22, -S * 0.04); g.stroke(); }
    }
  }
}
