// 2D first-person counter: three stations the chef turns between, one minigame per step.
import { DISHES } from './dishes.js';
import { DIFFICULTIES } from './config.js';
import { drawFood } from './foods.js';
import { createRoundTimer } from './timer.js';
import { zoneAccuracy, typeAccuracy, numberAccuracy, numberPartial, judgeBeat, beatAccuracy, swipeAccuracy, averageCuts, strokeFit, grooveFactor } from './accuracy.js';
import { nextBeatTimes, audioNow, setIntensity, sfx, beatPos, onGrid } from './audio.js';
import { impact } from './fx.js';

const $ = (id) => document.getElementById(id);
const STATION = { board: 0, stove: 1, prep: 2 };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2;
const lerp = (a, b, t) => a + (b - a) * t;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FONT = 'Fredoka, Nunito, system-ui, sans-serif';
const TILE = { blossom: ['#f9dfe6', '#e9b8c6'], autumn: ['#f1d3b3', '#d59a6a'], japanese: ['#3c4a3a', '#2a3529'], urban: ['#2a2c31', '#17181b'], rural: ['#e7f0df', '#b8cfa6'] };

// skin: { phys, shape, color, trail, coat } from the shop's equipped items
let LOW = false; // low graphics: no soft shadows, fewer particles
export async function runCounter(canvas, dishId, mode, { flashing, scene = 'blossom', skin = {}, diff: tuned = null, low = false }) {
  const dish = DISHES[dishId], diff = tuned ?? DIFFICULTIES[mode]; LOW = low;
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

  const state = {
    dish: dishId, look: dish.look ?? null, steps: dish.steps, scene, camX: STATION[dish.steps[0].station], done: new Set(), prog: {}, cutT: {}, banner: null, runner: null, active: null,
    knobAngle: -135, fire: null, flipT: 0, bumpT: 0, whisk: 0, parts: [], fx: [],
    pointer: { x: innerWidth * 0.6, y: innerHeight * 0.5, down: false, trail: [], tilt: 0 },
    hands: { L: { x: 0, y: 0, a: 0 }, R: { x: 0, y: 0, a: 0 } }, handsDown: 1, tilt: 0, zoom: 1, blur: 0, fade: 0,
    skin: { phys: { lag: 0, wobble: 0, len: 1 }, shape: 'knife-classic', color: '#d9dee4', trail: null, coat: '#ffffff', ...skin },
    knife: null, trailParts: [], marks: [], slam: null, chopLabel: null,
  };
  // small hits are just a sound; impact frames are saved for the big moments (knife slam, flip, finished word)
  const hit = async (sound = 'hit', big = false) => {
    sfx(sound);
    if (!big) return;
    if (!flashing) return impact(false, $('stepBox'));
    hold(); await impact(true); release();
  };

  // --- render loop
  let raf = 0, last = performance.now();
  const frame = () => {
    const now = audioNow(), t = performance.now(), dt = Math.min(0.05, (t - last) / 1000); last = t;
    const S = Math.min(W, H);
    g.save();
    g.clearRect(0, 0, W, H);
    g.translate(W / 2, H / 2); g.rotate(state.tilt); g.scale(state.zoom, state.zoom); g.translate(-W / 2, -H / 2);
    if (state.blur > 0.5) g.filter = `blur(${state.blur.toFixed(1)}px)`;
    drawKitchen(g, W, H, S, state, dt);
    g.filter = 'none';
    state.runner?.under?.(g, now);
    if (state.fire) drawFire(g, W, H, S, state);
    drawHands(g, W, H, S, state, dt);
    state.runner?.tick?.();
    g.restore();
    drawTrail(g, state, dt);
    state.runner?.draw?.(g, now);
    drawFx(g, state);
    if (state.fire) drawFireLabel(g, W, H, state.fire);
    if (state.fade > 0.01) { g.fillStyle = `rgba(10,8,12,${state.fade})`; g.fillRect(0, 0, W, H); }
    drawPulse(g, W, H, state, flashing);
    if (state.banner) drawBanner(g, W, H, state.banner);
    if (state.runner && (stepT.expired() || round.expired())) state.runner.forceEnd();
    updateHud();
    raf = requestAnimationFrame(frame);
  };
  const timeEl = $('roundTime'), fillEl = $('stepFill');
  let lastSec = null;
  const fmt = (s) => (s < 10 && diff.seconds ? s.toFixed(1) : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`);
  const updateHud = () => {
    const rem = round.remaining();
    timeEl.textContent = fmt(rem ?? round.elapsed());
    timeEl.classList.toggle('low', rem != null && rem < 15);
    if (rem != null && rem > 0 && Math.ceil(rem) !== lastSec) { if (lastSec != null) sfx(rem < 15 ? 'tickUrgent' : Math.ceil(rem) % 2 ? 'tick' : 'tock'); lastSec = Math.ceil(rem); }
    if (diff.stepLimit) fillEl.style.width = `${(stepT.remaining() / diff.stepLimit) * 100}%`;
  };

  // --- input routing to the active minigame
  const pt = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const track = (x, y) => { const p = state.pointer; p.tilt = lerp(p.tilt, clamp((x - p.x) * 0.02, -0.5, 0.5), 0.3); p.x = x; p.y = y; };
  const onDown = (e) => { canvas.setPointerCapture?.(e.pointerId); const [x, y] = pt(e); state.pointer.down = true; state.pointer.trail = []; track(x, y); state.runner?.down?.(x, y); };
  const onMove = (e) => { const [x, y] = pt(e); track(x, y); state.runner?.move?.(x, y); };
  const onUp = (e) => { state.pointer.down = false; state.runner?.up?.(...pt(e)); };
  const onKey = (e) => { if (state.runner?.key && !e.repeat) state.runner.key(e); };
  const onKeyUp = (e) => state.runner?.keyUp?.(e);
  canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerup', onUp);
  addEventListener('keydown', onKey); addEventListener('keyup', onKeyUp);

  const banner = async (text, ms, color = '#fff') => { state.banner = { text, color, t0: performance.now(), ms }; await sleep(ms); state.banner = null; };
  const animate = (ms, fn) => new Promise((resolve) => { const t0 = performance.now(); const tick = () => { const u = Math.min(1, (performance.now() - t0) / ms); fn(u); if (u < 1) requestAnimationFrame(tick); else resolve(); }; tick(); });
  // The chef turns around to another station: hands drop, the view whips with motion blur.
  const whipPan = async (to) => {
    const from = state.camX, dir = Math.sign(to - from);
    hold(); sfx('whoosh');
    await animate(460, (u) => {
      const k = Math.sin(Math.PI * u);
      state.camX = lerp(from, to, u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
      state.tilt = -dir * k * 0.025; state.zoom = 1 - k * 0.04; state.handsDown = Math.max(state.handsDown, k);
    });
    state.tilt = 0; state.zoom = 1;
    await animate(220, (u) => { state.handsDown = 1 - ease(u); });
    release();
  };
  // Same station, new task: a quick dip to dark while the hands reset.
  const fadeDip = async () => {
    hold(); sfx('whoosh');
    await animate(300, (u) => { const k = Math.sin(Math.PI * u); state.fade = k * 0.75; state.handsDown = k; });
    state.fade = 0; state.zoom = 1; state.handsDown = 0;
    release();
  };

  raf = requestAnimationFrame(frame);
  round.start(); stepT.start(); hold(); // clock doesn't run during the countdown
  animate(700, (u) => { state.handsDown = 1 - ease(u); });
  await banner('Ready...', 700); await banner('GO!', 450, '#ffd166');
  release();

  const accuracies = [];
  let timedOut = false, fires = 0;
  // A failed minigame sets the station ablaze: FIRE! -100, then an extinguisher puts it out.
  const kitchenFire = async (station) => {
    fires++; state.fire = { t0: performance.now(), station, ext: 0 };
    sfx('sizzle'); sfx('miss'); hit('hit', true);
    await sleep(1000);
    state.fire.ext = performance.now(); sfx('whoosh'); sfx('sizzle');
    await sleep(1000);
    state.fire = null;
  };
  for (const [i, step] of dish.steps.entries()) {
    if (round.expired()) { timedOut = true; break; }
    $('stepLabel').textContent = step.label; $('stepHint').textContent = step.hint;
    const to = STATION[step.station];
    if (to !== state.camX) await whipPan(to); else if (i > 0) await fadeDip();
    stepT = createRoundTimer({ limit: diff.stepLimit }); stepT.start(); if (holds) stepT.pause();
    const focus = ['beat', 'type', 'number'].includes(step.game);
    setIntensity(focus ? 'focus' : 'counter');
    canvas.style.cursor = step.game === 'swipe' ? 'none' : step.game === 'knob' ? 'grab' : 'pointer';
    state.active = step.id; state.prog[step.id] = 0;
    const env = { W: () => W, H: () => H, S: () => Math.min(W, H), diff, hit, state, step, dish: dishId, finish: null,
      progress(p) { state.prog[step.id] = clamp(p, 0, 1); state.bumpT = performance.now(); } };
    const acc = await new Promise((resolve) => { env.finish = resolve; state.runner = RUNNERS[step.game](step, env); });
    state.runner = null;
    if (round.expired()) timedOut = true;
    accuracies.push(acc); state.done.add(step.id); state.prog[step.id] = 1; state.active = null;
    canvas.style.cursor = 'default';
    setIntensity('counter');
    hold();
    if (acc < 0.35) await kitchenFire(STATION[step.station]);
    else await banner(acc >= 0.9 ? 'PERFECT' : acc >= 0.6 ? 'GOOD' : 'SLOPPY', 600, acc >= 0.9 ? '#ffd166' : acc >= 0.6 ? '#8ef0a0' : '#ff8a80');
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
  return { accuracies, totalSteps: dish.steps.length, elapsed, finished, fires };
}

// A horizontal speed meter with a green "just right" band: used by the turn-off and stir games.
function speedGauge(g, env, v, lo, hi, max, label) {
  const W = env.W(), bw = Math.min(W * 0.5, 460), bx = W / 2 - bw / 2, by = env.H() * 0.19, x = (s) => bx + clamp(s / max, 0, 1) * bw, ok = v >= lo && v <= hi;
  g.fillStyle = 'rgba(15,12,20,.72)'; rr(g, bx - 10, by - 18, bw + 20, 36, 18); g.fill();
  g.fillStyle = '#5ee27a'; g.shadowColor = '#5ee27a'; g.shadowBlur = ok ? 16 : 6; rr(g, x(lo), by - 12, x(hi) - x(lo), 24, 10); g.fill(); g.shadowBlur = 0;
  g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '700 12px Fredoka, sans-serif'; g.textAlign = 'left'; g.fillText('TOO SLOW', bx + 4, by + 30); g.textAlign = 'right'; g.fillText('TOO FAST', bx + bw - 4, by + 30); g.textAlign = 'center';
  g.fillStyle = ok ? '#5ee27a' : '#fff'; rr(g, x(v) - 5, by - 24, 10, 48, 5); g.fill();
}

// ---------------------------------------------------------------- minigames
// Each returns { draw(g, now), under?, pose?, down/move/up/key?, forceEnd() } and calls env.finish(accuracy) once.
function once(env, partial) {
  let ended = false;
  const end = (acc) => { if (!ended) { ended = true; env.finish(clamp(acc, 0, 1)); } };
  return { end, forceEnd: () => end(partial()) };
}
const CY = (H) => H * 0.56; // station centre line
const knobGeo = (env) => { const S = env.S(); return { cx: env.W() / 2, cy: CY(env.H()) + S * 0.315, R: S * 0.062 }; };
const panPos = (env) => ({ x: env.W() / 2, y: CY(env.H()) - env.S() * 0.03 });

const RUNNERS = {
  knob(step, env) {
    const target = step.params.target === 'med' ? 0 : 100, hw = 14 * env.diff.zoneScale;
    let angle = env.state.knobAngle, dragging = false, moved = false;
    const { end, forceEnd } = once(env, () => (moved ? zoneAccuracy(angle, target, hw) * 0.5 : 0));
    return {
      forceEnd,
      down(x, y) { const { cx, cy, R } = knobGeo(env); if (Math.hypot(x - cx, y - cy) < R * 2.6) dragging = true; },
      move(x, y) { if (!dragging) return; const { cx, cy } = knobGeo(env); angle = clamp((Math.atan2(x - cx, cy - y) * 180) / Math.PI, -135, 135); moved = true; env.state.knobAngle = angle; },
      up() { if (!dragging || !moved) return; dragging = false; sfx('click'); end(zoneAccuracy(angle, target, hw)); },
      pose() { const { cx, cy, R } = knobGeo(env), a = ((angle - 90) * Math.PI) / 180; return { R: { x: cx + Math.cos(a + 1.9) * R * 0.9, y: cy + Math.sin(a + 1.9) * R * 0.9 + R * 0.4, a: -2.1, grip: 0.7 } }; },
      draw(g) {
        const { cx, cy, R } = knobGeo(env), rad = (d) => ((d - 90) * Math.PI) / 180, inZone = Math.abs(angle - target) <= hw;
        g.lineCap = 'round';
        g.lineWidth = R * 0.32; g.strokeStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(cx, cy, R * 1.6, rad(-135), rad(135)); g.stroke();
        const heat = g.createConicGradient(rad(-135) , cx, cy); heat.addColorStop(0, '#3d8bff'); heat.addColorStop(0.5, '#ffb347'); heat.addColorStop(0.75, '#ff4b2b'); heat.addColorStop(1, '#ff4b2b');
        g.strokeStyle = heat; g.lineWidth = R * 0.18; g.beginPath(); g.arc(cx, cy, R * 1.6, rad(-135), rad(angle)); g.stroke();
        g.shadowColor = '#5ee27a'; g.shadowBlur = inZone ? 18 : 8;
        g.strokeStyle = '#5ee27a'; g.lineWidth = R * 0.32; g.beginPath(); g.arc(cx, cy, R * 1.6, rad(target - hw), rad(target + hw)); g.stroke();
        g.shadowBlur = 0;
        for (const [l, d] of [['OFF', -135], ['LOW', -60], ['MED', 0], ['HIGH', 100]]) { const x = cx + Math.cos(rad(d)) * R * 2.25, y = cy + Math.sin(rad(d)) * R * 2.25; pill(g, x, y, l, '#111', '#fffffff0', Math.max(12, R * 0.34)); }
        hint(g, env, 'Drag the knob into the green');
      },
    };
  },

  // The knob creeps toward OFF on its own; guide it the rest of the way at a steady speed (green on the meter).
  off(step, env) {
    const st = env.state, band = [55, 55 + 75 * env.diff.zoneScale]; st.knobAngle = 100;
    let angle = 100, dragging = false, spd = 0, lastA = 100, lastT = performance.now(), inBand = 0, total = 0;
    const { end, forceEnd } = once(env, () => (total ? (inBand / total) * 0.5 : 0));
    return {
      forceEnd,
      tick() {
        const t = performance.now(), dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
        if (!dragging) angle -= 9 * dt; // the slight auto-turn
        angle = clamp(angle, -135, 135); st.knobAngle = angle;
        spd = lerp(spd, Math.max(0, (lastA - angle) / Math.max(dt, 0.001)), 0.15); lastA = angle;
        if (dragging) { total += dt; if (spd >= band[0] && spd <= band[1]) inBand += dt; }
        env.progress((100 - angle) / 225);
        if (angle <= -125) { sfx('click'); end(total ? 0.25 + 0.75 * (inBand / total) : 0.3); }
      },
      down(x, y) { const { cx, cy, R } = knobGeo(env); if (Math.hypot(x - cx, y - cy) < R * 2.6) dragging = true; },
      move(x, y) { if (!dragging) return; const { cx, cy } = knobGeo(env); const a = clamp((Math.atan2(x - cx, cy - y) * 180) / Math.PI, -135, 135); if (a < angle) angle = a; }, // can only turn it down
      up() { dragging = false; },
      pose() { const { cx, cy, R } = knobGeo(env), a = ((angle - 90) * Math.PI) / 180; return { R: { x: cx + Math.cos(a + 1.9) * R * 0.9, y: cy + Math.sin(a + 1.9) * R * 0.9 + R * 0.4, a: -2.1, grip: 0.7 } }; },
      draw(g) {
        const { cx, cy, R } = knobGeo(env), rad = (d) => ((d - 90) * Math.PI) / 180;
        g.lineCap = 'round'; g.lineWidth = R * 0.32; g.strokeStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(cx, cy, R * 1.6, rad(-135), rad(135)); g.stroke();
        g.strokeStyle = '#5ee27a'; g.beginPath(); g.arc(cx, cy, R * 1.6, rad(-135), rad(-122)); g.stroke();
        g.strokeStyle = '#ff9a3c'; g.lineWidth = R * 0.18; g.beginPath(); g.arc(cx, cy, R * 1.6, rad(-135), rad(angle)); g.stroke();
        pill(g, cx + Math.cos(rad(-135)) * R * 2.3, cy + Math.sin(rad(-135)) * R * 2.3, 'OFF', '#111', '#8ef0a0', Math.max(12, R * 0.34));
        speedGauge(g, env, spd, band[0], band[1], 260, dragging ? 'Turning speed' : 'Grab the knob');
        hint(g, env, 'Drag the knob down to OFF, keep the speed in the green');
      },
    };
  },

  // Hold and circle the pot: keep the stirring speed in the green until the bar fills.
  stir(step, env) {
    const lap = env.diff.bpm / 120, band = [lap * 0.75, lap * 0.75 + 0.9 * env.diff.zoneScale], need = 4 * Math.PI * 2; // four good laps; one lap per two beats is right in the green
    let holding = false, lastAng = null, lastT = performance.now(), spd = 0, good = 0, total = 0, spoonA = 0;
    const { end, forceEnd } = once(env, () => (total ? (good / need) * 0.5 : 0));
    const ang = (x, y) => { const p = panPos(env); return Math.atan2(y - p.y, x - p.x); };
    return {
      forceEnd,
      tick() {
        const t = performance.now(), dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
        const p = env.state.pointer;
        if (holding) {
          const a = ang(p.x, p.y); let d = lastAng == null ? 0 : a - lastAng; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; lastAng = a;
          spd = lerp(spd, Math.abs(d) / Math.max(dt, 0.001) / (2 * Math.PI), 0.12); spoonA = a;
          total += Math.abs(d); if (spd >= band[0] && spd <= band[1]) good += Math.abs(d);
        } else spd = lerp(spd, 0, 0.1);
        env.progress(good / need);
        if (good >= need) { sfx('ding'); end(clamp(good / total + 0.1, 0, 1)); }
      },
      down() { holding = true; lastAng = null; },
      up() { holding = false; },
      under(g) { // swirl in the pot + the spoon
        const p = panPos(env), S = env.S(), r = S * 0.11, t = performance.now() / 1000;
        g.save(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.setLineDash([12, 10]); g.lineDashOffset = -t * 60 * Math.max(0.2, spd);
        g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.stroke(); g.setLineDash([]);
        g.translate(p.x + Math.cos(spoonA) * r * 0.8, p.y + Math.sin(spoonA) * r * 0.8); g.rotate(spoonA + 0.4);
        g.fillStyle = '#c89a62'; rr(g, -S * 0.012, -S * 0.17, S * 0.024, S * 0.17, 4); g.fill(); g.beginPath(); g.ellipse(0, 0, S * 0.03, S * 0.02, 0, 0, 7); g.fill(); g.restore();
      },
      pose() { const p = panPos(env), S = env.S(), r = S * 0.09; return { R: { x: p.x + Math.cos(spoonA) * r, y: p.y + Math.sin(spoonA) * r - S * 0.1, a: -2.2, grip: 1 } }; },
      draw(g) { speedGauge(g, env, spd, band[0], band[1], 3, holding ? 'Stirring speed' : `Hold the mouse and circle the ${step.station === 'stove' ? 'pot' : 'bowl'}`); hint(g, env, `Hold and circle the ${step.station === 'stove' ? 'pot' : 'bowl'}, keep the speed in the green`); },
    };
  },

  type(step, env) {
    const grv = groove(env);
    // five words that go with the dish: the step's own word plus four at random from its pool
    const pool = [...(step.params.pool ?? [])].sort(() => Math.random() - 0.5), words = [step.params.word, ...pool.slice(0, 4)].sort(() => Math.random() - 0.5);
    const total = words.reduce((a, w) => a + w.length, 0);
    let wi = 0, word = words[0], idx = 0, pressed = 0, correct = 0, wobble = 0, done = 0, pressT = [], opts = [];
    const { end, forceEnd } = once(env, () => typeAccuracy(correct, pressed) * ((done + idx) / total) * grv.factor());
    // phones: the next letter plus three decoys as big tap keys, reshuffled after each hit
    const deal = () => { const s = new Set([word[idx]]); while (s.size < 4) s.add(String.fromCharCode(65 + Math.floor(Math.random() * 26))); opts = [...s].sort(() => Math.random() - 0.5); };
    deal();
    const press = (ch) => {
        pressed++;
        if (ch.toUpperCase() === word[idx]) {
          pressT[idx] = performance.now(); grv.tap(); correct++; idx++; env.progress((done + idx) / total); env.hit('click');
          if (idx === word.length) {
            env.hit('chop', true); done += word.length;
            if (++wi === words.length) return end(typeAccuracy(correct, pressed) * grv.factor());
            word = words[wi]; idx = 0; pressT = [];
          }
          deal();
        }
        else { sfx('miss'); wobble = performance.now(); }
    };
    return {
      forceEnd,
      key(e) { if (/^[a-z]$/i.test(e.key)) press(e.key); },
      down(x, y) { if (touchUI()) { const l = padHit(padKeys(env, opts), x, y); if (l) press(l); } },
      pose: () => ({ down: 1 }),
      draw(g) {
        keycaps(g, env, [...word], idx, pressT, wobble, `Word ${wi + 1} of ${words.length}`);
        if (touchUI()) drawPad(g, padKeys(env, opts));
        hint(g, env, touchUI() ? 'Tap each letter on the beat' : 'Type each letter on the beat');
      },
    };
  },

  number(step, env) {
    const grv = groove(env);
    const target = step.params.value; let typed = '', wrong = 0, wobble = 0;
    const pressT = [];
    const { end, forceEnd } = once(env, () => numberPartial(target, typed, wrong) * grv.factor());
    const DIGITS = [...'1234567890'];
    return {
      forceEnd,
      key(e) { if (/^[0-9]$/.test(e.key)) this.press(e.key); },
      down(x, y) { if (touchUI()) { const l = padHit(padKeys(env, DIGITS), x, y); if (l) this.press(l); } },
      press(ch) {
        if (ch === target[typed.length]) {
          pressT[typed.length] = performance.now(); grv.tap(); typed += ch; env.progress(typed.length / target.length); env.hit('click', typed === target);
          const p = panPos(env); for (let i = 0; i < 26; i++) spawn(env.state, 1, (Math.random() - 0.5) * env.S() * 0.14, p.y - CY(env.H()) - env.S() * 0.2 + Math.random() * 20, { vy: 120 + Math.random() * 120, vx: (Math.random() - 0.5) * 40, life: 0.5, size: 2.2, color: '#ffffff', kind: 'salt' });
          if (typed === target) end(numberAccuracy(target, typed, wrong) * grv.factor());
        } else { wrong++; sfx('miss'); wobble = performance.now(); }
      },
      pose() { const p = panPos(env), S = env.S(); return { R: { x: p.x + S * 0.04, y: p.y - S * 0.16, a: -1.9, grip: 0.9 } }; },
      draw(g) {
        keycaps(g, env, [...target], typed.length, pressT, wobble, `${target} ${step.params.unit}`);
        if (touchUI()) drawPad(g, padKeys(env, DIGITS));
        if (wrong) pill(g, env.W() / 2, env.H() * 0.955, `${wrong} wrong key${wrong > 1 ? 's' : ''}`, '#fff', '#c0392bdd');
        hint(g, env, touchUI() ? 'Tap the number, one key per beat' : 'Type the number, one key per beat');
      },
    };
  },

  beat(step, env) {
    const times = nextBeatTimes(step.params.notes, 0.9), judged = times.map(() => null), w = env.diff.beatWindowMs;
    const hardEnd = performance.now() + (times.at(-1) - audioNow() + 1.5) * 1000; // backstop if the audio clock stalls
    let flashJ = null;
    const result = () => beatAccuracy(judged.map((j) => j ?? 'miss'));
    const { end, forceEnd } = once(env, result);
    const advance = () => env.progress(judged.filter((j) => j !== null).length / times.length);
    const press = () => {
      const now = audioNow();
      let best = -1, bestD = Infinity;
      judged.forEach((j, i) => { const d = Math.abs(now - times[i]); if (j === null && d < bestD) { best = i; bestD = d; } });
      if (best < 0 || bestD * 1000 > w.good * 1.8) return; // too far from any note: ignored
      const j = judgeBeat((now - times[best]) * 1000, w);
      judged[best] = j; flashJ = { j, t: performance.now() }; advance();
      if (j === 'miss') sfx('miss'); else { env.hit(j === 'perfect' ? 'hit' : 'click', false); env.state.whisk += 1.4; beatFood(env); }
      check();
    };
    const check = () => { if (judged.every((j) => j !== null)) end(result()); };
    return {
      forceEnd,
      key(e) { if (e.code === 'Space') { e.preventDefault(); press(); } },
      down: press,
      pose() {
        const S = env.S(), bump = Math.max(0, 1 - (performance.now() - env.state.bumpT) / 180);
        if (env.dish === 'pancakes') { const wp = whiskTip(env.state, S); return { R: { x: env.W() / 2 + wp.hx, y: CY(env.H()) + wp.hy, a: -2.0, grip: 1 } }; }
        const p = panPos(env); return { R: { x: p.x + S * 0.2, y: p.y + S * 0.05 + bump * S * 0.04, a: -2.5, grip: 0.8 } };
      },
      draw(g, now) {
        judged.forEach((j, i) => { if (j === null && (now - times[i]) * 1000 > w.good) { judged[i] = 'miss'; flashJ = { j: 'miss', t: performance.now() }; advance(); } });
        check();
        if (performance.now() > hardEnd) end(result());
        const W = env.W(), H = env.H(), y = H * 0.885, hitX = W * 0.26, speed = W * 0.32;
        const lane = g.createLinearGradient(0, y - 40, 0, y + 40); lane.addColorStop(0, 'rgba(20,16,30,.55)'); lane.addColorStop(1, 'rgba(20,16,30,.85)');
        g.fillStyle = lane; rr(g, W * 0.08, y - 40, W * 0.84, 80, 40); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 2; g.stroke();
        const near = Math.min(...times.map((t, i) => (judged[i] === null ? Math.abs(t - now) : 9)));
        const pulse = Math.max(0, 1 - near * 6);
        g.shadowColor = '#ffd166'; g.shadowBlur = 12 + pulse * 20;
        g.strokeStyle = '#ffd166'; g.lineWidth = 5; g.beginPath(); g.arc(hitX, y, 30 + pulse * 5, 0, 7); g.stroke();
        g.shadowBlur = 0;
        times.forEach((t, i) => {
          if (judged[i] !== null) return;
          const x = hitX + (t - now) * speed; if (x > W * 0.9 || x < W * 0.08) return;
          const gr = g.createRadialGradient(x - 7, y - 7, 2, x, y, 24); gr.addColorStop(0, '#fff3d6'); gr.addColorStop(0.35, '#ff9a5a'); gr.addColorStop(1, '#e0452b');
          g.shadowColor = '#ff7a59'; g.shadowBlur = 16; g.fillStyle = gr; g.beginPath(); g.arc(x, y, 22, 0, 7); g.fill(); g.shadowBlur = 0;
        });
        if (flashJ && performance.now() - flashJ.t < 450) {
          const u = (performance.now() - flashJ.t) / 450;
          g.globalAlpha = 1 - u; g.font = `700 ${34 + u * 8}px ${FONT}`; g.textAlign = 'center';
          g.lineWidth = 6; g.strokeStyle = '#000a'; g.strokeText(flashJ.j.toUpperCase(), hitX, y - 62 - u * 18);
          g.fillStyle = { perfect: '#ffd166', good: '#8ef0a0', miss: '#ff8a80' }[flashJ.j]; g.fillText(flashJ.j.toUpperCase(), hitX, y - 62 - u * 18); g.globalAlpha = 1;
        }
        hint(g, env, 'Press SPACE (or click) when a note hits the ring');
      },
    };
  },

  // Press anywhere, drag: a green dotted line follows the cursor. Let go and the knife slams down along it.
  swipe(step, env) {
    const n = step.params.cuts, tol = 18 * env.diff.zoneScale, accs = [], st = env.state, grv = groove(env);
    let start = null, busy = false;
    const line = (k) => {
      const W = env.W(), H = env.H(), L = env.S() * 0.26, cx = W / 2 + (k - (n - 1) / 2) * L * 0.55, cy = CY(H), tilt = 0.25 * (k % 2 ? -1 : 1);
      return { ax: cx - Math.sin(tilt) * L / 2, ay: cy - Math.cos(tilt) * L / 2, bx: cx + Math.sin(tilt) * L / 2, by: cy + Math.cos(tilt) * L / 2 };
    };
    const { end, forceEnd } = once(env, () => (accs.reduce((a, b) => a + b, 0) / n) * grv.factor());
    const item = { butter: 'butter', onion: 'green onions', egg: 'the egg' }[step.params.item] ?? 'it';
    return {
      forceEnd,
      down(x, y) { if (!busy) start = [x, y]; },
      up(x, y) {
        if (!start) return;
        const [ax, ay] = start; start = null;
        if (Math.hypot(x - ax, y - ay) < 12) return; // a click isn't a cut
        const k = accs.length, guide = line(k), pts = Array.from({ length: 24 }, (_, i) => [lerp(ax, x, i / 23), lerp(ay, y, i / 23)]);
        const { coverage, avgDev } = strokeFit(pts, guide);
        busy = true; st.slam = { ax, ay, bx: x, by: y, t0: performance.now() };
        // the blade hits the board 150 ms later: that's the impact frame, the mark and the cut
        setTimeout(() => {
          busy = false;
          st.marks.push({ ax: ax - env.W() / 2, ay: ay - CY(env.H()), bx: x - env.W() / 2, by: y - CY(env.H()) });
          st.fx.push({ kind: 'slash', ax, ay, bx: x, by: y, t0: performance.now() });
          const col = { butter: '#ffe58a', onion: '#6cc24a', egg: '#fff6e8' }[step.params.item] ?? '#fff';
          for (let i = 0; i < 18; i++) spawn(st, 0, (ax + x) / 2 - env.W() / 2 + (Math.random() - 0.5) * 30, (ay + y) / 2 - CY(env.H()) + (Math.random() - 0.5) * 60, { vx: (Math.random() - 0.5) * 260, vy: -80 - Math.random() * 160, g: 600, life: 0.6, size: 3 + Math.random() * 3, color: col, kind: 'bit' });
          env.hit('chop', true);
          if (coverage < 0.3) { sfx('miss'); return; } // missed the food entirely: try again
          grv.tap(); accs.push(swipeAccuracy(avgDev, coverage >= 0.75, tol));
          st.cutT[`${step.id}${k}`] = performance.now(); st.chopLabel = { text: `Chopped ${item}!`, t0: performance.now() };
          env.progress(accs.length / n);
          if (accs.length === n) end(averageCuts(accs) * grv.factor());
        }, 150);
      },
      pose() { return { knife: true }; },
      under(g) {
        const t = performance.now();
        for (let k = accs.length; k < n; k++) {
          const { ax, ay, bx, by } = line(k), cur = k === accs.length;
          g.save(); g.lineCap = 'round';
          if (cur) { g.shadowColor = '#fff'; g.shadowBlur = 12; }
          g.setLineDash([14, 10]); g.lineDashOffset = cur ? -t / 30 : 0; g.lineWidth = cur ? 4 : 3;
          g.strokeStyle = cur ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.3)';
          g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); g.restore();
        }
      },
      draw(g) {
        const p = st.pointer;
        if (start) { // your cut, live: green dotted line from where you pressed to the cursor
          g.save(); g.lineCap = 'round'; g.setLineDash([10, 8]); g.lineDashOffset = -performance.now() / 25;
          g.strokeStyle = '#0b3d1a'; g.lineWidth = 7; g.beginPath(); g.moveTo(...start); g.lineTo(p.x, p.y); g.stroke();
          g.strokeStyle = '#4ef08a'; g.lineWidth = 4; g.stroke(); g.setLineDash([]);
          for (const [x, y] of [start, [p.x, p.y]]) { g.fillStyle = '#4ef08a'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.strokeStyle = '#0b3d1a'; g.lineWidth = 2; g.stroke(); }
          g.restore();
        } else { // crosshair: exactly where a cut would start
          g.save(); g.strokeStyle = 'rgba(78,240,138,.95)'; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, 9, 0, 7); g.moveTo(p.x - 15, p.y); g.lineTo(p.x - 5, p.y); g.moveTo(p.x + 5, p.y); g.lineTo(p.x + 15, p.y); g.moveTo(p.x, p.y - 15); g.lineTo(p.x, p.y - 5); g.moveTo(p.x, p.y + 5); g.lineTo(p.x, p.y + 15); g.stroke(); g.restore();
        }
        const cl = st.chopLabel; if (cl && performance.now() - cl.t0 < 800) { const u = (performance.now() - cl.t0) / 800; g.globalAlpha = 1 - u; pill(g, env.W() / 2, CY(env.H()) - env.S() * 0.22 - u * 30, cl.text, '#111', '#4ef08a', 22); g.globalAlpha = 1; }
        hint(g, env, n > 1 ? `Drag across each line, let go so the knife lands on the beat (${accs.length}/${n})` : 'Drag across the line, let go so the knife lands on the beat');
      },
    };
  },

  pour(step, env) {
    const center = 0.62 + Math.random() * 0.2, hw = 0.07 * env.diff.zoneScale, rate = 0.42 / env.diff.zoneScale;
    const color = step.params.color ?? (step.params.liquid === 'syrup' ? '#b45a12' : step.id === 'batter' ? '#f3dca0' : '#d9a066');
    let fill = 0, holding = false, started = false, last = 0, tilt = 0;
    const { end, forceEnd } = once(env, () => (started ? zoneAccuracy(fill, center, hw) * 0.5 : 0));
    const start = () => { if (!holding) { holding = started = true; last = performance.now(); sfx('sizzle'); } };
    const stop = () => { if (holding) { holding = false; sfx('click'); end(zoneAccuracy(fill, center, hw)); } };
    const jug = () => { const S = env.S(); return { x: env.W() / 2 + S * 0.2, y: CY(env.H()) - S * 0.3 }; };
    return {
      forceEnd,
      down: start, up: stop,
      key(e) { if (e.code === 'Space') { e.preventDefault(); start(); } },
      keyUp(e) { if (e.code === 'Space') stop(); },
      pose() { const j = jug(), S = env.S(); return { R: { x: j.x + S * 0.1, y: j.y + S * 0.02, a: -2.6, grip: 1 } }; },
      under(g) {
        if (holding) { const t = performance.now(); fill += ((t - last) / 1000) * rate; last = t; env.progress(fill); if (fill >= 1) { fill = 1; holding = false; sfx('miss'); end(0); } }
        tilt = lerp(tilt, holding ? 1 : 0.15, 0.15);
        const S = env.S(), j = jug(), tx = env.W() / 2 + S * 0.02, ty = CY(env.H()) - S * 0.02;
        const lipX = j.x - S * 0.07 * Math.cos(tilt * 0.9), lipY = j.y - S * 0.03 + tilt * S * 0.03;
        if (tilt > 0.6) { // the stream
          const wob = Math.sin(performance.now() / 60) * 3;
          g.strokeStyle = color; g.lineCap = 'round'; g.lineWidth = step.params.liquid === 'syrup' ? 7 : 11;
          g.beginPath(); g.moveTo(lipX, lipY); g.quadraticCurveTo(lipX - S * 0.04 + wob, lipY + S * 0.06, tx, ty); g.stroke();
          g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(lipX + 2, lipY); g.quadraticCurveTo(lipX - S * 0.04 + wob + 2, lipY + S * 0.06, tx + 2, ty); g.stroke();
          if (Math.random() < 0.5) spawn(env.state, Math.round(env.state.camX), tx - env.W() / 2 + (Math.random() - 0.5) * 20, ty - CY(env.H()), { vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 60, g: 500, life: 0.35, size: 2.5, color, kind: 'bit' });
        }
        drawVessel(g, j.x, j.y, S, tilt, step, color);
      },
      draw(g) {
        const W = env.W(), H = env.H(), x = W * 0.86, top = H * 0.24, h = H * 0.5;
        g.fillStyle = 'rgba(15,12,20,.6)'; rr(g, x - 30, top - 10, 60, h + 20, 18); g.fill();
        const glass = g.createLinearGradient(x - 22, 0, x + 22, 0); glass.addColorStop(0, 'rgba(255,255,255,.25)'); glass.addColorStop(0.5, 'rgba(255,255,255,.05)'); glass.addColorStop(1, 'rgba(255,255,255,.2)');
        g.fillStyle = glass; rr(g, x - 22, top, 44, h, 14); g.fill();
        g.save(); rr(g, x - 22, top, 44, h, 14); g.clip();
        const liq = g.createLinearGradient(0, top + h * (1 - fill), 0, top + h); liq.addColorStop(0, color); liq.addColorStop(1, shade(color, -0.25));
        g.fillStyle = liq; g.fillRect(x - 22, top + h * (1 - fill), 44, h * fill);
        g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x - 22, top + h * (1 - fill), 44, 3);
        g.restore();
        g.shadowColor = '#5ee27a'; g.shadowBlur = 10; g.strokeStyle = '#5ee27a'; g.lineWidth = 3;
        g.strokeRect(x - 26, top + h * (1 - center - hw), 52, h * hw * 2); g.shadowBlur = 0;
        g.fillStyle = 'rgba(94,226,122,.18)'; g.fillRect(x - 26, top + h * (1 - center - hw), 52, h * hw * 2);
        hint(g, env, 'Hold (mouse or SPACE) to pour, release in the green band');
      },
    };
  },

  flip(step, env) {
    const center = (Math.random() - 0.5) * 10, hw = 9 * env.diff.zoneScale; // the marker crosses the middle on every other beat, so flip on the beat
    let angle = 0;
    const { end, forceEnd } = once(env, () => 0);
    const go = () => { env.state.flipT = performance.now(); env.hit('sizzle', true); end(zoneAccuracy(angle, center, hw)); };
    return {
      forceEnd,
      down: go,
      key(e) { if (e.code === 'Space') { e.preventDefault(); go(); } },
      pose() { const p = panPos(env), S = env.S(); return { spatula: true, R: { x: p.x + S * 0.33, y: p.y + S * 0.12, a: -2.9, grip: 1 } }; },
      draw(g) {
        angle = Math.sin(beatPos() * Math.PI / 2) * 60;
        const W = env.W(), H = env.H(), bw = Math.min(W * 0.6, 560), bx = W / 2 - bw / 2, by = H * 0.19, x = (v) => bx + ((v + 62) / 124) * bw;
        g.fillStyle = 'rgba(15,12,20,.7)'; rr(g, bx - 10, by - 18, bw + 20, 36, 18); g.fill();
        g.shadowColor = '#5ee27a'; g.shadowBlur = 12; g.fillStyle = '#5ee27a'; rr(g, x(center - hw), by - 12, x(center + hw) - x(center - hw), 24, 10); g.fill(); g.shadowBlur = 0;
        const mx = x(angle);
        g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 10; rr(g, mx - 5, by - 24, 10, 48, 5); g.fill(); g.shadowBlur = 0;
        hint(g, env, 'Flip on the beat: click (or SPACE) when the marker is in the green');
      },
    };
  },
};

// Track how on-beat each press is; ON BEAT! pops up for a good one.
function groove(env) {
  const qs = [];
  return { tap() { const q = onGrid(); qs.push(q); if (q >= 0.6) env.state.beatFlash = performance.now(); return q; }, factor: () => grooveFactor(qs) };
}
// The screen edge breathes with the music: a glow on every beat, brighter on the first beat of the bar.
function drawPulse(g, W, H, st, flashing) {
  const b = beatPos(), k = (1 - (b - Math.floor(b))) ** 4, down = Math.floor(b) % 4 === 0;
  const a = k * (down ? 0.32 : 0.16) * (flashing ? 1 : 0.5);
  if (a > 0.01) { const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.72); gr.addColorStop(0, 'rgba(255,190,90,0)'); gr.addColorStop(1, `rgba(255,190,90,${a})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  // four beat lights under the round timer
  for (let i = 0; i < 4; i++) { const on = Math.floor(b) % 4 === i; g.fillStyle = on ? `rgba(255,209,102,${0.5 + 0.5 * k})` : 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(34 + i * 22, 84, on ? 6 + 3 * k : 5, 0, 7); g.fill(); }
  if (st.beatFlash && performance.now() - st.beatFlash < 380) { const u = (performance.now() - st.beatFlash) / 380; g.globalAlpha = 1 - u; pill(g, 67, 116 - u * 10, 'ON BEAT!', '#1b1b1b', '#ffd166', 15); g.globalAlpha = 1; }
}

function beatFood(env) {
  const S = env.S(), st = env.state, dish = env.dish;
  if (dish === 'pancakes') { for (let i = 0; i < 6; i++) spawn(st, 2, -S * 0.12 + (Math.random() - 0.5) * S * 0.1, (Math.random() - 0.5) * S * 0.08, { vx: (Math.random() - 0.5) * 160, vy: -120 - Math.random() * 80, g: 600, life: 0.4, size: 3, color: '#f3dca0', kind: 'bit' }); return; }
  const p = panPos(env), oy = p.y - CY(env.H());
  for (let i = 0; i < 14; i++) spawn(st, 1, (Math.random() - 0.5) * S * 0.26, oy + (Math.random() - 0.5) * S * 0.16, { vx: (Math.random() - 0.5) * 220, vy: -160 - Math.random() * 200, g: 700, life: 0.45, size: 2, color: dish === 'steak' ? '#ffd27a' : '#e8f6ff', kind: 'spark' });
}

// ---------------------------------------------------------------- shared drawing helpers
function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function shade(hex, amt) { const n = parseInt(hex.slice(1, 7), 16); const f = (c) => clamp(Math.round(c + (amt < 0 ? c * amt : (255 - c) * amt)), 0, 255); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
function pill(g, x, y, text, color, bg, size = 16) {
  g.font = `600 ${size}px ${FONT}`;
  const w = g.measureText(text).width + 18, h = size + 10;
  g.fillStyle = bg; rr(g, x - w / 2, y - h / 2, w, h, h / 2); g.fill();
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 1);
}
function hint(g, env, text) { pill(g, env.W() / 2, Math.max(140, env.H() * 0.2) + (/marker|speed/.test(text) ? 52 : 0), text, '#fff', 'rgba(15,12,20,.72)', 17); }
function spawn(st, station, x, y, o) { st.parts.push({ st: station, x, y, vx: o.vx ?? 0, vy: o.vy ?? 0, g: o.g ?? 0, life: o.life, max: o.life, size: o.size, color: o.color, kind: o.kind }); }

// Phones have no keyboard: the typing steps show big tap keys, stacked just above the keycaps.
const touchUI = () => matchMedia('(pointer: coarse)').matches;
function padKeys(env, labels) { // fixed spot for every word length, so the keys never jump
  const W = env.W(), H = env.H(), per = Math.min(5, labels.length), rows = Math.ceil(labels.length / per), gap = 10;
  const s = Math.min(72, (W * 0.92 - (per - 1) * gap) / per), cap = Math.min(92, W * 0.22);
  const bottom = H * 0.83 - cap * 2 - 14, y0 = bottom - rows * s - (rows - 1) * gap;
  return labels.map((l, i) => {
    const r = Math.floor(i / per), n = Math.min(per, labels.length - r * per), x0 = W / 2 - (n * s + (n - 1) * gap) / 2;
    return { l, x: x0 + (i % per) * (s + gap), y: y0 + r * (s + gap), s };
  });
}
function padHit(keys, x, y) { return keys.find((k) => x >= k.x - 4 && x <= k.x + k.s + 4 && y >= k.y - 4 && y <= k.y + k.s + 4)?.l; }
function drawPad(g, keys) {
  for (const k of keys) {
    g.fillStyle = 'rgba(20,18,26,.82)'; rr(g, k.x, k.y, k.s, k.s, k.s * 0.22); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#fff'; g.font = `700 ${Math.round(k.s * 0.5)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k.l, k.x + k.s / 2, k.y + k.s / 2 + 1);
  }
}

// Black-lettered keycaps that press down as you type.
function keycaps(g, env, keys, idx, pressT, wobble, card) {
  const W = env.W(), H = env.H(), n = keys.length, size = Math.min(92, (W * 0.8) / n - 10), gap = size * 0.16, depth = size * 0.14;
  const total = n * size + (n - 1) * gap, x0 = W / 2 - total / 2, y = H * 0.83;
  g.fillStyle = 'rgba(20,18,26,.78)'; rr(g, x0 - 22, y - size * 0.65 - 10, total + 44, size * 1.35 + 30, 22); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 2; g.stroke();
  if (card) {
    g.save(); g.translate(W / 2, y - size * 1.45); g.rotate(-0.02);
    g.font = `700 ${Math.round(size * 0.42)}px ${FONT}`; const cw = g.measureText(card).width + 50;
    g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 12; g.shadowOffsetY = 4;
    g.fillStyle = '#fffaf0'; rr(g, -cw / 2, -size * 0.42, cw, size * 0.84, 8); g.fill(); g.shadowColor = 'transparent';
    g.strokeStyle = '#e26d5a'; g.lineWidth = 2; g.beginPath(); g.moveTo(-cw / 2 + 10, -size * 0.25); g.lineTo(cw / 2 - 10, -size * 0.25); g.stroke();
    g.fillStyle = '#141414'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(card, 0, size * 0.06); g.restore();
  }
  const now = performance.now(), shake = now - wobble < 220 ? Math.sin(now / 14) * 6 : 0;
  keys.forEach((ch, i) => {
    const x = x0 + i * (size + gap) + (i === idx ? shake : 0), pt = pressT[i] ?? -1e9;
    const pressed = i < idx, anim = clamp((now - pt) / 140, 0, 1), down = pressed ? (anim < 0.5 ? anim * 2 : 1 - (anim - 0.5) * 0.6) : 0;
    const yy = y - size / 2 + down * depth, cur = i === idx;
    // side / skirt
    g.fillStyle = pressed ? '#8fc79a' : cur ? '#c9b37a' : '#a9aeb7';
    rr(g, x, y - size / 2 + depth * 0.2, size, size + depth * 0.8, size * 0.18); g.fill();
    // top face
    const top = g.createLinearGradient(0, yy, 0, yy + size * 0.86);
    if (pressed) { top.addColorStop(0, '#e9fbe9'); top.addColorStop(1, '#bfe9c6'); }
    else if (cur) { top.addColorStop(0, '#fffdf3'); top.addColorStop(1, '#f3e4b6'); }
    else { top.addColorStop(0, '#ffffff'); top.addColorStop(1, '#dfe2e8'); }
    g.fillStyle = top; rr(g, x + size * 0.07, yy + size * 0.03, size * 0.86, size * 0.82, size * 0.14); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.5; g.stroke();
    if (cur) { g.save(); g.shadowColor = '#ffd166'; g.shadowBlur = 16; g.strokeStyle = '#ffcf4a'; g.lineWidth = 3; rr(g, x - 3, y - size / 2 - 3, size + 6, size + depth + 6, size * 0.2); g.stroke(); g.restore(); }
    g.fillStyle = now - wobble < 220 && cur ? '#b3261e' : '#111';
    g.font = `700 ${Math.round(size * 0.5)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(ch, x + size / 2, yy + size * 0.45);
  });
}

function drawBanner(g, W, H, b) {
  const u = Math.min(1, (performance.now() - b.t0) / 220), s = u < 1 ? 0.6 + 0.55 * Math.sin(u * Math.PI * 0.75) : 1;
  const out = Math.max(0, (performance.now() - b.t0 - (b.ms - 150)) / 150);
  g.save(); g.globalAlpha = 1 - out; g.translate(W / 2, H * 0.42); g.scale(s, s); g.rotate(-0.03);
  g.font = `700 ${Math.min(W, H) * 0.13}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = 'rgba(20,12,24,.85)'; g.strokeText(b.text, 0, 0);
  g.fillStyle = b.color; g.fillText(b.text, 0, 0);
  g.globalAlpha = (1 - out) * 0.35; g.fillStyle = '#fff'; g.fillText(b.text, 0, -4);
  g.restore();
}

function drawFx(g, st) {
  const now = performance.now();
  st.fx = st.fx.filter((f) => now - f.t0 < 260);
  for (const f of st.fx) {
    const u = (now - f.t0) / 260;
    g.save(); g.globalAlpha = 1 - u; g.shadowColor = '#bfe6ff'; g.shadowBlur = 20; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = 7 * (1 - u) + 1;
    const ex = (f.bx - f.ax) * 0.25, ey = (f.by - f.ay) * 0.25;
    g.beginPath(); g.moveTo(f.ax - ex, f.ay - ey); g.lineTo(f.bx + ex, f.by + ey); g.stroke(); g.restore();
  }
}

// ---------------------------------------------------------------- textures (built once)
const TEX = {};
function texCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function getTex(g, scene) {
  if (TEX.scene !== scene) {
    TEX.scene = scene; const [tc, gc] = TILE[scene] ?? TILE.blossom;
    TEX.tile = g.createPattern(texCanvas(128, 64, (c, w, h) => {
      c.fillStyle = gc; c.fillRect(0, 0, w, h);
      const tile = (x, y) => { const gr = c.createLinearGradient(0, y, 0, y + 30); gr.addColorStop(0, shade(tc, 0.25)); gr.addColorStop(0.5, tc); gr.addColorStop(1, shade(tc, -0.06)); c.fillStyle = gr; rr(c, x + 1.5, y + 1.5, 61, 29, 5); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; rr(c, x + 5, y + 4, 52, 5, 3); c.fill(); };
      tile(0, 0); tile(64, 0); tile(-32, 32); tile(32, 32); tile(96, 32);
    }), 'repeat');
  }
  if (!TEX.marble) {
    seed = 7;
    TEX.marble = g.createPattern(texCanvas(512, 512, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#f1efeb'); gr.addColorStop(1, '#e3e0da'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(120,115,110,${rnd() * 0.05})`; c.fillRect(rnd() * w, rnd() * h, 3, 3); }
      for (let v = 0; v < 9; v++) {
        const y0 = rnd() * h, amp = 20 + rnd() * 60, wid = 0.6 + rnd() * 2.2, col = `rgba(${110 + rnd() * 40},${110 + rnd() * 40},${120 + rnd() * 30},${0.25 + rnd() * 0.35})`;
        for (const oy of [-h, 0, h]) for (const ox of [-w, 0, w]) {
          c.strokeStyle = col; c.lineWidth = wid; c.beginPath(); c.moveTo(ox, y0 + oy);
          for (let x = 0; x <= w; x += 32) c.lineTo(ox + x, oy + y0 + Math.sin((x / w) * Math.PI * 2 + v) * amp + Math.sin((x / w) * Math.PI * 10 + v * 3) * 6); // periodic in w: no seams
          c.stroke();
        }
      }
    }), 'repeat');
    TEX.wood = g.createPattern(texCanvas(512, 256, (c, w, h) => {
      c.fillStyle = '#c9925a'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        const y = rnd() * h, col = rnd() < 0.5 ? `rgba(120,70,30,${0.08 + rnd() * 0.15})` : `rgba(255,220,170,${0.06 + rnd() * 0.1})`;
        c.strokeStyle = col; c.lineWidth = 1 + rnd() * 3;
        for (const oy of [-h, 0, h]) { c.beginPath(); c.moveTo(0, y + oy); for (let x = 0; x <= w; x += 16) c.lineTo(x, y + oy + Math.sin((x / w) * Math.PI * 8 + i) * 4); c.stroke(); }
      }
      for (let k = 0; k < 3; k++) { const x = 60 + rnd() * (w - 120), y = 30 + rnd() * (h - 60); for (let r = 3; r < 16; r += 3) { c.strokeStyle = 'rgba(100,55,20,.25)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(x, y, r * 2.2, r, 0, 0, 7); c.stroke(); } }
    }), 'repeat');
    TEX.steel = texCanvas(256, 256, (c, w, h) => { c.fillStyle = '#b9bfc6'; c.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '60,60,70'},${rnd() * 0.12})`; c.fillRect(0, rnd() * h, w, 1); } });
    TEX.steelP = g.createPattern(TEX.steel, 'repeat');
  }
  return TEX;
}

// ---------------------------------------------------------------- the kitchen
function drawKitchen(g, W, H, S, st, dt) {
  const T = getTex(g, st.scene), wallH = H * 0.36;
  // backsplash tiles (slight parallax against the counter)
  g.save(); g.translate(-st.camX * W * 0.6, 0); g.fillStyle = T.tile; g.fillRect(st.camX * W * 0.6, 0, W, wallH); g.restore();
  const shadowTop = g.createLinearGradient(0, 0, 0, wallH); shadowTop.addColorStop(0, 'rgba(0,0,0,.25)'); shadowTop.addColorStop(0.7, 'rgba(0,0,0,0)'); shadowTop.addColorStop(1, 'rgba(0,0,0,.18)');
  g.fillStyle = shadowTop; g.fillRect(0, 0, W, wallH);
  // per-station wall decor
  for (let i = 0; i < 3; i++) { const cx = (i - st.camX) * W + W / 2; if (cx < -W || cx > 2 * W) continue; g.save(); g.translate(cx, 0); wallDecor(g, i, S, wallH, st); g.restore(); }
  // marble counter
  g.save(); g.translate(-st.camX * W, 0); g.fillStyle = T.marble; g.fillRect(st.camX * W, wallH, W, H - wallH); g.restore();
  const light = g.createRadialGradient(W / 2, wallH, S * 0.1, W / 2, H * 0.7, H * 0.9); light.addColorStop(0, 'rgba(255,240,215,.18)'); light.addColorStop(1, 'rgba(40,30,30,.35)');
  g.fillStyle = light; g.fillRect(0, wallH, W, H - wallH);
  g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, wallH, W, 6);
  const trim = g.createLinearGradient(0, wallH - 8, 0, wallH + 2); trim.addColorStop(0, '#e9edf1'); trim.addColorStop(1, '#8e959c'); g.fillStyle = trim; g.fillRect(0, wallH - 8, W, 10);
  // stations
  updateParts(st, dt, S);
  for (let i = 0; i < 3; i++) {
    const cx = (i - st.camX) * W + W / 2, cy = CY(H);
    if (cx < -W * 0.8 || cx > W * 1.8) continue;
    g.save(); g.translate(cx, cy);
    if (i === 0) { drawBoard(g, S, st); drawMarks(g, st); }
    if (i === 1) drawStove(g, S, st, dt);
    if (i === 2) drawPrep(g, S, st);
    drawParts(g, st, i);
    g.restore();
  }
  // soft vignette
  const v = g.createRadialGradient(W / 2, H * 0.55, S * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.8); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.45)');
  g.fillStyle = v; g.fillRect(0, 0, W, H);
}

function wallDecor(g, i, S, wallH, st) {
  if (i === 0) { // magnetic knife strip
    g.fillStyle = '#2b2b2e'; rr(g, -S * 0.3, wallH * 0.3, S * 0.6, S * 0.035, 6); g.fill();
    for (let k = 0; k < 5; k++) {
      const x = -S * 0.24 + k * S * 0.12, len = S * (0.13 + (k % 2) * 0.04);
      g.fillStyle = '#1e1a18'; rr(g, x - S * 0.012, wallH * 0.3 - S * 0.07, S * 0.024, S * 0.08, 4); g.fill();
      const bl = g.createLinearGradient(x - 10, 0, x + 10, 0); bl.addColorStop(0, '#e6ebef'); bl.addColorStop(1, '#9aa3ab');
      g.fillStyle = bl; g.beginPath(); g.moveTo(x - S * 0.014, wallH * 0.3 + S * 0.01); g.lineTo(x + S * 0.014, wallH * 0.3 + S * 0.01); g.lineTo(x + S * 0.01, wallH * 0.3 + len); g.lineTo(x - S * 0.014, wallH * 0.3 + len * 0.8); g.fill();
    }
  } else if (i === 1) { // range hood with lights
    g.fillStyle = st && TEX.steelP ? TEX.steelP : '#b9bfc6';
    g.beginPath(); g.moveTo(-S * 0.5, 0); g.lineTo(S * 0.5, 0); g.lineTo(S * 0.46, wallH * 0.42); g.lineTo(-S * 0.46, wallH * 0.42); g.fill();
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-S * 0.46, wallH * 0.42 - 6, S * 0.92, 6);
    for (const x of [-0.25, 0.25]) { const l = g.createRadialGradient(x * S, wallH * 0.44, 2, x * S, wallH * 0.44, S * 0.2); l.addColorStop(0, 'rgba(255,244,214,.9)'); l.addColorStop(1, 'rgba(255,244,214,0)'); g.fillStyle = l; g.fillRect(x * S - S * 0.2, wallH * 0.38, S * 0.4, S * 0.25); }
  } else { // spice shelf
    g.fillStyle = '#7a4f2c'; rr(g, -S * 0.34, wallH * 0.62, S * 0.68, S * 0.03, 4); g.fill();
    const cols = ['#d9534f', '#f0ad4e', '#5fae42', '#8e5a2b', '#e8c547', '#b03a2e'];
    cols.forEach((c, k) => {
      const x = -S * 0.29 + k * S * 0.11, h = S * (0.08 + (k % 3) * 0.015), y = wallH * 0.62 - h;
      g.fillStyle = 'rgba(255,255,255,.35)'; rr(g, x - S * 0.035, y, S * 0.07, h, 6); g.fill();
      g.fillStyle = c; rr(g, x - S * 0.03, y + h * 0.35, S * 0.06, h * 0.62, 4); g.fill();
      g.fillStyle = '#333'; rr(g, x - S * 0.036, y - S * 0.015, S * 0.072, S * 0.02, 3); g.fill();
      g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x - S * 0.026, y + 4, 4, h - 8);
    });
  }
}

// --- particles live in station-local coordinates
function updateParts(st, dt, S) {
  for (const p of st.parts) { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.kind === 'steam') { p.vx += Math.sin(p.y / 18) * 6 * dt; p.size += dt * S * 0.03; } }
  st.parts = st.parts.filter((p) => p.life > 0);
}
function drawParts(g, st, i) {
  for (const p of st.parts) {
    if (p.st !== i) continue;
    const a = clamp(p.life / p.max, 0, 1);
    if (p.kind === 'steam' || p.kind === 'smoke') { const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size); gr.addColorStop(0, p.kind === 'smoke' ? `rgba(90,85,85,${a * 0.22})` : `rgba(255,255,255,${a * 0.28})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.size, 0, 7); g.fill(); }
    else if (p.kind === 'spark') { g.fillStyle = p.color; g.globalAlpha = a; g.fillRect(p.x, p.y, p.size, p.size * 2.5); g.globalAlpha = 1; }
    else { g.globalAlpha = a; g.fillStyle = p.color; g.beginPath(); g.arc(p.x, p.y, p.size, 0, 7); g.fill(); g.globalAlpha = 1; }
  }
}
const emit = (st, i, x, y, kind, size, rate, dt) => { if (Math.random() < rate * dt) spawn(st, i, x, y, { vx: (Math.random() - 0.5) * 20, vy: kind === 'spark' ? -120 - Math.random() * 120 : -40 - Math.random() * 30, g: kind === 'spark' ? 500 : 0, life: kind === 'spark' ? 0.35 : 1.6, size, color: '#ffd27a', kind }); };

const shadowed = (g, blur, oy, fn) => { if (LOW) return fn(); g.save(); g.shadowColor = 'rgba(0,0,0,.38)'; g.shadowBlur = blur; g.shadowOffsetY = oy; fn(); g.restore(); };
function organic(g, rx, ry, sd, amp = 0.07) {
  g.beginPath();
  for (let k = 0; k <= 60; k++) { const a = (k / 60) * Math.PI * 2, r = 1 + amp * (Math.sin(a * 3 + sd) * 0.6 + Math.sin(a * 5 + sd * 2.3) * 0.4); const x = Math.cos(a) * rx * r, y = Math.sin(a) * ry * r; k ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.closePath();
}

// ---------------------------------------------------------------- food
function steak(g, S, { sear = 0, top = 'raw', salt = 0, rot = 0.15, scale = 1 }) {
  const rx = S * 0.13 * scale, ry = S * 0.09 * scale;
  g.save(); g.rotate(rot);
  shadowed(g, 16, 6, () => { organic(g, rx, ry, 1.3); g.fillStyle = '#5a1a14'; g.fill(); });
  organic(g, rx, ry, 1.3); g.save(); g.clip();
  if (top === 'raw') {
    const gr = g.createRadialGradient(-rx * 0.2, -ry * 0.2, 2, 0, 0, rx); gr.addColorStop(0, '#d8434a'); gr.addColorStop(0.7, '#b52a33'); gr.addColorStop(1, '#8e1b22');
    g.fillStyle = gr; g.fillRect(-rx * 1.2, -ry * 1.2, rx * 2.4, ry * 2.4);
    seed = 31; g.lineCap = 'round';
    for (let k = 0; k < 16; k++) { g.strokeStyle = `rgba(255,228,226,${0.35 + rnd() * 0.3})`; g.lineWidth = 1 + rnd() * 2.5; g.beginPath(); const x = (rnd() - 0.5) * rx * 1.8, y = (rnd() - 0.5) * ry * 1.8; g.moveTo(x, y); g.bezierCurveTo(x + rx * 0.2, y + (rnd() - 0.5) * ry * 0.6, x + rx * 0.3, y + (rnd() - 0.5) * ry * 0.6, x + rx * 0.45, y + (rnd() - 0.5) * ry * 0.4); g.stroke(); }
    g.strokeStyle = '#f2e2cc'; g.lineWidth = ry * 0.32; g.beginPath(); g.ellipse(0, 0, rx * 1.02, ry * 1.02, 0, -0.9, 0.9); g.stroke();
    if (sear > 0) { g.strokeStyle = `rgba(110,52,22,${0.85 * sear})`; g.lineWidth = ry * 0.5 * sear; organic(g, rx, ry, 1.3); g.stroke(); }
  } else {
    const gr = g.createRadialGradient(-rx * 0.25, -ry * 0.3, 2, 0, 0, rx); gr.addColorStop(0, '#9a5528'); gr.addColorStop(0.6, '#6e3618'); gr.addColorStop(1, '#3e1a0b');
    g.fillStyle = gr; g.fillRect(-rx * 1.2, -ry * 1.2, rx * 2.4, ry * 2.4);
    g.strokeStyle = '#c8873e'; g.lineWidth = ry * 0.3; g.beginPath(); g.ellipse(0, 0, rx * 1.02, ry * 1.02, 0, -0.9, 0.9); g.stroke();
    g.strokeStyle = 'rgba(30,12,4,.75)'; g.lineWidth = ry * 0.13; g.lineCap = 'round';
    for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(k * rx * 0.3 - rx * 0.4, -ry * 1.1); g.lineTo(k * rx * 0.3 + rx * 0.4, ry * 1.1); g.stroke(); }
    seed = 11; for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(20,10,5,.6)'; g.fillRect((rnd() - 0.5) * rx * 1.8, (rnd() - 0.5) * ry * 1.8, 2, 2); }
    const sh = g.createRadialGradient(-rx * 0.35, -ry * 0.4, 1, -rx * 0.35, -ry * 0.4, rx * 0.6); sh.addColorStop(0, 'rgba(255,230,180,.35)'); sh.addColorStop(1, 'rgba(255,230,180,0)');
    g.fillStyle = sh; g.fillRect(-rx, -ry, rx * 2, ry * 2);
  }
  g.restore();
  if (salt > 0) { seed = 5; for (let k = 0; k < Math.round(salt * 46); k++) { const x = (rnd() - 0.5) * rx * 1.6, y = (rnd() - 0.5) * ry * 1.5; g.fillStyle = 'rgba(255,255,255,.95)'; g.save(); g.translate(x, y); g.rotate(rnd() * 3); g.fillRect(-1.8, -1.8, 3.6, 3.6); g.restore(); } }
  g.restore();
}

function butterBlock(g, S, cutU, x = 0, y = 0) {
  const w = S * 0.2, d = S * 0.1, h = S * 0.03;
  const face = (x0, x1, pale) => {
    const top = g.createLinearGradient(0, y - d / 2, 0, y + d / 2); top.addColorStop(0, pale ? '#fff6c8' : '#fff1a8'); top.addColorStop(1, '#ffe27a');
    g.fillStyle = '#efc950'; rr(g, x + x0, y - d / 2 + h * 0.6, x1 - x0, d + h * 0.4, 6); g.fill();
    g.fillStyle = top; rr(g, x + x0, y - d / 2, x1 - x0, d, 6); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; rr(g, x + x0 + 4, y - d / 2 + 3, (x1 - x0) * 0.5, 4, 2); g.fill();
  };
  shadowed(g, 12, 5, () => { g.fillStyle = '#e8c24a'; rr(g, x - w / 2, y - d / 2, w, d + h, 6); g.fill(); });
  if (cutU < 0) { face(-w / 2, w / 2); return; }
  const gap = ease(clamp(cutU, 0, 1)) * S * 0.05;
  face(-w / 2, w * 0.08);
  g.save(); g.translate(gap, gap * 0.25); g.rotate(gap * 0.004); face(w * 0.1, w / 2, true); g.restore();
}

function onions(g, S, st) {
  const n = 3, L = S * 0.26 * 0.55, cuts = [0, 1, 2].map((k) => st.cutT[`onions${k}`]), done = st.done.has('onions');
  if (done) { // a pile of rings off to the side
    g.save(); g.translate(st.active === 'egg' || st.done.has('egg') ? -S * 0.24 : 0, S * 0.02); seed = 13;
    for (let k = 0; k < 34; k++) ring(g, (rnd() - 0.5) * S * 0.12, (rnd() - 0.5) * S * 0.08, S * (0.011 + rnd() * 0.006), rnd() < 0.3);
    g.restore(); return;
  }
  for (let r = 0; r < 3; r++) {
    const y = (r - 1) * S * 0.045;
    // segments split at cut positions
    const xs = [-S * 0.27, ...[0, 1, 2].filter((k) => cuts[k]).map((k) => (k - (n - 1) / 2) * L), S * 0.27].sort((a, b) => a - b);
    for (let s = 0; s < xs.length - 1; s++) {
      const a = xs[s] + (s ? 4 : 0), b = xs[s + 1] - (s < xs.length - 2 ? 4 : 0);
      const gr = g.createLinearGradient(-S * 0.27, 0, S * 0.27, 0); gr.addColorStop(0, '#f6f3e8'); gr.addColorStop(0.28, '#d7ebc3'); gr.addColorStop(0.45, '#6cc24a'); gr.addColorStop(1, '#2f7a24');
      shadowed(g, 6, 3, () => { g.fillStyle = gr; rr(g, a, y - S * 0.014, b - a, S * 0.028, S * 0.014); g.fill(); });
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(a + 3, y - S * 0.009, b - a - 6, 2);
    }
    g.fillStyle = '#d9cfb0'; for (let k = 0; k < 5; k++) g.fillRect(-S * 0.285, y - S * 0.01 + k * 2.5, -S * 0.015, 1);
  }
  [0, 1, 2].forEach((k) => { if (!cuts[k]) return; const u = clamp((performance.now() - cuts[k]) / 300, 0, 1); seed = 40 + k; for (let j = 0; j < 7; j++) ring(g, (k - 1) * L + (rnd() - 0.5) * S * 0.05, S * 0.1 + (rnd() - 0.2) * S * 0.04 * u, S * 0.011, false); });
}
function ring(g, x, y, r, white) { g.strokeStyle = white ? '#eef3dc' : '#5fae42'; g.lineWidth = r * 0.55; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1; g.beginPath(); g.arc(x, y, r * 0.75, 3.6, 5.4); g.stroke(); }

function egg(g, S, cutU, x = 0, y = 0) {
  const rx = S * 0.055, ry = S * 0.04;
  if (cutU < 0) {
    shadowed(g, 10, 4, () => { g.fillStyle = '#fbf6ee'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); });
    const sh = g.createRadialGradient(x - rx * 0.3, y - ry * 0.4, 1, x, y, rx); sh.addColorStop(0, '#ffffff'); sh.addColorStop(1, '#e7ddd0'); g.fillStyle = sh; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
    return;
  }
  const gap = ease(clamp(cutU, 0, 1)) * S * 0.035;
  for (const s of [-1, 1]) {
    g.save(); g.translate(x + s * (rx * 0.55 + gap), y); g.rotate(s * 0.25);
    shadowed(g, 8, 3, () => { g.fillStyle = '#fbf6ee'; g.beginPath(); g.ellipse(0, 0, rx * 0.6, ry, 0, 0, 7); g.fill(); });
    const yk = g.createRadialGradient(0, 0, 1, 0, 0, ry * 0.65); yk.addColorStop(0, '#ff8a00'); yk.addColorStop(0.6, '#ffa726'); yk.addColorStop(1, '#ffd27a');
    g.fillStyle = yk; g.beginPath(); g.ellipse(0, 0, rx * 0.36, ry * 0.62, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-rx * 0.1, -ry * 0.25, rx * 0.08, ry * 0.15, 0, 0, 7); g.fill();
    g.restore();
  }
}

