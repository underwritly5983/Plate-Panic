// Food Fight (freestyle only): a top-down boxing ring. Mouse = where you face, WASD moves relative to that,
// Shift sprints on stamina, E slaps, F blocks (0.5 s, 1 s cooldown). A hit that lands on your block does no damage and dizzies the critic for 1 s.
import { drawTop, css } from './people2d.js';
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

export function runFight(canvas, { chef, critic, level = 'easy', gloves = GLOVES.red, low = false, flashing = true }) {
  const L = FIGHT_LEVELS[level], g = canvas.getContext('2d'), RING = 6.4, HALF = RING / 2 - 0.35;
  canvas.hidden = false; canvas.style.cursor = 'crosshair';
  let W = 0, H = 0, dpr = 1, m = 60, cx = 0, cy = 0;
  const resize = () => { dpr = low ? 0.75 : Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; canvas.width = W * dpr; canvas.height = H * dpr; m = Math.min(W * 0.62, H * 0.66) / RING; cx = W / 2; cy = H / 2 + H * 0.02; };
  resize(); addEventListener('resize', resize);
  const me = { x: -1.6, y: 0.6, ang: 0, hp: 100, stam: 100, tired: false, walk: 0, punch: null, punchCd: 0, side: 1, block: 0, blockCd: 0, hurt: 0 };
  const foe = { x: 1.6, y: -0.6, ang: Math.PI, state: 'move', t: 0, cd: 1.5, circle: 1, walk: 0, stun: 0, flinch: 0, side: 1, hits: 0, say: null, sayT: 0, nextSay: 2.5 };
  const keys = new Set(); let mouse = [W * 0.7, H / 2], shake = 0, flash = 0, banner = { text: 'ROUND 1', t: 0 }, phase = 'intro', clock = 0, endT = 0, parries = 0, taken = 0;
  const shouts = []; let nextShout = 2;
  const pops = [], drops = [], splats = [], sparks = [], dust = []; let nextDrop = 6, dustT = 0;
  const burst = (x, y, col, n = 10) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 1.5 + Math.random() * 2.5; sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0.35 + Math.random() * 0.2, col }); } };
  // a falling ingredient lands: whoever is under it takes two slaps' worth (a block still saves you)
  function land(d) {
    sfx('punch'); shake = Math.max(shake, 0.6); splats.push({ x: d.x, y: d.y, kind: d.kind, t: 4, rot: d.spin }); burst(d.x, d.y, '#ffd166', 14);
    if (Math.hypot(me.x - d.x, me.y - d.y) < 0.6) {
      if (me.block > 0) { sfx('block'); pops.push({ text: 'BLOCKED!', x: me.x, y: me.y - 0.6, t: 0.9, col: '#8ecae6' }); }
      else { const dmg = 2 * L.dmg; me.hp -= dmg; taken += dmg; me.hurt = 0.35; sfx('ouch'); pops.push({ text: `-${dmg}`, x: me.x, y: me.y - 0.5, t: 0.9, col: '#ff4d4d' }); shout(pick(['OUCH!', 'HEADS UP!', 'SPLAT!'])); if (me.hp <= 0) { me.hp = 0; finish(false); } }
    }
    if (Math.hypot(foe.x - d.x, foe.y - d.y) < 0.6 + 0.12 * L.size) {
      foe.hits = Math.min(L.hits, foe.hits + 2); foe.flinch = 0.5; sfx('ooh'); say(foe, pick(['MY HAIR!', 'Who threw that?!', 'Is that a TOMATO?!']));
      pops.push({ text: '+2 SLAPS!', x: foe.x, y: foe.y - 0.6, t: 1, col: '#ffd60a' }); shout(pick(['BULLSEYE!', 'FROM THE SKY!', 'HAHAHA!']));
      if (foe.hits >= L.hits) finish(true);
    }
  }
  const onKey = (e) => { const k = e.code; if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'KeyE', 'KeyF', 'Space'].includes(k)) e.preventDefault(); if (e.type === 'keydown') { if (!keys.has(k) && phase === 'fight') { if (k === 'KeyE') slap(); if (k === 'KeyF') block(); } keys.add(k); } else keys.delete(k); };
  const onMove = (e) => { mouse = [e.clientX, e.clientY]; };
  const onDown = (e) => { if (phase === 'fight') e.button === 2 ? block() : slap(); };
  const noMenu = (e) => e.preventDefault();
  addEventListener('keydown', onKey); addEventListener('keyup', onKey); addEventListener('mousemove', onMove); canvas.addEventListener('mousedown', onDown); canvas.addEventListener('contextmenu', noMenu);
  const toScreen = (x, y) => [cx + x * m, cy + y * m];
  const say = (who, text) => { who.say = text; who.sayT = 2; previewVoice(critic.voice, Math.min(1.4, text.length * 0.05)); };
  const shout = (text) => { const side = Math.floor(Math.random() * 4), u = Math.random() * 0.8 + 0.1; shouts.push({ text: text ?? pick(CROWD), side, u, t: 2.2 }); };

  function slap() {
    if (me.punch || me.punchCd > 0 || me.block) return;
    me.side = -me.side; me.punch = { side: me.side, u: 0, landed: false }; me.punchCd = 0.38; sfx('whoosh');
  }
  function block() { if (me.blockCd > 0 || me.block) return; me.block = 0.5; me.blockCd = 1.5; } // 0.5 s up, then a 1 s cooldown
  const dist = () => Math.hypot(foe.x - me.x, foe.y - me.y);

  function update(dt) {
    clock += dt; if (banner) banner.t += dt; shake = Math.max(0, shake - dt * 3); flash = Math.max(0, flash - dt * 3);
    for (const s of shouts) s.t -= dt; while (shouts.length && shouts[0].t <= 0) shouts.shift();
    for (const p of pops) { p.t -= dt; p.y -= dt * 0.8; } while (pops.length && pops[0].t <= 0) pops.shift();
    for (const p of sparks) { p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; } for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].t <= 0) sparks.splice(i, 1);
    for (const p of dust) p.t -= dt; while (dust.length && dust[0].t <= 0) dust.shift();
    for (const p of splats) p.t -= dt; while (splats.length && splats[0].t <= 0) splats.shift();
    if (phase === 'intro' && banner) { if (banner.t > 0.9 && banner.text === 'ROUND 1') { banner = { text: 'FIGHT!', t: 0 }; sfx('bell'); } if (banner.text === 'FIGHT!' && banner.t > 0.7) { phase = 'fight'; banner = null; } }
    if (phase === 'end') { endT += dt; return; }
    // you: face the mouse, move relative to it
    const [sx, sy] = toScreen(me.x, me.y), mdx = mouse[0] - sx, mdy = mouse[1] - sy;
    if (Math.hypot(mdx, mdy) > 12) me.ang = Math.atan2(mdy, mdx);
    let fx = 0, fy = 0;
    if (phase === 'fight') { if (keys.has('KeyD')) fx += 1; if (keys.has('KeyA')) fx -= 1; if (keys.has('KeyS')) fy += 1; if (keys.has('KeyW')) fy -= 1; }
    const moving = fx || fy, run = moving && (keys.has('ShiftLeft') || keys.has('ShiftRight')) && !me.tired && me.stam > 0;
    if (run) { me.stam -= 32 * dt; if (me.stam <= 0) { me.stam = 0; me.tired = true; } } else { me.stam = Math.min(100, me.stam + (moving ? 12 : 20) * dt); if (me.tired && me.stam > 30) me.tired = false; }
    const sp = (run ? 4.8 : 2.6) * (me.block ? 0.5 : 1) * (me.hurt > 0 ? 0.6 : 1);
    if (moving) { const n = Math.hypot(fx, fy); me.x += (fx / n) * sp * dt; me.y += (fy / n) * sp * dt; me.walk += dt * (run ? 14 : 9); }
    if (run && (dustT -= dt) <= 0) { dustT = 0.07; dust.push({ x: me.x - (fx / Math.hypot(fx, fy)) * 0.2, y: me.y - (fy / Math.hypot(fx, fy)) * 0.2, t: 0.5 }); }
    me.x = clamp(me.x, -HALF, HALF); me.y = clamp(me.y, -HALF, HALF);
    me.punchCd -= dt; me.blockCd -= dt; me.hurt -= dt; if (me.block) me.block = Math.max(0, me.block - dt);
    if (me.punch) {
      me.punch.u += dt / 0.26;
      if (!me.punch.landed && me.punch.u >= 0.45) {
        me.punch.landed = true;
        const d = dist(), a = Math.atan2(foe.y - me.y, foe.x - me.x);
        if (d < 0.9 + 0.32 * L.size && Math.abs(angDiff(a, me.ang)) < 0.75) {
          foe.hits++; sfx('punch'); burst(foe.x - Math.cos(me.ang) * 0.25, foe.y - Math.sin(me.ang) * 0.25, '#fff3b0'); shake = 0.5; foe.flinch = 0.25; foe.x += Math.cos(me.ang) * 0.35; foe.y += Math.sin(me.ang) * 0.35;
          pops.push({ text: `${L.hits - foe.hits}`, x: foe.x, y: foe.y - 0.5, t: 0.8, col: '#ffd60a' });
          if (foe.state === 'windup' && Math.random() < 0.35) { foe.state = 'move'; foe.cd = L.rest; }
          if (Math.random() < 0.3) say(foe, pick(OUCH)); if (Math.random() < 0.35) shout(); if (foe.hits % 5 === 0) sfx('cheer');
          if (foe.hits >= L.hits) return finish(true);
        } else sfx('slapMiss');
      }
      if (me.punch.u >= 1) me.punch = null;
    }
    // the critic: chase, circle, wind up, strike
    foe.t += dt; foe.cd -= dt; foe.walk += dt * 8; foe.sayT -= dt; foe.nextSay -= dt; foe.flinch -= dt;
    if (foe.nextSay <= 0) { say(foe, pick(TAUNTS)); foe.nextSay = 4 + Math.random() * 3.5; }
    nextShout -= dt; if (nextShout <= 0) { shout(); nextShout = 3 + Math.random() * 4; }
    nextDrop -= dt;
    if (nextDrop <= 0) { // aim near a fighter more often than not, so it matters
      nextDrop = 5 + Math.random() * 5; const near = Math.random() < 0.7 ? (Math.random() < 0.5 ? me : foe) : { x: (Math.random() - 0.5) * RING * 0.7, y: (Math.random() - 0.5) * RING * 0.7 };
      drops.push({ x: clamp(near.x + (Math.random() - 0.5) * 1.0, -HALF, HALF), y: clamp(near.y + (Math.random() - 0.5) * 1.0, -HALF, HALF), t: 0, T: 1.6, kind: pick(DROP_KINDS), spin: Math.random() * 6 });
      shout('INCOMING!'); sfx('whoosh');
    }
    for (const d of drops) { d.t += dt; if (d.t >= d.T && !d.done) { d.done = true; land(d); if (phase === 'end') return; } }
    for (let i = drops.length - 1; i >= 0; i--) if (drops[i].done) drops.splice(i, 1);
    const d = dist(), toMe = Math.atan2(me.y - foe.y, me.x - foe.x), reach = 0.85 + 0.35 * L.size;
    const turn = (target, rate) => { foe.ang += clamp(angDiff(target, foe.ang), -rate * dt, rate * dt); };
    const step = (ang, speed) => { foe.x = clamp(foe.x + Math.cos(ang) * speed * dt, -HALF, HALF); foe.y = clamp(foe.y + Math.sin(ang) * speed * dt, -HALF, HALF); };
    if (foe.stun > 0) { foe.stun -= dt; if (foe.stun <= 0) { foe.state = 'move'; foe.cd = 0.6; } }
    else if (foe.flinch > 0) { /* staggered */ }
    else if (foe.state === 'move' && phase === 'fight') {
      turn(toMe, 6);
      if (Math.random() < dt * 0.4) foe.circle = -foe.circle;
      if (foe.cd <= 0 && d < 2.6) { // close in to strike
        step(toMe, L.speed * 1.25);
        if (d < reach - 0.05) { foe.state = 'windup'; foe.t = 0; foe.side = -foe.side; }
      } else if (d > 2.0) step(toMe, L.speed);
      else { step(toMe + foe.circle * Math.PI / 2, L.speed * 0.7); step(toMe, (d - 1.5) * 1.2); }
    } else if (foe.state === 'windup') { turn(toMe, 2.2); if (foe.t > L.windup) { foe.state = 'strike'; foe.t = 0; foe.hitDone = false; } }
    else if (foe.state === 'strike') {
      step(foe.ang, 2.2);
      if (!foe.hitDone && foe.t > 0.09) {
        foe.hitDone = true;
        const a = Math.atan2(me.y - foe.y, me.x - foe.x);
        if (dist() < reach + 0.15 && Math.abs(angDiff(a, foe.ang)) < 0.8) {
          if (me.block > 0) { parries++; foe.state = 'stun'; foe.stun = 1; sfx('block'); sfx('ooh'); flash = flashing ? 0.6 : 0.15; shout(pick(['OOOOH!', 'BLOCKED!', 'WHAT A BLOCK!'])); pops.push({ text: 'BLOCKED!', x: me.x, y: me.y - 0.6, t: 0.9, col: '#8ecae6' }); return; }
          me.hp -= L.dmg; taken += L.dmg; me.hurt = 0.3; burst(me.x, me.y, '#ff8fa3'); shake = 1; sfx('ouch'); me.x += Math.cos(foe.ang) * 0.45; me.y += Math.sin(foe.ang) * 0.45;
          pops.push({ text: `-${L.dmg}`, x: me.x, y: me.y - 0.5, t: 0.8, col: '#ff4d4d' }); if (Math.random() < 0.4) say(foe, pick(GLOAT));
          if (me.hp <= 0) { me.hp = 0; return finish(false); }
        }
      }
      if (foe.t > 0.2) { foe.state = 'recover'; foe.t = 0; }
    } else if (foe.state === 'recover' && foe.t > 0.35) { foe.state = 'move'; foe.cd = L.rest + Math.random() * 0.6; }
    // fighters don't overlap
    const minD = 0.55 + 0.25 * L.size;
    if (d < minD && d > 0.001) { const push = (minD - d) / 2, ux = (foe.x - me.x) / d, uy = (foe.y - me.y) / d; me.x -= ux * push; me.y -= uy * push; foe.x += ux * push; foe.y += uy * push; }
  }
  let resolve;
  function finish(won) { if (phase === 'end') return; phase = 'end'; endT = 0; banner = { text: won ? 'K.O.!' : 'YOU GOT ROASTED', t: 0 }; sfx(won ? 'cheer' : 'ooh'); sfx('bell'); shout(won ? 'CHAMPION!' : 'BOOOO!'); if (won) say(foe, 'Ugh... five stars...'); setTimeout(() => done(won), 3200); }
  function done(won) { cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); removeEventListener('mousemove', onMove); canvas.removeEventListener('mousedown', onDown); canvas.removeEventListener('contextmenu', noMenu); canvas.style.cursor = ''; resolve({ won, hits: foe.hits, needed: L.hits, time: clock, hp: Math.max(0, Math.round(me.hp)), parries, taken }); }

  // ---------------------------------------------------------------- drawing
  seed = 5;
  const fans = []; { const rows = low ? 2 : 4; for (let r = 0; r < rows; r++) for (let i = 0; i < 26 + r * 4; i++) fans.push({ r, u: (i + (r % 2) * 0.5) / (26 + r * 4), skin: ['#ffdbac', '#f1c27d', '#c68642', '#8d5524', '#e0ac69'][Math.floor(rnd() * 5)], hair: ['#2b1a10', '#111', '#6b3e1f', '#c9a35a', '#9e9e9e', '#b03a2e'][Math.floor(rnd() * 6)], shirt: ['#2a6f97', '#e76f51', '#2a9d8f', '#e9c46a', '#6d597a', '#d62828', '#f4a261'][Math.floor(rnd() * 7)], ph: rnd() * 6 }); }
  const fanPos = (f) => { const side = Math.floor(f.u * 4), v = (f.u * 4) % 1, R = RING / 2 + 1.1 + f.r * 0.62; const p = [-R + v * 2 * R, -R]; return side === 0 ? p : side === 1 ? [R, -R + v * 2 * R] : side === 2 ? [R - v * 2 * R, R] : [-R, R - v * 2 * R]; };
  function draw(t) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sh = shake * 8; g.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    // arena: dark floor, stands, spotlights
    g.fillStyle = '#16161d'; g.fillRect(-20, -20, W + 40, H + 40);
    const hype = phase === 'end' ? 1 : Math.min(1, foe.hits / L.hits + 0.25);
    for (const f of fans) { const [x, y] = toScreen(...fanPos(f)), j = Math.max(0, Math.sin(t * 7 + f.ph)) * 6 * hype; g.fillStyle = f.shirt; g.beginPath(); g.ellipse(x, y - j * 0.4, m * 0.24, m * 0.17, 0, 0, 7); g.fill(); g.fillStyle = f.skin; g.beginPath(); g.arc(x, y - j, m * 0.12, 0, 7); g.fill(); g.fillStyle = f.hair; g.beginPath(); g.arc(x, y - j - m * 0.03, m * 0.1, Math.PI, 0); g.fill(); if (hype > 0.6 && (f.ph * 10) % 3 < 1) { g.fillStyle = f.skin; g.beginPath(); g.arc(x - m * 0.2, y - j - m * 0.22, m * 0.05, 0, 7); g.arc(x + m * 0.2, y - j - m * 0.22, m * 0.05, 0, 7); g.fill(); } }
    if (!low) { const nF = 1 + Math.floor(hype * 3); for (let i = 0; i < nF; i++) { const f = fans[Math.floor((Math.sin(Math.floor(t * 3 + i * 7.3) * 91.7) * 0.5 + 0.5) * fans.length)], u = (t * 3 + i * 7.3) % 1; if (u < 0.12) { const [x, y] = toScreen(...fanPos(f)); const fl = g.createRadialGradient(x, y, 1, x, y, m * 0.6); fl.addColorStop(0, `rgba(255,255,255,${0.9 * (1 - u / 0.12)})`); fl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = fl; g.beginPath(); g.arc(x, y, m * 0.6, 0, 7); g.fill(); } } }
    // apron + canvas mat
    const [ax, ay] = toScreen(-RING / 2 - 0.45, -RING / 2 - 0.45); g.fillStyle = '#2b2d42'; g.fillRect(ax, ay, (RING + 0.9) * m, (RING + 0.9) * m);
    const [rx, ry] = toScreen(-RING / 2, -RING / 2), rs = RING * m;
    const mat = low ? '#e8e2d4' : g.createRadialGradient(cx, cy, rs * 0.1, cx, cy, rs * 0.75); if (!low) { mat.addColorStop(0, '#f5efe1'); mat.addColorStop(1, '#cfc6b2'); } g.fillStyle = mat; g.fillRect(rx, ry, rs, rs);
    g.save(); g.translate(cx, cy); g.rotate(-0.08); g.font = `700 ${m * 0.55}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(214,40,40,.16)'; g.fillText('PLATE PANIC', 0, 0); g.restore();
    g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = 2; g.strokeRect(rx + m * 0.3, ry + m * 0.3, rs - m * 0.6, rs - m * 0.6);
    if (!low) for (let i = 0; i < 2; i++) { const sx2 = cx + Math.sin(t * 0.5 + i * 2.6) * rs * 0.32, sy2 = cy + Math.cos(t * 0.37 + i * 1.9) * rs * 0.32, sp2 = g.createRadialGradient(sx2, sy2, 0, sx2, sy2, rs * 0.28); sp2.addColorStop(0, 'rgba(255,250,220,.22)'); sp2.addColorStop(1, 'rgba(255,250,220,0)'); g.fillStyle = sp2; g.beginPath(); g.arc(sx2, sy2, rs * 0.28, 0, 7); g.fill(); }
    for (const sp of splats) { const [x, y] = toScreen(sp.x, sp.y); g.globalAlpha = Math.min(1, sp.t); g.fillStyle = 'rgba(190,40,30,.25)'; g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, rr2 = m * (0.32 + 0.12 * Math.sin(i * 3.7 + sp.rot)); g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } g.fill(); g.save(); g.translate(x, y); g.rotate(sp.rot); drawFood(g, sp.kind, m * 0.3, 1); g.restore(); g.globalAlpha = 1; }
    for (const p of dust) { const [x, y] = toScreen(p.x, p.y); g.fillStyle = `rgba(160,150,130,${p.t})`; g.beginPath(); g.arc(x, y, m * (0.08 + (0.5 - p.t) * 0.3), 0, 7); g.fill(); }
    for (const d of drops) { const [x, y] = toScreen(d.x, d.y), u = d.t / d.T; g.fillStyle = `rgba(0,0,0,${0.15 + 0.35 * u})`; g.beginPath(); g.ellipse(x, y, m * 0.6 * (0.4 + 0.6 * u), m * 0.6 * (0.4 + 0.6 * u), 0, 0, 7); g.fill(); g.strokeStyle = `rgba(230,57,70,${0.4 + 0.5 * Math.abs(Math.sin(t * 12))})`; g.lineWidth = 3; g.setLineDash([8, 6]); g.beginPath(); g.arc(x, y, m * 0.6, 0, 7); g.stroke(); g.setLineDash([]); }
    // fighters (shadows are part of drawTop)
    const cr = { ...critic, role: 'critic' };
    const foeS = { ang: foe.ang, m, size: L.size, walk: foe.state === 'move' ? foe.walk : null, gloves: '#7a1020', red: phase === 'end' && foe.hits >= L.hits ? 0 : 0.55, stun: foe.stun > 0 ? 1 : 0,
      punch: foe.state === 'strike' ? { side: foe.side, u: 0.5 + foe.t * 2 } : null, windup: foe.state === 'windup' ? { side: foe.side, u: Math.min(1, foe.t / L.windup) } : null, ko: phase === 'end' && foe.hits >= L.hits };
    const meS = { ang: me.ang, m, walk: (keys.has('KeyW') || keys.has('KeyA') || keys.has('KeyS') || keys.has('KeyD')) && phase === 'fight' ? me.walk : null, gloves, punch: me.punch, block: me.block > 0 ? 1 : 0, ko: phase === 'end' && me.hp <= 0 };
    const [fx, fy] = toScreen(foe.x, foe.y), [mx, my] = toScreen(me.x, me.y);
    if (foe.state === 'windup' && !low) { g.strokeStyle = `rgba(255,60,60,${0.3 + 0.5 * (foe.t / L.windup)})`; g.lineWidth = 4; g.beginPath(); g.arc(fx, fy, m * (0.55 + 0.3 * L.size), 0, 7); g.stroke(); }
    drawTop(g, cr, fx, fy, foeS);
    if (me.hurt > 0) { g.globalAlpha = 0.6 + Math.sin(t * 60) * 0.4; }
    if (me.punch && me.punch.u < 0.7) { const e = Math.sin(Math.PI * me.punch.u), sideA = me.ang + me.side * 0.35; g.strokeStyle = `rgba(255,255,255,${0.55 * e})`; g.lineWidth = m * 0.12; g.lineCap = 'round'; g.beginPath(); g.arc(mx, my, m * (0.45 + e * 0.45), sideA - 0.25, sideA + 0.25); g.stroke(); }
    drawTop(g, { ...chef, role: 'chef' }, mx, my, meS); g.globalAlpha = 1;
    if (me.block > 0) { // see-through bubble + shield badge while F is up
      const a = Math.min(1, me.block * 6), pulse = 1 + Math.sin(t * 18) * 0.03;
      g.fillStyle = `rgba(142,202,230,${0.18 * a})`; g.strokeStyle = `rgba(142,202,230,${0.8 * a})`; g.lineWidth = 3; g.beginPath(); g.arc(mx, my, m * 0.62 * pulse, 0, 7); g.fill(); g.stroke();
      const sx = mx, sy = my - m * 1.05, w = m * 0.42, h = m * 0.5;
      g.beginPath(); g.moveTo(sx, sy - h / 2); g.quadraticCurveTo(sx + w * 0.55, sy - h * 0.45, sx + w / 2, sy - h * 0.38); g.lineTo(sx + w / 2, sy); g.quadraticCurveTo(sx + w * 0.45, sy + h * 0.35, sx, sy + h / 2); g.quadraticCurveTo(sx - w * 0.45, sy + h * 0.35, sx - w / 2, sy); g.lineTo(sx - w / 2, sy - h * 0.38); g.quadraticCurveTo(sx - w * 0.55, sy - h * 0.45, sx, sy - h / 2); g.closePath();
      g.fillStyle = `rgba(142,202,230,${0.55 * a})`; g.fill(); g.strokeStyle = `rgba(255,255,255,${0.9 * a})`; g.lineWidth = 2.5; g.stroke();
      g.strokeStyle = `rgba(255,255,255,${0.7 * a})`; g.beginPath(); g.moveTo(sx, sy - h * 0.3); g.lineTo(sx, sy + h * 0.32); g.moveTo(sx - w * 0.3, sy - h * 0.05); g.lineTo(sx + w * 0.3, sy - h * 0.05); g.stroke();
    }
    for (const p of sparks) { const [x, y] = toScreen(p.x, p.y), k2 = p.t / 0.55; g.fillStyle = p.col; g.globalAlpha = Math.min(1, k2 * 2); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr2 = (i % 2 ? 0.4 : 1) * m * 0.09 * (0.5 + k2); g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } g.fill(); g.globalAlpha = 1; }
    for (const d of drops) { const [x, y] = toScreen(d.x, d.y), u = d.t / d.T; g.save(); g.translate(x, y - (1 - u) ** 1.6 * H * 0.7); g.rotate(d.spin + d.t * 6); drawFood(g, d.kind, m * (0.42 + (1 - u) * 0.3), 0); g.restore(); }
    if (foe.state === 'windup') { g.font = `800 ${m * 0.4}px Fredoka`; g.textAlign = 'center'; g.fillStyle = '#ff3b3b'; g.fillText('!', fx, fy - m * 0.75 * L.size); }
    // ropes and corner posts over the fighters' edges
    const ropes = ['#d62828', '#f1faee', '#1d4ed8'];
    ropes.forEach((c, i) => { const o = i * m * 0.07; g.strokeStyle = c; g.lineWidth = m * 0.05; g.strokeRect(rx - o, ry - o, rs + 2 * o, rs + 2 * o); });
    for (const [px, py, c] of [[rx, ry, '#d62828'], [rx + rs, ry, '#f1faee'], [rx + rs, ry + rs, '#1d4ed8'], [rx, ry + rs, '#f1faee']]) { g.fillStyle = '#9aa0a6'; g.beginPath(); g.arc(px, py, m * 0.2, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(px, py, m * 0.14, 0, 7); g.fill(); }
    // spotlight vignette
    if (!low) { const vg = g.createRadialGradient(cx, cy, rs * 0.45, cx, cy, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = vg; g.fillRect(0, 0, W, H); }
    // speech: critic + crowd
    const bubble = (x, y, text, col = '#fff', fg = '#1b1b1b', size = 16) => { g.font = `800 ${size}px Fredoka, Nunito, sans-serif`; const w = g.measureText(text).width + 22; g.fillStyle = col; g.beginPath(); g.roundRect(x - w / 2, y - size * 1.9, w, size * 1.6, 10); g.fill(); g.beginPath(); g.moveTo(x - 6, y - size * 0.32); g.lineTo(x + 6, y - size * 0.32); g.lineTo(x, y + 4); g.fill(); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 2; g.beginPath(); g.roundRect(x - w / 2, y - size * 1.9, w, size * 1.6, 10); g.stroke(); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y - size * 1.1); };
    if (foe.sayT > 0 && foe.say) bubble(fx, fy - m * 0.65 * L.size, foe.say, '#fff', '#b5172a', 17);
    for (const s of shouts) { const R = RING / 2 + 1.4, v = s.u, p = [[-R + v * 2 * R, -R], [R, -R + v * 2 * R], [R - v * 2 * R, R], [-R, R - v * 2 * R]][s.side]; const [x, y] = toScreen(...p); g.globalAlpha = Math.min(1, s.t * 2); bubble(clamp(x, 80, W - 80), clamp(y, 40, H - 10), s.text, '#ffd60a', '#1b1b1b', 15); g.globalAlpha = 1; }
    for (const p of pops) { const [x, y] = toScreen(p.x, p.y); g.globalAlpha = Math.min(1, p.t * 2); g.font = `800 ${m * 0.32}px Fredoka`; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#1b1b1b'; g.strokeText(p.text, x, y); g.fillStyle = p.col; g.fillText(p.text, x, y); g.globalAlpha = 1; }
    // HUD
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bar = (x, y, w, h, u, col, label, right = false) => { g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); g.fillStyle = col; g.beginPath(); g.roundRect(right ? x + w * (1 - u) : x, y, Math.max(h, w * u), h, h / 2); g.fill(); if (label) { g.font = '800 14px Nunito, sans-serif'; g.fillStyle = '#fff'; g.textAlign = right ? 'right' : 'left'; g.textBaseline = 'bottom'; g.fillText(label, right ? x + w : x, y - 4); } };
    const bw = Math.min(340, W * 0.3);
    bar(24, 40, bw, 18, me.hp / 100, me.hp > 35 ? '#52b788' : '#e63946', `🧑‍🍳 ${chef.name ?? 'Chef'} · ${Math.round(me.hp)} HP`);
    bar(24, 66, bw * 0.75, 9, me.stam / 100, me.tired ? '#9a9a9a' : '#ffd166');
    g.font = '700 12px Nunito'; g.fillStyle = '#ddd'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(me.tired ? 'Out of breath…' : 'Stamina (Shift)', 24 + bw * 0.75 + 8, 63);
    const bc = me.block > 0 ? 1 : 1 - clamp(me.blockCd, 0, 1.5) / 1.5; g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 5; g.beginPath(); g.arc(24 + 16, 104, 14, 0, 7); g.stroke(); g.strokeStyle = me.block > 0 ? '#8ecae6' : bc >= 1 ? '#52b788' : '#adb5bd'; g.beginPath(); g.arc(24 + 16, 104, 14, -Math.PI / 2, -Math.PI / 2 + bc * Math.PI * 2); g.stroke(); g.fillStyle = '#fff'; g.font = '800 13px Nunito'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('F', 40, 104); g.textAlign = 'left'; g.fillText(me.block > 0 ? 'BLOCKING' : bc >= 1 ? 'Block ready' : 'Block cooling…', 64, 104);
    bar(W - 24 - bw, 40, bw, 18, 1 - foe.hits / L.hits, '#e63946', `${critic.name} · ${L.hits - foe.hits} slaps to go`, true);
    g.font = '800 13px Nunito'; g.fillStyle = '#ffd166'; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText(`${L.label} · ${Math.floor(clock / 60)}:${String(Math.floor(clock % 60)).padStart(2, '0')}`, W - 24, 66);
    if (clock < 7) { g.globalAlpha = Math.min(1, (7 - clock) / 1.5); g.font = '700 15px Nunito'; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillStyle = 'rgba(0,0,0,.6)'; const txt = 'Mouse: aim  ·  W A S D: move  ·  Shift: run  ·  E (or click): slap  ·  F: block'; const tw = g.measureText(txt).width + 28; g.beginPath(); g.roundRect(W / 2 - tw / 2, H - 52, tw, 34, 17); g.fill(); g.fillStyle = '#fff'; g.fillText(txt, W / 2, H - 26); g.globalAlpha = 1; }
    if (banner) { const u = Math.min(1, banner.t * 4); g.save(); g.translate(W / 2, H * 0.42); g.scale(0.6 + 0.4 * u + (banner.text === 'FIGHT!' ? Math.sin(banner.t * 20) * 0.03 : 0), 0.6 + 0.4 * u); g.font = `800 ${Math.min(120, W * 0.09)}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = '#1b1b1b'; g.strokeText(banner.text, 0, 0); g.fillStyle = banner.text === 'YOU GOT ROASTED' ? '#e63946' : '#ffd60a'; g.fillText(banner.text, 0, 0); g.restore(); }
    if (flash) { g.fillStyle = `rgba(255,255,255,${flash * 0.6})`; g.fillRect(0, 0, W, H); }
    if (me.hurt > 0) { g.fillStyle = `rgba(200,0,0,${me.hurt})`; g.fillRect(0, 0, W, H); }
    // the ring spins in from the restaurant
    if (clock < 0.7) { const u = clock / 0.7; g.fillStyle = `rgba(255,255,255,${1 - u})`; g.fillRect(0, 0, W, H); }
  }
  let raf = 0, last = performance.now();
  const loop = (now) => { raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now; update(dt); const t = now / 1000; g.save(); if (clock < 0.7) { const u = clock / 0.7; g.setTransform(dpr, 0, 0, dpr, 0, 0); } draw(t); g.restore(); };
  return new Promise((res) => { resolve = res; raf = requestAnimationFrame(loop); });
}
let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
