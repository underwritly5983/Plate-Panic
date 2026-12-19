// Food Fight (freestyle only), seen from above on a giant plate. Mouse aims, W/A/S/D move on screen, Shift sprints on stamina,
// E or click slaps, F or right-click blocks (0.5 s, 1 s cooldown; a blocked punch dizzies the critic for 1 s).
// Hits knock fighters back; slam into the plate's rim and it flings you back across. Ingredients fall from the sky, and a
// giant fork or knife takes bites out of the plate, so the arena shrinks. The winning punch is an uppercut into space.
import { drawTop } from './people2d.js';
import { drawFood } from './foods.js';
import { sfx, previewVoice } from './audio.js';

export const FIGHT_LEVELS = {
  easy:   { label: 'Easy',   restaurant: 'burger', hits: 10, dmg: 8,  size: 1.0,  speed: 2.0, windup: 0.75, rest: 1.6 },
  normal: { label: 'Normal', restaurant: 'bistro', hits: 15, dmg: 12, size: 1.18, speed: 2.4, windup: 0.6,  rest: 1.25 },
  hard:   { label: 'Hard',   restaurant: 'curry',  hits: 20, dmg: 17, size: 1.36, speed: 2.8, windup: 0.48, rest: 0.95 },
};
export const GLOVES = { red: '#d62828', blue: '#1d4ed8', gold: '#e9b949', teal: '#2a9d8f', pink: '#ff70a6', black: '#262626' };