function plate(g, r) {
  shadowed(g, 18, 8, () => { g.fillStyle = '#f7f7f4'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); });
  const rim = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r); rim.addColorStop(0, '#ffffff'); rim.addColorStop(1, '#dcdcd6');
  g.fillStyle = rim; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  const well = g.createRadialGradient(r * 0.15, r * 0.2, r * 0.1, 0, 0, r * 0.7); well.addColorStop(0, '#ffffff'); well.addColorStop(1, '#ecebe6');
  g.fillStyle = well; g.beginPath(); g.arc(0, 0, r * 0.7, 0, 7); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.06)'; g.lineWidth = 2; g.stroke();
}

function noodlesIn(g, r, count, sd = 3) { seed = sd; g.lineCap = 'round'; for (let k = 0; k < count; k++) { const a = rnd() * 6.28, rr0 = rnd() * r * 0.6; g.strokeStyle = k % 3 ? '#f3d98a' : '#e7c66d'; g.lineWidth = 3.2; g.beginPath(); for (let s = 0; s < 14; s++) { const t = s / 13; const x = Math.cos(a) * rr0 + Math.cos(a + 1.6) * (t - 0.5) * r * 0.9 + Math.sin(t * 12 + k) * 4, y = Math.sin(a) * rr0 + Math.sin(a + 1.6) * (t - 0.5) * r * 0.9 + Math.cos(t * 12 + k) * 4; if (Math.hypot(x, y) > r * 0.92) continue; s ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } }

// pancakes: a single cake seen from above
function pancakeTop(g, r, look, heat, t) {
  if (look === 'batter') {
    const gr = g.createRadialGradient(-r * 0.2, -r * 0.2, 1, 0, 0, r); gr.addColorStop(0, '#fbecc0'); gr.addColorStop(1, heat > 0.2 ? '#efd08a' : '#f3dca0');
    g.fillStyle = gr; organic(g, r, r, 2, 0.03); g.fill();
    seed = 17; const bubbles = Math.round(clamp(heat, 0, 1) * 26);
    for (let k = 0; k < bubbles; k++) { const a = rnd() * 6.28, d = rnd() * r * 0.8, x = Math.cos(a) * d, y = Math.sin(a) * d, s = 2 + rnd() * 3 + Math.sin(t * 3 + k) * 0.8; g.fillStyle = 'rgba(170,120,50,.45)'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); g.fillStyle = 'rgba(255,250,230,.8)'; g.beginPath(); g.arc(x - 1, y - 1, s * 0.45, 0, 7); g.fill(); }
  } else {
    const gr = g.createRadialGradient(-r * 0.15, -r * 0.15, 1, 0, 0, r); gr.addColorStop(0, '#b8692a'); gr.addColorStop(0.65, '#d08a3e'); gr.addColorStop(0.9, '#e7b766'); gr.addColorStop(1, '#f2d699');
    g.fillStyle = gr; organic(g, r, r, 2, 0.03); g.fill();
    seed = 23; for (let k = 0; k < 40; k++) { const a = rnd() * 6.28, d = rnd() * r * 0.75; g.fillStyle = `rgba(120,60,20,${rnd() * 0.25})`; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, 2 + rnd() * 4, 0, 7); g.fill(); }
    const sh = g.createRadialGradient(-r * 0.4, -r * 0.4, 1, -r * 0.4, -r * 0.4, r * 0.5); sh.addColorStop(0, 'rgba(255,240,200,.35)'); sh.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = sh; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  }
}

