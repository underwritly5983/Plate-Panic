// Illustrated 2D people. Side view (drawPerson) for the restaurant, top-down (drawTop) for the boxing ring.
// Limbs are two segments with real joints: knees bend backward, elbows bend forward. Everything is outlined and shaded.
export const css = (c) => (typeof c === 'string' ? c : '#' + (c >>> 0).toString(16).padStart(6, '0'));
const rgb = (c) => { const n = parseInt(css(c).slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };
export const tint = (c, k) => mix(c, k < 0 ? '#000000' : '#ffffff', Math.abs(k));
const toHex = (s) => (s.startsWith('#') ? s : '#' + s.match(/\d+/g).slice(0, 3).map((v) => (+v).toString(16).padStart(2, '0')).join(''));
const INK = 'rgba(38,26,24,.9)';

// Body shapes (fractions of standing height). round = heavy, muscle = bodybuilder, chap = thin, stooped old gentleman.
const BUILDS = {
  normal: { back: 0.062, chest: 0.06, belly: 0.058, leg: 0.05, arm: 0.04, head: 0.083 },
  slim:   { back: 0.054, chest: 0.05, belly: 0.046, leg: 0.042, arm: 0.034, head: 0.08 },
  tall:   { back: 0.054, chest: 0.052, belly: 0.048, leg: 0.044, arm: 0.035, head: 0.078 },
  round:  { back: 0.08, chest: 0.09, belly: 0.16, leg: 0.064, arm: 0.05, head: 0.088 },
  muscle: { back: 0.095, chest: 0.125, belly: 0.06, leg: 0.07, arm: 0.07, head: 0.076, traps: true },
  chap:   { back: 0.05, chest: 0.05, belly: 0.05, leg: 0.04, arm: 0.034, head: 0.08, stoop: 0.035 },
};
export const buildOf = (p) => BUILDS[p.body] ?? BUILDS.normal;

// A limb segment: outline, fill, a shadow strip along its back edge and a highlight along its front.
function seg(g, a, b, w, col, w2 = w) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, ww = (w + w2) / 2;
  const line = (ox, oy, lw, c) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(a[0] + ox, a[1] + oy); g.lineTo(b[0] + ox, b[1] + oy); g.stroke(); };
  g.lineCap = 'round';
  line(0, 0, ww + Math.max(2.4, ww * 0.28), INK);
  line(0, 0, ww, col);
  line(-nx * ww * 0.2, -ny * ww * 0.2, ww * 0.45, 'rgba(0,0,0,.13)'); // shadow along the back edge
  line(nx * ww * 0.22, ny * ww * 0.22, ww * 0.16, 'rgba(255,255,255,.2)'); // highlight along the front
}
const P = (o, ang, len) => [o[0] + Math.sin(ang) * len, o[1] + Math.cos(ang) * len]; // ang from straight down, + = forward
function blob(g, x, y, rx, ry, col, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); g.fillStyle = col; g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(1.2, rx * 0.12); g.stroke(); }

// What someone wears: chef (whites), suit (critic), casual (diner).
function outfit(p) {
  const coat = css(p.coat ?? 0x777777);
  if (p.role === 'chef') return { top: coat, pants: '#3b3f46', shoes: '#1e1e22', trim: '#d8d8d8' };
  if (p.role === 'critic') return { top: coat, pants: tint(coat, -0.45), shoes: '#2a1a12', trim: '#ffffff' };
  return { top: coat, pants: p.pants ?? '#3d5a80', shoes: p.shoes ?? '#5a3d2b', trim: tint(coat, 0.3) };
}