const TAUNTS = ['Is that all you\'ve got?!', 'My grandma hits harder!', 'This is for the soup!', 'You call that seasoning?!', 'Come here!', 'I\'ll review YOUR FACE!', 'Zero stars!', 'Stand still!', 'You\'re overcooked!', 'Raw! Like your steak!', 'Back to culinary school!', 'I want a refund!'];
const OUCH = ['Ow! Lucky shot!', 'Hey!', 'Oof!', 'Cheap shot!', 'You\'ll pay for that!'];
const GLOAT = ['Ha!', 'Taste that!', 'Delicious!', 'Seasoned!'];
const CROWD = ['YEAH! GET EM!', 'OOOOH!', 'KNOCK HIM OUT!', 'FOOD FIGHT!', 'BOOOO!', 'THAT\'S GOTTA HURT!', 'HIT HIM AGAIN!', 'BLOCK! BLOCK!', 'GO CHEF GO!', 'SERVE HIM!'];
const DROP_KINDS = ['tomato', 'egg', 'onion', 'patty', 'lobster', 'pineapple', 'cheese', 'lemon', 'salmon', 'naan', 'chicken', 'beef'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// ---- the plate: its edge is a radius per angle, so bites and slices can carve it
export const PLATE_R = 3.4, PLATE_MIN = 1.7, SEGS = 96;
export const makePlate = () => new Array(SEGS).fill(PLATE_R);
export function edgeAt(rad, a) {
  const u = ((a / (2 * Math.PI)) % 1 + 1) % 1 * SEGS, i = Math.floor(u) % SEGS, f = u - Math.floor(u);
  return rad[i] * (1 - f) + rad[(i + 1) % SEGS] * f;
}
// A fork bite: a round chunk centred on the edge at angle a. A knife: a straight slice `depth` deep, square to angle a.
export function carve(rad, kind, a, size) {
  const e = edgeAt(rad, a), cx = Math.cos(a) * e, cy = Math.sin(a) * e;
  for (let i = 0; i < SEGS; i++) {
    const th = (i / SEGS) * 2 * Math.PI, ux = Math.cos(th), uy = Math.sin(th);
    let t = Infinity;
    if (kind === 'fork') { const b = ux * cx + uy * cy, disc = b * b - e * e + size * size; if (disc >= 0 && b > 0) t = b - Math.sqrt(disc); }
    else { const c = Math.cos(th - a); if (c > 0.05) t = (e - size) / c; }
    if (t < rad[i]) rad[i] = Math.max(PLATE_MIN, t);
  }
}

export function runFight(canvas, { chef, critic, level = 'easy', gloves = GLOVES.red, low = false, flashing = true }) {
  const L = FIGHT_LEVELS[level], g = canvas.getContext('2d'), VIEW = 7.9, RIM = 0.5;
  canvas.hidden = false; canvas.style.cursor = 'none';
  let W = 0, H = 0, dpr = 1, m = 60, cx = 0, cy = 0;
  const resize = () => { dpr = low ? 0.75 : Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; canvas.width = W * dpr; canvas.height = H * dpr; m = Math.min(W * 0.62, H * 0.7) / VIEW; cx = W / 2; cy = H / 2 + H * 0.03; };
  resize(); addEventListener('resize', resize);
  const plate = makePlate();
  const me = { x: -1.6, y: 0.6, kx: 0, ky: 0, r: 0.3, ang: 0, hp: 100, stam: 100, tired: false, walk: 0, punch: null, punchCd: 0, side: 1, block: 0, blockCd: 0, hurt: 0 };
  const foe = { x: 1.6, y: -0.6, kx: 0, ky: 0, r: 0.3 * L.size, ang: Math.PI, state: 'move', t: 0, cd: 1.5, circle: 1, walk: 0, stun: 0, flinch: 0, side: 1, hits: 0, say: null, sayT: 0, nextSay: 2.5, gone: false };
  const keys = new Set(); let mouse = [W * 0.7, H / 2], mouseDown = false, clickT = -9, showKeys = true;
  let shake = 0, flash = 0, banner = { text: 'ROUND 1', t: 0 }, phase = 'intro', clock = 0, parries = 0, taken = 0, fin = null;
  const shouts = []; let nextShout = 2;
  const pops = [], drops = [], splats = [], sparks = [], dust = [], tools = []; let nextDrop = 6, nextTool = 13, dustT = 0;
  const burst = (x, y, col, n = 10) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 1.5 + Math.random() * 2.5; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.35 + Math.random() * 0.2, col }); } };
  const toScreen = (x, y) => [cx + x * m, cy + y * m];
  const say = (who, text) => { who.say = text; who.sayT = 2; previewVoice(critic.voice, Math.min(1.4, text.length * 0.05)); };
  const shout = (text) => shouts.push({ text: text ?? pick(CROWD), a: Math.random() * Math.PI * 2, t: 2.2 });
  const dist = () => Math.hypot(foe.x - me.x, foe.y - me.y);

  // damage helpers shared by punches, falling food and cutlery
  function hurtMe(dmg, from, label) {
    if (me.block > 0) { sfx('block'); pops.push({ text: 'BLOCKED!', x: me.x, y: me.y - 0.6, t: 0.9, col: '#8ecae6' }); return false; }
    me.hp -= dmg; taken += dmg; me.hurt = 0.35; sfx('ouch'); burst(me.x, me.y, '#ff8fa3'); shake = Math.max(shake, 0.8);
    pops.push({ text: `-${dmg}`, x: me.x, y: me.y - 0.5, t: 0.9, col: '#ff4d4d' }); if (label) shout(label);
    if (me.hp <= 0) { me.hp = 0; finish(false); }
    return true;
  }
  function hurtFoe(n, line) {
    foe.hits = Math.min(L.hits, foe.hits + n); foe.flinch = 0.5; sfx('ooh'); if (line) say(foe, line);
    pops.push({ text: `+${n} SLAPS!`, x: foe.x, y: foe.y - 0.6, t: 1, col: '#ffd60a' });
    if (foe.hits >= L.hits) finish(true);
  }
  const knock = (o, a, v) => { o.kx += Math.cos(a) * v; o.ky += Math.sin(a) * v; };
  // stay on the plate; hit the rim hard enough and it flings you back across
  function keepIn(o) {
    const d = Math.hypot(o.x, o.y), a = Math.atan2(o.y, o.x), lim = edgeAt(plate, a) - o.r;
    if (d <= lim) return;
    const nx = Math.cos(a), ny = Math.sin(a), out = o.kx * nx + o.ky * ny;
    o.x = nx * lim; o.y = ny * lim;
    if (out > 2.2) { // the rim springs you back
      o.kx = (o.kx - 2 * out * nx) * 1.35; o.ky = (o.ky - 2 * out * ny) * 1.35;
      sfx('boing'); burst(o.x + nx * o.r, o.y + ny * o.r, '#ffffff', 12); shake = Math.max(shake, 0.6); pops.push({ text: 'BOING!', x: o.x, y: o.y - 0.5, t: 0.8, col: '#bde0fe' });
      if (o === foe) foe.flinch = 0.6; shout(pick(['OFF THE RIM!', 'BOING!', 'PINBALL!']));
    } else if (out > 0) { o.kx -= out * nx; o.ky -= out * ny; }
  }

  function land(d) { // falling ingredient: two slaps' worth to whoever is under it
    sfx('punch'); shake = Math.max(shake, 0.6); splats.push({ x: d.x, y: d.y, kind: d.kind, t: 4, rot: d.spin }); burst(d.x, d.y, '#ffd166', 14);
    if (Math.hypot(me.x - d.x, me.y - d.y) < 0.6) hurtMe(2 * L.dmg, null, pick(['OUCH!', 'HEADS UP!', 'SPLAT!']));
    if (phase !== 'end' && Math.hypot(foe.x - d.x, foe.y - d.y) < 0.6 + 0.12 * L.size) { hurtFoe(2, pick(['MY HAIR!', 'Who threw that?!', 'Is that a TOMATO?!'])); shout(pick(['BULLSEYE!', 'FROM THE SKY!'])); }
  }
  function strike(tl) { // fork or knife comes down: carve the plate, hurt anyone standing in the bitten part
    const was = [me, foe].map((o) => edgeAt(plate, Math.atan2(o.y, o.x)));
    carve(plate, tl.kind, tl.a, tl.size);
    sfx('punch'); sfx('chop'); shake = 1; burst(Math.cos(tl.a) * tl.e, Math.sin(tl.a) * tl.e, '#f1faee', 18);
    for (const [k, o] of [me, foe].entries()) {
      const now = edgeAt(plate, Math.atan2(o.y, o.x));
      if (now < was[k] - 0.01 && Math.hypot(o.x, o.y) > now - o.r - 0.15) {
        if (o === me) hurtMe(2 * L.dmg, null, tl.kind === 'fork' ? 'FORKED!' : 'SLICED!'); else hurtFoe(2, tl.kind === 'fork' ? 'NOT THE FORK!' : 'MY TIE!');
        knock(o, Math.atan2(-o.y, -o.x), 5); // shoved back onto the plate
      }
    }
    shout(tl.kind === 'fork' ? 'IT\'S EATING THE PLATE!' : 'CHOP CHOP!');
  }

  const onKey = (e) => {
    const k = e.code; if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'KeyE', 'KeyF', 'KeyH', 'Space'].includes(k)) e.preventDefault();
    if (e.type === 'keydown') { if (!keys.has(k)) { if (k === 'KeyH') showKeys = !showKeys; if (phase === 'fight') { if (k === 'KeyE') slap(); if (k === 'KeyF') block(); } } keys.add(k); } else keys.delete(k);
  };
  const onMove = (e) => { mouse = [e.clientX, e.clientY]; };
  const onDown = (e) => { mouseDown = true; clickT = performance.now(); if (phase === 'fight') e.button === 2 ? block() : slap(); };
  const onUp = () => { mouseDown = false; };
  const noMenu = (e) => e.preventDefault();
  addEventListener('keydown', onKey); addEventListener('keyup', onKey); addEventListener('mousemove', onMove); addEventListener('mouseup', onUp); canvas.addEventListener('mousedown', onDown); canvas.addEventListener('contextmenu', noMenu);
  // phones: a thumb stick anywhere on the left (push far to run), SLAP and BLOCK on the right; you always face the critic
  let touchMode = matchMedia('(pointer: coarse)').matches, stick = null;
  const btns = () => { const r = Math.max(38, Math.min(58, W * 0.11)); return { slap: [W - r * 1.5, H - r * 1.9, r], block: [W - r * 3.5, H - r * 1.1, r * 0.78] }; };
  const setStick = () => {
    for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft']) keys.delete(k);
    if (!stick) return;
    const dx = stick.x - stick.x0, dy = stick.y - stick.y0, d = Math.hypot(dx, dy), c = dx / d, s = dy / d;
    if (d < 14) return;
    if (c > 0.38) keys.add('KeyD'); if (c < -0.38) keys.add('KeyA'); if (s > 0.38) keys.add('KeyS'); if (s < -0.38) keys.add('KeyW');
    if (d > 62) keys.add('ShiftLeft');
  };
  const onTouch = (e) => {
    if (e.pointerType === 'mouse') return;
    e.preventDefault(); touchMode = true; // preventDefault also stops the fake mouse click that would slap
    if (e.type === 'pointerdown') {
      const b = btns(), hit = ([x, y, r]) => Math.hypot(e.clientX - x, e.clientY - y) < r * 1.3;
      if (hit(b.slap)) { if (phase === 'fight') slap(); clickT = performance.now(); return; }
      if (hit(b.block)) { if (phase === 'fight') block(); return; }
      if (!stick && e.clientX < W * 0.6) stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
    } else if (stick?.id === e.pointerId) {
      if (e.type === 'pointermove') { stick.x = e.clientX; stick.y = e.clientY; } else stick = null;
    }
    setStick();
  };
  const TOUCH_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'];
  for (const t of TOUCH_EVENTS) canvas.addEventListener(t, onTouch);
  canvas.style.touchAction = 'none';

  function slap() { if (me.punch || me.punchCd > 0 || me.block) return; me.side = -me.side; me.punch = { side: me.side, u: 0, landed: false }; me.punchCd = 0.38; sfx('whoosh'); }
  function block() { if (me.blockCd > 0 || me.block) return; me.block = 0.5; me.blockCd = 1.5; } // 0.5 s up, then a 1 s cooldown

  function update(dt) {
    clock += dt; if (banner) banner.t += dt; shake = Math.max(0, shake - dt * 3); flash = Math.max(0, flash - dt * 3);
    for (const s of shouts) s.t -= dt; while (shouts.length && shouts[0].t <= 0) shouts.shift();
    for (const p of pops) { p.t -= dt; p.y -= dt * 0.8; } while (pops.length && pops[0].t <= 0) pops.shift();
    for (const p of sparks) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; } for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].t <= 0) sparks.splice(i, 1);
    for (const p of dust) p.t -= dt; while (dust.length && dust[0].t <= 0) dust.shift();
    for (const p of splats) p.t -= dt; while (splats.length && splats[0].t <= 0) splats.shift();
    if (phase === 'intro' && banner) { if (banner.t > 0.9 && banner.text === 'ROUND 1') { banner = { text: 'FIGHT!', t: 0 }; sfx('bell'); } if (banner.text === 'FIGHT!' && banner.t > 0.7) { phase = 'fight'; banner = null; } }
    if (phase === 'finisher') { fin.t += dt; if (fin.t > 0.45 && !fin.launched) { fin.launched = true; sfx('launch'); } if (fin.t > 2.0 && !fin.ding) { fin.ding = true; sfx('twinkle'); } if (fin.t > 2.7) { foe.gone = true; finish(true, true); } return; }
    if (phase === 'end') return;
    if (touchMode) mouse = toScreen(foe.x, foe.y);
    const [sx, sy] = toScreen(me.x, me.y), mdx = mouse[0] - sx, mdy = mouse[1] - sy;
    if (Math.hypot(mdx, mdy) > 12) me.ang = Math.atan2(mdy, mdx);
    let fx = 0, fy = 0;
    if (phase === 'fight') { if (keys.has('KeyD')) fx += 1; if (keys.has('KeyA')) fx -= 1; if (keys.has('KeyS')) fy += 1; if (keys.has('KeyW')) fy -= 1; }
    const moving = fx || fy, run = moving && (keys.has('ShiftLeft') || keys.has('ShiftRight')) && !me.tired && me.stam > 0;
    if (run) { me.stam -= 32 * dt; if (me.stam <= 0) { me.stam = 0; me.tired = true; } } else { me.stam = Math.min(100, me.stam + (moving ? 12 : 20) * dt); if (me.tired && me.stam > 30) me.tired = false; }
    const sp = (run ? 4.8 : 2.6) * (me.block ? 0.5 : 1) * (me.hurt > 0 ? 0.6 : 1);
    if (moving) { const n = Math.hypot(fx, fy); me.x += (fx / n) * sp * dt; me.y += (fy / n) * sp * dt; me.walk += dt * (run ? 14 : 9); }
    if (run && (dustT -= dt) <= 0) { dustT = 0.07; dust.push({ x: me.x - (fx / Math.hypot(fx, fy)) * 0.2, y: me.y - (fy / Math.hypot(fx, fy)) * 0.2, t: 0.5 }); }
    // knockback slides and fades
    for (const o of [me, foe]) { o.x += o.kx * dt; o.y += o.ky * dt; const f = Math.exp(-3.5 * dt); o.kx *= f; o.ky *= f; keepIn(o); }
    me.punchCd -= dt; me.blockCd -= dt; me.hurt -= dt; if (me.block) me.block = Math.max(0, me.block - dt);
    if (me.punch) {
      me.punch.u += dt / 0.26;
      if (!me.punch.landed && me.punch.u >= 0.45) {
        me.punch.landed = true;
        const d = dist(), a = Math.atan2(foe.y - me.y, foe.x - me.x);
        if (d < 0.9 + 0.32 * L.size && Math.abs(angDiff(a, me.ang)) < 0.75) {
          foe.hits++; sfx('punch'); burst(foe.x - Math.cos(me.ang) * 0.25, foe.y - Math.sin(me.ang) * 0.25, '#fff3b0'); shake = 0.5; foe.flinch = 0.25; knock(foe, me.ang, 3.2);
          if (foe.hits >= L.hits) { phase = 'finisher'; fin = { t: 0, x: foe.x, y: foe.y }; sfx('punch'); sfx('cheer'); flash = flashing ? 1 : 0.3; shout('FINISH HIM!'); return; }
          pops.push({ text: `${L.hits - foe.hits}`, x: foe.x, y: foe.y - 0.5, t: 0.8, col: '#ffd60a' });
          if (foe.state === 'windup' && Math.random() < 0.35) { foe.state = 'move'; foe.cd = L.rest; }
          if (Math.random() < 0.3) say(foe, pick(OUCH)); if (Math.random() < 0.35) shout(); if (foe.hits % 5 === 0) sfx('cheer');
        } else sfx('slapMiss');
      }
      if (me.punch.u >= 1) me.punch = null;
    }
    foe.t += dt; foe.cd -= dt; foe.walk += dt * 8; foe.sayT -= dt; foe.nextSay -= dt; foe.flinch -= dt;
    if (foe.nextSay <= 0) { say(foe, pick(TAUNTS)); foe.nextSay = 4 + Math.random() * 3.5; }
    nextShout -= dt; if (nextShout <= 0) { shout(); nextShout = 3 + Math.random() * 4; }
    // falling food
    nextDrop -= dt;
    if (nextDrop <= 0) {
      nextDrop = 5 + Math.random() * 5; const near = Math.random() < 0.7 ? (Math.random() < 0.5 ? me : foe) : { x: (Math.random() - 0.5) * 3, y: (Math.random() - 0.5) * 3 };
      const p = { x: near.x + (Math.random() - 0.5), y: near.y + (Math.random() - 0.5), r: 0.4, kx: 0, ky: 0 }; keepIn(p);
      drops.push({ x: p.x, y: p.y, t: 0, T: 1.6, kind: pick(DROP_KINDS), spin: Math.random() * 6 }); shout('INCOMING!'); sfx('whoosh');
    }
    for (const d of drops) { d.t += dt; if (d.t >= d.T && !d.done) { d.done = true; land(d); if (phase !== 'fight') return; } }
    for (let i = drops.length - 1; i >= 0; i--) if (drops[i].done) drops.splice(i, 1);
    // giant cutlery: aim at a fighter's side of the plate more often than not
    nextTool -= dt;
    if (nextTool <= 0 && Math.min(...plate) > PLATE_MIN + 0.05) {
      nextTool = 11 + Math.random() * 6; const who = Math.random() < 0.6 ? (Math.random() < 0.5 ? me : foe) : null;
      const a = who && Math.hypot(who.x, who.y) > 0.5 ? Math.atan2(who.y, who.x) : Math.random() * Math.PI * 2, kind = Math.random() < 0.5 ? 'fork' : 'knife';
      tools.push({ kind, a, e: edgeAt(plate, a), size: kind === 'fork' ? 1.15 : 0.95, t: 0, T: 1.8 }); shout(kind === 'fork' ? 'FORK INCOMING!' : 'LOOK OUT, KNIFE!'); sfx('whoosh');
    }
    for (const tl of tools) { tl.t += dt; if (tl.t >= tl.T && !tl.done) { tl.done = true; strike(tl); if (phase !== 'fight') return; } }
    for (let i = tools.length - 1; i >= 0; i--) if (tools[i].t > tools[i].T + 0.8) tools.splice(i, 1);
    // the critic: chase, circle, wind up, strike
    const d = dist(), toMe = Math.atan2(me.y - foe.y, me.x - foe.x), reach = 0.85 + 0.35 * L.size;
    const turn = (target, rate) => { foe.ang += clamp(angDiff(target, foe.ang), -rate * dt, rate * dt); };
    const step = (ang, speed) => { foe.x += Math.cos(ang) * speed * dt; foe.y += Math.sin(ang) * speed * dt; keepIn(foe); };
    if (foe.stun > 0) { foe.stun -= dt; if (foe.stun <= 0) { foe.state = 'move'; foe.cd = 0.6; } }
    else if (foe.flinch > 0) { /* staggered */ }
    else if (foe.state === 'move' && phase === 'fight') {
      turn(toMe, 6);
      if (Math.random() < dt * 0.4) foe.circle = -foe.circle;
      if (foe.cd <= 0 && d < 2.6) { step(toMe, L.speed * 1.25); if (d < reach - 0.05) { foe.state = 'windup'; foe.t = 0; foe.side = -foe.side; } }
      else if (d > 2.0) step(toMe, L.speed);
      else { step(toMe + foe.circle * Math.PI / 2, L.speed * 0.7); step(toMe, (d - 1.5) * 1.2); }
    } else if (foe.state === 'windup') { turn(toMe, 2.2); if (foe.t > L.windup) { foe.state = 'strike'; foe.t = 0; foe.hitDone = false; } }
    else if (foe.state === 'strike') {
      step(foe.ang, 2.2);
      if (!foe.hitDone && foe.t > 0.09) {
        foe.hitDone = true;
        const a = Math.atan2(me.y - foe.y, me.x - foe.x);
        if (dist() < reach + 0.15 && Math.abs(angDiff(a, foe.ang)) < 0.8) {
          if (me.block > 0) { parries++; foe.state = 'stun'; foe.stun = 1; sfx('block'); sfx('ooh'); flash = flashing ? 0.6 : 0.15; shout(pick(['OOOOH!', 'BLOCKED!', 'WHAT A BLOCK!'])); pops.push({ text: 'BLOCKED!', x: me.x, y: me.y - 0.6, t: 0.9, col: '#8ecae6' }); knock(foe, foe.ang + Math.PI, 2); return; }
          knock(me, foe.ang, 3.6 + L.size);
          if (hurtMe(L.dmg) && Math.random() < 0.4) say(foe, pick(GLOAT));
          if (phase !== 'fight') return;
        }
      }
      if (foe.t > 0.2) { foe.state = 'recover'; foe.t = 0; }
    } else if (foe.state === 'recover' && foe.t > 0.35) { foe.state = 'move'; foe.cd = L.rest + Math.random() * 0.6; }
    const minD = me.r + foe.r;
    if (d < minD && d > 0.001) { const push = (minD - d) / 2, ux = (foe.x - me.x) / d, uy = (foe.y - me.y) / d; me.x -= ux * push; me.y -= uy * push; foe.x += ux * push; foe.y += uy * push; }
  }
  let resolve;
  function finish(won, spaced = false) {
    if (phase === 'end') return; phase = 'end';
    banner = { text: won ? (spaced ? 'SENT TO SPACE!' : 'K.O.!') : 'YOU GOT ROASTED', t: 0 }; sfx(won ? 'cheer' : 'ooh'); sfx('bell'); shout(won ? 'CHAMPION!' : 'BOOOO!');
    if (won && !spaced) say(foe, 'Ugh... five stars...');
    setTimeout(() => done(won), 3200);
  }
  function done(won) { cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); removeEventListener('mousemove', onMove); removeEventListener('mouseup', onUp); canvas.removeEventListener('mousedown', onDown); canvas.removeEventListener('contextmenu', noMenu); for (const t of TOUCH_EVENTS) canvas.removeEventListener(t, onTouch); canvas.style.cursor = ''; resolve({ won, hits: foe.hits, needed: L.hits, time: clock, hp: Math.max(0, Math.round(me.hp)), parries, taken }); }

  // ---------------------------------------------------------------- drawing
  seed = 5;
  const fans = []; { const rows = low ? 2 : 4; for (let r = 0; r < rows; r++) { const n = 34 + r * 6; for (let i = 0; i < n; i++) fans.push({ r, a: (i + (r % 2) * 0.5) / n * Math.PI * 2, skin: ['#ffdbac', '#f1c27d', '#c68642', '#8d5524', '#e0ac69'][Math.floor(rnd() * 5)], hair: ['#2b1a10', '#111', '#6b3e1f', '#c9a35a', '#9e9e9e', '#b03a2e'][Math.floor(rnd() * 6)], shirt: ['#2a6f97', '#e76f51', '#2a9d8f', '#e9c46a', '#6d597a', '#d62828', '#f4a261'][Math.floor(rnd() * 7)], ph: rnd() * 6 }); } }
  const fanPos = (f) => { const R = PLATE_R + RIM + 1.25 + f.r * 0.62; return [Math.cos(f.a) * R, Math.sin(f.a) * R * 0.92]; };
  const platePath = (extra) => { g.beginPath(); for (let i = 0; i <= SEGS; i++) { const th = (i / SEGS) * 2 * Math.PI, r = plate[i % SEGS] + extra; const [x, y] = toScreen(Math.cos(th) * r, Math.sin(th) * r); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); };

  function drawCutlery(tl, t, layer) {
    const u = Math.min(1, tl.t / tl.T), lift = tl.t > tl.T ? Math.min(1, (tl.t - tl.T) / 0.8) : 0;
    const e = tl.e, ex = Math.cos(tl.a) * e, ey = Math.sin(tl.a) * e;
    const area = () => { g.beginPath(); if (tl.kind === 'fork') { const [x, y] = toScreen(ex, ey); g.arc(x, y, tl.size * m, 0, 7); } else { const nx = Math.cos(tl.a), ny = Math.sin(tl.a), px = -ny, py = nx, c = e - tl.size, P = (q, d) => toScreen(nx * d + px * q, ny * d + py * q); g.moveTo(...P(-6, c)); g.lineTo(...P(6, c)); g.lineTo(...P(6, c + 6)); g.lineTo(...P(-6, c + 6)); g.closePath(); } };
    if (layer === 'warn') { if (!tl.done) { g.save(); platePath(RIM); g.clip(); area(); g.fillStyle = `rgba(230,57,70,${0.18 + 0.22 * Math.abs(Math.sin(t * 10))})`; g.fill(); g.restore(); } return; }
    // the utensil itself, coming down from the sky (bigger and blurrier while high), then lifting away with its bite
    const h = (1 - u) ** 2 * 3.2 + lift * 3.5, s = m * (1 + h * 0.25), [x, y] = toScreen(ex - Math.cos(tl.a) * 0.4, ey - Math.sin(tl.a) * 0.4 - h);
    g.save(); g.globalAlpha = lift ? 1 - lift : Math.min(1, u * 3);
    g.fillStyle = `rgba(0,0,0,${0.25 * u})`; const [shx, shy] = toScreen(ex, ey); g.beginPath(); g.ellipse(shx, shy, s * 0.5, s * 0.25, tl.a, 0, 7); g.fill();
    g.translate(x, y); g.rotate(tl.a + Math.PI / 2);
    const steel = g.createLinearGradient(-s * 0.2, 0, s * 0.2, 0); steel.addColorStop(0, '#9aa0a6'); steel.addColorStop(0.5, '#f1f3f5'); steel.addColorStop(1, '#868e96');
    g.fillStyle = steel; g.strokeStyle = '#495057'; g.lineWidth = 2;
    if (tl.kind === 'fork') {
      g.beginPath(); g.roundRect(-s * 0.07, -s * 2.4, s * 0.14, s * 1.6, s * 0.06); g.fill(); g.stroke(); // handle
      g.beginPath(); g.moveTo(-s * 0.32, -s * 0.2); g.quadraticCurveTo(0, -s * 0.95, s * 0.32, -s * 0.2); g.lineTo(s * 0.32, -s * 0.1); g.lineTo(-s * 0.32, -s * 0.1); g.closePath(); g.fill(); g.stroke();
      for (let i = 0; i < 4; i++) { g.beginPath(); g.roundRect(-s * 0.32 + i * s * 0.19, -s * 0.15, s * 0.1, s * 0.7, s * 0.04); g.fill(); g.stroke(); }
      if (lift) { g.fillStyle = '#f8f9fa'; g.beginPath(); g.arc(0, s * 0.45, s * 0.35, 0, 7); g.fill(); g.strokeStyle = '#ced4da'; g.stroke(); } // the eaten chunk
    } else {
      g.beginPath(); g.roundRect(-s * 0.09, -s * 2.4, s * 0.18, s * 1.3, s * 0.07); g.fillStyle = '#5c3d2e'; g.fill(); g.stroke();
      g.fillStyle = steel; g.beginPath(); g.moveTo(-s * 0.12, -s * 1.1); g.lineTo(s * 0.14, -s * 1.1); g.lineTo(s * 0.14, s * 0.7); g.quadraticCurveTo(s * 0.05, s * 1.05, -s * 0.12, s * 0.9); g.closePath(); g.fill(); g.stroke();
    }
    g.restore();
  }
  function drawGloveCursor(x, y, open) { // the custom cursor: your glove, which uncurls when you click
    g.save(); g.translate(x, y); g.rotate(-0.35);
    const c = gloves, dark = 'rgba(0,0,0,.35)';
    g.lineWidth = 2.5; g.strokeStyle = '#1b1b1b';
    g.fillStyle = '#f1f3f5'; g.beginPath(); g.roundRect(-11, 14, 22, 12, 4); g.fill(); g.stroke(); // cuff
    g.fillStyle = c;
    if (open) { // fingers spread
      g.beginPath(); g.roundRect(-13, -12, 26, 28, 10); g.fill(); g.stroke();
      for (let i = 0; i < 4; i++) { g.beginPath(); g.roundRect(-13 + i * 6.8, -27 + Math.abs(i - 1.5) * 3, 6, 18, 3); g.fill(); g.stroke(); }
      g.beginPath(); g.ellipse(-16, 2, 5, 10, -0.7, 0, 7); g.fill(); g.stroke();
    } else { // balled fist
      g.beginPath(); g.ellipse(0, 0, 15, 16, 0, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = dark; g.lineWidth = 2; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(i * 6, -14); g.lineTo(i * 6, -6); g.stroke(); }
      g.strokeStyle = '#1b1b1b'; g.lineWidth = 2.5; g.fillStyle = c; g.beginPath(); g.ellipse(-11, 4, 6, 8, -0.5, 0, 7); g.fill(); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(5, -6, 4, 6, 0.4, 0, 7); g.fill();
    g.restore();
  }
  function drawControls() { // always-on key legend (H hides it)
    const rows = [['W A S D', 'Move'], ['Mouse', 'Aim'], ['Shift', 'Run'], ['E / Click', 'Slap'], ['F / R-Click', 'Block'], ['H', showKeys ? 'Hide keys' : 'Show keys']];
    const shown = showKeys ? rows : rows.slice(-1), x0 = 20, rowH = 26, y0 = H - 20 - shown.length * rowH;
    g.fillStyle = 'rgba(10,10,18,.6)'; g.beginPath(); g.roundRect(x0 - 10, y0 - 12, 214, shown.length * rowH + 14, 12); g.fill();
    shown.forEach(([k, label], i) => {
      const y = y0 + i * rowH; g.font = '800 12px Nunito, sans-serif'; const w = g.measureText(k).width + 14;
      g.fillStyle = '#f8f9fa'; g.beginPath(); g.roundRect(x0, y - 9, w, 20, 5); g.fill(); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x0 + 2, y + 9, w - 4, 2);
      g.fillStyle = '#1b1b1b'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(k, x0 + 7, y + 1);
      g.fillStyle = '#e9ecef'; g.font = '700 13px Nunito, sans-serif'; g.fillText(label, x0 + w + 10, y + 1);
    });
  }

  function draw(t) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sh = shake * 8; g.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    // finisher camera: punch in on the critic, then follow him up into space
    let spaceA = 0;
    if (phase === 'finisher') {
      const [fx0, fy0] = toScreen(fin.x, fin.y), zin = Math.min(1, fin.t / 0.35);
      g.translate(fx0, fy0); g.scale(1 + 0.5 * zin, 1 + 0.5 * zin); g.translate(-fx0, -fy0);
      spaceA = clamp((fin.t - 0.9) / 0.8, 0, 1);
    }
    g.fillStyle = '#16161d'; g.fillRect(-W, -H, W * 3, H * 3);
    const hype = phase === 'end' || phase === 'finisher' ? 1 : Math.min(1, foe.hits / L.hits + 0.25);
    for (const f of fans) { const [x, y] = toScreen(...fanPos(f)), j = Math.max(0, Math.sin(t * 7 + f.ph)) * 6 * hype; g.fillStyle = f.shirt; g.beginPath(); g.ellipse(x, y - j * 0.4, m * 0.24, m * 0.17, 0, 0, 7); g.fill(); g.fillStyle = f.skin; g.beginPath(); g.arc(x, y - j, m * 0.12, 0, 7); g.fill(); g.fillStyle = f.hair; g.beginPath(); g.arc(x, y - j - m * 0.03, m * 0.1, Math.PI, 0); g.fill(); if (hype > 0.6 && (f.ph * 10) % 3 < 1) { g.fillStyle = f.skin; g.beginPath(); g.arc(x - m * 0.2, y - j - m * 0.22, m * 0.05, 0, 7); g.arc(x + m * 0.2, y - j - m * 0.22, m * 0.05, 0, 7); g.fill(); } }
    if (!low) { const nF = 1 + Math.floor(hype * 3); for (let i = 0; i < nF; i++) { const f = fans[Math.floor((Math.sin(Math.floor(t * 3 + i * 7.3) * 91.7) * 0.5 + 0.5) * fans.length)], u = (t * 3 + i * 7.3) % 1; if (u < 0.12) { const [x, y] = toScreen(...fanPos(f)); const fl = g.createRadialGradient(x, y, 1, x, y, m * 0.6); fl.addColorStop(0, `rgba(255,255,255,${0.9 * (1 - u / 0.12)})`); fl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = fl; g.beginPath(); g.arc(x, y, m * 0.6, 0, 7); g.fill(); } } }
    // the table: a round checked tablecloth under the plate
    const TR = PLATE_R + RIM + 0.75, [tx, ty] = toScreen(0, 0);
    g.save(); g.beginPath(); g.arc(tx, ty, TR * m, 0, 7); g.clip();
    const sq = m * 0.55; for (let i = -Math.ceil(TR / 0.55); i <= Math.ceil(TR / 0.55); i++) for (let j = -Math.ceil(TR / 0.55); j <= Math.ceil(TR / 0.55); j++) { g.fillStyle = (i + j) % 2 ? '#c1121f' : '#f8f1e5'; g.fillRect(tx + i * sq, ty + j * sq, sq + 1, sq + 1); }
    g.restore(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.beginPath(); g.arc(tx, ty, TR * m, 0, 7); g.stroke();
    // the plate: shadow, rim, well, a glaze ring, crumbs where it's been bitten
    g.save(); g.translate(m * 0.12, m * 0.16); platePath(RIM); g.fillStyle = 'rgba(0,0,0,.28)'; g.fill(); g.restore();
    platePath(RIM); const rimG = g.createRadialGradient(tx - m, ty - m, m, tx, ty, (PLATE_R + RIM) * m); rimG.addColorStop(0, '#ffffff'); rimG.addColorStop(1, '#dfe3e8'); g.fillStyle = rimG; g.fill(); g.strokeStyle = '#adb5bd'; g.lineWidth = 2.5; g.stroke();
    platePath(0); const well = low ? '#f4f1ea' : g.createRadialGradient(tx, ty, m * 0.3, tx, ty, PLATE_R * m); if (!low) { well.addColorStop(0, '#fbfaf6'); well.addColorStop(1, '#e9e4d8'); } g.fillStyle = well; g.fill(); g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 3; g.stroke();
    g.save(); platePath(0); g.clip(); g.strokeStyle = 'rgba(29,78,216,.35)'; g.lineWidth = m * 0.07; g.beginPath(); g.arc(tx, ty, (PLATE_R - 0.25) * m, 0, 7); g.stroke(); g.lineWidth = m * 0.025; g.beginPath(); g.arc(tx, ty, (PLATE_R - 0.42) * m, 0, 7); g.stroke();
    g.font = `700 ${m * 0.5}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(214,40,40,.13)'; g.fillText('PLATE PANIC', tx, ty); g.restore();
    if (!low) for (let i = 0; i < 2; i++) { const sx2 = cx + Math.sin(t * 0.5 + i * 2.6) * m * 2, sy2 = cy + Math.cos(t * 0.37 + i * 1.9) * m * 2, sp2 = g.createRadialGradient(sx2, sy2, 0, sx2, sy2, m * 1.8); sp2.addColorStop(0, 'rgba(255,250,220,.2)'); sp2.addColorStop(1, 'rgba(255,250,220,0)'); g.fillStyle = sp2; g.beginPath(); g.arc(sx2, sy2, m * 1.8, 0, 7); g.fill(); }
    for (const sp of splats) { const [x, y] = toScreen(sp.x, sp.y); g.globalAlpha = Math.min(1, sp.t); g.fillStyle = 'rgba(190,40,30,.25)'; g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, rr2 = m * (0.32 + 0.12 * Math.sin(i * 3.7 + sp.rot)); g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } g.fill(); g.save(); g.translate(x, y); g.rotate(sp.rot); drawFood(g, sp.kind, m * 0.3, 1); g.restore(); g.globalAlpha = 1; }
    for (const p of dust) { const [x, y] = toScreen(p.x, p.y); g.fillStyle = `rgba(160,150,130,${p.t})`; g.beginPath(); g.arc(x, y, m * (0.08 + (0.5 - p.t) * 0.3), 0, 7); g.fill(); }
    for (const d of drops) { const [x, y] = toScreen(d.x, d.y), u = d.t / d.T; g.fillStyle = `rgba(0,0,0,${0.15 + 0.35 * u})`; g.beginPath(); g.arc(x, y, m * 0.6 * (0.4 + 0.6 * u), 0, 7); g.fill(); g.strokeStyle = `rgba(230,57,70,${0.4 + 0.5 * Math.abs(Math.sin(t * 12))})`; g.lineWidth = 3; g.setLineDash([8, 6]); g.beginPath(); g.arc(x, y, m * 0.6, 0, 7); g.stroke(); g.setLineDash([]); }
    for (const tl of tools) drawCutlery(tl, t, 'warn');
    // fighters
    const cr = { ...critic, role: 'critic' };
    const [fx, fy] = toScreen(foe.x, foe.y), [mx, my] = toScreen(me.x, me.y);
    if (!foe.gone && phase !== 'finisher') {
      const foeS = { ang: foe.ang, m, size: L.size, walk: foe.state === 'move' ? foe.walk : null, gloves: '#7a1020', red: 0.55, stun: foe.stun > 0 ? 1 : 0,
        punch: foe.state === 'strike' ? { side: foe.side, u: 0.5 + foe.t * 2 } : null, windup: foe.state === 'windup' ? { side: foe.side, u: Math.min(1, foe.t / L.windup) } : null };
      if (foe.state === 'windup' && !low) { g.strokeStyle = `rgba(255,60,60,${0.3 + 0.5 * (foe.t / L.windup)})`; g.lineWidth = 4; g.beginPath(); g.arc(fx, fy, m * (0.55 + 0.3 * L.size), 0, 7); g.stroke(); }
      drawTop(g, cr, fx, fy, foeS);
    }
    if (me.hurt > 0) g.globalAlpha = 0.6 + Math.sin(t * 60) * 0.4;
    if (me.punch && me.punch.u < 0.7) { const e = Math.sin(Math.PI * me.punch.u), sideA = me.ang + me.side * 0.35; g.strokeStyle = `rgba(255,255,255,${0.55 * e})`; g.lineWidth = m * 0.12; g.lineCap = 'round'; g.beginPath(); g.arc(mx, my, m * (0.45 + e * 0.45), sideA - 0.25, sideA + 0.25); g.stroke(); }
    const meS = { ang: me.ang, m, walk: (keys.has('KeyW') || keys.has('KeyA') || keys.has('KeyS') || keys.has('KeyD')) && phase === 'fight' ? me.walk : null, gloves, punch: phase === 'finisher' ? { side: me.side, u: 0.5 } : me.punch, block: me.block > 0 ? 1 : 0, ko: phase === 'end' && me.hp <= 0 };
    drawTop(g, { ...chef, role: 'chef' }, mx, my, meS); g.globalAlpha = 1;
    if (me.block > 0) { // see-through bubble + shield badge while blocking
      const a = Math.min(1, me.block * 6), pulse = 1 + Math.sin(t * 18) * 0.03;
      g.fillStyle = `rgba(142,202,230,${0.18 * a})`; g.strokeStyle = `rgba(142,202,230,${0.8 * a})`; g.lineWidth = 3; g.beginPath(); g.arc(mx, my, m * 0.62 * pulse, 0, 7); g.fill(); g.stroke();
      const sx = mx, sy = my - m * 1.05, w = m * 0.42, h = m * 0.5;
      g.beginPath(); g.moveTo(sx, sy - h / 2); g.quadraticCurveTo(sx + w * 0.55, sy - h * 0.45, sx + w / 2, sy - h * 0.38); g.lineTo(sx + w / 2, sy); g.quadraticCurveTo(sx + w * 0.45, sy + h * 0.35, sx, sy + h / 2); g.quadraticCurveTo(sx - w * 0.45, sy + h * 0.35, sx - w / 2, sy); g.lineTo(sx - w / 2, sy - h * 0.38); g.quadraticCurveTo(sx - w * 0.55, sy - h * 0.45, sx, sy - h / 2); g.closePath();
      g.fillStyle = `rgba(142,202,230,${0.55 * a})`; g.fill(); g.strokeStyle = `rgba(255,255,255,${0.9 * a})`; g.lineWidth = 2.5; g.stroke();
      g.strokeStyle = `rgba(255,255,255,${0.7 * a})`; g.beginPath(); g.moveTo(sx, sy - h * 0.3); g.lineTo(sx, sy + h * 0.32); g.moveTo(sx - w * 0.3, sy - h * 0.05); g.lineTo(sx + w * 0.3, sy - h * 0.05); g.stroke();
    }
    for (const p of sparks) { const [x, y] = toScreen(p.x, p.y), k2 = p.t / 0.55; g.fillStyle = p.col; g.globalAlpha = Math.min(1, k2 * 2); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr2 = (i % 2 ? 0.4 : 1) * m * 0.09 * (0.5 + k2); g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } g.fill(); g.globalAlpha = 1; }
    for (const d of drops) { const [x, y] = toScreen(d.x, d.y), u = d.t / d.T; g.save(); g.translate(x, y - (1 - u) ** 1.6 * H * 0.7); g.rotate(d.spin + d.t * 6); drawFood(g, d.kind, m * (0.42 + (1 - u) * 0.3), 0); g.restore(); }
    for (const tl of tools) drawCutlery(tl, t, 'tool');
    if (foe.state === 'windup' && phase === 'fight') { g.font = `800 ${m * 0.4}px Fredoka`; g.textAlign = 'center'; g.fillStyle = '#ff3b3b'; g.fillText('!', fx, fy - m * 0.75 * L.size); }
    if (!low) { const vg = g.createRadialGradient(cx, cy, m * 3, cx, cy, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = vg; g.fillRect(-W, -H, W * 3, H * 3); }
    const bubble = (x, y, text, col = '#fff', fg = '#1b1b1b', size = 16) => { g.font = `800 ${size}px Fredoka, Nunito, sans-serif`; const w = g.measureText(text).width + 22; g.fillStyle = col; g.beginPath(); g.roundRect(x - w / 2, y - size * 1.9, w, size * 1.6, 10); g.fill(); g.beginPath(); g.moveTo(x - 6, y - size * 0.32); g.lineTo(x + 6, y - size * 0.32); g.lineTo(x, y + 4); g.fill(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 2; g.beginPath(); g.roundRect(x - w / 2, y - size * 1.9, w, size * 1.6, 10); g.stroke(); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y - size * 1.1); };
    if (foe.sayT > 0 && foe.say && !foe.gone && phase !== 'finisher') bubble(fx, fy - m * 0.65 * L.size, foe.say, '#fff', '#b5172a', 17);
    for (const s of shouts) { const R = PLATE_R + RIM + 1.6, [x, y] = toScreen(Math.cos(s.a) * R, Math.sin(s.a) * R * 0.92); g.globalAlpha = Math.min(1, s.t * 2); bubble(clamp(x, 90, W - 90), clamp(y, 40, H - 10), s.text, '#ffd60a', '#1b1b1b', 15); g.globalAlpha = 1; }
    for (const p of pops) { const [x, y] = toScreen(p.x, p.y); g.globalAlpha = Math.min(1, p.t * 2); g.font = `800 ${m * 0.32}px Fredoka`; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#1b1b1b'; g.strokeText(p.text, x, y); g.fillStyle = p.col; g.fillText(p.text, x, y); g.globalAlpha = 1; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (phase === 'finisher') drawFinisher(t, spaceA);
    // HUD
    const bar = (x, y, w, h, u, col, label, right = false) => { g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); if (u > 0) { g.fillStyle = col; g.beginPath(); g.roundRect(right ? x + w * (1 - u) : x, y, Math.max(h, w * u), h, h / 2); g.fill(); } if (label) { g.font = '800 14px Nunito, sans-serif'; g.fillStyle = '#fff'; g.textAlign = right ? 'right' : 'left'; g.textBaseline = 'bottom'; g.fillText(label, right ? x + w : x, y - 4); } };
    const bw = Math.min(340, W * 0.3);
    bar(24, 40, bw, 18, me.hp / 100, me.hp > 35 ? '#52b788' : '#e63946', `🧑‍🍳 ${chef.name ?? 'Chef'} · ${Math.round(me.hp)} HP`);
    bar(24, 66, bw * 0.75, 9, me.stam / 100, me.tired ? '#9a9a9a' : '#ffd166');
    g.font = '700 12px Nunito'; g.fillStyle = '#ddd'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(me.tired ? 'Out of breath…' : (touchMode ? 'Stamina' : 'Stamina (Shift)'), 24 + bw * 0.75 + 8, 63);
    const bc = me.block > 0 ? 1 : 1 - clamp(me.blockCd, 0, 1.5) / 1.5; g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 5; g.beginPath(); g.arc(40, 104, 14, 0, 7); g.stroke(); g.strokeStyle = me.block > 0 ? '#8ecae6' : bc >= 1 ? '#52b788' : '#adb5bd'; g.beginPath(); g.arc(40, 104, 14, -Math.PI / 2, -Math.PI / 2 + bc * Math.PI * 2); g.stroke(); g.fillStyle = '#fff'; g.font = '800 13px Nunito'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(touchMode ? '' : 'F', 40, 104); g.textAlign = 'left'; g.fillText(me.block > 0 ? 'BLOCKING' : bc >= 1 ? 'Block ready' : 'Block cooling…', 64, 104);
    bar(W - 24 - bw, 40, bw, 18, 1 - foe.hits / L.hits, '#e63946', `${critic.name} · ${L.hits - foe.hits} slaps to go`, true);
    g.font = '800 13px Nunito'; g.fillStyle = '#ffd166'; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText(`${L.label} · ${Math.floor(clock / 60)}:${String(Math.floor(clock % 60)).padStart(2, '0')}`, W - 24, 66);
    if (phase !== 'finisher') { if (touchMode) drawTouch(); else drawControls(); }
    if (banner) { const u = Math.min(1, banner.t * 4); g.save(); g.translate(W / 2, H * 0.42); g.scale(0.6 + 0.4 * u + (banner.text === 'FIGHT!' ? Math.sin(banner.t * 20) * 0.03 : 0), 0.6 + 0.4 * u); g.font = `800 ${Math.min(120, W * 0.085)}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = '#1b1b1b'; g.strokeText(banner.text, 0, 0); g.fillStyle = banner.text === 'YOU GOT ROASTED' ? '#e63946' : '#ffd60a'; g.fillText(banner.text, 0, 0); g.restore(); }
    if (flash) { g.fillStyle = `rgba(255,255,255,${flash * 0.6})`; g.fillRect(0, 0, W, H); }
    if (me.hurt > 0) { g.fillStyle = `rgba(200,0,0,${me.hurt})`; g.fillRect(0, 0, W, H); }
    if (clock < 0.7) { g.fillStyle = `rgba(255,255,255,${1 - clock / 0.7})`; g.fillRect(0, 0, W, H); }
    if (!touchMode) drawGloveCursor(mouse[0], mouse[1], mouseDown || performance.now() - clickT < 160);
  }
  function drawTouch() { // thumb stick + SLAP / BLOCK buttons
    const ring = (x, y, r, fill, stroke) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = 3; g.stroke(); } };
    const label = (x, y, text, size) => { g.font = `800 ${size}px Fredoka, sans-serif`; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 1); };
    const base = stick ? [stick.x0, stick.y0] : [Math.max(80, W * 0.14), H - Math.max(90, H * 0.16)];
    ring(base[0], base[1], 62, 'rgba(255,255,255,.08)', 'rgba(255,255,255,.25)');
    if (stick) { const dx = stick.x - stick.x0, dy = stick.y - stick.y0, d = Math.hypot(dx, dy), k = d > 62 ? 62 / d : 1; ring(base[0] + dx * k, base[1] + dy * k, 28, d > 62 ? 'rgba(255,209,102,.8)' : 'rgba(255,255,255,.55)'); }
    else label(base[0], base[1], 'MOVE', 15);
    const b = btns(), [sx, sy, sr] = b.slap, [bx, by, br] = b.block;
    ring(sx, sy, sr, me.punchCd > 0 ? 'rgba(230,57,70,.45)' : 'rgba(230,57,70,.85)', 'rgba(255,255,255,.6)'); label(sx, sy, 'SLAP', Math.round(sr * 0.36));
    ring(bx, by, br, me.blockCd > 0 ? 'rgba(69,123,157,.4)' : 'rgba(69,123,157,.85)', 'rgba(255,255,255,.6)'); label(bx, by, 'BLOCK', Math.round(br * 0.34));
  }
  // the uppercut: a slow-mo hit, then the critic rockets up through the sky into space and twinkles out
  function drawFinisher(t, spaceA) {
    const ft = fin.t, [ox, oy] = toScreen(fin.x, fin.y); // the camera zooms on this point, so it stays put on screen
    if (spaceA > 0) { // space: deep blue, stars, a planet
      g.fillStyle = `rgba(8,10,35,${spaceA})`; g.fillRect(0, 0, W, H);
      seed = 77; g.globalAlpha = spaceA; for (let i = 0; i < 140; i++) { const x = rnd() * W, y = (rnd() * H + ft * 400 * (0.3 + rnd())) % H, s = rnd() * 2 + 0.5; g.fillStyle = '#fff'; g.fillRect(x, y, s, s); }
      const pg = g.createRadialGradient(W * 0.8 - 30, H * 0.75 - 30, 10, W * 0.8, H * 0.75, H * 0.22); pg.addColorStop(0, '#ffb703'); pg.addColorStop(1, '#e85d04'); g.fillStyle = pg; g.beginPath(); g.arc(W * 0.8, H * 0.75, H * 0.2, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,220,180,.6)'; g.lineWidth = 6; g.beginPath(); g.ellipse(W * 0.8, H * 0.75, H * 0.32, H * 0.06, -0.3, 0, 7); g.stroke(); g.globalAlpha = 1;
    }
    if (ft < 0.45) { // impact: speed lines and the word
      g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.28 + 0.1, r0 = m * 1.2, r1 = Math.max(W, H); g.beginPath(); g.moveTo(ox + Math.cos(a) * r0, oy + Math.sin(a) * r0); g.lineTo(ox + Math.cos(a) * r1, oy + Math.sin(a) * r1); g.stroke(); }
      drawTop(g, { ...critic, role: 'critic' }, ox, oy, { ang: -Math.PI / 2, m: m * 1.5, size: L.size, red: 0.7, stun: 1 });
    } else if (ft < 2.0) { // launch: he shrinks into the sky, spinning, with a trail
      const u = (ft - 0.45) / 1.55, lx = ox + (W / 2 - ox) * u, y = oy - u * u * (oy + H * 0.2) + (spaceA > 0 ? spaceA * H * 0.3 : 0), sc = 1.5 * (1 - u * 0.85);
      for (let i = 1; i <= 6; i++) { g.fillStyle = `rgba(255,214,10,${0.25 - i * 0.035})`; g.beginPath(); g.arc(lx, y + i * 26 * sc, m * 0.5 * sc * (1 - i * 0.1), 0, 7); g.fill(); }
      g.save(); g.translate(lx, y); g.rotate(u * 14); drawTop(g, { ...critic, role: 'critic' }, 0, 0, { ang: 0, m: m * sc, size: L.size, red: 0.7, stun: 1 }); g.restore();
    } else { // twinkle
      const u = (ft - 2.0) / 0.7, x = W / 2, y = H * 0.18, s = 10 + Math.sin(u * Math.PI) * 26;
      g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? s * 0.25 : s; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill();
    }
    const label = ft < 0.45 ? 'UPPERCUT!' : ft < 2.0 ? 'TO THE MOON!' : 'DING!';
    g.save(); g.translate(W / 2, H * 0.82); g.rotate(-0.05); g.font = `800 ${Math.min(90, W * 0.07)}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = '#1b1b1b'; g.strokeText(label, 0, 0); g.fillStyle = '#ffd60a'; g.fillText(label, 0, 0); g.restore();
  }
  let raf = 0, last = performance.now();
  const loop = (now) => { raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now; update(dt); g.save(); draw(now / 1000); g.restore(); };
  return new Promise((res) => { resolve = res; raf = requestAnimationFrame(loop); });
}
let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