function drawBoard(g, S, st) {
  const bw = S * 0.78, bh = S * 0.46;
  shadowed(g, 24, 10, () => { g.fillStyle = '#a8743f'; rr(g, -bw / 2, -bh / 2, bw, bh + S * 0.02, 20); g.fill(); });
  g.fillStyle = '#9a6634'; rr(g, -bw / 2, -bh / 2 + S * 0.012, bw, bh, 20); g.fill();
  g.fillStyle = TEX.wood; rr(g, -bw / 2, -bh / 2, bw, bh, 20); g.fill();
  g.strokeStyle = 'rgba(90,50,20,.35)'; g.lineWidth = 3; rr(g, -bw / 2 + 16, -bh / 2 + 16, bw - 32, bh - 32, 12); g.stroke();
  const hl = g.createLinearGradient(0, -bh / 2, 0, bh / 2); hl.addColorStop(0, 'rgba(255,255,255,.12)'); hl.addColorStop(1, 'rgba(0,0,0,.08)'); g.fillStyle = hl; rr(g, -bw / 2, -bh / 2, bw, bh, 20); g.fill();
  const cut = (id, k = 0) => (st.cutT[`${id}${k}`] ? (performance.now() - st.cutT[`${id}${k}`]) / 280 : -1);
  if (st.look) return lookBoard(g, S, st);
  if (st.dish === 'steak') {
    if (!(st.prog.sear > 0) && !st.done.has('sear')) { g.save(); g.translate(-S * 0.24, -S * 0.02); steak(g, S, { scale: 0.82, rot: 0.3 }); g.restore(); }
    butterBlock(g, S, cut('butter'), 0, 0);
    herbs(g, S * 0.28, S * 0.1, S);
  } else if (st.dish === 'ramen') {
    onions(g, S, st);
    const eggActive = st.active === 'egg' || st.done.has('egg');
    egg(g, S, cut('egg'), eggActive ? 0 : S * 0.29, eggActive ? 0 : S * 0.14);
  } else {
    butterBlock(g, S, cut('butter'), 0, 0);
    for (let k = 0; k < 4; k++) { const x = S * 0.26 + (k % 2) * S * 0.035, y = -S * 0.1 + k * S * 0.03; g.fillStyle = k % 2 ? '#3a3f9a' : '#c0213a'; g.beginPath(); g.arc(x, y, S * 0.014, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(x - 2, y - 2, 2, 0, 7); g.fill(); }
  }
}
function herbs(g, x, y, S) { g.save(); g.translate(x, y); g.rotate(-0.6); g.strokeStyle = '#4b6b2a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-S * 0.07, 0); g.lineTo(S * 0.07, 0); g.stroke(); for (let k = 0; k < 12; k++) { const t = -S * 0.06 + k * S * 0.011; g.fillStyle = k % 2 ? '#3f6e2a' : '#5a8a35'; g.beginPath(); g.ellipse(t, (k % 2 ? -1 : 1) * S * 0.012, S * 0.012, S * 0.004, (k % 2 ? -1 : 1) * 0.6, 0, 7); g.fill(); } g.restore(); }

function drawStove(g, S, st, dt) {
  const W = S * 0.86, top = -S * 0.27, bot = S * 0.39, heat = clamp((st.knobAngle + 135) / 235, 0, 1), t = performance.now() / 1000;
  shadowed(g, 24, 10, () => { g.fillStyle = '#9aa0a7'; rr(g, -W / 2, top, W, bot - top, 18); g.fill(); });
  g.fillStyle = TEX.steelP; rr(g, -W / 2, top, W, bot - top, 18); g.fill();
  g.fillStyle = '#1b1b1e'; rr(g, -W / 2 + 14, top + 14, W - 28, S * 0.5, 12); g.fill(); // glass cooktop
  const sheen = g.createLinearGradient(-W / 2, top, W / 2, top + S * 0.5); sheen.addColorStop(0, 'rgba(255,255,255,.07)'); sheen.addColorStop(0.5, 'rgba(255,255,255,0)'); sheen.addColorStop(1, 'rgba(255,255,255,.04)');
  g.fillStyle = sheen; rr(g, -W / 2 + 14, top + 14, W - 28, S * 0.5, 12); g.fill();
  const py = -S * 0.03;
  // burner glow + flames
  if (heat > 0.02) {
    const gl = g.createRadialGradient(0, py, S * 0.12, 0, py, S * 0.3); gl.addColorStop(0, `rgba(255,110,40,${0.35 * heat})`); gl.addColorStop(1, 'rgba(255,80,20,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(0, py, S * 0.3, 0, 7); g.fill();
    for (let k = 0; k < 28; k++) { const a = (k / 28) * Math.PI * 2, f = 0.7 + Math.sin(t * 20 + k * 1.7) * 0.3, r0 = S * 0.205; g.fillStyle = `rgba(80,150,255,${0.75 * heat})`; g.beginPath(); g.ellipse(Math.cos(a) * r0, py + Math.sin(a) * r0, S * 0.008, S * 0.022 * f * (0.5 + heat), a + Math.PI / 2, 0, 7); g.fill(); }
  }
  g.strokeStyle = '#333'; g.lineWidth = 3; g.beginPath(); g.arc(S * 0.3, -S * 0.17, S * 0.06, 0, 7); g.stroke();
  // control strip with chrome knob
  const ky = S * 0.315;
  g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(-W / 2 + 14, ky - S * 0.06, W - 28, 2);
  for (const kx of [-0.3, 0.3]) chromeKnob(g, kx * S, ky, S * 0.035, -135);
  chromeKnob(g, 0, ky, S * 0.062, st.knobAngle, heat);
  // the cookware
  const flipU = st.flipT ? clamp((performance.now() - st.flipT) / 620, 0, 1) : 1;
  if (st.look) lookCook(g, S, st, py, heat, flipU, t, dt);
  else if (st.dish === 'ramen') {
    shadowed(g, 18, 8, () => { g.fillStyle = '#8c949b'; g.beginPath(); g.arc(0, py, S * 0.2, 0, 7); g.fill(); });
    for (const s of [-1, 1]) { g.fillStyle = '#5e656b'; rr(g, s * S * 0.2 - (s > 0 ? 0 : S * 0.05), py - S * 0.018, S * 0.05, S * 0.036, 8); g.fill(); }
    const rim = g.createLinearGradient(-S * 0.2, py - S * 0.2, S * 0.2, py + S * 0.2); rim.addColorStop(0, '#f2f4f6'); rim.addColorStop(0.5, '#9ea6ad'); rim.addColorStop(1, '#e1e5e9');
    g.fillStyle = rim; g.beginPath(); g.arc(0, py, S * 0.2, 0, 7); g.fill();
    const boil = st.done.has('boil') ? 1 : 0;
    const water = g.createRadialGradient(-S * 0.05, py - S * 0.05, 2, 0, py, S * 0.18); water.addColorStop(0, '#d9f0fa'); water.addColorStop(1, '#8fc3dc');
    g.fillStyle = water; g.beginPath(); g.arc(0, py, S * 0.178, 0, 7); g.fill();
    const bub = boil ? 22 : Math.round(heat * 8);
    for (let k = 0; k < bub; k++) { const ph = (t * (0.8 + (k % 5) * 0.2) + k * 0.37) % 1, a = k * 2.399, d = ((k * 37) % 100) / 100 * S * 0.15; g.strokeStyle = `rgba(255,255,255,${0.7 * (1 - ph)})`; g.lineWidth = 1.5; g.beginPath(); g.arc(Math.cos(a) * d, py + Math.sin(a) * d, 2 + ph * 6, 0, 7); g.stroke(); }
    const nd = st.prog.noodles ?? 0; if (nd > 0) { g.save(); g.translate(0, py); noodlesIn(g, S * 0.17, Math.round(nd * 26)); g.restore(); }
    if (boil || heat > 0.6) emit(st, 1, (Math.random() - 0.5) * S * 0.25, py - S * 0.05, 'steam', S * 0.04, 14, dt);
  } else {
    // cast iron / nonstick pan with a long handle
    const handle = g.createLinearGradient(0, py - 10, 0, py + 10); handle.addColorStop(0, '#3a3a3e'); handle.addColorStop(1, '#141416');
    shadowed(g, 18, 8, () => { g.fillStyle = handle; rr(g, S * 0.16, py - S * 0.022, S * 0.27, S * 0.044, S * 0.022); g.fill(); g.fillStyle = '#18181a'; g.beginPath(); g.arc(0, py, S * 0.2, 0, 7); g.fill(); });
    const rim = g.createLinearGradient(-S * 0.2, py - S * 0.2, S * 0.2, py + S * 0.2); rim.addColorStop(0, '#55555b'); rim.addColorStop(1, '#1e1e21');
    g.fillStyle = rim; g.beginPath(); g.arc(0, py, S * 0.2, 0, 7); g.fill();
    const base = g.createRadialGradient(-S * 0.05, py - S * 0.06, 2, 0, py, S * 0.18); base.addColorStop(0, '#3b3b40'); base.addColorStop(1, '#151517');
    g.fillStyle = base; g.beginPath(); g.arc(0, py, S * 0.178, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.06)'; g.beginPath(); g.ellipse(-S * 0.06, py - S * 0.08, S * 0.08, S * 0.03, -0.6, 0, 7); g.fill();
    const lift = flipU < 1 ? Math.sin(Math.PI * flipU) * S * 0.2 : 0, sy = flipU < 1 ? Math.cos(Math.PI * flipU) : 1;
    if (st.dish === 'steak' && (st.prog.sear > 0 || st.done.has('sear')) && !st.done.has('plate') && !(st.prog.plate > 0)) {
      const melted = st.done.has('butter') && (st.prog.sear ?? 0) > 0.3;
      if (melted) { const foam = g.createRadialGradient(0, py, S * 0.05, 0, py, S * 0.17); foam.addColorStop(0, 'rgba(255,214,90,.0)'); foam.addColorStop(0.7, 'rgba(255,214,90,.55)'); foam.addColorStop(1, 'rgba(230,170,60,.0)'); g.fillStyle = foam; g.beginPath(); g.arc(0, py, S * 0.17, 0, 7); g.fill(); }
      const drop = st.done.has('sear') ? 1 : clamp((performance.now() - st.bumpT) / 200 + 0.6, 0, 1);
      const flippedLook = st.done.has('flip') && flipU >= 0.5;
      g.save(); g.translate(0, py - lift - (1 - drop) * S * 0.05); g.scale(1, Math.max(0.08, Math.abs(sy)));
      steak(g, S, { sear: Math.min(1, (st.prog.sear ?? 0) + (st.done.has('salt') ? 0.2 : 0)), top: flippedLook ? 'seared' : 'raw', salt: st.prog.salt ?? 0, scale: 0.95 });
      g.restore();
      if (melted) { g.fillStyle = 'rgba(255,233,140,.9)'; g.beginPath(); g.ellipse(S * 0.1, py + S * 0.09, S * 0.025, S * 0.016, 0.3, 0, 7); g.fill(); }
      if (heat > 0.3) { emit(st, 1, (Math.random() - 0.5) * S * 0.24, py + (Math.random() - 0.5) * S * 0.14, 'spark', 2, 30 * heat, dt); emit(st, 1, (Math.random() - 0.5) * S * 0.2, py - S * 0.04, 'smoke', S * 0.05, 8, dt); }
    }
    if (st.dish === 'pancakes' && (st.prog.batter > 0 || st.done.has('batter')) && !onPlate(st)) {
      {
        const r = S * 0.16 * Math.sqrt(st.done.has('batter') ? Math.max(0.55, st.prog.batter ?? 1) : st.prog.batter);
        const pHeat = st.done.has('heat') ? 1 : st.active === 'heat' ? clamp((st.knobAngle + 135) / 135, 0, 1) : 0.1;
        const golden = st.done.has('flip') && flipU >= 0.5;
        {
          g.save(); g.translate(0, py - lift); g.scale(1, Math.max(0.08, Math.abs(sy))); pancakeTop(g, r, golden ? 'golden' : 'batter', pHeat, t); g.restore();
          if (pHeat > 0.3) emit(st, 1, (Math.random() - 0.5) * r, py - S * 0.02, 'steam', S * 0.035, 8, dt);
        }
      }
    }
  }
}

function chromeKnob(g, x, y, R, angle, heat = 0) {
  shadowed(g, 10, 4, () => { g.fillStyle = '#9aa1a8'; g.beginPath(); g.arc(x, y, R * 1.12, 0, 7); g.fill(); });
  const ring = g.createLinearGradient(x - R, y - R, x + R, y + R); ring.addColorStop(0, '#ffffff'); ring.addColorStop(0.5, '#8d959c'); ring.addColorStop(1, '#e6eaee');
  g.fillStyle = ring; g.beginPath(); g.arc(x, y, R * 1.12, 0, 7); g.fill();
  const face = g.createRadialGradient(x - R * 0.35, y - R * 0.35, R * 0.1, x, y, R); face.addColorStop(0, '#fdfdfd'); face.addColorStop(0.6, '#b9c0c7'); face.addColorStop(1, '#7c858d');
  g.fillStyle = face; g.beginPath(); g.arc(x, y, R * 0.92, 0, 7); g.fill();
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; g.strokeStyle = 'rgba(60,65,70,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + Math.cos(a) * R * 0.78, y + Math.sin(a) * R * 0.78); g.lineTo(x + Math.cos(a) * R * 0.92, y + Math.sin(a) * R * 0.92); g.stroke(); }
  const a = ((angle - 90) * Math.PI) / 180;
  g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2);
  const grip = g.createLinearGradient(-R * 0.2, 0, R * 0.2, 0); grip.addColorStop(0, '#6f7780'); grip.addColorStop(0.5, '#f4f6f8'); grip.addColorStop(1, '#6f7780');
  g.fillStyle = grip; rr(g, -R * 0.18, -R * 0.82, R * 0.36, R * 1.64, R * 0.18); g.fill();
  g.fillStyle = heat > 0.05 ? `rgb(255,${Math.round(160 - heat * 110)},60)` : '#e44'; rr(g, -R * 0.06, -R * 0.78, R * 0.12, R * 0.3, R * 0.05); g.fill();
  g.restore();
}

function drawPrep(g, S, st) {
  const slate = g.createLinearGradient(0, -S * 0.25, 0, S * 0.25); slate.addColorStop(0, '#3c3f44'); slate.addColorStop(1, '#2a2c30');
  shadowed(g, 20, 8, () => { g.fillStyle = slate; rr(g, -S * 0.42, -S * 0.25, S * 0.84, S * 0.5, 16); g.fill(); });
  g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 2; rr(g, -S * 0.42 + 6, -S * 0.25 + 6, S * 0.84 - 12, S * 0.5 - 12, 12); g.stroke();
  const t = performance.now() / 1000;
  if (st.look) return lookPrep(g, S, st, t);
  if (st.dish === 'steak') {
    plate(g, S * 0.2);
    const p = st.prog.plate ?? 0;
    if (p > 0) {
      const u = ease(clamp(p * 1.6, 0, 1));
      g.save(); g.translate(lerp(-S * 0.6, 0, u), lerp(-S * 0.1, 0, u)); steak(g, S, { top: 'seared', sear: 1, salt: 1, scale: 0.85, rot: 0.2 }); g.restore();
      if (p > 0.6) { g.fillStyle = '#ffe58a'; rr(g, -S * 0.02, -S * 0.03, S * 0.045, S * 0.03, 4); g.fill(); g.fillStyle = 'rgba(255,220,100,.35)'; g.beginPath(); g.ellipse(0, 0, S * 0.05, S * 0.03, 0, 0, 7); g.fill(); }
      if (p > 0.8) herbs(g, S * 0.1, S * 0.1, S);
    }
    pepperMill(g, S * 0.33, -S * 0.12, S);
  } else if (st.dish === 'ramen') {
    const R = S * 0.21;
    shadowed(g, 20, 8, () => { g.fillStyle = '#9e1f17'; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); });
    const outer = g.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.2, 0, 0, R); outer.addColorStop(0, '#d8402f'); outer.addColorStop(1, '#8e1b14');
    g.fillStyle = outer; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, R * 0.93, 0, 7); g.stroke();
    const inner = g.createRadialGradient(R * 0.2, R * 0.2, 2, 0, 0, R * 0.86); inner.addColorStop(0, '#2b2b2b'); inner.addColorStop(1, '#0c0c0c');
    g.fillStyle = inner; g.beginPath(); g.arc(0, 0, R * 0.86, 0, 7); g.fill();
    const b = st.prog.broth ?? 0;
    if (b > 0) {
      const br = g.createRadialGradient(-R * 0.2, -R * 0.2, 2, 0, 0, R * 0.84); br.addColorStop(0, '#f0c48a'); br.addColorStop(1, '#c98a4a');
      g.globalAlpha = clamp(b * 1.4, 0, 1); g.fillStyle = br; g.beginPath(); g.arc(0, 0, R * 0.84 * Math.sqrt(clamp(b * 1.3, 0.15, 1)), 0, 7); g.fill(); g.globalAlpha = 1;
      seed = 9; for (let k = 0; k < Math.round(b * 18); k++) { const a = rnd() * 6.28, d = rnd() * R * 0.7, s = 2 + rnd() * 5; g.fillStyle = 'rgba(255,200,80,.45)'; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, s, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(Math.cos(a) * d - s * 0.3, Math.sin(a) * d - s * 0.3, s * 0.3, 0, 7); g.fill(); }
      if (Math.random() < 0.25) spawn(st, 2, (Math.random() - 0.5) * R, -R * 0.2, { vx: 0, vy: -35, life: 1.6, size: S * 0.04, kind: 'steam' });
    }
    const s = st.prog.serve ?? 0, n = 8;
    if (s >= 1 / n - 0.01) noodlesIn(g, R * 0.8, 22, 4);
    if (s >= 3 / n - 0.01) for (const [x, y] of [[-R * 0.38, -R * 0.1], [-R * 0.25, R * 0.28]]) { g.fillStyle = '#c9876a'; g.beginPath(); g.arc(x, y, R * 0.2, 0, 7); g.fill(); g.strokeStyle = '#f4d7c4'; g.lineWidth = 2.5; g.beginPath(); for (let k = 0; k < 30; k++) { const a = k * 0.5, r = (k / 30) * R * 0.17; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.stroke(); g.strokeStyle = '#8a4a30'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, R * 0.2, 0, 7); g.stroke(); }
    if (s >= 5 / n - 0.01) egg(g, S, 9, R * 0.35, -R * 0.15);
    if (s >= 6 / n - 0.01) { seed = 21; for (let k = 0; k < 16; k++) ring(g, (rnd() - 0.3) * R * 0.6, R * 0.2 + rnd() * R * 0.35, S * 0.009, false); }
    if (s >= 7 / n - 0.01) { g.save(); g.translate(R * 0.05, -R * 0.62); g.rotate(-0.15); g.fillStyle = '#1d2a1a'; g.fillRect(-R * 0.25, -R * 0.12, R * 0.5, R * 0.3); g.fillStyle = 'rgba(80,120,70,.3)'; for (let k = 0; k < 6; k++) g.fillRect(-R * 0.25, -R * 0.12 + k * 6, R * 0.5, 1); g.restore(); }
    g.save(); g.translate(S * 0.3, 0); g.rotate(0.1); for (const o of [-6, 6]) { const c = g.createLinearGradient(0, -S * 0.2, 0, S * 0.2); c.addColorStop(0, '#d9a066'); c.addColorStop(1, '#7a4a20'); g.fillStyle = c; rr(g, o - 3, -S * 0.2, 6, S * 0.4, 3); g.fill(); } g.restore();
  } else {
    // mixing bowl until the batter is poured, then the serving plate with the stack
    if (!st.done.has('batter')) mixingBowl(g, S, st, t);
    g.save(); g.translate(S * (st.done.has('batter') ? 0 : 0.2), 0);
    plate(g, S * (st.done.has('batter') ? 0.2 : 0.14));
    if (onPlate(st)) pancakeStack(g, S, st);
    g.restore();
  }
}