// pose: { walk: phase radians | null, sit, reach: 0..1 (arm out to shake or hand over), shake: 0..1, carry, cheer, mood, talk, red: 0..1, t }
export function drawPerson(g, p, x, y, h, dir = 1, pose = {}) {
  const B = buildOf(p), o = outfit(p), skin = pose.red ? mix(p.skin, '#e23b2a', pose.red * 0.85) : css(p.skin);
  const t = pose.t ?? performance.now() / 1000, ph = pose.walk ?? null, st = B.stoop ? B.stoop * h : 0;
  g.save(); g.translate(x, y); g.scale(dir, 1);
  // ground shadow
  g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(0, 0, h * (0.13 + B.belly * 0.4), h * 0.025, 0, 0, 7); g.fill();
  const bob = ph != null ? -Math.abs(Math.sin(ph)) * h * 0.014 : 0, drop = pose.sit ? h * 0.215 : 0;
  g.translate(0, bob + drop);
  const hip = [0, -h * 0.48], sh = [st * 0.6 - h * 0.005, -h * 0.73];
  const L1 = h * 0.245, L2 = h * 0.235, A1 = h * 0.16, A2 = h * 0.15;
  // legs: thigh angle + knee bend per leg
  const legAngles = (k) => {
    if (pose.sit) return [Math.PI / 2 - 0.08, Math.PI / 2 - 0.08];
    if (ph == null) return [k ? 0.06 : -0.05, 0.04];
    const q = ph + k * Math.PI, a = Math.sin(q) * 0.48, knee = 0.06 + Math.max(0, Math.sin(q + 1.9)) * 0.85;
    return [a, knee];
  };
  const drawLeg = (k) => {
    const [a, kn] = legAngles(k), knee = P(hip, a, L1), ank = P(knee, a - kn, L2), far = k === 1;
    const pc = far ? tint(o.pants, -0.22) : o.pants, wl = B.leg * h;
    seg(g, [hip[0] + (far ? -wl * 0.15 : 0), hip[1]], knee, wl * 1.25, pc, wl);
    seg(g, knee, ank, wl, pc, wl * 0.8);
    // knee cap: a soft shading crease where the joint folds
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = Math.max(1, wl * 0.12); g.beginPath(); g.arc(knee[0], knee[1], wl * 0.42, -a - 0.4, -a + 1.2); g.stroke();
    // shoe, flat on the floor when standing, pointing along the shin when lifted
    const tilt = pose.sit ? 0 : Math.max(-0.5, Math.min(0.6, -(a - kn) * 0.6));
    g.save(); g.translate(ank[0], ank[1]); g.rotate(tilt);
    g.beginPath(); g.moveTo(-wl * 0.55, -wl * 0.35); g.lineTo(h * 0.055, -wl * 0.3); g.quadraticCurveTo(h * 0.085, -wl * 0.2, h * 0.08, wl * 0.45); g.lineTo(-wl * 0.6, wl * 0.45); g.closePath();
    g.fillStyle = far ? tint(o.shoes, -0.2) : o.shoes; g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(1.2, wl * 0.14); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(-wl * 0.4, -wl * 0.28, h * 0.08, wl * 0.15);
    g.restore();
  };
  // arms: upper angle from down (+ forward), elbow flex (+ forward)
  const armAngles = (k) => {
    const far = k === 1;
    if (pose.boxing) return [0.9, 2.1];
    if (pose.cheer) return [Math.PI - 0.35 + Math.sin(t * 9 + k) * 0.2, 0.3];
    if (pose.carry) return [0.55, 1.35];
    if (pose.reach && !far) { const sh2 = Math.sin((pose.shake ?? 0) * Math.PI * 6) * 0.12 * (pose.shake ? 1 : 0); return [0.25 + pose.reach * 1.05 + sh2, 0.35 - pose.reach * 0.2]; }
    if (pose.sit) return [0.75, 0.9 + (far ? 0.1 : 0)];
    if (pose.fume) return [-0.15 + Math.sin(t * 14 + k * 2) * 0.12, 1.9];
    if (ph != null) { const q = ph + (far ? 0 : Math.PI); return [Math.sin(q) * 0.45, 0.35 + Math.max(0, Math.sin(q)) * 0.4]; }
    return [far ? 0.1 : 0.06, 0.18 + Math.sin(t * 1.3 + k) * 0.03];
  };
  const drawArm = (k) => {
    const [a, el] = armAngles(k), far = k === 1, s0 = [sh[0] + (far ? h * 0.012 : -h * 0.004), sh[1] + h * 0.012];
    const elb = P(s0, a, A1), wr = P(elb, a + el, A2), w = B.arm * h, sleeve = far ? tint(o.top, -0.22) : o.top;
    seg(g, s0, elb, w * 1.15, sleeve, w);
    // forearm: sleeve for chefs and suits, bare arm for the muscle build
    seg(g, elb, wr, w, B.traps && p.role !== 'chef' ? (far ? tint(skin, -0.15) : skin) : sleeve, w * 0.85);
    if (p.role === 'suit' || p.role === 'critic') { g.fillStyle = '#fff'; g.beginPath(); g.arc(wr[0], wr[1], w * 0.45, 0, 7); g.fill(); }
    if (pose.gloves) blob(g, wr[0] + Math.sin(a + el) * w * 0.6, wr[1] + Math.cos(a + el) * w * 0.6, w * 1.15, w * 1.05, far ? tint(pose.gloves, -0.2) : pose.gloves);
    else blob(g, wr[0] + Math.sin(a + el) * w * 0.35, wr[1] + Math.cos(a + el) * w * 0.35, w * 0.58, w * 0.5, far ? tint(skin, -0.15) : skin, a + el);
    return wr;
  };
  drawArm(1); drawLeg(1); drawLeg(0);
  // torso: back, belly/chest bulge in front, shaded front to back
  const bk = -B.back * h, ch = B.chest * h, be = B.belly * h;
  g.beginPath();
  g.moveTo(st - h * 0.02, -h * 0.775);
  g.bezierCurveTo(bk - h * 0.01 + st * 0.5, -h * 0.74, bk, -h * 0.6, bk * 0.92, -h * 0.47);
  g.lineTo(be * 0.55, -h * 0.45);
  g.bezierCurveTo(be * 1.05, -h * 0.5, Math.max(be, ch * 0.8) * 1.02, -h * 0.6, ch * 0.95 + st * 0.6, -h * 0.68);
  g.quadraticCurveTo(ch * 0.7 + st, -h * 0.765, st + h * 0.02, -h * 0.78);
  g.closePath();
  const gr = g.createLinearGradient(ch, -h * 0.75, bk, -h * 0.5); gr.addColorStop(0, tint(o.top, 0.12)); gr.addColorStop(0.55, o.top); gr.addColorStop(1, tint(o.top, -0.25));
  g.fillStyle = gr; g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(1.4, h * 0.007); g.stroke();
  if (p.role === 'chef') { // double-breasted buttons + apron string
    g.fillStyle = '#c9c9c9'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(ch * 0.55 + st * 0.5, -h * (0.7 - i * 0.055), h * 0.006, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(bk * 0.9, -h * 0.53, ch + Math.abs(bk), h * 0.012);
    g.fillStyle = p.scarf ?? '#e63946'; g.beginPath(); g.ellipse(st + h * 0.012, -h * 0.765, h * 0.03, h * 0.014, 0.2, 0, 7); g.fill();
  } else if (p.role === 'critic') { // shirt V, lapel and tie / bow
    g.fillStyle = '#fbfbf7'; g.beginPath(); g.moveTo(st + h * 0.005, -h * 0.775); g.lineTo(ch * 0.85 + st * 0.6, -h * 0.74); g.lineTo(ch * 0.55 + st * 0.6, -h * 0.64); g.closePath(); g.fill();
    g.fillStyle = p.tie ?? '#b5172a';
    if (p.bowtie) { g.beginPath(); g.ellipse(ch * 0.75 + st * 0.6, -h * 0.755, h * 0.012, h * 0.02, 0, 0, 7); g.fill(); }
    else { g.beginPath(); g.moveTo(ch * 0.75 + st * 0.6, -h * 0.76); g.lineTo(ch * 0.82 + st * 0.6, -h * 0.66); g.lineTo(ch * 0.66 + st * 0.6, -h * 0.64); g.closePath(); g.fill(); }
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(st, -h * 0.77); g.quadraticCurveTo(ch * 0.4, -h * 0.66, ch * 0.5, -h * 0.5); g.stroke();
  } else { g.strokeStyle = 'rgba(0,0,0,.15)'; g.lineWidth = 2; g.beginPath(); g.moveTo(st, -h * 0.77); g.lineTo(ch * 0.6, -h * 0.72); g.stroke(); }
  if (B.traps) { g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; g.beginPath(); g.arc(ch * 0.4, -h * 0.66, h * 0.05, 0.4, 2.2); g.stroke(); g.beginPath(); g.arc(ch * 0.2, -h * 0.56, h * 0.04, 0.2, 2.4); g.stroke(); }
  // head
  const hr = B.head * h, hx = st + h * 0.012, hy = -h * 0.865 + (B.traps ? h * 0.012 : 0);
  if (p.hairdo === 'long') { g.fillStyle = css(p.hair); g.beginPath(); g.moveTo(hx - hr * 0.2, hy - hr); g.quadraticCurveTo(hx - hr * 1.5, hy, hx - hr * 1.0, hy + hr * 1.9); g.lineTo(hx - hr * 0.2, hy + hr * 1.6); g.closePath(); g.fill(); g.strokeStyle = INK; g.stroke(); }
  g.fillStyle = skin; g.fillRect(hx - hr * 0.35, hy + hr * 0.5, hr * 0.6, hr * 0.7); // neck
  g.beginPath(); g.moveTo(hx - hr * 0.95, hy - hr * 0.1);
  g.bezierCurveTo(hx - hr * 1.05, hy - hr * 1.15, hx + hr * 0.95, hy - hr * 1.2, hx + hr * 0.95, hy - hr * 0.25);
  g.quadraticCurveTo(hx + hr * 1.25, hy - hr * 0.05, hx + hr * 0.98, hy + hr * 0.12); // nose
  g.quadraticCurveTo(hx + hr * 1.0, hy + hr * 0.75, hx + hr * 0.4, hy + hr * 0.92); // chin
  g.quadraticCurveTo(hx - hr * 0.3, hy + hr * 0.95, hx - hr * 0.55, hy + hr * 0.55);
  g.closePath();
  const hg = g.createRadialGradient(hx + hr * 0.3, hy - hr * 0.35, hr * 0.1, hx, hy, hr * 1.3); hg.addColorStop(0, tint(skin.startsWith('#') ? skin : toHex(skin), 0.12)); hg.addColorStop(1, tint(skin.startsWith('#') ? skin : toHex(skin), -0.2));
  g.fillStyle = hg; g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(1.4, h * 0.007); g.stroke();
  // cheek blush, ear
  g.fillStyle = pose.red ? `rgba(200,20,10,${0.3 + pose.red * 0.3})` : 'rgba(230,110,110,.25)'; g.beginPath(); g.ellipse(hx + hr * 0.45, hy + hr * 0.35, hr * 0.22, hr * 0.13, 0, 0, 7); g.fill();
  blob(g, hx - hr * 0.2, hy + hr * 0.08, hr * 0.17, hr * 0.24, tint(skin.startsWith('#') ? skin : toHex(skin), -0.08));
  // eye, brow, mouth
  const mood = pose.mood ?? 'neutral', ex = hx + hr * 0.55, ey = hy - hr * 0.12;
  const blink = (t * 0.7 + (p.name?.length ?? 0) * 0.13) % 4 < 0.08;
  if (blink || mood === 'ko') { g.strokeStyle = INK; g.lineWidth = Math.max(1.5, hr * 0.1); g.beginPath(); if (mood === 'ko') { g.moveTo(ex - hr * 0.12, ey - hr * 0.12); g.lineTo(ex + hr * 0.12, ey + hr * 0.12); g.moveTo(ex + hr * 0.12, ey - hr * 0.12); g.lineTo(ex - hr * 0.12, ey + hr * 0.12); } else { g.moveTo(ex - hr * 0.14, ey); g.lineTo(ex + hr * 0.12, ey); } g.stroke(); }
  else { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ex, ey, hr * 0.15, hr * 0.19, 0, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(); g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(ex + hr * 0.06, ey + hr * 0.02, hr * 0.085, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + hr * 0.09, ey - hr * 0.02, hr * 0.03, 0, 7); g.fill(); }
  const angry = mood === 'angry' || pose.fume;
  g.strokeStyle = css(p.hair === 0xdddddd || p.hair === 0x9e9e9e ? 0x777777 : p.hair); g.lineWidth = Math.max(2, hr * (B.traps ? 0.16 : 0.11)); g.lineCap = 'round';
  g.beginPath(); if (angry) { g.moveTo(ex - hr * 0.2, ey - hr * 0.33); g.lineTo(ex + hr * 0.2, ey - hr * 0.18); } else if (mood === 'sad') { g.moveTo(ex - hr * 0.18, ey - hr * 0.22); g.lineTo(ex + hr * 0.18, ey - hr * 0.33); } else { g.moveTo(ex - hr * 0.18, ey - hr * 0.3); g.quadraticCurveTo(ex, ey - hr * 0.4, ex + hr * 0.2, ey - hr * 0.3); } g.stroke();
  const mx = hx + hr * 0.72, my = hy + hr * 0.5, open = pose.talk ? 0.5 + Math.sin(t * 22) * 0.5 : 0;
  g.strokeStyle = INK; g.lineWidth = Math.max(1.4, hr * 0.08);
  if (pose.fume || mood === 'shout') { g.fillStyle = '#5a1010'; g.beginPath(); g.ellipse(mx, my, hr * 0.17, hr * (0.1 + 0.08 * Math.abs(Math.sin(t * 18))), 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(mx - hr * 0.13, my - hr * 0.1, hr * 0.26, hr * 0.05); }
  else if (open > 0.15) { g.fillStyle = '#5a1010'; g.beginPath(); g.ellipse(mx, my, hr * 0.12, hr * 0.06 * open + hr * 0.02, 0, 0, 7); g.fill(); g.stroke(); }
  else { g.beginPath(); if (mood === 'happy') g.arc(mx - hr * 0.05, my - hr * 0.1, hr * 0.2, 0.35, 1.9); else if (mood === 'sad' || mood === 'angry') g.arc(mx - hr * 0.05, my + hr * 0.15, hr * 0.17, -1.9, -0.45); else { g.moveTo(mx - hr * 0.14, my); g.lineTo(mx + hr * 0.1, my - hr * 0.02); } g.stroke(); }
  // hair
  g.fillStyle = css(p.hair); g.strokeStyle = INK; g.lineWidth = Math.max(1.2, h * 0.006);
  const bald = p.body === 'chap';
  if (!p.hat || p.hat === 'bandana' || p.hat === 'hachimaki' || p.hat === 'beret') {
    g.beginPath();
    if (bald) { g.moveTo(hx - hr * 0.95, hy - hr * 0.05); g.quadraticCurveTo(hx - hr * 1.05, hy - hr * 0.65, hx - hr * 0.6, hy - hr * 0.7); g.lineTo(hx - hr * 0.5, hy - hr * 0.1); }
    else { g.moveTo(hx - hr * 0.98, hy + (p.hairdo === 'bob' ? hr * 0.7 : hr * 0.1)); g.bezierCurveTo(hx - hr * 1.15, hy - hr * 1.3, hx + hr * 0.9, hy - hr * 1.35, hx + hr * 0.92, hy - hr * 0.45); g.quadraticCurveTo(hx + hr * 0.3, hy - hr * 0.75, hx + hr * 0.1, hy - hr * 0.4); g.quadraticCurveTo(hx - hr * 0.3, hy - hr * 0.2, hx - hr * 0.35, hy + (p.hairdo === 'bob' ? hr * 0.75 : hr * 0.2)); }
    g.closePath(); g.fill(); g.stroke();
    if (p.hairdo === 'bun') blob(g, hx - hr * 0.95, hy - hr * 0.55, hr * 0.32, hr * 0.32, css(p.hair));
  }
  if (p.mustache) { g.fillStyle = css(p.hair === 0xdddddd ? 0xaaaaaa : p.hair); g.beginPath(); g.ellipse(hx + hr * 0.85, hy + hr * 0.3, hr * 0.22, hr * 0.08, -0.2, 0, 7); g.fill(); }
  if (p.glasses) { g.strokeStyle = '#222'; g.lineWidth = Math.max(1.5, hr * 0.07); g.beginPath(); g.arc(ex + hr * 0.02, ey, hr * 0.22, 0, 7); g.moveTo(ex - hr * 0.2, ey); g.lineTo(hx - hr * 0.15, ey + hr * 0.05); g.stroke(); }
  if (p.monocle) { g.strokeStyle = '#c9a227'; g.lineWidth = Math.max(1.5, hr * 0.07); g.beginPath(); g.arc(ex + hr * 0.02, ey, hr * 0.22, 0, 7); g.moveTo(ex + hr * 0.02, ey + hr * 0.22); g.quadraticCurveTo(ex - hr * 0.2, ey + hr * 1.2, hx - hr * 0.1, hy + hr * 1.6); g.stroke(); }
  hat(g, p.hat, hx, hy, hr);
  if (pose.fume) steam(g, hx, hy - hr * 1.2, hr, t);
  g.restore();
  drawArmFront();
  function drawArmFront() { g.save(); g.translate(x, y + bob + drop); g.scale(dir, 1); drawArm(0); g.restore(); }
}

function hat(g, kind, hx, hy, hr) {
  if (!kind) return;
  g.strokeStyle = INK; g.lineWidth = Math.max(1.2, hr * 0.06);
  const box = (x, y, w, h, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, Math.min(w, h) * 0.2); g.fill(); g.stroke(); };
  if (kind === 'toque') { g.fillStyle = '#fbfbfb'; g.beginPath(); g.moveTo(hx - hr * 0.85, hy - hr * 0.6); g.lineTo(hx - hr * 0.95, hy - hr * 1.6); for (let i = 0; i < 3; i++) g.arc(hx - hr * 0.6 + i * hr * 0.6, hy - hr * 1.75, hr * 0.42, Math.PI, 0); g.lineTo(hx + hr * 0.85, hy - hr * 0.6); g.closePath(); g.fill(); g.stroke(); box(hx - hr * 0.95, hy - hr * 0.85, hr * 1.9, hr * 0.32, '#eeeeee'); }
  else if (kind === 'cap') { g.fillStyle = '#d62828'; g.beginPath(); g.arc(hx, hy - hr * 0.35, hr * 0.98, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); box(hx + hr * 0.6, hy - hr * 0.48, hr * 0.85, hr * 0.18, '#a61e1e'); }
  else if (kind === 'beret') { g.fillStyle = '#1d1d24'; g.beginPath(); g.ellipse(hx - hr * 0.1, hy - hr * 0.75, hr * 1.1, hr * 0.38, -0.15, 0, 7); g.fill(); g.stroke(); }
  else if (kind === 'tophat') { box(hx - hr * 1.05, hy - hr * 0.95, hr * 2.1, hr * 0.22, '#141414'); box(hx - hr * 0.7, hy - hr * 2.2, hr * 1.4, hr * 1.3, '#141414'); g.fillStyle = '#7a1020'; g.fillRect(hx - hr * 0.7, hy - hr * 1.15, hr * 1.4, hr * 0.2); }
  else if (kind === 'sombrero') { g.fillStyle = '#d9a441'; g.beginPath(); g.ellipse(hx, hy - hr * 0.75, hr * 2.1, hr * 0.32, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.ellipse(hx, hy - hr * 1.15, hr * 0.7, hr * 0.6, 0, Math.PI, 0); g.fill(); g.stroke(); g.fillStyle = '#c1121f'; g.fillRect(hx - hr * 0.7, hy - hr * 0.98, hr * 1.4, hr * 0.15); }
  else if (kind === 'bandana' || kind === 'hachimaki') { g.fillStyle = kind === 'bandana' ? '#c1121f' : '#ffffff'; g.beginPath(); g.ellipse(hx, hy - hr * 0.5, hr * 1.0, hr * 0.22, -0.1, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(hx - hr * 0.95, hy - hr * 0.5); g.lineTo(hx - hr * 1.45, hy - hr * 0.2); g.lineTo(hx - hr * 1.3, hy - hr * 0.6); g.closePath(); g.fill(); g.stroke(); if (kind === 'hachimaki') { g.fillStyle = '#c1121f'; g.beginPath(); g.arc(hx + hr * 0.35, hy - hr * 0.5, hr * 0.12, 0, 7); g.fill(); } }
}
// Steam puffs rising off an angry head
function steam(g, x, y, r, t) {
  for (let i = 0; i < 6; i++) {
    const u = (t * 1.4 + i / 6) % 1, sx = x + (i % 2 ? 1 : -1) * r * (0.6 + u * 0.9), sy = y - u * r * 2.4;
    g.fillStyle = `rgba(255,255,255,${0.75 * (1 - u)})`; g.beginPath(); g.arc(sx, sy, r * (0.2 + u * 0.35), 0, 7); g.fill();
  }
}

// ---------------------------------------------------------------- top-down (boxing ring)
// s: { ang (facing, radians), m (px per metre), size, walk phase, punch: {side: 1|-1, u: 0..1}, block: 0..1, gloves, red, stun, ko }
export function drawTop(g, p, x, y, s) {
  const B = buildOf(p), m = s.m * (s.size ?? 1), skin = s.red ? mix(p.skin, '#e23b2a', s.red * 0.8) : css(p.skin), o = outfit(p);
  const wide = 0.24 + B.back * 1.2 + (B.traps ? 0.08 : 0), deep = 0.12 + B.belly * 0.6;
  g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(m * 0.05, m * 0.07, m * (wide + 0.08), m * (wide + 0.02), 0, 0, 7); g.fill();
  g.rotate(s.ang);
  if (s.ko) { g.restore(); return drawKO(g, p, x, y, s, m, skin, o); }
  // feet stepping
  const ph = s.walk ?? 0, step = s.walk != null ? Math.sin(ph) * 0.16 : 0;
  for (const k of [-1, 1]) blob(g, m * (k * step), m * k * 0.11, m * 0.1, m * 0.055, o.shoes);
  // arms: shoulder → glove. Guard by default; punch extends one arm, block pulls both gloves up in front of the face.
  const gloves = s.gloves ?? null, gr = (gloves ? 0.11 : 0.06) * (B.traps ? 1.15 : 1);
  const glovePos = (k) => {
    if (s.block) return [0.27 + 0.05 * s.block, k * 0.075];
    if (s.punch && s.punch.side === k) { const e = Math.sin(Math.PI * Math.min(1, s.punch.u)); return [0.3 + e * 0.5, k * (0.17 - e * 0.12)]; }
    if (s.windup && s.windup.side === k) return [0.12 - s.windup.u * 0.1, k * (0.26 + s.windup.u * 0.05)];
    return [0.3, k * 0.19];
  };
  for (const k of [-1, 1]) {
    const shp = [0, k * wide * 0.92], gp = glovePos(k), mid = [(shp[0] + gp[0]) / 2 + 0.03, (shp[1] + gp[1]) / 2 + k * 0.06];
    seg(g, [shp[0] * m, shp[1] * m], [mid[0] * m, mid[1] * m], m * (B.arm * 2.6), B.traps ? skin : o.top, m * B.arm * 2.3);
    seg(g, [mid[0] * m, mid[1] * m], [gp[0] * m, gp[1] * m], m * B.arm * 2.2, B.traps || p.role === 'chef' && gloves ? skin : o.top, m * B.arm * 2);
    if (gloves) { blob(g, gp[0] * m, gp[1] * m, m * gr * 1.15, m * gr, gloves); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(gp[0] * m + m * 0.03, gp[1] * m - m * 0.03, m * gr * 0.45, m * gr * 0.25, 0, 0, 7); g.fill(); g.fillStyle = '#f2f2f2'; g.fillRect(gp[0] * m - m * gr * 1.3, gp[1] * m - m * gr * 0.6, m * gr * 0.35, m * gr * 1.2); }
    else blob(g, gp[0] * m, gp[1] * m, m * gr, m * gr, skin);
  }
  // shoulders / body, shaded from the front
  const bg = g.createLinearGradient(m * deep, 0, -m * deep, 0); bg.addColorStop(0, tint(o.top, 0.15)); bg.addColorStop(1, tint(o.top, -0.25));
  blob(g, 0, 0, m * deep, m * wide, bg);
  if (B.belly > 0.1) blob(g, m * deep * 0.7, 0, m * deep * 0.65, m * wide * 0.55, tint(o.top, 0.05));
  if (p.role === 'chef') { g.fillStyle = '#c9c9c9'; for (const k of [-1, 1]) { g.beginPath(); g.arc(m * deep * 0.6, k * m * 0.06, m * 0.015, 0, 7); g.fill(); } }
  // head with hair on the back half and a nose pointing forward
  const hr = m * (0.1 + B.head * 0.3);
  blob(g, hr * 0.9, 0, hr * 0.22, hr * 0.18, skin);
  blob(g, 0, 0, hr, hr, skin);
  g.save(); g.beginPath(); g.arc(0, 0, hr, 0, 7); g.clip(); g.fillStyle = css(p.hair); if (p.body !== 'chap') g.fillRect(-hr, -hr, hr * 1.35, hr * 2); else { g.beginPath(); g.arc(-hr * 0.9, 0, hr * 0.75, 0, 7); g.fill(); } g.restore();
  if (p.hat === 'toque' || p.role === 'chef' && !p.hat) blob(g, -hr * 0.1, 0, hr * 1.05, hr * 1.05, '#fbfbfb');
  else if (p.hat === 'tophat') { blob(g, 0, 0, hr * 1.25, hr * 1.25, '#141414'); blob(g, 0, 0, hr * 0.8, hr * 0.8, '#222'); }
  else if (p.hat === 'cap') { blob(g, hr * 0.9, 0, hr * 0.55, hr * 0.7, '#a61e1e'); blob(g, 0, 0, hr * 0.95, hr * 0.95, '#d62828'); }
  else if (p.hat === 'beret') blob(g, -hr * 0.15, hr * 0.1, hr * 1.05, hr * 0.95, '#1d1d24');
  if (s.red > 0.3) steam(g, 0, 0, hr * 0.7, performance.now() / 1000);
  g.restore();
  if (s.stun) dizzy(g, x, y, m, s.stun);
}
function drawKO(g, p, x, y, s, m, skin, o) {
  g.save(); g.translate(x, y); g.rotate(s.ang + Math.PI);
  const B = buildOf(p), w = 0.24 + B.back * 1.2;
  for (const k of [-1, 1]) seg(g, [0, k * w * m * 0.8], [m * 0.35, k * w * m * 1.6], m * B.arm * 2.4, o.top, m * B.arm * 2);
  for (const k of [-1, 1]) seg(g, [-m * 0.2, k * m * 0.08], [-m * 0.75, k * m * 0.22], m * B.leg * 2.6, o.pants, m * B.leg * 2.2);
  blob(g, -m * 0.05, 0, m * (0.25 + B.belly), m * w, o.top);
  blob(g, m * 0.32, 0, m * 0.13, m * 0.13, skin);
  g.restore(); dizzy(g, x, y, m, 1);
}
// Stars and little birds circling over a dizzy head
export function dizzy(g, x, y, m, k) {
  const t = performance.now() / 1000;
  for (let i = 0; i < 5; i++) {
    const a = t * 4 + (i / 5) * Math.PI * 2, px = x + Math.cos(a) * m * 0.32, py = y - m * 0.18 + Math.sin(a) * m * 0.14, bird = i % 2;
    g.save(); g.translate(px, py); g.globalAlpha = Math.min(1, k * 2);
    if (bird) { g.fillStyle = '#5aa9e6'; g.beginPath(); g.ellipse(0, 0, m * 0.05, m * 0.035, a, 0, 7); g.fill(); g.strokeStyle = '#2b2b2b'; g.lineWidth = 2; g.beginPath(); const f = Math.sin(t * 20 + i) * m * 0.03; g.moveTo(-m * 0.04, -f); g.lineTo(0, 0); g.lineTo(m * 0.04, -f); g.stroke(); g.fillStyle = '#ffb703'; g.beginPath(); g.arc(Math.cos(a + 1.57) * m * 0.05, Math.sin(a + 1.57) * m * 0.05, m * 0.012, 0, 7); g.fill(); }
    else { g.rotate(t * 3); g.fillStyle = '#ffd60a'; g.strokeStyle = '#b08900'; g.lineWidth = 1.5; g.beginPath(); for (let j = 0; j < 10; j++) { const r = j % 2 ? m * 0.025 : m * 0.06; g.lineTo(Math.cos(j * Math.PI / 5) * r, Math.sin(j * Math.PI / 5) * r); } g.closePath(); g.fill(); g.stroke(); }
    g.restore();
  }
}

// A random diner: skin, hair, clothes and build.
const SKINS = [0xffdbac, 0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xf3d2b3, 0xa86b3c], HAIRS = [0x2b1a10, 0x111111, 0x6b3e1f, 0xc9a35a, 0x8b4513, 0x9e9e9e, 0xb03a2e];
const TOPS = [0x2a6f97, 0xe76f51, 0x2a9d8f, 0xe9c46a, 0x6d597a, 0xd62828, 0x588157, 0xf4a261, 0x3d405b, 0xffafcc];
export function randomPerson(r) {
  const pick = (a) => a[Math.floor(r() * a.length)];
  return { role: 'diner', skin: pick(SKINS), hair: pick(HAIRS), coat: pick(TOPS), pants: pick(['#3d5a80', '#2b2d42', '#6c584c', '#1d3557', '#495057']), body: pick(['normal', 'normal', 'slim', 'round', 'tall']), hairdo: pick([null, null, 'bob', 'long', 'bun']), glasses: r() < 0.2, mustache: r() < 0.15 };
}