function pepperMill(g, x, y, S) {
  const gr = g.createLinearGradient(x - S * 0.03, 0, x + S * 0.03, 0); gr.addColorStop(0, '#3d2412'); gr.addColorStop(0.5, '#7a4a28'); gr.addColorStop(1, '#3d2412');
  shadowed(g, 10, 6, () => { g.fillStyle = gr; rr(g, x - S * 0.03, y - S * 0.1, S * 0.06, S * 0.2, S * 0.03); g.fill(); });
  g.fillStyle = '#c0c6cc'; g.beginPath(); g.arc(x, y - S * 0.1, S * 0.012, 0, 7); g.fill();
}

const onPlate = (st) => st.done.has('flip') && (st.active === 'syrup' || st.done.has('syrup'));
const whiskTip = (st, S) => { const a = st.whisk + performance.now() / 900; return { x: -S * 0.12 + Math.cos(a) * S * 0.05, y: Math.sin(a) * S * 0.035, hx: -S * 0.12 + Math.cos(a) * S * 0.05 + S * 0.14, hy: Math.sin(a) * S * 0.035 + S * 0.12 }; };
function mixingBowl(g, S, st, t) {
  const R = S * 0.17, cx = -S * 0.12;
  g.save(); g.translate(cx, 0);
  shadowed(g, 20, 8, () => { g.fillStyle = '#c9d6df'; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); });
  const rim = g.createLinearGradient(-R, -R, R, R); rim.addColorStop(0, '#f4f8fb'); rim.addColorStop(1, '#9fb2c0'); g.fillStyle = rim; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
  const inn = g.createRadialGradient(R * 0.2, R * 0.2, 2, 0, 0, R * 0.88); inn.addColorStop(0, '#ffffff'); inn.addColorStop(1, '#d6e0e8'); g.fillStyle = inn; g.beginPath(); g.arc(0, 0, R * 0.88, 0, 7); g.fill();
  const p = st.done.has('whisk') ? 1 : st.prog.whisk ?? 0;
  // raw: flour mound, two yolks, milk
  g.globalAlpha = 1 - p;
  g.fillStyle = '#fbf8f0'; organic(g, R * 0.42, R * 0.38, 4, 0.12); g.fill();
  g.fillStyle = '#f3f6f8'; g.beginPath(); g.ellipse(R * 0.25, R * 0.3, R * 0.35, R * 0.22, 0.4, 0, 7); g.fill();
  for (const [x, y] of [[-R * 0.15, -R * 0.08], [R * 0.18, -R * 0.2]]) { g.fillStyle = '#fffaf0'; g.beginPath(); g.ellipse(x, y, R * 0.18, R * 0.15, 0, 0, 7); g.fill(); const yk = g.createRadialGradient(x - 3, y - 3, 1, x, y, R * 0.1); yk.addColorStop(0, '#ffd34d'); yk.addColorStop(1, '#f39c12'); g.fillStyle = yk; g.beginPath(); g.arc(x, y, R * 0.09, 0, 7); g.fill(); }
  g.globalAlpha = p;
  const bat = g.createRadialGradient(-R * 0.2, -R * 0.2, 2, 0, 0, R * 0.85); bat.addColorStop(0, '#fbe9b8'); bat.addColorStop(1, '#ecd08e');
  g.fillStyle = bat; g.beginPath(); g.arc(0, 0, R * 0.84, 0, 7); g.fill();
  g.strokeStyle = 'rgba(200,160,80,.5)'; g.lineWidth = 2; for (let k = 1; k < 5; k++) { g.beginPath(); g.arc(0, 0, R * 0.17 * k, st.whisk + k, st.whisk + k + 2.2); g.stroke(); }
  g.globalAlpha = 1;
  g.restore();
  if (st.active === 'whisk') { // the whisk, held by the chef's hand
    const w = whiskTip(st, S);
    g.strokeStyle = '#c9cfd5'; g.lineWidth = 2;
    for (let k = -2; k <= 2; k++) { g.beginPath(); g.ellipse(w.x, w.y, S * 0.02 + Math.abs(k) * 2, S * 0.045, -0.9 + k * 0.15, 0, 7); g.stroke(); }
    g.strokeStyle = '#8a9198'; g.lineWidth = S * 0.016; g.lineCap = 'round'; g.beginPath(); g.moveTo(w.x + S * 0.03, w.y + S * 0.03); g.lineTo(w.hx, w.hy); g.stroke();
  }
}

function pancakeStack(g, S, st) {
  const r = S * 0.14, n = 3;
  for (let k = 0; k < n; k++) {
    const y = -k * S * 0.026;
    shadowed(g, 8, 4, () => { g.fillStyle = '#b8732e'; g.beginPath(); g.ellipse(0, y + S * 0.012, r, r * 0.92, 0, 0, 7); g.fill(); });
    g.fillStyle = '#e8b86a'; g.beginPath(); g.ellipse(0, y + S * 0.006, r, r * 0.92, 0, 0, 7); g.fill();
  }
  g.save(); g.translate(0, -(n - 1) * S * 0.026); g.scale(1, 0.92); pancakeTop(g, r, 'golden', 0, 0); g.restore();
  const topY = -(n - 1) * S * 0.026;
  if (st.done.has('butter')) { g.fillStyle = 'rgba(255,230,120,.45)'; g.beginPath(); g.ellipse(0, topY, S * 0.045, S * 0.035, 0, 0, 7); g.fill(); g.fillStyle = '#ffe58a'; rr(g, -S * 0.022, topY - S * 0.02, S * 0.044, S * 0.032, 4); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(-S * 0.016, topY - S * 0.017, S * 0.02, 3); }
  const sy = st.prog.syrup ?? 0;
  if (sy > 0) {
    const gr = g.createRadialGradient(-r * 0.2, topY - r * 0.2, 2, 0, topY, r * 0.9); gr.addColorStop(0, 'rgba(200,110,30,.85)'); gr.addColorStop(1, 'rgba(120,50,10,.85)');
    g.fillStyle = gr; organic(g, r * 0.85 * Math.sqrt(sy), r * 0.78 * Math.sqrt(sy), 6, 0.12); g.save(); g.translate(0, topY); g.fill(); g.restore();
    if (sy > 0.5) { seed = 8; for (let k = 0; k < 7; k++) { const a = rnd() * 6.28, x = Math.cos(a) * r * 0.95, y = topY + Math.sin(a) * r * 0.85; g.fillStyle = 'rgba(140,60,12,.9)'; rr(g, x - 4, y, 8, S * 0.03 + rnd() * S * 0.04 * sy, 4); g.fill(); } }
    g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(-r * 0.25, topY - r * 0.25, r * 0.12, r * 0.05, -0.5, 0, 7); g.fill();
  }
}

// pour vessel: measuring jug for broth/batter, bottle for syrup
function drawVessel(g, x, y, S, tilt, step, color) {
  g.save(); g.translate(x, y); g.rotate(-tilt * 0.9);
  if (step.params.liquid === 'syrup') {
    const b = g.createLinearGradient(-S * 0.04, 0, S * 0.04, 0); b.addColorStop(0, '#7a3a0a'); b.addColorStop(0.5, '#c8741e'); b.addColorStop(1, '#6a3008');
    shadowed(g, 12, 6, () => { g.fillStyle = b; rr(g, -S * 0.045, -S * 0.07, S * 0.09, S * 0.15, S * 0.03); g.fill(); });
    g.fillStyle = b; rr(g, -S * 0.02, -S * 0.11, S * 0.04, S * 0.05, 6); g.fill();
    g.fillStyle = '#fff3e0'; rr(g, -S * 0.04, -S * 0.02, S * 0.08, S * 0.05, 4); g.fill();
    g.fillStyle = '#7a3a0a'; g.font = `700 ${Math.round(S * 0.018)}px ${FONT}`; g.textAlign = 'center'; g.fillText('MAPLE', 0, S * 0.01);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-S * 0.03, -S * 0.06, 4, S * 0.12);
  } else {
    const w = S * 0.14, h = S * 0.13;
    g.fillStyle = 'rgba(230,240,248,.35)'; shadowed(g, 12, 6, () => { rr(g, -w / 2, -h / 2, w, h, 10); g.fill(); });
    g.save(); rr(g, -w / 2, -h / 2, w, h, 10); g.clip(); g.fillStyle = color; g.fillRect(-w / 2, -h * 0.1 + tilt * h * 0.2, w, h); g.restore();
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2.5; rr(g, -w / 2, -h / 2, w, h, 10); g.stroke();
    for (let k = 1; k < 4; k++) { g.strokeStyle = 'rgba(40,60,80,.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-w / 2 + 6, -h / 2 + k * h / 4); g.lineTo(-w / 2 + 18, -h / 2 + k * h / 4); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2 + 6, 0, h * 0.28, -1.3, 1.3); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(-w / 2 - 12, -h / 2 - 6); g.lineTo(-w / 2, -h / 2 + 10); g.fill();
  }
  g.restore();
}

// ---------------------------------------------------------------- hands & tools
const KNIFE_BASE = -2.35;
function drawHands(g, W, H, S, st, dt) {
  const pose = st.runner?.pose?.() ?? {}, down = Math.max(st.handsDown, pose.down ?? 0), k = 1 - Math.pow(0.0008, dt);
  const idle = Math.sin(performance.now() / 900) * S * 0.006;
  let R = pose.R ?? { x: W * 0.84, y: H * 1.12, a: -2.2, grip: 0.3 }, L = pose.L ?? { x: W * 0.16, y: H * 1.12, a: -0.9, grip: 0.3 };
  let knife = null;
  if (pose.knife) {
    const p = st.pointer, ph = st.skin.phys, Lk = S * 0.32 * ph.len;
    // heavy blades trail the cursor, floppy ones overshoot and wobble
    const kn = st.knife ??= { x: p.x, y: p.y, ang: KNIFE_BASE, av: 0 };
    const follow = ph.lag ? 1 - Math.pow(ph.lag * 0.9, dt * 20) : 1, px = kn.x;
    kn.x = lerp(kn.x, p.x, follow); kn.y = lerp(kn.y, p.y, follow);
    const target = KNIFE_BASE + p.tilt * 0.6 + clamp((kn.x - px) * 0.004 * (ph.lag * 3 + ph.wobble * 4), -0.6, 0.6);
    kn.av += ((target - kn.ang) * 260 - kn.av * (34 * (1 - ph.wobble) + 5)) * dt; kn.ang += kn.av * dt;
    let ang = kn.ang;
    const sl = st.slam, su = sl ? (performance.now() - sl.t0) / 260 : 2;
    if (su <= 1) { // lift, then slam down onto the line with the blade along it
      const la = Math.atan2(sl.by - sl.ay, sl.bx - sl.ax), A = [la, la + Math.PI].sort((a, b) => Math.cos(a - KNIFE_BASE) - Math.cos(b - KNIFE_BASE))[1];
      const drop = su < 0.58 ? 1 - Math.pow(su / 0.58, 3) : 0;
      kn.x = (sl.ax + sl.bx) / 2; kn.y = (sl.ay + sl.by) / 2 - drop * S * 0.12; kn.ang = ang = A; kn.av = 0;
    } else if (sl) st.slam = null;
    const off2 = Lk * (SHAPES[st.skin.shape] ?? SHAPES['knife-classic']).hb / 2; // the handle sits on the blade's centerline
    const hx = kn.x + Math.cos(ang) * -Lk * 0.71 - Math.sin(ang) * off2, hy = kn.y + Math.sin(ang) * -Lk * 0.71 + Math.cos(ang) * off2;
    kn.cx = kn.x; kn.cy = kn.y + down * H * 0.55; // the middle of the cutting edge sits on the cursor
    knife = { x: kn.x, y: kn.y, ang, L: Lk }; R = { x: hx, y: hy, a: ang, grip: 1 };
    L = { x: W / 2 - S * 0.3, y: CY(H) + S * 0.05, a: -0.6, grip: 0.5 };
  }
  for (const [h, tgt] of [[st.hands.R, R], [st.hands.L, L]]) {
    if (!h.init) { Object.assign(h, tgt); h.init = true; }
    const snap = pose.knife && h === st.hands.R ? 1 : k; // the knife hand tracks the cursor exactly
    h.x = lerp(h.x, tgt.x, snap); h.y = lerp(h.y, tgt.y, snap); h.a = lerp(h.a, tgt.a, snap); h.grip = tgt.grip;
  }
  const off = down * H * 0.55;
  if (!pose.knife) st.knife = null;
  if (knife) { drawKnife(g, knife.x, knife.y + off, knife.ang, knife.L, { ...st.skin, bend: st.knife?.av ?? 0 }, st.pointer.down); knifeHandle(g, knife.x, knife.y + off, knife.ang, knife.L, st.skin.shape); }
  arm(g, st.hands.L.x, st.hands.L.y + off + idle, st.hands.L.a, -W * 0.04, H * 1.15, S, st.hands.L.grip, false, st.skin.coat);
  arm(g, st.hands.R.x, st.hands.R.y + off - idle, st.hands.R.a, W * 1.04, H * 1.15, S, st.hands.R.grip, true, st.skin.coat);
  if (pose.spatula) spatula(g, st.hands.R.x, st.hands.R.y + off, S);
}

function arm(g, hx, hy, a, sx, sy, S, grip, right, coat = '#ffffff') {
  const s = S * 0.19; // hand size
  const wx = hx - Math.cos(a) * s * 0.42, wy = hy - Math.sin(a) * s * 0.42;
  // sleeve: a tapered white tube from off-screen shoulder to the wrist
  const dx = wx - sx, dy = wy - sy, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len;
  const w0 = S * 0.11, w1 = S * 0.062;
  const sl = g.createLinearGradient(sx + nx * w0, sy + ny * w0, sx - nx * w0, sy - ny * w0); sl.addColorStop(0, shadeHex(coat, 0.08)); sl.addColorStop(0.6, shadeHex(coat, -0.06)); sl.addColorStop(1, shadeHex(coat, -0.2));
  g.fillStyle = sl; g.beginPath(); g.moveTo(sx + nx * w0, sy + ny * w0); g.quadraticCurveTo((sx + wx) / 2 + nx * w0 * 0.9, (sy + wy) / 2 + ny * w0 * 0.9, wx + nx * w1, wy + ny * w1); g.lineTo(wx - nx * w1, wy - ny * w1); g.quadraticCurveTo((sx + wx) / 2 - nx * w0 * 0.9, (sy + wy) / 2 - ny * w0 * 0.9, sx - nx * w0, sy - ny * w0); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(150,160,170,.45)'; g.lineWidth = 2;
  for (let k = 1; k < 4; k++) { const t = 0.25 + k * 0.15, px = lerp(sx, wx, t), py = lerp(sy, wy, t), ww = lerp(w0, w1, t) * 0.7; g.beginPath(); g.moveTo(px + nx * ww, py + ny * ww); g.quadraticCurveTo(px + dx / len * 10, py + dy / len * 10, px - nx * ww * 0.4, py - ny * ww * 0.4); g.stroke(); }
  // cuff
  g.fillStyle = shadeHex(coat, 0.04); g.save(); g.translate(wx, wy); g.rotate(Math.atan2(dy, dx)); rr(g, -S * 0.03, -w1 * 1.08, S * 0.035, w1 * 2.16, 6); g.fill(); g.strokeStyle = 'rgba(0,0,0,.1)'; g.stroke(); g.restore();
  // wrist: skin from inside the cuff into the heel of the palm, so the hand is joined on
  const px = hx - Math.cos(a) * s * 0.06, py = hy - Math.sin(a) * s * 0.06, ux = -Math.sin(a), uy = Math.cos(a), ww = s * 0.17;
  const wg = g.createLinearGradient(px + ux * ww, py + uy * ww, px - ux * ww, py - uy * ww); wg.addColorStop(0, '#f2c49e'); wg.addColorStop(1, '#cf9670');
  g.fillStyle = wg; g.beginPath(); g.moveTo(wx + ux * ww * 0.95, wy + uy * ww * 0.95); g.quadraticCurveTo((wx + px) / 2 + ux * ww * 0.8, (wy + py) / 2 + uy * ww * 0.8, px + ux * ww * 1.15, py + uy * ww * 1.15);
  g.lineTo(px - ux * ww * 1.15, py - uy * ww * 1.15); g.quadraticCurveTo((wx + px) / 2 - ux * ww * 0.8, (wy + py) / 2 - uy * ww * 0.8, wx - ux * ww * 0.95, wy - uy * ww * 0.95); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(140,80,50,.3)'; g.lineWidth = 1.2; g.stroke();
  hand(g, hx, hy, a, s, grip, right);
  // cuff over the wrist seam
  g.fillStyle = shadeHex(coat, 0.04); g.save(); g.translate(wx, wy); g.rotate(Math.atan2(dy, dx)); rr(g, -S * 0.035, -w1 * 1.12, S * 0.04, w1 * 2.24, 6); g.fill(); g.strokeStyle = 'rgba(0,0,0,.12)'; g.stroke(); g.restore();
}

function hand(g, x, y, a, s, grip, right) {
  g.save(); g.translate(x, y); g.rotate(a); if (!right) g.scale(1, -1);
  const skin = g.createLinearGradient(0, -s * 0.3, 0, s * 0.3); skin.addColorStop(0, '#f6cfaa'); skin.addColorStop(1, '#d9a07a');
  const line = 'rgba(140,80,50,.35)';
  // fingers (curl shortens them)
  const fl = s * (0.42 - grip * 0.18);
  for (let k = 0; k < 4; k++) {
    const fy = -s * 0.17 + k * s * 0.115, len = fl * (k === 0 || k === 3 ? 0.82 : 1);
    g.fillStyle = skin; rr(g, s * 0.22, fy - s * 0.052, len + s * 0.05, s * 0.104, s * 0.052); g.fill(); g.strokeStyle = line; g.lineWidth = 1; g.stroke();
    g.fillStyle = 'rgba(255,235,225,.8)'; rr(g, s * 0.22 + len - s * 0.02, fy - s * 0.03, s * 0.05, s * 0.06, s * 0.02); g.fill();
    g.strokeStyle = 'rgba(140,80,50,.25)'; g.beginPath(); g.moveTo(s * 0.22 + len * 0.5, fy - s * 0.04); g.lineTo(s * 0.22 + len * 0.5, fy + s * 0.04); g.stroke();
  }
  // palm
  g.fillStyle = skin; rr(g, -s * 0.12, -s * 0.24, s * 0.4, s * 0.48, s * 0.16); g.fill(); g.strokeStyle = line; g.lineWidth = 1.2; g.stroke();
  for (let k = 0; k < 4; k++) { g.fillStyle = 'rgba(160,95,60,.18)'; g.beginPath(); g.arc(s * 0.24, -s * 0.17 + k * s * 0.115, s * 0.03, 0, 7); g.fill(); }
  // thumb
  g.save(); g.translate(s * 0.05, s * 0.2); g.rotate(0.6 - grip * 0.4); g.fillStyle = skin; rr(g, 0, -s * 0.055, s * 0.3, s * 0.11, s * 0.055); g.fill(); g.strokeStyle = line; g.stroke(); g.fillStyle = 'rgba(255,235,225,.8)'; rr(g, s * 0.24, -s * 0.035, s * 0.05, s * 0.07, s * 0.02); g.fill(); g.restore();
  g.restore();
}

// Local frame: +x toward the tip, the cutting edge runs along y = 0, the spine is at negative y.
// The middle of the edge sits on the cursor: that is the part that cuts.
const SHAPES = {
  'knife-classic': { hb: 0.12, handle: ['#3a302a', '#1e1a18', '#0d0b0a'], rivets: true },
  'knife-cleaver': { hb: 0.26, handle: ['#9a6a3f', '#7a4f2c', '#5a3a20'], rivets: true },
  'knife-santoku': { hb: 0.14, handle: ['#d8b98a', '#b8915e', '#8f6c3f'], rivets: false },
  'knife-katana': { hb: 0.075, handle: ['#2b2b33', '#1b1b22', '#0d0d12'], rivets: false, guard: true },
  'knife-fillet': { hb: 0.07, handle: ['#ff9f43', '#ee7f1f', '#c9620c'], rivets: true },
  'knife-butter': { hb: 0.1, handle: ['#fafafa', '#e6e6e6', '#cfcfcf'], rivets: false },
};
function bladePath(g, shape, L, hb, bend) {
  const b = (x) => bend * (x / L + 0.42) ** 2 * L * 0.12; // floppy blades curve with their swing
  g.beginPath();
  if (shape === 'knife-cleaver') { g.moveTo(-L * 0.42, -hb); g.lineTo(L * 0.44, -hb); g.lineTo(L * 0.47, 0); g.lineTo(-L * 0.42, 0); }
  else if (shape === 'knife-santoku') { g.moveTo(-L * 0.42, -hb); g.lineTo(L * 0.28, -hb); g.quadraticCurveTo(L * 0.46, -hb * 0.9, L * 0.52, -hb * 0.05); g.lineTo(-L * 0.42, 0); }
  else if (shape === 'knife-butter') { g.moveTo(-L * 0.42, -hb); g.lineTo(L * 0.4, -hb); g.arc(L * 0.4, -hb / 2, hb / 2, -Math.PI / 2, Math.PI / 2); g.lineTo(-L * 0.42, 0); }
  else if (shape === 'knife-katana' || shape === 'knife-fillet') {
    const n = 16; g.moveTo(-L * 0.42, -hb + b(-L * 0.42));
    for (let i = 1; i <= n; i++) { const x = -L * 0.42 + (L * 0.94 * i) / n; g.lineTo(x, -hb * (1 - (i / n) ** 6) + b(x)); }
    for (let i = n; i >= 0; i--) { const x = -L * 0.42 + (L * 0.94 * i) / n; g.lineTo(x, b(x)); }
  } else { g.moveTo(-L * 0.42, -hb); g.lineTo(L * 0.36, -hb * 0.78); g.quadraticCurveTo(L * 0.5, -hb * 0.6, L * 0.52, -hb * 0.42); g.quadraticCurveTo(L * 0.3, hb * 0.05, -L * 0.42, 0); }
  g.closePath();
}
function drawKnife(g, x, y, ang, L, skin, cutting) {
  const shape = SHAPES[skin.shape] ? skin.shape : 'knife-classic', hb = L * SHAPES[shape].hb, bend = shape === 'knife-fillet' ? clamp((skin.bend ?? 0) * 0.02, -1, 1) : 0;
  const col = skin.color === 'rainbow' ? `hsl(${(performance.now() / 8) % 360} 80% 72%)` : skin.color ?? '#d9dee4';
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(1, -1); g.translate(-L * 0.05, 0);
  const blade = g.createLinearGradient(0, -hb, 0, 0); blade.addColorStop(0, shadeHex(col, -0.25)); blade.addColorStop(0.4, shadeHex(col, 0.2)); blade.addColorStop(0.75, shadeHex(col, -0.08)); blade.addColorStop(1, shadeHex(col, 0.25));
  g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 14; g.shadowOffsetY = -8;
  g.fillStyle = blade; bladePath(g, shape, L, hb, bend); g.fill();
  g.shadowColor = 'transparent';
  g.save(); bladePath(g, shape, L, hb, bend); g.clip();
  g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(-L * 0.4, -hb * 0.75, L * 0.6, hb * 0.18); // polish streak
  if (shape === 'knife-santoku') for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(-L * 0.25 + i * L * 0.1, -hb * 0.35, L * 0.02, hb * 0.12, 0, 0, 7); g.fill(); }
  if (shape === 'knife-cleaver') { g.fillStyle = 'rgba(30,30,30,.9)'; g.beginPath(); g.arc(L * 0.32, -hb * 0.72, hb * 0.12, 0, 7); g.fill(); }
  if (shape === 'knife-katana') { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i <= 20; i++) g.lineTo(-L * 0.42 + i * L * 0.045, -hb * (0.3 + 0.12 * Math.sin(i * 1.7))); g.stroke(); }
  g.restore();
  // the cutting edge: bright, and it glows while you swipe so you can see what cuts
  g.strokeStyle = cutting ? 'rgba(200,240,255,1)' : 'rgba(255,255,255,.9)'; g.lineWidth = cutting ? 3 : 2;
  if (cutting) { g.shadowColor = '#bfe6ff'; g.shadowBlur = 12; }
  g.beginPath(); g.moveTo(-L * 0.4, 0); g.lineTo(L * 0.42, 0); g.stroke(); g.shadowColor = 'transparent';
  g.fillStyle = cutting ? '#ffffff' : 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(0, 0, cutting ? 4 : 2.5, 0, 7); g.fill();
  if (shape === 'knife-butter') { g.strokeStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(-L * 0.1 + i * L * 0.035, 0); g.lineTo(-L * 0.09 + i * L * 0.035, -hb * 0.15); g.stroke(); } }
  g.restore();
}
function knifeHandle(g, x, y, ang, L, shape = 'knife-classic') {
  const sp = SHAPES[shape] ?? SHAPES['knife-classic'], hb = L * 0.12;
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(1, -1); g.translate(-L * 0.05, -L * sp.hb / 2);
  if (sp.guard) { g.fillStyle = '#c9a227'; g.beginPath(); g.ellipse(-L * 0.44, 0, L * 0.02, hb * 0.9, 0, 0, 7); g.fill(); }
  else { g.fillStyle = '#aeb6be'; rr(g, -L * 0.46, -hb * 0.55, L * 0.05, hb * 1.1, 4); g.fill(); }
  const hd = g.createLinearGradient(0, -hb * 0.45, 0, hb * 0.45); sp.handle.forEach((c, i) => hd.addColorStop(i / 2, c));
  g.fillStyle = hd; rr(g, -L * 0.86, -hb * 0.42, L * 0.42, hb * 0.84, hb * 0.4); g.fill();
  if (sp.guard) { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(-L * 0.84 + i * L * 0.05, -hb * 0.4); g.lineTo(-L * 0.81 + i * L * 0.05, hb * 0.4); g.stroke(); } }
  if (sp.rivets) for (const t of [-0.78, -0.65, -0.52]) { g.fillStyle = '#d9dee3'; g.beginPath(); g.arc(t * L, 0, hb * 0.09, 0, 7); g.fill(); }
  g.restore();
}
// Lighten (+) or darken (-) any CSS color.
function shadeHex(col, amt) { return `color-mix(in srgb, ${col}, ${amt > 0 ? 'white' : 'black'} ${Math.round(Math.abs(amt) * 100)}%)`; }

// Cursor trails from the shop: fire, sparkles, bubbles, leaves, lightning, hearts.
function drawTrail(g, st, dt) {
  const p = st.pointer, src = st.knife ? { x: st.knife.cx, y: st.knife.cy } : p, fx = st.skin.trail, now = performance.now();
  const last = st.trailLast ?? src; const moved = Math.hypot(src.x - last.x, src.y - last.y); st.trailLast = { x: src.x, y: src.y };
  if (fx && fx !== 'lightning' && moved > 1.5) for (let i = 0; i < Math.min(6, moved / 6); i++) {
    const u = Math.random(), x = lerp(last.x, src.x, u), y = lerp(last.y, src.y, u), R = Math.random;
    const P = { fire: { vx: (R() - 0.5) * 40, vy: -80 - R() * 80, life: 0.45, size: 10 + R() * 8 }, sparkle: { vx: (R() - 0.5) * 60, vy: (R() - 0.5) * 60, life: 0.6, size: 4 + R() * 4 },
      bubbles: { vx: (R() - 0.5) * 30, vy: -40 - R() * 40, life: 0.9, size: 4 + R() * 7 }, leaves: { vx: (R() - 0.5) * 60, vy: 30 + R() * 50, life: 1.1, size: 7 + R() * 4 }, hearts: { vx: (R() - 0.5) * 40, vy: -50 - R() * 30, life: 0.8, size: 6 + R() * 5 } }[fx];
    if (P) st.trailParts.push({ x, y, ...P, max: P.life, rot: R() * 6, hue: R() });
  }
  if (fx === 'lightning' || (!fx && st.knife && p.down)) {
    const tr = p.trail = p.trail.filter((q) => now - q.t < 160);
    if (st.knife && p.down) tr.at(-1)?.t !== now && tr.push({ x: src.x, y: src.y, t: now });
    else if (moved > 1.5) tr.push({ x: src.x, y: src.y, t: now });
    if (tr.length > 1) {
      g.save(); g.lineCap = 'round';
      for (let i = 1; i < tr.length; i++) {
        const a = 1 - (now - tr[i].t) / 160;
        if (fx === 'lightning') { g.strokeStyle = `rgba(140,220,255,${a})`; g.shadowColor = '#7fdbff'; g.shadowBlur = 14; g.lineWidth = 2 + a * 2; g.beginPath(); g.moveTo(tr[i - 1].x, tr[i - 1].y); g.lineTo((tr[i - 1].x + tr[i].x) / 2 + (Math.random() - 0.5) * 18, (tr[i - 1].y + tr[i].y) / 2 + (Math.random() - 0.5) * 18); g.lineTo(tr[i].x, tr[i].y); g.stroke(); }
        else { g.strokeStyle = `rgba(220,240,255,${a * 0.8})`; g.lineWidth = a * 12; g.beginPath(); g.moveTo(tr[i - 1].x, tr[i - 1].y); g.lineTo(tr[i].x, tr[i].y); g.stroke(); }
      }
      g.restore();
    }
  }
  const ps = st.trailParts = st.trailParts.filter((q) => (q.life -= dt) > 0);
  for (const q of ps) {
    q.x += q.vx * dt; q.y += q.vy * dt; q.rot += dt * 3; const a = q.life / q.max;
    g.save(); g.globalAlpha = a; g.translate(q.x, q.y);
    if (fx === 'fire') { const r = q.size * (0.5 + a * 0.6), gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, 'rgba(255,250,200,1)'); gr.addColorStop(0.4, 'rgba(255,170,40,.9)'); gr.addColorStop(1, 'rgba(220,40,10,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }
    else if (fx === 'sparkle') { g.rotate(q.rot); g.fillStyle = `hsl(${45 + q.hue * 40} 100% 80%)`; g.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? q.size * 0.3 : q.size; g.lineTo(Math.cos((k * Math.PI) / 4) * r, Math.sin((k * Math.PI) / 4) * r); } g.fill(); }
    else if (fx === 'bubbles') { g.strokeStyle = 'rgba(200,235,255,.9)'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, q.size, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(-q.size * 0.35, -q.size * 0.35, q.size * 0.2, 0, 7); g.fill(); }
    else if (fx === 'leaves') { g.rotate(q.rot); g.fillStyle = `hsl(${95 + q.hue * 40} 55% 42%)`; g.beginPath(); g.ellipse(0, 0, q.size, q.size * 0.45, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,40,0,.4)'; g.beginPath(); g.moveTo(-q.size, 0); g.lineTo(q.size, 0); g.stroke(); }
    else if (fx === 'hearts') { const s = q.size / 10; g.scale(s, s); g.fillStyle = '#ff5c8a'; g.beginPath(); g.moveTo(0, 3); g.bezierCurveTo(-10, -4, -5, -11, 0, -5); g.bezierCurveTo(5, -11, 10, -4, 0, 3); g.fill(); }
    g.restore();
  }
}
function spatula(g, x, y, S) {
  g.save(); g.translate(x, y); g.rotate(Math.PI - 0.25);
  g.fillStyle = '#1e1a18'; rr(g, -S * 0.02, -S * 0.012, S * 0.12, S * 0.024, 6); g.fill();
  const m = g.createLinearGradient(0, -S * 0.04, 0, S * 0.04); m.addColorStop(0, '#e6ebef'); m.addColorStop(1, '#8d97a1');
  g.fillStyle = '#aab2ba'; g.fillRect(S * 0.1, -S * 0.006, S * 0.08, S * 0.012);
  g.fillStyle = m; rr(g, S * 0.18, -S * 0.05, S * 0.1, S * 0.1, 8); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.25)'; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(S * 0.2, -S * 0.03 + k * S * 0.02); g.lineTo(S * 0.26, -S * 0.03 + k * S * 0.02); g.stroke(); }
  g.restore();
}

// Score marks the knife left in the board: a dark groove with a light lip.
function drawMarks(g, st) {
  g.save(); g.lineCap = 'round';
  for (const m of st.marks) {
    g.strokeStyle = 'rgba(60,30,12,.8)'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(m.ax, m.ay); g.lineTo(m.bx, m.by); g.stroke();
    g.strokeStyle = 'rgba(255,240,215,.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(m.ax + 1.5, m.ay + 1.5); g.lineTo(m.bx + 1.5, m.by + 1.5); g.stroke();
  }
  g.restore();
}

// Flames shooting up from the station; an extinguisher slides in and smothers them.
function drawFire(g, W, H, S, st) {
  const f = st.fire, t = performance.now(), age = (t - f.t0) / 1000, out = f.ext ? clamp((t - f.ext) / 900, 0, 1) : 0;
  const cx = (f.station - st.camX) * W + W / 2, cy = CY(H) - S * 0.02, grow = Math.min(1, age * 4), k = grow * (1 - out);
  g.save(); g.globalCompositeOperation = 'lighter';
  const glow = g.createRadialGradient(cx, cy, 0, cx, cy, S * 0.22); glow.addColorStop(0, `rgba(255,170,40,${0.55 * k})`); glow.addColorStop(1, 'rgba(255,80,0,0)'); g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, S * 0.22, 0, 7); g.fill();
  for (let i = 0; i < 14; i++) {
    const base = cy + Math.cos(i * 1.7) * S * 0.07, ph = t / 1000 * (6 + i % 5) + i * 1.9, x = cx + Math.sin(i * 2.4) * S * 0.12, h = S * (0.22 + 0.16 * Math.abs(Math.sin(ph))) * k, w = S * (0.05 + 0.03 * Math.sin(ph * 1.3));
    const gr = g.createLinearGradient(0, base, 0, base - h); gr.addColorStop(0, 'rgba(255,240,120,.9)'); gr.addColorStop(0.45, 'rgba(255,120,20,.75)'); gr.addColorStop(1, 'rgba(200,20,0,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, base); g.quadraticCurveTo(x - w * 1.2, base - h * 0.5, x + Math.sin(ph) * w, base - h); g.quadraticCurveTo(x + w * 1.2, base - h * 0.5, x + w, base); g.quadraticCurveTo(x, base + w * 0.8, x - w, base); g.fill();
  }
  g.restore();
  if (f.ext) { // extinguisher from the right + a cone of white foam
    const u = clamp((t - f.ext) / 250, 0, 1), ex = W + S * 0.1 - u * S * 0.42, ey = cy - S * 0.08;
    g.save(); g.translate(ex, ey);
    g.fillStyle = '#d62828'; rr(g, 0, -S * 0.05, S * 0.11, S * 0.3, S * 0.04); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; rr(g, S * 0.015, -S * 0.03, S * 0.02, S * 0.24, 6); g.fill();
    g.fillStyle = '#222'; rr(g, S * 0.03, -S * 0.09, S * 0.05, S * 0.05, 4); g.fill();
    g.strokeStyle = '#222'; g.lineWidth = S * 0.014; g.beginPath(); g.moveTo(S * 0.05, -S * 0.08); g.quadraticCurveTo(-S * 0.04, -S * 0.12, -S * 0.07, -S * 0.04); g.stroke();
    g.restore();
    for (let i = 0; i < 48; i++) {
      const q = ((t / 500 + i / 48) % 1), sx = ex - S * 0.07, sy = ey - S * 0.04, tx = cx + (Math.sin(i * 7.1) * S * 0.12), ty = cy - S * 0.08 + Math.cos(i * 3.3) * S * 0.08;
      g.fillStyle = `rgba(245,250,255,${0.95 * (1 - q * 0.7)})`; g.beginPath(); g.arc(lerp(sx, tx, q), lerp(sy, ty, q), S * (0.015 + q * 0.05), 0, 7); g.fill();
    }
  }
}
function drawFireLabel(g, W, H, f) {
  const t = performance.now(), age = (t - f.t0) / 1000, a = f.ext ? clamp(1 - (t - f.ext) / 900, 0, 1) : 1, s = 1 + Math.max(0, 0.4 - age) * 1.5;
  g.save(); g.globalAlpha = a; g.translate(W * 0.17, H * 0.42); g.rotate(-0.08 + Math.sin(t / 60) * 0.02 * (f.ext ? 0 : 1)); g.scale(s, s);
  g.textAlign = 'center'; g.font = '900 64px Fredoka, sans-serif'; g.lineWidth = 10; g.strokeStyle = '#2b0000'; g.strokeText('FIRE!', 0, 0); g.fillStyle = '#ff2d2d'; g.fillText('FIRE!', 0, 0);
  g.font = '800 30px Fredoka, sans-serif'; g.lineWidth = 7; g.strokeText('-100', 0, 44); g.fillStyle = '#ff6b6b'; g.fillText('-100', 0, 44);
  g.restore();
}

// ---------------------------------------------------------------- data-driven stations (dishes with a `look`)
const CHOPPED = { onion: 'onionBits', tomato: 'tomatoSlice', pork: 'pastor', pineapple: 'pineBits', guanciale: 'guancialeBits', chives: 'chivesBits', chicken: 'chickenBits', beef: 'beefStrips', scallion: 'scallionBits', picanha: 'picanha', picanhaCooked: 'picanhaSlices', salmon: 'salmon', cucumber: 'cucumber', roll: 'makiRow', lobster: 'lobsterBits' };
const ITEM_SIZE = { roll: 0.2, salmon: 0.16, beef: 0.15, pork: 0.14, chives: 0.16, scallion: 0.16, cucumber: 0.16, lobster: 0.15, picanha: 0.15, picanhaCooked: 0.15, guanciale: 0.13, skewer: 0.15 };
const seen = (st, id) => st.done.has(id) || st.active === id;
const cookedness = (st) => { const s = st.steps.filter((x) => x.station === 'stove'); return s.length ? s.filter((x) => st.done.has(x.id)).length / s.length : 0; };
const at = (g, x, y, fn) => { g.save(); g.translate(x, y); fn(); g.restore(); };

function lookBoard(g, S, st) {
  const sw = st.steps.filter((s) => s.game === 'swipe'), act = st.steps.find((s) => s.id === st.active);
  const cur = act?.game === 'swipe' ? act : sw.find((s) => !st.done.has(s.id));
  // already-cut ingredients wait in little piles on the left; garnish sits on the right
  sw.filter((s) => st.done.has(s.id)).slice(-3).forEach((s, i) => at(g, -S * 0.29, -S * 0.12 + i * S * 0.12, () => drawFood(g, CHOPPED[s.params.item] ?? s.params.item, S * 0.05, 0, 6)));
  (st.look.board ?? []).forEach((k, i) => at(g, S * 0.29, -S * 0.1 + i * S * 0.13, () => drawFood(g, k, S * 0.05)));
  if (act?.station === 'board' && act.params.show) return shadowed(g, 10, 4, () => drawFood(g, act.params.show, S * (ITEM_SIZE[act.params.show] ?? 0.13), 0.2, 8));
  if (!cur) return;
  shadowed(g, 10, 4, () => drawFood(g, cur.params.item, S * (ITEM_SIZE[cur.params.item] ?? 0.13)));
  // each finished cut leaves a seam through the food, on the same line you were shown
  const n = cur.params.cuts, L = S * 0.26;
  for (let k = 0; k < n; k++) {
    if (!st.cutT[`${cur.id}${k}`]) continue;
    const x = (k - (n - 1) / 2) * L * 0.55, tl = 0.25 * (k % 2 ? -1 : 1), dx = Math.sin(tl) * L / 2, dy = Math.cos(tl) * L / 2;
    g.lineCap = 'round'; g.strokeStyle = '#b98350'; g.lineWidth = 5; g.beginPath(); g.moveTo(x - dx, -dy); g.lineTo(x + dx, dy); g.stroke();
    g.strokeStyle = 'rgba(60,30,10,.55)'; g.lineWidth = 1.2; g.stroke();
  }
}

function lookCook(g, S, st, py, heat, flipU, t, dt) {
  const ck = st.look.cook ?? { vessel: 'pan', items: [] }, R = S * 0.17, c = cookedness(st);
  const steel = (x, y, w, h, r) => { const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, '#5a5d62'); gr.addColorStop(1, '#2a2c30'); g.fillStyle = gr; rr(g, x, y, w, h, r); g.fill(); };
  // the vessel
  if (ck.vessel === 'pot') {
    shadowed(g, 18, 8, () => { g.fillStyle = '#8c949b'; g.beginPath(); g.arc(0, py, S * 0.2, 0, 7); g.fill(); });
    for (const s of [-1, 1]) { g.fillStyle = '#5e656b'; rr(g, s * S * 0.2 - (s > 0 ? 0 : S * 0.05), py - S * 0.018, S * 0.05, S * 0.036, 8); g.fill(); }
    const rim = g.createLinearGradient(-S * 0.2, py - S * 0.2, S * 0.2, py + S * 0.2); rim.addColorStop(0, '#f2f4f6'); rim.addColorStop(0.5, '#9ea6ad'); rim.addColorStop(1, '#e1e5e9');
    g.fillStyle = rim; g.beginPath(); g.arc(0, py, S * 0.2, 0, 7); g.fill();
    g.fillStyle = ck.liquid ?? '#cfe6ee'; g.beginPath(); g.arc(0, py, S * 0.178, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.ellipse(-S * 0.05, py - S * 0.07, S * 0.09, S * 0.03, -0.5, 0, 7); g.fill();
    const bub = Math.round(heat * 14);
    for (let k = 0; k < bub; k++) { const ph = (t * (0.8 + (k % 5) * 0.2) + k * 0.37) % 1, a = k * 2.399, d = ((k * 37) % 100) / 100 * S * 0.15; g.strokeStyle = `rgba(255,255,255,${0.6 * (1 - ph)})`; g.lineWidth = 1.5; g.beginPath(); g.arc(Math.cos(a) * d, py + Math.sin(a) * d, 2 + ph * 6, 0, 7); g.stroke(); }
    if (heat > 0.5) emit(st, 1, (Math.random() - 0.5) * S * 0.25, py - S * 0.05, 'steam', S * 0.04, LOW ? 4 : 12, dt);
  } else if (ck.vessel === 'griddle' || ck.vessel === 'grill') {
    const w = S * 0.56, h = S * 0.4, round = ck.round;
    if (ck.fire && heat > 0.05) { const gl = g.createRadialGradient(0, py, S * 0.05, 0, py, S * 0.32); gl.addColorStop(0, `rgba(255,140,40,${0.8 * heat})`); gl.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = gl; g.beginPath(); g.arc(0, py, S * 0.32, 0, 7); g.fill(); }
    shadowed(g, 18, 8, () => { if (round) { g.fillStyle = '#2a2c30'; g.beginPath(); g.arc(0, py, S * 0.22, 0, 7); g.fill(); } else steel(-w / 2, py - h / 2, w, h, 12); });
    if (ck.vessel === 'grill') { // grate bars over glowing coals
      g.save(); if (round) { g.beginPath(); g.arc(0, py, S * 0.2, 0, 7); g.clip(); } else { rr(g, -w / 2 + 8, py - h / 2 + 8, w - 16, h - 16, 8); g.clip(); }
      const coal = g.createRadialGradient(0, py, 4, 0, py, S * 0.3); coal.addColorStop(0, `rgb(${120 + 135 * heat},${40 + 60 * heat},20)`); coal.addColorStop(1, '#1a0c06'); g.fillStyle = coal; g.fillRect(-w, py - h, w * 2, h * 2);
      g.strokeStyle = '#3a3a3e'; g.lineWidth = S * 0.012; for (let x = -w / 2; x < w / 2; x += S * 0.035) { g.beginPath(); g.moveTo(x, py - h); g.lineTo(x, py + h); g.stroke(); }
      g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1.5; for (let x = -w / 2; x < w / 2; x += S * 0.035) { g.beginPath(); g.moveTo(x - 2, py - h); g.lineTo(x - 2, py + h); g.stroke(); }
      g.restore();
      if (heat > 0.4) emit(st, 1, (Math.random() - 0.5) * S * 0.3, py + (Math.random() - 0.5) * S * 0.2, 'spark', 2, (LOW ? 8 : 24) * heat, dt);
    } else { g.fillStyle = 'rgba(255,255,255,.05)'; rr(g, -w / 2 + 10, py - h / 2 + 10, w - 20, h * 0.3, 8); g.fill(); g.fillStyle = 'rgba(90,60,30,.25)'; g.fillRect(-w / 2 + 10, py + h / 2 - 22, w - 20, 10); }
  } else { // pan / comal (a flat disc with no walls)
    const comal = ck.vessel === 'comal';
    const handle = g.createLinearGradient(0, py - 10, 0, py + 10); handle.addColorStop(0, '#3a3a3e'); handle.addColorStop(1, '#141416');
    shadowed(g, 18, 8, () => { g.fillStyle = handle; rr(g, S * 0.16, py - S * 0.022, comal ? S * 0.1 : S * 0.27, S * 0.044, S * 0.022); g.fill(); g.fillStyle = '#18181a'; g.beginPath(); g.arc(0, py, S * (comal ? 0.21 : 0.2), 0, 7); g.fill(); });
    const base = g.createRadialGradient(-S * 0.05, py - S * 0.06, 2, 0, py, S * 0.18); base.addColorStop(0, comal ? '#4a4038' : '#3b3b40'); base.addColorStop(1, '#151517');
    g.fillStyle = base; g.beginPath(); g.arc(0, py, S * (comal ? 0.2 : 0.178), 0, 7); g.fill();
  }
  // pours land in the vessel while you hold them
  for (const s of st.steps) if (s.game === 'pour' && s.station === 'stove' && st.active === s.id) { const p = st.prog[s.id] ?? 0; g.globalAlpha = 0.9; g.fillStyle = s.params.color ?? '#d9a066'; g.beginPath(); g.arc(0, py, R * Math.sqrt(clamp(p, 0.05, 1)), 0, 7); g.fill(); g.globalAlpha = 1; }
  // contents, flipping with the flip step
  const lift = flipU < 1 ? Math.sin(Math.PI * flipU) * S * 0.2 : 0, sy = flipU < 1 ? Math.cos(Math.PI * flipU) : 1;
  g.save(); g.translate(0, py - lift); g.scale(1, Math.max(0.08, Math.abs(sy)));
  for (const it of ck.items ?? []) {
    if (!seen(st, it.from)) continue;
    if (it.spread) drawFood(g, it.kind, R * 0.95, c, it.n);
    else if ((it.n ?? 1) > 1) for (let i = 0; i < it.n; i++) at(g, (i - (it.n - 1) / 2) * R * 0.95, 0, () => drawFood(g, it.kind, R * 0.42, c));
    else drawFood(g, it.kind, R * 0.85, c);
  }
  g.restore();
  if (heat > 0.3 && (ck.items ?? []).some((it) => seen(st, it.from))) emit(st, 1, (Math.random() - 0.5) * S * 0.2, py - S * 0.04, 'smoke', S * 0.05, LOW ? 3 : 8, dt);
}

function lookPrep(g, S, st, t) {
  const pr = st.look.prep, sv = st.look.serve, R = S * 0.2;
  const vessel = (kind, color) => {
    if (kind === 'plate') { plate(g, R); if (color) { g.strokeStyle = color; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R * 0.93, 0, 7); g.stroke(); } }
    else if (kind === 'bowl' || kind === 'hangiri') {
      const rim = kind === 'hangiri' ? '#c89a62' : color ?? '#f4f2ea';
      shadowed(g, 20, 8, () => { g.fillStyle = rim; g.beginPath(); g.arc(0, 0, R * 1.05, 0, 7); g.fill(); });
      if (kind === 'hangiri') { g.strokeStyle = '#7a5530'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, R * 1.0, 0, 7); g.stroke(); }
      const inner = g.createRadialGradient(R * 0.2, R * 0.2, 2, 0, 0, R * 0.92); inner.addColorStop(0, '#ffffff'); inner.addColorStop(1, '#dcd8cf'); g.fillStyle = kind === 'hangiri' ? '#e8d2a8' : inner; g.beginPath(); g.arc(0, 0, R * 0.92, 0, 7); g.fill();
    } else if (kind === 'basket') {
      shadowed(g, 20, 8, () => { g.fillStyle = '#c8201a'; rr(g, -R * 1.2, -R, R * 2.4, R * 2, 18); g.fill(); });
      g.save(); rr(g, -R * 1.08, -R * 0.88, R * 2.16, R * 1.76, 12); g.clip(); g.fillStyle = '#fff'; g.fillRect(-R * 2, -R * 2, R * 4, R * 4); g.fillStyle = '#e63946'; for (let x = -R * 1.2; x < R * 1.2; x += R * 0.24) for (let y = -R; y < R; y += R * 0.24) if (((x + y) / (R * 0.24)) % 2 === 0) g.fillRect(x, y, R * 0.12, R * 0.12); g.restore();
    } else if (kind === 'board') {
      shadowed(g, 20, 8, () => { g.fillStyle = '#8a5a2e'; rr(g, -R * 1.35, -R * 0.95, R * 2.7, R * 1.9, 20); g.fill(); });
      g.fillStyle = TEX.wood; rr(g, -R * 1.3, -R * 0.9, R * 2.6, R * 1.8, 18); g.fill();
    } else { // slate
      shadowed(g, 20, 8, () => { g.fillStyle = '#1c1d20'; rr(g, -R * 1.4, -R * 0.75, R * 2.8, R * 1.5, 8); g.fill(); });
      g.fillStyle = 'rgba(255,255,255,.05)'; rr(g, -R * 1.35, -R * 0.7, R * 2.7, R * 0.3, 6); g.fill();
    }
  };
  // before plating: the prep bowl (whisked eggs, seasoned sushi rice)
  if (pr && seen(st, pr.from) && !seen(st, pr.until)) {
    vessel(pr.vessel);
    g.fillStyle = pr.liquid; g.beginPath(); g.arc(0, 0, R * 0.8, 0, 7); g.fill();
    if (pr.grains) { seed = 3; for (let k = 0; k < 140; k++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * R * 0.78; g.fillStyle = 'rgba(210,205,190,.9)'; g.beginPath(); g.ellipse(Math.cos(a) * d, Math.sin(a) * d, 3, 1.4, a, 0, 7); g.fill(); } }
    else { const sw = (st.whisk ?? 0) + t; g.strokeStyle = 'rgba(255,240,180,.7)'; g.lineWidth = 2; g.beginPath(); for (let k = 0; k < 30; k++) { const a = k * 0.45 + sw, rr2 = (k / 30) * R * 0.7; g.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } g.stroke(); }
    return;
  }
  if (!sv) return;
  vessel(sv.vessel, sv.color);
  // layers build up while their step runs; a dish's layers that share a step appear one after another
  const groups = {}; for (const l of sv.layers) (groups[l[1]] ??= []).push(l);
  let stack = 0;
  for (const [kind, stepId, n] of sv.layers) {
    const grp = groups[stepId], j = grp.findIndex((l) => l[0] === kind), p = st.done.has(stepId) ? 1 : st.prog[stepId] ?? 0;
    if (p < (j + 0.5) / grp.length && !(grp.length === 1 && p > 0)) continue;
    g.save(); g.globalAlpha = grp.length === 1 ? clamp(p * 2, 0, 1) : 1;
    if (sv.vessel === 'basket' || kind.startsWith('bun')) { g.translate(0, -stack * S * 0.006); stack++; } // stacked layers peek out
    drawFood(g, kind, R * (n ? 0.75 : 0.8), 1, n);
    g.restore();
  }
}
