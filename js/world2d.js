// The restaurant in 2D: a side-on cutaway for the round (kitchen → swinging doors → dining room), a street front for the menu,
// and a slow pan for the freestyle preview. Same interface the round flow uses: walkIn, handshake, releaseHand, seatCritic, walkBack, critic.react/fume.
import { restaurantFor } from './restaurants.js';
import { DISHES } from './dishes.js';
import { drawFood } from './foods.js';
import { drawPerson, randomPerson, css, tint, mix } from './people2d.js';

const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const INK = 'rgba(38,26,24,.85)';

// ---------------------------------------------------------------- outside: sky, far layer and trees for each scene
const SKY = {
  blossom: ['#9fd3f0', '#e8f4fb'], autumn: ['#f6c58b', '#fde8cf'], japanese: ['#c9dff0', '#f7ecdf'], urban: ['#6d83b3', '#c7d3ea'], rural: ['#8cc8ef', '#e6f5fc'],
};
function sky(g, x0, y0, x1, y1, scene, shade, mood) {
  let [top, bot] = SKY[scene] ?? SKY.blossom;
  if (mood === 'sunset') [top, bot] = ['#ff7e5f', '#feb47b'];
  if (shade === 'dark' || mood === 'neon' || mood === 'disco') [top, bot] = ['#141a3a', '#3a3f6b'];
  if (mood === 'snow') [top, bot] = ['#c5d3e0', '#eef3f7'];
  const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(x0, y0, x1 - x0, y1 - y0);
  if (top === '#141a3a') { seed = 9; g.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < (x1 - x0) / 25; i++) g.fillRect(x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0) * 0.6, 1.5, 1.5); }
}
export function tree(g, x, y, s, kind) {
  const leaf = { blossom: ['#f7b6c9', '#f49ab4', '#fcd5e0'], autumn: ['#e76f51', '#f4a261', '#e9c46a'], japanese: ['#5a8f3a', '#6ea64a', '#4b7a30'], urban: ['#5fae42', '#4c9a35', '#7cc45a'], rural: ['#5fae42', '#4c9a35', '#79c05a'] }[kind] ?? ['#5fae42', '#4c9a35', '#79c05a'];
  g.strokeStyle = '#5b3d2b'; g.lineCap = 'round';
  const branch = (bx, by, ang, len, w, depth) => {
    const ex = bx + Math.sin(ang) * len, ey = by - Math.cos(ang) * len;
    g.lineWidth = w; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + Math.sin(ang + 0.3) * len * 0.5, by - Math.cos(ang + 0.3) * len * 0.5, ex, ey); g.stroke();
    if (depth > 0) { branch(ex, ey, ang - 0.45 - rnd() * 0.2, len * 0.72, w * 0.68, depth - 1); branch(ex, ey, ang + 0.4 + rnd() * 0.2, len * 0.7, w * 0.66, depth - 1); }
    else for (let i = 0; i < 4; i++) { g.fillStyle = leaf[i % 3]; g.beginPath(); g.arc(ex + (rnd() - 0.5) * s * 0.5, ey + (rnd() - 0.5) * s * 0.4, s * (0.22 + rnd() * 0.14), 0, 7); g.fill(); }
  };
  if (kind === 'japanese') { // pine: tiered flat crowns
    g.lineWidth = s * 0.12; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * 0.3, y - s, x - s * 0.1, y - s * 1.9); g.stroke();
    for (let i = 0; i < 4; i++) { g.fillStyle = leaf[i % 3]; g.beginPath(); g.ellipse(x + (i % 2 ? s * 0.3 : -s * 0.25), y - s * (0.8 + i * 0.4), s * (0.7 - i * 0.12), s * 0.2, 0, 0, 7); g.fill(); }
    return;
  }
  branch(x, y, (rnd() - 0.5) * 0.15, s * 0.8, s * 0.13, 3);
}
function farLayer(g, x0, x1, groundY, h, scene, shade) {
  seed = 4;
  const night = shade === 'dark';
  if (scene === 'urban') for (let x = x0; x < x1;) { const w = 30 + rnd() * 60, bh = h * (0.3 + rnd() * 0.6); g.fillStyle = night ? '#232744' : mix('#7d8bb0', '#b9c3dd', rnd()); g.fillRect(x, groundY - bh, w, bh); g.fillStyle = night ? 'rgba(255,220,120,.8)' : 'rgba(255,255,255,.35)'; for (let wy = groundY - bh + 6; wy < groundY - 8; wy += 12) for (let wx = x + 5; wx < x + w - 6; wx += 10) if (rnd() < 0.55) g.fillRect(wx, wy, 5, 6); x += w + 4; }
  else if (scene === 'japanese') { g.fillStyle = night ? '#2e3557' : '#9fb3cc'; g.beginPath(); g.moveTo(x0, groundY); const mx = (x0 + x1) / 2; g.lineTo(mx - h * 1.6, groundY); g.lineTo(mx - h * 0.18, groundY - h * 0.9); g.lineTo(mx + h * 0.18, groundY - h * 0.9); g.lineTo(mx + h * 1.6, groundY); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(mx - h * 0.18, groundY - h * 0.9); g.lineTo(mx + h * 0.18, groundY - h * 0.9); g.lineTo(mx + h * 0.4, groundY - h * 0.68); g.lineTo(mx - h * 0.4, groundY - h * 0.68); g.fill(); }
  else { // rolling hills
    g.fillStyle = scene === 'autumn' ? (night ? '#3d3350' : '#d9a066') : night ? '#2b4a3a' : scene === 'rural' ? '#8fcf6a' : '#a8d98a';
    g.beginPath(); g.moveTo(x0, groundY); for (let x = x0; x <= x1 + 40; x += 40) g.lineTo(x, groundY - h * (0.18 + 0.12 * Math.sin(x / 170) + 0.06 * Math.sin(x / 61))); g.lineTo(x1, groundY); g.fill();
    if (scene === 'rural') { g.fillStyle = '#b5302a'; const bx = x0 + (x1 - x0) * 0.7; g.fillRect(bx, groundY - h * 0.36, h * 0.3, h * 0.2); g.beginPath(); g.moveTo(bx - 6, groundY - h * 0.36); g.lineTo(bx + h * 0.15, groundY - h * 0.5); g.lineTo(bx + h * 0.3 + 6, groundY - h * 0.36); g.fill(); }
  }
}
// the whole outdoor backdrop between x0..x1 down to groundY (trees every so often)
function outdoors(g, x0, x1, top, groundY, scene, shade, mood, treeS, low) {
  sky(g, x0, top, x1, groundY, scene, shade, mood);
  farLayer(g, x0, x1, groundY, (groundY - top) * 0.6, scene, shade);
  g.fillStyle = mood === 'snow' ? '#f3f6f9' : scene === 'autumn' ? '#c2a35a' : '#7dbb52'; g.fillRect(x0, groundY - 4, x1 - x0, 8);
  seed = 21;
  if (scene !== 'urban') for (let x = x0 + treeS * 0.6; x < x1; x += treeS * (low ? 3.2 : 1.8) * (0.8 + rnd() * 0.6)) tree(g, x, groundY, treeS * (0.75 + rnd() * 0.5), scene);
  else for (let x = x0 + 30; x < x1; x += 120) { g.fillStyle = '#4a4e57'; g.fillRect(x, groundY - treeS * 1.6, 4, treeS * 1.6); g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(x + 2, groundY - treeS * 1.6, 6, 0, 7); g.fill(); }
}

// ---------------------------------------------------------------- shared props
const rr = (g, x, y, w, h, r, fill, stroke = INK, lw = 2) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
function pendant(g, x, y, len, s, col, lit = true) {
  g.strokeStyle = '#222'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + len); g.stroke();
  if (lit) { const gl = g.createRadialGradient(x, y + len + s * 0.4, 2, x, y + len + s * 0.4, s * 4); gl.addColorStop(0, 'rgba(255,230,170,.45)'); gl.addColorStop(1, 'rgba(255,230,170,0)'); g.fillStyle = gl; g.beginPath(); g.arc(x, y + len + s * 0.4, s * 4, 0, 7); g.fill(); }
  g.fillStyle = col; g.beginPath(); g.moveTo(x - s * 0.15, y + len); g.lineTo(x + s * 0.15, y + len); g.lineTo(x + s * 0.6, y + len + s * 0.5); g.lineTo(x - s * 0.6, y + len + s * 0.5); g.closePath(); g.fill(); g.strokeStyle = INK; g.stroke();
  g.fillStyle = '#fff6d0'; g.beginPath(); g.arc(x, y + len + s * 0.55, s * 0.18, 0, Math.PI); g.fill();
}
function frame(g, x, y, w, h, col, inner) { rr(g, x, y, w, h, 3, col); g.save(); g.beginPath(); g.rect(x + w * 0.1, y + h * 0.1, w * 0.8, h * 0.8); g.clip(); inner(x + w * 0.1, y + h * 0.1, w * 0.8, h * 0.8); g.restore(); g.strokeStyle = INK; g.strokeRect(x + w * 0.1, y + h * 0.1, w * 0.8, h * 0.8); }
function plant(g, x, y, s) { rr(g, x - s * 0.25, y - s * 0.4, s * 0.5, s * 0.4, 4, '#b5651d'); for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; g.fillStyle = i % 2 ? '#3f8a3a' : '#57a043'; g.beginPath(); g.ellipse(x + Math.sin(a) * s * 0.35, y - s * 0.55 - Math.cos(a) * s * 0.3, s * 0.12, s * 0.32, a, 0, 7); g.fill(); } }
function lantern(g, x, y, s, col) { g.strokeStyle = '#222'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x, y - s * 0.6); g.stroke(); const gr = g.createRadialGradient(x - s * 0.15, y - s * 0.1, 2, x, y, s * 0.7); gr.addColorStop(0, tint(col, 0.4)); gr.addColorStop(1, col); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, s * 0.45, s * 0.6, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; for (let i = -1; i <= 1; i++) { g.beginPath(); g.ellipse(x, y, s * 0.45 * Math.abs(Math.cos(i * 0.6)) + 1, s * 0.6, 0, 0, 7); g.stroke(); } g.fillStyle = '#222'; g.fillRect(x - s * 0.25, y - s * 0.66, s * 0.5, s * 0.1); g.fillRect(x - s * 0.25, y + s * 0.56, s * 0.5, s * 0.1); }
function sign(g, x, y, w, h, bg, fg, text, font = 'Fredoka, Nunito, sans-serif', glow = null) {
  rr(g, x - w / 2, y - h / 2, w, h, h * 0.2, bg);
  g.font = `700 ${Math.round(h * 0.55)}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (glow) { g.shadowColor = glow; g.shadowBlur = h * 0.5; }
  g.fillStyle = fg; g.fillText(text, x, y + h * 0.04, w * 0.92); g.shadowBlur = 0;
}

// ---------------------------------------------------------------- dishes as they look on the table (3/4 view from the food art)
export function drawPlate(g, dishId, x, y, r) {
  const d = DISHES[dishId], sv = d?.look?.serve, vessel = dishId === 'ramen' ? 'bowl' : sv?.vessel ?? 'plate';
  g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(0, r * 0.12, r * 1.05, r * 0.3, 0, 0, 7); g.fill();
  if (vessel === 'bowl') { g.fillStyle = css(sv?.color ?? '#f4f2ea'); g.beginPath(); g.moveTo(-r, -r * 0.05); g.quadraticCurveTo(-r * 0.9, r * 0.55, 0, r * 0.55); g.quadraticCurveTo(r * 0.9, r * 0.55, r, -r * 0.05); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); }
  const top = { basket: '#d62828', board: '#a8743f', slate: '#2a2b2f' }[vessel] ?? '#fbfaf5';
  g.fillStyle = top; g.beginPath(); g.ellipse(0, 0, r, r * 0.32, 0, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
  g.save(); g.scale(1, 0.32);
  if (dishId === 'slop') { // the horrible dish: grey-green sludge, bubbles, flies
    g.fillStyle = '#7d8a3c'; g.beginPath(); g.ellipse(0, -r * 0.4, r * 0.7, r * 0.6, 0, 0, 7); g.fill(); g.fillStyle = '#9aa84a'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(Math.cos(i * 2) * r * 0.4, -r * 0.4 + Math.sin(i * 3) * r * 0.3, r * 0.1, 0, 7); g.fill(); }
    g.fillStyle = '#4b3a1a'; g.fillRect(-r * 0.1, -r * 1.4, r * 0.08, r * 0.9);
  } else if (sv) { for (const [kind, , n] of sv.layers) drawFood(g, kind, r * (n ? 0.7 : 0.75), 1, n); }
  else if (dishId === 'steak') { drawFood(g, 'beef', r * 0.6, 1); drawFood(g, 'butter', r * 0.18); }
  else if (dishId === 'ramen') { g.fillStyle = '#e8b06a'; g.beginPath(); g.arc(0, 0, r * 0.85, 0, 7); g.fill(); drawFood(g, 'spaghetti', r * 0.7); g.translate(r * 0.3, -r * 0.2); drawFood(g, 'egg', r * 0.3); }
  else { for (let i = 0; i < 3; i++) { g.fillStyle = i % 2 ? '#e3a857' : '#d4913f'; g.beginPath(); g.ellipse(0, -i * r * 0.35, r * 0.65, r * 0.6, 0, 0, 7); g.fill(); } drawFood(g, 'butter', r * 0.2); }
  g.restore();
  if (dishId === 'slop') { const t = performance.now() / 1000; for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; g.fillStyle = '#111'; g.beginPath(); g.arc(Math.cos(a) * r * 0.6, -r * 0.6 + Math.sin(a * 1.3) * r * 0.25, 2.2, 0, 7); g.fill(); g.fillStyle = 'rgba(200,220,255,.7)'; g.beginPath(); g.ellipse(Math.cos(a) * r * 0.6, -r * 0.6 + Math.sin(a * 1.3) * r * 0.25 - 3, 3, 1.5, Math.sin(t * 40), 0, 7); g.fill(); } g.strokeStyle = 'rgba(120,140,60,.6)'; g.lineWidth = 2; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(i * r * 0.3, -r * 0.3); g.bezierCurveTo(i * r * 0.3 + 6, -r * 0.6, i * r * 0.3 - 6, -r * 0.8, i * r * 0.3, -r * (1.0 + 0.1 * Math.sin(t * 3 + i))); g.stroke(); } }
  g.restore();
}

// ---------------------------------------------------------------- interiors: per-style wall, floor and decor
const FLOORS = {
  checker: (g, x, y, w, h, c) => { const s = h / 2; for (let i = 0; i * s < w; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#1d1d1d' : '#f2f2f2'; g.fillRect(x + i * s, y + j * s, s, s); } },
  tile: (g, x, y, w, h, c) => { g.fillStyle = tint(c, 0.55); g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(0,0,0,.15)'; for (let i = 0; i < w; i += h / 1.5) { g.beginPath(); g.moveTo(x + i, y); g.lineTo(x + i - h * 0.3, y + h); g.stroke(); } },
  tatami: (g, x, y, w, h) => { g.fillStyle = '#cdbf86'; g.fillRect(x, y, w, h); g.fillStyle = '#3a5a3a'; for (let i = 0; i < w; i += h * 2.2) g.fillRect(x + i, y, 4, h); },
  marble: (g, x, y, w, h) => { g.fillStyle = '#ece8e1'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(120,110,100,.25)'; seed = 3; for (let i = 0; i < w / 40; i++) { g.beginPath(); g.moveTo(x + rnd() * w, y); g.bezierCurveTo(x + rnd() * w, y + h * 0.3, x + rnd() * w, y + h * 0.7, x + rnd() * w, y + h); g.stroke(); } },
  wood: (g, x, y, w, h) => { g.fillStyle = '#a0703f'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(60,30,10,.3)'; for (let j = 0; j < 3; j++) { g.beginPath(); g.moveTo(x, y + (j + 1) * h / 3); g.lineTo(x + w, y + (j + 1) * h / 3); g.stroke(); } },
  terracotta: (g, x, y, w, h) => { g.fillStyle = '#c8693e'; g.fillRect(x, y, w, h); g.strokeStyle = '#f0d9b5'; for (let i = 0; i < w; i += h) { g.beginPath(); g.moveTo(x + i, y); g.lineTo(x + i, y + h); g.stroke(); } },
  stone: (g, x, y, w, h) => { g.fillStyle = '#d9d4c7'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(0,0,0,.12)'; seed = 7; for (let i = 0; i < w; i += 20 + rnd() * 30) { g.beginPath(); g.moveTo(x + i, y); g.lineTo(x + i + 5, y + h); g.stroke(); } },
};
// decor on the dining back wall between x0..x1 (px), floor y, ceiling yc, k px/m
function decor(g, style, look, x0, x1, fy, yc, k) {
  const acc = css(look.accent), trim = css(look.trim), w = x1 - x0;
  const pics = (n, col, inner) => { for (let i = 0; i < n; i++) frame(g, x0 + w * (0.12 + i * 0.8 / n), fy - k * 2.45, k * 0.55, k * 0.42, col, inner); };
  if (style === 'diner') {
    sign(g, x0 + w * 0.5, fy - k * 2.85, k * 2.6, k * 0.4, '#1b1b2a', '#ff4d6d', 'OPEN 24/7', undefined, '#ff4d6d');
    rr(g, x1 - k * 1.3, fy - k * 1.5, k * 0.8, k * 1.5, k * 0.35, '#c1121f'); rr(g, x1 - k * 1.2, fy - k * 1.35, k * 0.6, k * 0.5, k * 0.25, '#ffd166'); // jukebox
    pics(3, '#c0c0c0', (x, y, ww, hh) => { g.fillStyle = '#ffd166'; g.fillRect(x, y, ww, hh); g.fillStyle = '#e63946'; g.beginPath(); g.arc(x + ww / 2, y + hh / 2, hh * 0.35, 0, 7); g.fill(); });
  } else if (style === 'sushi' || style === 'kbbq') {
    g.strokeStyle = 'rgba(60,40,25,.6)'; g.lineWidth = 2; for (let x = x0; x < x1; x += k * 0.3) { g.beginPath(); g.moveTo(x, yc); g.lineTo(x, fy - k * 0.9); g.stroke(); }
    if (style === 'sushi') { for (let i = 0; i < 5; i++) lantern(g, x0 + w * (0.1 + i * 0.2), yc + k * 0.55, k * 0.35, '#e63946'); sign(g, x0 + w * 0.5, fy - k * 2.3, k * 1.6, k * 0.45, '#f4ecd8', '#1b1b1b', '寿司  SUSHI'); }
    else { sign(g, x0 + w * 0.3, fy - k * 2.4, k * 1.8, k * 0.45, '#e07a5f', '#fff', '고기구이 · BBQ'); sign(g, x0 + w * 0.72, fy - k * 2.4, k * 1.5, k * 0.45, '#222', '#f2cc8f', '서울 그릴'); }
  } else if (style === 'fine') {
    for (let i = 0; i < 3; i++) { const cx = x0 + w * (0.2 + i * 0.3); g.strokeStyle = '#c9a227'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, yc); g.lineTo(cx, yc + k * 0.5); g.stroke(); for (let j = -2; j <= 2; j++) { g.fillStyle = '#fff6d0'; g.beginPath(); g.arc(cx + j * k * 0.16, yc + k * 0.6 + Math.abs(j) * -4, k * 0.05, 0, 7); g.fill(); } g.strokeStyle = '#c9a227'; g.beginPath(); g.ellipse(cx, yc + k * 0.62, k * 0.38, k * 0.08, 0, 0, Math.PI); g.stroke(); }
    pics(2, '#c9a227', (x, y, ww, hh) => { const gr = g.createLinearGradient(x, y, x, y + hh); gr.addColorStop(0, '#7a9cc6'); gr.addColorStop(1, '#3d5a3a'); g.fillStyle = gr; g.fillRect(x, y, ww, hh); });
  } else if (style === 'bistro') {
    rr(g, x0 + w * 0.42, fy - k * 2.6, k * 1.3, k * 0.9, 4, '#2b2b2b', '#8b5a2b', 5); g.fillStyle = '#f4f1e8'; g.font = `${k * 0.15}px Georgia`; g.textAlign = 'left'; ['Plat du jour', 'Omelette — 14€', 'Soupe — 9€', 'Tarte — 7€'].forEach((s, i) => g.fillText(s, x0 + w * 0.42 + k * 0.12, fy - k * 2.38 + i * k * 0.18));
    for (const fx of [0.12, 0.75]) { rr(g, x0 + w * fx, fy - k * 2.6, k * 0.8, k * 1.1, k * 0.4, 'rgba(220,235,240,.6)', '#c9a227', 4); }
  } else if (style === 'trattoria') {
    rr(g, x0 + w * 0.1, fy - k * 2.2, k * 1.2, k * 1.2, 2, '#6b4226'); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 3 ? '#3b5d2a' : '#7a1f2b'; g.beginPath(); g.ellipse(x0 + w * 0.1 + k * (0.15 + i * 0.3), fy - k * (2.05 - j * 0.3), k * 0.09, k * 0.09, 0, 0, 7); g.fill(); }
    g.strokeStyle = '#4c7a2a'; g.lineWidth = 3; g.beginPath(); for (let x = x0; x < x1; x += 20) g.lineTo(x, yc + 10 + Math.sin(x / 30) * 6); g.stroke(); for (let x = x0 + 30; x < x1; x += 70) { g.fillStyle = '#6a2c70'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x + (i % 2) * 6, yc + 22 + i * 5, 4, 0, 7); g.fill(); } }
    pics(2, '#8b5a2b', (x, y, ww, hh) => { g.fillStyle = '#e9c46a'; g.fillRect(x, y, ww, hh); g.fillStyle = '#bc4749'; g.fillRect(x, y + hh * 0.6, ww, hh * 0.4); });
  } else if (style === 'curry') {
    for (let x = x0 + 20; x < x1; x += 34) { g.fillStyle = (x / 34) % 2 < 1 ? '#f4a261' : '#e9c46a'; g.beginPath(); g.arc(x, yc + 18 + Math.sin(x / 50) * 8, 7, 0, 7); g.fill(); }
    for (let i = 0; i < 4; i++) lantern(g, x0 + w * (0.15 + i * 0.23), yc + k * 0.7, k * 0.28, '#c9a227');
    rr(g, x0 + w * 0.4, fy - k * 2.5, k * 1.3, k * 0.9, 6, '#7a1f2b', '#c9a227', 4); g.strokeStyle = '#e9c46a'; g.lineWidth = 2; g.strokeRect(x0 + w * 0.4 + 8, fy - k * 2.5 + 8, k * 1.3 - 16, k * 0.9 - 16);
  } else if (style === 'taverna') {
    for (let i = 0; i < 5; i++) { const cx = x0 + w * (0.15 + i * 0.18), cy = fy - k * 2.5; g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, k * 0.18, 0, 7); g.fill(); g.strokeStyle = '#1d5fbf'; g.lineWidth = 3; g.stroke(); g.beginPath(); g.arc(cx, cy, k * 0.1, 0, 7); g.stroke(); }
    g.strokeStyle = 'rgba(120,100,70,.5)'; g.lineWidth = 1; for (let i = 0; i < 10; i++) { g.beginPath(); g.moveTo(x1 - k * 1.6 + i * k * 0.15, yc); g.lineTo(x1 - k * 1.2 + i * k * 0.1, fy - k * 1.6); g.stroke(); }
  } else if (style === 'churrasco') {
    g.fillStyle = '#5b3a1e'; for (let x = x0; x < x1; x += k * 1.5) g.fillRect(x, yc, k * 0.18, fy - yc - k * 0.9);
    for (let x = x0 + 10, i = 0; x < x1; x += 28, i++) { g.fillStyle = ['#009c3b', '#ffdf00', '#002776'][i % 3]; g.beginPath(); g.moveTo(x, yc + 14); g.lineTo(x + 20, yc + 14); g.lineTo(x + 10, yc + 34); g.fill(); }
    rr(g, x0 + w * 0.45, fy - k * 2.4, k * 1.0, k * 0.65, 4, '#009c3b'); g.fillStyle = '#ffdf00'; g.beginPath(); g.moveTo(x0 + w * 0.45 + k * 0.5, fy - k * 2.32); g.lineTo(x0 + w * 0.45 + k * 0.92, fy - k * 2.07); g.lineTo(x0 + w * 0.45 + k * 0.5, fy - k * 1.82); g.lineTo(x0 + w * 0.45 + k * 0.08, fy - k * 2.07); g.fill(); g.fillStyle = '#002776'; g.beginPath(); g.arc(x0 + w * 0.45 + k * 0.5, fy - k * 2.07, k * 0.13, 0, 7); g.fill();
  }
}

// ---------------------------------------------------------------- street fronts for the menu
function facade(g, style, rest, cx, gy, W, H, ke, t) {
  const L = rest.look, wall = css(L.walls[0]), dark = css(L.walls[1]), trim = css(L.trim), acc = css(L.accent), x = cx - W / 2, top = gy - H;
  const win = (wx, wy, ww, wh, fr = trim, r = 4) => { rr(g, wx, wy, ww, wh, r, '#ffe7b3', INK, 3); const gl = g.createLinearGradient(wx, wy, wx, wy + wh); gl.addColorStop(0, 'rgba(255,240,200,.9)'); gl.addColorStop(1, 'rgba(230,170,90,.9)'); g.fillStyle = gl; g.fillRect(wx + 3, wy + 3, ww - 6, wh - 6); g.fillStyle = 'rgba(60,40,30,.35)'; for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(wx + ww * (0.3 + i * 0.4), wy + wh * 0.75, ww * 0.1, Math.PI, 0); g.fill(); g.fillRect(wx + ww * (0.3 + i * 0.4) - ww * 0.1, wy + wh * 0.75, ww * 0.2, wh * 0.25); } g.strokeStyle = fr; g.lineWidth = 5; g.strokeRect(wx + 2, wy + 2, ww - 4, wh - 4); g.lineWidth = 3; g.beginPath(); g.moveTo(wx + ww / 2, wy); g.lineTo(wx + ww / 2, wy + wh); g.stroke(); };
  const door = (dx, col, w = ke * 1.0, h = ke * 2.2) => { rr(g, dx - w / 2, gy - h, w, h, 4, col); rr(g, dx - w * 0.32, gy - h * 0.9, w * 0.64, h * 0.4, 3, 'rgba(255,230,180,.8)'); g.fillStyle = '#d4af37'; g.beginPath(); g.arc(dx + w * 0.3, gy - h * 0.45, 4, 0, 7); g.fill(); };
  const walls = (c, h = H) => { const gr = g.createLinearGradient(x, 0, x + W, 0); gr.addColorStop(0, tint(c, 0.06)); gr.addColorStop(1, tint(c, -0.12)); rr(g, x, gy - h, W, h, 2, gr, INK, 3); };
  const awning = (ax, ay, aw, ah, c1, c2) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c1 : c2; g.beginPath(); g.moveTo(ax + i * aw / 8, ay); g.lineTo(ax + (i + 1) * aw / 8, ay); g.lineTo(ax + (i + 1) * aw / 8 + 6, ay + ah); g.lineTo(ax + i * aw / 8 + 6, ay + ah); g.fill(); } for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? c1 : c2; g.beginPath(); g.arc(ax + (i + 0.5) * aw / 8 + 6, ay + ah, aw / 16, 0, Math.PI); g.fill(); } g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(ax, ay, aw, ah); };
  if (style === 'truck') return truck(g, rest, cx, gy, W, ke, t);
  if (style === 'diner') {
    const gr = g.createLinearGradient(0, top, 0, gy); gr.addColorStop(0, '#f1f3f5'); gr.addColorStop(0.5, '#adb5bd'); gr.addColorStop(1, '#e9ecef'); rr(g, x, top, W, H, H * 0.12, gr, INK, 3);
    g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 2; for (let i = x + 10; i < x + W; i += 10) { g.beginPath(); g.moveTo(i, top + 10); g.lineTo(i, gy - 10); g.stroke(); }
    g.fillStyle = '#d62828'; g.fillRect(x, top + H * 0.32, W, H * 0.06); g.fillRect(x, gy - H * 0.18, W, H * 0.05);
    win(x + W * 0.06, top + H * 0.42, W * 0.3, H * 0.33, '#c0c0c0', 18); win(x + W * 0.64, top + H * 0.42, W * 0.3, H * 0.33, '#c0c0c0', 18); door(cx, '#d62828');
    const on = Math.sin(t * 3) > -0.8; rr(g, cx - W * 0.36, top - H * 0.42, W * 0.72, H * 0.36, 16, '#b5172a', '#f1f3f5', 6);
    g.font = `700 ${H * 0.13}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ffd6a5'; g.shadowBlur = on ? 18 : 0; g.fillStyle = on ? '#fff3c4' : '#d9a5a5'; g.fillText(rest.name.toUpperCase(), cx, top - H * 0.24, W * 0.66); g.shadowBlur = 0;
    for (let i = 0; i < 14; i++) { g.fillStyle = (Math.floor(t * 6) + i) % 2 ? '#fff3c4' : '#a07a2a'; g.beginPath(); g.arc(cx - W * 0.33 + i * W * 0.66 / 13, top - H * 0.42, 4, 0, 7); g.fill(); }
    g.fillStyle = '#1b1b2a'; g.fillRect(cx - W * 0.33, top - H * 0.06, 6, H * 0.06); g.fillRect(cx + W * 0.33, top - H * 0.06, 6, H * 0.06);
  } else if (style === 'sushi') {
    walls('#4a3426'); g.strokeStyle = 'rgba(0,0,0,.35)'; for (let i = x; i < x + W; i += 14) { g.beginPath(); g.moveTo(i, top); g.lineTo(i, gy); g.stroke(); }
    g.fillStyle = '#8a8a8a'; g.fillRect(x, gy - H * 0.12, W, H * 0.12);
    g.fillStyle = '#3b4250'; g.beginPath(); g.moveTo(x - W * 0.1, top + H * 0.05); g.quadraticCurveTo(cx, top - H * 0.05, x + W * 1.1, top + H * 0.05); g.lineTo(x + W * 0.95, top - H * 0.3); g.lineTo(x + W * 0.05, top - H * 0.3); g.closePath(); g.fill(); g.strokeStyle = INK; g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.18)'; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(x - W * 0.05 + i * 2, top + H * 0.04 - i * H * 0.06); g.quadraticCurveTo(cx, top - H * 0.04 - i * H * 0.06, x + W * 1.05 - i * 2, top + H * 0.04 - i * H * 0.06); g.stroke(); }
    win(x + W * 0.08, top + H * 0.3, W * 0.26, H * 0.36, '#2b1d14', 2); win(x + W * 0.66, top + H * 0.3, W * 0.26, H * 0.36, '#2b1d14', 2);
    door(cx, '#2b1d14'); g.fillStyle = '#1d2d5a'; for (let i = 0; i < 3; i++) { g.beginPath(); g.rect(cx - ke * 0.55 + i * ke * 0.37, gy - ke * 2.3, ke * 0.34, ke * 0.8 + Math.sin(t * 2 + i) * 3); g.fill(); } g.fillStyle = '#fff'; g.font = `700 ${ke * 0.35}px serif`; g.textAlign = 'center'; g.fillText('鮨', cx, gy - ke * 1.85);
    lantern(g, cx - ke * 1.2, gy - ke * 1.9, ke * 0.4, '#e63946'); lantern(g, cx + ke * 1.2, gy - ke * 1.9, ke * 0.4, '#e63946');
    sign(g, cx, top + H * 0.16, W * 0.4, H * 0.12, '#d9c39a', '#2b1d14', rest.name);
  } else if (style === 'fine') {
    walls('#e8dfcf'); g.strokeStyle = 'rgba(0,0,0,.1)'; for (let y = top + 20; y < gy; y += 22) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + W, y); g.stroke(); }
    rr(g, x - 10, top - 18, W + 20, 22, 2, '#d8cdb9'); for (let i = 0; i < 24; i++) rr(g, x + i * W / 24 + 3, top - 46, W / 48, 28, 6, '#e8dfcf', INK, 1);
    for (const fx of [0.08, 0.3, 0.7, 0.92]) { const px = x + W * fx; const gr = g.createLinearGradient(px - 14, 0, px + 14, 0); gr.addColorStop(0, '#fffaf0'); gr.addColorStop(1, '#bfb4a0'); rr(g, px - 14, top + 10, 28, H - 10, 3, gr, INK, 2); g.fillStyle = '#c9a227'; g.fillRect(px - 16, top + 10, 32, 8); }
    win(x + W * 0.13, top + H * 0.28, W * 0.14, H * 0.42, '#c9a227', 30); win(x + W * 0.73, top + H * 0.28, W * 0.14, H * 0.42, '#c9a227', 30);
    door(cx, '#14151f', ke * 1.2, ke * 2.4); rr(g, cx - ke * 1.3, gy - ke * 2.75, ke * 2.6, ke * 0.3, 6, '#14213d'); g.fillStyle = '#c9a227'; g.fillRect(cx - ke * 1.3, gy - ke * 2.47, ke * 2.6, 4);
    g.fillStyle = '#9d0208'; g.beginPath(); g.moveTo(cx - ke * 0.55, gy); g.lineTo(cx + ke * 0.55, gy); g.lineTo(cx + ke * 0.8, gy + ke * 0.4); g.lineTo(cx - ke * 0.8, gy + ke * 0.4); g.fill();
    g.font = `italic 700 ${H * 0.1}px Georgia`; g.textAlign = 'center'; g.fillStyle = '#c9a227'; g.fillText(rest.name, cx, top + H * 0.15);
    for (const s of [-1, 1]) { plant(g, cx + s * ke * 1.6, gy, ke * 0.9); }
  } else if (style === 'bistro') {
    walls('#efe4cc', H * 1.45); g.fillStyle = '#5f6b73'; g.beginPath(); g.moveTo(x - 8, gy - H * 1.45); g.lineTo(x + W * 0.06, gy - H * 1.8); g.lineTo(x + W * 0.94, gy - H * 1.8); g.lineTo(x + W + 8, gy - H * 1.45); g.fill(); g.strokeStyle = INK; g.stroke();
    for (let i = 0; i < 3; i++) rr(g, x + W * (0.2 + i * 0.27), gy - H * 1.76, W * 0.08, H * 0.22, 6, '#efe4cc');
    for (let i = 0; i < 5; i++) { rr(g, x + W * (0.06 + i * 0.19), gy - H * 1.35, W * 0.1, H * 0.3, 3, '#cfe4ea'); } g.strokeStyle = '#222'; g.lineWidth = 2; g.strokeRect(x + W * 0.03, gy - H * 1.12, W * 0.94, H * 0.08); for (let i = x + W * 0.03; i < x + W * 0.97; i += 10) { g.beginPath(); g.moveTo(i, gy - H * 1.12); g.lineTo(i, gy - H * 1.04); g.stroke(); }
    rr(g, x, gy - H * 0.95, W, H * 0.95, 2, '#1f4d3a'); sign(g, cx, gy - H * 0.86, W * 0.6, H * 0.12, '#1f4d3a', '#e9c46a', rest.name, 'Georgia');
    win(x + W * 0.06, gy - H * 0.68, W * 0.3, H * 0.5, '#1f4d3a', 2); win(x + W * 0.64, gy - H * 0.68, W * 0.3, H * 0.5, '#1f4d3a', 2); door(cx, '#16382a');
    awning(x + W * 0.04, gy - H * 0.76, W * 0.34, H * 0.1, '#9b2226', '#f2e8cf'); awning(x + W * 0.62, gy - H * 0.76, W * 0.34, H * 0.1, '#9b2226', '#f2e8cf');
  } else if (style === 'trattoria') {
    walls('#e9b872'); seed = 5; for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(150,120,90,.35)'; g.beginPath(); g.ellipse(x + rnd() * W, top + rnd() * H, 20 + rnd() * 20, 10 + rnd() * 10, 0, 0, 7); g.fill(); }
    g.fillStyle = '#b5532c'; g.beginPath(); g.moveTo(x - 20, top + 6); g.lineTo(x + W + 20, top + 6); g.lineTo(x + W - 10, top - H * 0.18); g.lineTo(x + 10, top - H * 0.18); g.fill(); g.strokeStyle = INK; g.stroke(); for (let i = x - 10; i < x + W + 10; i += 16) { g.strokeStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.arc(i, top + 6, 8, 0, Math.PI); g.stroke(); }
    for (const fx of [0.08, 0.66]) { win(x + W * fx, top + H * 0.3, W * 0.26, H * 0.36, '#f2e8cf', 2); g.fillStyle = '#386641'; g.fillRect(x + W * fx - W * 0.07, top + H * 0.28, W * 0.06, H * 0.4); g.fillRect(x + W * (fx + 0.27), top + H * 0.28, W * 0.06, H * 0.4); }
    door(cx, '#6b4226'); g.strokeStyle = '#4c7a2a'; g.lineWidth = 4; g.beginPath(); for (let i = x; i < x + W; i += 12) g.lineTo(i, top + 18 + Math.sin(i / 25) * 8); g.stroke(); for (let i = x + 20; i < x + W; i += 60) { g.fillStyle = '#6a2c70'; for (let j = 0; j < 6; j++) { g.beginPath(); g.arc(i + (j % 2) * 6, top + 28 + j * 5, 4, 0, 7); g.fill(); } }
    for (let i = 0; i < 2; i++) { rr(g, x + W * 0.02 + i * 34, gy - 50, 30, 50, 10, '#7a4a24'); g.fillStyle = '#333'; g.fillRect(x + W * 0.02 + i * 34, gy - 38, 30, 4); g.fillRect(x + W * 0.02 + i * 34, gy - 16, 30, 4); }
    g.font = `700 ${H * 0.08}px Georgia`; g.fillStyle = '#386641'; g.textAlign = 'center'; g.fillText(rest.name, cx, top + H * 0.16);
  } else if (style === 'curry') {
    walls('#f4b942'); g.fillStyle = '#2a9d8f'; g.fillRect(x, top + H * 0.08, W, H * 0.04); g.fillRect(x, gy - H * 0.1, W, H * 0.04);
    for (let i = 0; i < 7; i++) { g.fillStyle = '#e09a2a'; g.beginPath(); g.arc(x + (i + 0.5) * W / 7, top, W / 16, Math.PI, 0); g.fill(); g.strokeStyle = INK; g.stroke(); }
    for (const fx of [0.15, 0.85]) { const dx = x + W * fx; g.fillStyle = '#f4b942'; g.fillRect(dx - 22, top - H * 0.25, 44, H * 0.25); g.fillStyle = '#e9c46a'; g.beginPath(); g.arc(dx, top - H * 0.25, 28, Math.PI, 0); g.fill(); g.strokeStyle = INK; g.stroke(); g.fillStyle = '#c9a227'; g.fillRect(dx - 2, top - H * 0.25 - 40, 4, 14); }
    const arch = (ax, aw, ah) => { g.fillStyle = '#2a9d8f'; g.beginPath(); g.moveTo(ax - aw / 2, gy - H * 0.14); g.lineTo(ax - aw / 2, gy - ah * 0.6); g.quadraticCurveTo(ax - aw / 2, gy - ah, ax, gy - ah * 1.1); g.quadraticCurveTo(ax + aw / 2, gy - ah, ax + aw / 2, gy - ah * 0.6); g.lineTo(ax + aw / 2, gy - H * 0.14); g.closePath(); g.fill(); g.strokeStyle = INK; g.stroke(); g.fillStyle = 'rgba(255,220,150,.85)'; g.fillRect(ax - aw * 0.35, gy - ah * 0.7, aw * 0.7, ah * 0.5); };
    arch(x + W * 0.2, W * 0.22, H * 0.62); arch(x + W * 0.8, W * 0.22, H * 0.62); door(cx, '#1f7a70', ke * 1.1, ke * 2.3);
    for (let i = x; i < x + W; i += 18) { g.fillStyle = (i / 18) % 2 < 1 ? '#f77f00' : '#fcbf49'; g.beginPath(); g.arc(i, top + H * 0.17 + Math.sin(i / 40) * 6, 6, 0, 7); g.fill(); }
    sign(g, cx, top + H * 0.28, W * 0.38, H * 0.11, '#9d0208', '#ffd166', rest.name);
  } else if (style === 'kbbq') {
    walls('#2b2d36'); g.fillStyle = '#7a5230'; for (let i = x + W * 0.05; i < x + W * 0.95; i += 12) g.fillRect(i, top + H * 0.45, 7, H * 0.43);
    rr(g, x + W * 0.15, top + H * 0.06, W * 0.7, H * 0.2, 6, '#e07a5f', INK, 3); g.shadowColor = '#ffb703'; g.shadowBlur = 16; g.fillStyle = '#fff'; g.font = `700 ${H * 0.1}px Fredoka`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${rest.name} · 서울 그릴`, cx, top + H * 0.16, W * 0.66); g.shadowBlur = 0;
    for (const [fx, txt] of [[0.05, '고기구이'], [0.92, '숯불갈비']]) { rr(g, x + W * fx, top + H * 0.3, W * 0.05, H * 0.55, 4, '#c1121f'); g.fillStyle = '#fff'; g.font = `700 ${W * 0.035}px sans-serif`; [...txt].forEach((ch, i) => g.fillText(ch, x + W * (fx + 0.025), top + H * (0.38 + i * 0.12))); }
    win(x + W * 0.13, top + H * 0.35, W * 0.24, H * 0.32, '#111', 2); win(x + W * 0.63, top + H * 0.35, W * 0.24, H * 0.32, '#111', 2); door(cx, '#111');
    for (const fx of [0.25, 0.5, 0.75]) { g.fillStyle = '#9aa0a6'; g.fillRect(x + W * fx - 8, top - H * 0.22, 16, H * 0.22); for (let i = 0; i < 3; i++) { const u = (t * 0.4 + i / 3 + fx) % 1; g.fillStyle = `rgba(220,220,220,${0.5 * (1 - u)})`; g.beginPath(); g.arc(x + W * fx + u * 20, top - H * 0.22 - u * H * 0.4, 8 + u * 18, 0, 7); g.fill(); } }
  } else if (style === 'taverna') {
    walls('#fbfbf8'); g.fillStyle = '#1d5fbf'; g.fillRect(x, gy - H * 0.06, W, H * 0.06);
    g.fillStyle = '#1d5fbf'; g.beginPath(); g.arc(x + W * 0.78, top, W * 0.11, Math.PI, 0); g.fill(); g.strokeStyle = INK; g.stroke(); g.fillStyle = '#fbfbf8'; g.fillRect(x + W * 0.78 - 2, top - W * 0.11 - 22, 4, 22); g.fillRect(x + W * 0.78 - 8, top - W * 0.11 - 16, 16, 4);
    rr(g, x + W * 0.12, top - H * 0.2, W * 0.12, H * 0.2, 4, '#fbfbf8'); g.fillStyle = '#c9a227'; g.beginPath(); g.arc(x + W * 0.18, top - H * 0.08, 8, 0, 7); g.fill();
    for (const fx of [0.1, 0.68]) { win(x + W * fx, top + H * 0.3, W * 0.22, H * 0.34, '#1d5fbf', 2); g.fillStyle = '#1d5fbf'; g.fillRect(x + W * fx - W * 0.06, top + H * 0.28, W * 0.05, H * 0.38); g.fillRect(x + W * (fx + 0.23), top + H * 0.28, W * 0.05, H * 0.38); }
    door(cx, '#1d5fbf'); seed = 8; for (let i = 0; i < 40; i++) { g.fillStyle = i % 3 ? '#d6336c' : '#a61e4d'; const a = (i / 40) * Math.PI; g.beginPath(); g.arc(cx - Math.cos(a) * ke * 0.9 + (rnd() - 0.5) * 10, gy - ke * 2.3 - Math.sin(a) * ke * 0.5 + (rnd() - 0.5) * 10, 6, 0, 7); g.fill(); }
    sign(g, cx, top + H * 0.15, W * 0.36, H * 0.11, '#1d5fbf', '#fff', rest.name);
  } else if (style === 'churrasco') {
    walls('#8a4b2a'); g.strokeStyle = 'rgba(0,0,0,.2)'; for (let y = top + H * 0.5; y < gy; y += 12) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + W, y); g.stroke(); }
    rr(g, x, top, W, H * 0.48, 2, '#6b4226'); g.strokeStyle = 'rgba(0,0,0,.25)'; for (let i = x; i < x + W; i += 16) { g.beginPath(); g.moveTo(i, top); g.lineTo(i, top + H * 0.48); g.stroke(); }
    g.fillStyle = '#4a2e18'; g.fillRect(x - W * 0.05, top - 12, W * 1.1, 14); for (let i = x - W * 0.05; i < x + W * 1.05; i += 40) g.fillRect(i, top - 12, 8, 30);
    sign(g, cx, top + H * 0.14, W * 0.42, H * 0.12, '#009c3b', '#ffdf00', rest.name); win(x + W * 0.08, top + H * 0.3, W * 0.25, H * 0.34, '#4a2e18', 2); win(x + W * 0.67, top + H * 0.3, W * 0.25, H * 0.34, '#4a2e18', 2); door(cx, '#4a2e18');
    const gx = x + W * 1.08; rr(g, gx - ke * 0.6, gy - ke * 1.0, ke * 1.2, ke * 1.0, 3, '#9c4a2a'); for (let i = 0; i < 6; i++) { const fl = Math.sin(t * 12 + i * 1.7) * 6; g.fillStyle = i % 2 ? '#ffb703' : '#fb8500'; g.beginPath(); g.moveTo(gx - ke * 0.5 + i * ke * 0.2, gy - ke * 1.0); g.quadraticCurveTo(gx - ke * 0.45 + i * ke * 0.2, gy - ke * 1.35 - fl, gx - ke * 0.4 + i * ke * 0.2, gy - ke * 1.6 - fl); g.quadraticCurveTo(gx - ke * 0.32 + i * ke * 0.2, gy - ke * 1.3, gx - ke * 0.3 + i * ke * 0.2, gy - ke * 1.0); g.fill(); }
  }
}
function truck(g, rest, cx, gy, W, ke, t) {
  const tw = Math.min(W, ke * 7.5), th = ke * 3.2, x = cx - tw / 2, y = gy - ke * 0.55 - th, teal = css(rest.look.walls[0]);
  for (let i = 0; i < 12; i++) { g.strokeStyle = '#333'; g.lineWidth = 1; } // string lights over the patio
  g.strokeStyle = '#333'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - W * 0.7, y - ke * 0.8); g.quadraticCurveTo(cx, y + ke * 0.1, cx + W * 0.7, y - ke * 0.8); g.stroke();
  for (let i = 0; i <= 16; i++) { const u = i / 16, lx = cx - W * 0.7 + u * W * 1.4, ly = (1 - u) ** 2 * (y - ke * 0.8) + 2 * u * (1 - u) * (y + ke * 0.1) + u * u * (y - ke * 0.8); g.fillStyle = (Math.floor(t * 2) + i) % 3 ? '#ffe9a8' : '#ffb703'; g.beginPath(); g.arc(lx, ly + 6, 5, 0, 7); g.fill(); }
  // body + cab
  const gr = g.createLinearGradient(0, y, 0, y + th); gr.addColorStop(0, tint(teal, 0.15)); gr.addColorStop(1, tint(teal, -0.2));
  rr(g, x, y, tw * 0.78, th, [ke * 0.5, ke * 0.3, 8, 8], gr, INK, 3);
  g.beginPath(); g.moveTo(x + tw * 0.78, y + th * 0.25); g.lineTo(x + tw * 0.9, y + th * 0.25); g.quadraticCurveTo(x + tw, y + th * 0.35, x + tw, y + th * 0.7); g.lineTo(x + tw, y + th); g.lineTo(x + tw * 0.78, y + th); g.closePath(); g.fillStyle = gr; g.fill(); g.strokeStyle = INK; g.stroke();
  rr(g, x + tw * 0.82, y + th * 0.33, tw * 0.13, th * 0.25, 6, '#bde0fe'); g.fillStyle = '#ffd166'; g.beginPath(); g.arc(x + tw - 6, y + th * 0.78, 7, 0, 7); g.fill();
  g.fillStyle = css(rest.look.trim); g.fillRect(x, y + th * 0.78, tw * 0.78, th * 0.06);
  // serving window with a propped flap and a ledge
  rr(g, x + tw * 0.12, y + th * 0.22, tw * 0.45, th * 0.38, 4, '#3a2a1f'); g.fillStyle = 'rgba(255,220,150,.9)'; g.fillRect(x + tw * 0.13, y + th * 0.24, tw * 0.43, th * 0.34);
  g.fillStyle = '#ff9f1c'; g.beginPath(); g.moveTo(x + tw * 0.1, y + th * 0.22); g.lineTo(x + tw * 0.59, y + th * 0.22); g.lineTo(x + tw * 0.62, y + th * 0.02); g.lineTo(x + tw * 0.07, y + th * 0.02); g.fill(); for (let i = 0; i < 9; i++) if (i % 2) { g.fillStyle = '#e71d36'; g.fillRect(x + tw * (0.08 + i * 0.058), y + th * 0.03, tw * 0.055, th * 0.18); }
  g.fillStyle = '#c0c0c0'; g.fillRect(x + tw * 0.1, y + th * 0.6, tw * 0.5, 7);
  g.font = `700 ${th * 0.16}px Fredoka`; g.textAlign = 'center'; g.fillStyle = '#fff'; g.strokeStyle = '#e71d36'; g.lineWidth = 4; g.strokeText(rest.name, x + tw * 0.34, y + th * 0.72); g.fillText(rest.name, x + tw * 0.34, y + th * 0.72);
  // giant taco on the roof
  g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(x + tw * 0.4, y, ke * 0.75, Math.PI, 0); g.fill(); g.strokeStyle = INK; g.stroke(); g.fillStyle = '#6cbf4a'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + tw * 0.4 - ke * 0.55 + i * ke * 0.22, y - ke * 0.62 + Math.abs(i - 2.5) * 4, 7, 0, 7); g.fill(); }
  for (const wx of [0.18, 0.62, 0.88]) { g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(x + tw * wx, gy - ke * 0.5, ke * 0.48, 0, 7); g.fill(); g.fillStyle = '#c0c0c0'; g.beginPath(); g.arc(x + tw * wx, gy - ke * 0.5, ke * 0.2, 0, 7); g.fill(); }
  // menu board, cooler, umbrellas
  rr(g, x - ke * 1.6, gy - ke * 1.8, ke * 1.0, ke * 1.4, 4, '#1b1b1b', '#c9a227', 4); g.fillStyle = '#fff'; g.font = `${ke * 0.17}px Fredoka`; ['MENÚ', 'Tacos  $3', 'Burrito $8', 'Elote  $4'].forEach((s, i) => g.fillText(s, x - ke * 1.1, gy - ke * 1.55 + i * ke * 0.27));
  rr(g, x + tw + ke * 0.3, gy - ke * 0.6, ke * 0.8, ke * 0.6, 6, '#1d4ed8');
}

// ---------------------------------------------------------------- the world
export function createWorld(canvas, { scene = 'blossom', shade = 'light', customers = 2, menu = false, showcase = false, restaurant = 'bistro', mood = 'default', coat = 0xffffff, low = false, chefName = 'Chef' } = {}) {
  const rest = restaurantFor(restaurant), L = rest.look, style = rest.style, truckStyle = style === 'truck';
  const g = canvas.getContext('2d');
  let W = 0, H = 0, k = 0, fy = 0, dpr = 1, bg = null, fg = null, raf = 0, visible = true, dead = false, lookX = 0, lookY = 0;
  const KITCHEN = 7, WORLD = 24.5, CEIL = 3.3, TABLES = [9.6, 12.4, 15.6, 18.8, 21.8], CRITIC_T = 15.6;
  seed = 11;
  const chef = { p: { role: 'chef', name: chefName, skin: 0xf1c27d, hair: 0x3b2314, coat, hat: 'toque' }, x: 2.4, dir: 1, pose: {}, show: !menu && !showcase };
  const critic = { p: { ...rest.critic, role: 'critic' }, x: CRITIC_T + 0.78, dir: -1, pose: { sit: true }, standing: false };
  const crew = [{ p: { ...rest.chef, role: 'chef' }, x: 4.2, dir: 1 }, { p: { role: 'chef', skin: 0xc68642, hair: 0x111111, coat: 0xffffff, hat: 'toque' }, x: 5.6, dir: -1 }];
  const seats = []; for (const tx of TABLES) for (const s of [-1, 1]) if (tx !== CRITIC_T) seats.push({ x: tx + s * 0.78, dir: -s });
  const diners = seats.sort(() => rnd() - 0.5).slice(0, Math.min(seats.length, Math.max(2, Math.round(customers * (low ? 0.5 : 0.8))))).map((s, i) => ({ ...s, p: randomPerson(rnd), talk: rnd() * 10 }));
  const nWalk = low ? 2 : 4, walkers = menu ? Array.from({ length: nWalk }, (_, i) => ({ p: randomPerson(Math.random), x: (i + Math.random() * 0.6) / nWalk, v: (i % 2 ? -1 : 1) * (0.03 + Math.random() * 0.02), ph: Math.random() * 6 })) : [];
  const placed = []; let doorSwing = 0, camX = 0, panT = 0, react = null, particles = [];
  const tweens = new Set();
  const tween = (d, fn) => new Promise((res) => tweens.add({ t: 0, d, fn, res }));

  function resize() {
    dpr = low ? 0.75 : Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    k = showcase ? H / 4.6 : H / 6.4; fy = showcase ? H * 0.9 : H * 0.84;
    if (menu) buildStreet(); else buildRoom();
  }
  const off = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr); const x = c.getContext('2d'); x.scale(dpr, dpr); return [c, x]; };
  const X = (m) => m * k, Y = (m) => fy - m * k;

  // --- street front (menu backdrop), drawn wider than the screen for parallax
  let street = null;
  function buildStreet() {
    const pad = 40, [c, s] = off(W + pad * 2, H); s.translate(pad, 0);
    const gy = H * 0.8, ke = H / 9.5;
    outdoors(s, -pad, W + pad, 0, gy - H * 0.04, scene, shade, mood, ke * 1.5, low);
    s.fillStyle = mood === 'snow' ? '#e9eef3' : '#b9b3a8'; s.fillRect(-pad, gy - H * 0.04, W + pad * 2, H * 0.08); s.strokeStyle = 'rgba(0,0,0,.12)'; for (let x = -pad; x < W + pad; x += 60) { s.beginPath(); s.moveTo(x, gy - H * 0.04); s.lineTo(x - 10, gy + H * 0.04); s.stroke(); }
    s.fillStyle = '#4a4e57'; s.fillRect(-pad, gy + H * 0.04, W + pad * 2, H); s.fillStyle = '#e9ecef'; for (let x = -pad; x < W + pad; x += 90) s.fillRect(x, gy + H * 0.11, 50, 5);
    if (truckStyle) { s.fillStyle = '#7fc8b9'; s.fillRect(-pad, gy - H * 0.04, W + pad * 2, H * 0.08); }
    street = { c, pad, gy, ke };
  }
  // --- the cutaway room
  function buildRoom() {
    const ww = X(WORLD);
    [bg] = off(ww, H); const b = bg.getContext('2d'); b.scale(dpr, dpr);
    [fg] = off(ww, H); const f = fg.getContext('2d'); f.scale(dpr, dpr);
    const yc = Y(CEIL);
    // above the roof and around: the outdoors
    if (truckStyle) outdoors(b, 0, ww, 0, Y(0.05), scene, shade, mood, k * 1.6, low);
    else { // sky with a few clouds, then the roof in cross-section
      sky(b, 0, 0, ww, yc, scene, shade, mood); seed = 31;
      for (let i = 0; i < ww / 260; i++) { const cx = rnd() * ww, cy = rnd() * (yc - X(1.6)) + 10; b.fillStyle = 'rgba(255,255,255,.75)'; for (let j = 0; j < 4; j++) { b.beginPath(); b.arc(cx + j * 22, cy + (j % 2) * 6, 18 + (j % 2) * 8, 0, 7); b.fill(); } }
      const roof = { diner: '#c0c6cc', sushi: '#3b4250', trattoria: '#b5532c', bistro: '#5f6b73', taverna: '#f1f3f5', fine: '#d8cdb9' }[style] ?? tint(L.walls[1], -0.1);
      const rt = Y(CEIL + 1.25), rb = yc - X(0.3);
      b.fillStyle = '#9aa0a6'; b.fillRect(X(1.6), Y(CEIL + 2.0), X(0.35), rt - Y(CEIL + 2.0) + 4); // kitchen vent
      b.beginPath(); b.moveTo(-10, rb); b.lineTo(X(0.9), rt); b.lineTo(ww - X(0.9), rt); b.lineTo(ww + 10, rb); b.closePath(); b.fillStyle = roof; b.fill(); b.strokeStyle = INK; b.lineWidth = 3; b.stroke();
      b.strokeStyle = 'rgba(0,0,0,.14)'; b.lineWidth = 2; for (let y = rt + 12; y < rb; y += 12) { b.beginPath(); b.moveTo(0, y); b.lineTo(ww, y); b.stroke(); }
      if (style === 'sushi' || style === 'trattoria') for (let x = 0; x < ww; x += 18) { b.beginPath(); b.moveTo(x, rt); b.lineTo(x, rb); b.stroke(); }
    }
    // foundation
    b.fillStyle = '#4b4038'; b.fillRect(0, fy, ww, H - fy); b.fillStyle = 'rgba(0,0,0,.25)'; b.fillRect(0, fy, ww, 6);
    // kitchen
    if (truckStyle) {
      rr(b, X(0.2), Y(CEIL + 0.3), X(KITCHEN - 0.2), X(CEIL + 0.3) + 6, [k * 0.8, k * 0.4, 6, 6], css(L.walls[0]), INK, 4);
      for (const wx of [1.4, 5.4]) { b.fillStyle = '#1b1b1b'; b.beginPath(); b.arc(X(wx), fy + k * 0.15, k * 0.42, 0, 7); b.fill(); b.fillStyle = '#c0c0c0'; b.beginPath(); b.arc(X(wx), fy + k * 0.15, k * 0.16, 0, 7); b.fill(); }
    }
    const kx0 = truckStyle ? X(0.45) : 0, kx1 = X(KITCHEN), ktop = truckStyle ? Y(CEIL) + 10 : yc;
    b.fillStyle = truckStyle ? '#cfd4d8' : '#f3f1ec'; b.fillRect(kx0, ktop, kx1 - kx0, fy - ktop);
    b.strokeStyle = 'rgba(0,0,0,.07)'; for (let x = kx0; x < kx1; x += 22) { b.beginPath(); b.moveTo(x, ktop); b.lineTo(x, fy); b.stroke(); } for (let y = ktop; y < fy; y += 22) { b.beginPath(); b.moveTo(kx0, y); b.lineTo(kx1, y); b.stroke(); }
    // back counter, stove, hood, shelves
    rr(b, kx0 + X(0.3), Y(0.95), X(KITCHEN - 0.8), X(0.95), 3, '#9aa3ab'); b.fillStyle = '#c3cad0'; b.fillRect(kx0 + X(0.3), Y(0.95), X(KITCHEN - 0.8), 8);
    rr(b, X(1.1), Y(0.95) - 6, X(1.6), 8, 2, '#2b2b2b'); for (let i = 0; i < 4; i++) { b.fillStyle = '#333'; b.beginPath(); b.ellipse(X(1.3 + i * 0.4), Y(0.97), X(0.15), 4, 0, 0, 7); b.fill(); }
    rr(b, X(1.0), Y(1.0) - X(0.42), X(0.5), X(0.35), 4, '#5a5d62'); rr(b, X(1.8), Y(1.0) - X(0.25), X(0.6), X(0.22), 4, '#2b2b2b');
    b.fillStyle = '#b9c0c6'; b.beginPath(); b.moveTo(X(0.9), Y(2.4)); b.lineTo(X(3.0), Y(2.4)); b.lineTo(X(2.7), Y(2.9)); b.lineTo(X(1.2), Y(2.9)); b.fill(); b.strokeStyle = INK; b.stroke();
    for (const sy of [1.9, 2.5]) { b.fillStyle = '#8a6a4a'; b.fillRect(X(3.6), Y(sy), X(2.6), 6); for (let i = 0; i < 5; i++) rr(b, X(3.8 + i * 0.5), Y(sy) - X(0.3), X(0.3), X(0.3), 3, ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#ffffff'][i]); }
    if (!truckStyle) { b.fillStyle = '#ccc'; for (const px of [2.2, 4.8]) pendant(b, X(px), yc, X(0.3), X(0.4), '#d9d9d9'); }
    // partition with the swinging doorway (doors are drawn live)
    b.fillStyle = truckStyle ? css(L.walls[0]) : css(L.walls[1]); b.fillRect(X(KITCHEN - 0.12), truckStyle ? Y(CEIL) : yc, X(0.24), Y(2.25) - (truckStyle ? Y(CEIL) : yc));
    // dining room
    const dx0 = X(KITCHEN + 0.12), dx1 = X(WORLD - 0.15);
    if (!truckStyle) {
      const wl = b.createLinearGradient(0, yc, 0, fy); wl.addColorStop(0, tint(L.walls[0], 0.08)); wl.addColorStop(1, tint(L.walls[0], -0.12)); b.fillStyle = wl; b.fillRect(dx0, yc, dx1 - dx0, fy - yc);
      // windows onto the scene
      for (let wx = KITCHEN + 1.2; wx < WORLD - 2; wx += 3.2) {
        const x0 = X(wx), x1 = X(wx + 1.9), y0 = Y(2.55), y1 = Y(1.05);
        b.save(); b.beginPath(); b.rect(x0, y0, x1 - x0, y1 - y0); b.clip(); outdoors(b, x0, x1, y0, y1 - 6, scene, shade, mood, k * 0.8, true); b.restore();
        b.strokeStyle = css(L.trim); b.lineWidth = 7; b.strokeRect(x0, y0, x1 - x0, y1 - y0); b.lineWidth = 3; b.beginPath(); b.moveTo((x0 + x1) / 2, y0); b.lineTo((x0 + x1) / 2, y1); b.moveTo(x0, (y0 + y1) / 2); b.lineTo(x1, (y0 + y1) / 2); b.stroke();
        b.fillStyle = 'rgba(255,255,255,.12)'; b.beginPath(); b.moveTo(x0 + 10, y1); b.lineTo(x0 + 40, y0); b.lineTo(x0 + 60, y0); b.lineTo(x0 + 30, y1); b.fill();
      }
      b.fillStyle = tint(L.walls[1], 0); b.fillRect(dx0, Y(0.9), dx1 - dx0, X(0.9)); b.fillStyle = css(L.trim); b.fillRect(dx0, Y(0.92), dx1 - dx0, 6); b.fillRect(dx0, yc, dx1 - dx0, 8);
      decor(b, style, L, dx0, dx1, fy, yc, k);
      // ceiling slab and roof edge
      b.fillStyle = tint(L.walls[1], -0.2); b.fillRect(0, yc - X(0.35), ww, X(0.35)); b.fillStyle = css(L.trim); b.fillRect(0, yc - X(0.35), ww, 5);
      for (const tx of TABLES) pendant(b, X(tx), yc, X(0.5), X(0.35), css(L.accent), mood !== 'candle');
      // front door at the right wall
      rr(b, X(WORLD - 1.35), Y(2.3), X(1.0), X(2.3), 4, css(L.walls[1])); rr(b, X(WORLD - 1.2), Y(2.15), X(0.7), X(1.0), 3, 'rgba(220,240,255,.7)');
      b.fillStyle = tint(L.walls[1], -0.3); b.fillRect(X(WORLD - 0.15), yc - X(0.35), X(0.3), fy - yc + X(0.35));
    } else { // patio: a low fence, umbrellas over the tables, string lights
      b.fillStyle = '#fff'; for (let x = dx0; x < dx1; x += 18) rr(b, x, Y(0.9), 10, X(0.9), 3, '#fbfbf8', 'rgba(0,0,0,.25)', 1); b.fillRect(dx0, Y(0.75), dx1 - dx0, 6);
      b.strokeStyle = '#333'; b.lineWidth = 1.5; b.beginPath(); b.moveTo(dx0, Y(3.1)); for (let x = dx0; x <= dx1; x += 40) b.lineTo(x, Y(3.1) + Math.sin((x - dx0) / (dx1 - dx0) * Math.PI * 4) * -18 + 18); b.stroke();
      for (let x = dx0 + 20; x < dx1; x += 40) { b.fillStyle = '#ffe9a8'; b.beginPath(); b.arc(x, Y(3.1) + Math.sin((x - dx0) / (dx1 - dx0) * Math.PI * 4) * -18 + 26, 5, 0, 7); b.fill(); }
    }
    FLOORS[L.floor]?.(b, X(KITCHEN + 0.1), fy - 12, dx1 - X(KITCHEN + 0.1), 12, css(L.walls[0]));
    b.fillStyle = '#9aa3ab'; b.fillRect(kx0, fy - 12, kx1 - kx0, 12);
    // chairs (behind people) and tables (in front)
    for (const tx of TABLES) for (const s of [-1, 1]) { const cx = X(tx + s * 0.78), back = cx + s * X(0.2); b.strokeStyle = '#3a2618'; b.lineWidth = Math.max(3, k * 0.05); b.lineCap = 'round'; b.beginPath(); b.moveTo(back, Y(0)); b.lineTo(back, Y(1.0)); b.moveTo(cx - s * X(0.2), Y(0)); b.lineTo(cx - s * X(0.2), Y(0.46)); b.stroke(); rr(b, cx - X(0.26), Y(0.5), X(0.52), X(0.07), 3, style === 'diner' ? '#c1121f' : '#6b4226'); }
    for (const tx of TABLES) {
      const cloth = { fine: '#ffffff', bistro: '#f2e8cf', trattoria: 'check', taverna: '#1d5fbf', curry: '#f4a261', diner: null, kbbq: null, sushi: null, truck: '#ff9f1c', churrasco: null }[style];
      f.fillStyle = '#4a3020'; f.fillRect(X(tx) - X(0.05), Y(0.74), X(0.1), X(0.74)); f.fillRect(X(tx) - X(0.3), Y(0.04), X(0.6), X(0.04));
      if (style === 'kbbq') { rr(f, X(tx) - X(0.2), Y(0.86), X(0.4), X(0.1), 4, '#333'); f.fillStyle = '#9aa0a6'; f.fillRect(X(tx) - X(0.06), Y(CEIL), X(0.12), X(CEIL - 1.3)); rr(f, X(tx) - X(0.22), Y(1.35), X(0.44), X(0.18), 6, '#9aa0a6'); }
      rr(f, X(tx - 0.58), Y(0.78), X(1.16), X(0.07), 3, style === 'diner' ? '#e9ecef' : '#7a4a24');
      if (cloth === 'check') { for (let i = 0; i < 8; i++) { f.fillStyle = i % 2 ? '#bc4749' : '#fff'; f.fillRect(X(tx - 0.6) + i * X(1.2) / 8, Y(0.8), X(1.2) / 8, X(0.32)); } }
      else if (cloth) { f.fillStyle = cloth; f.beginPath(); f.moveTo(X(tx - 0.62), Y(0.8)); f.lineTo(X(tx + 0.62), Y(0.8)); f.lineTo(X(tx + 0.66), Y(0.45)); f.lineTo(X(tx - 0.66), Y(0.45)); f.fill(); f.strokeStyle = INK; f.lineWidth = 1.5; f.stroke(); }
      if (truckStyle) { f.strokeStyle = '#555'; f.lineWidth = 3; f.beginPath(); f.moveTo(X(tx), Y(0.8)); f.lineTo(X(tx), Y(2.3)); f.stroke(); f.fillStyle = ['#ff9f1c', '#2ec4b6', '#e71d36'][Math.round(tx) % 3]; f.beginPath(); f.moveTo(X(tx - 0.9), Y(2.1)); f.quadraticCurveTo(X(tx), Y(2.75), X(tx + 0.9), Y(2.1)); f.fill(); f.strokeStyle = INK; f.stroke(); }
      if (tx !== CRITIC_T) { f.fillStyle = 'rgba(255,255,255,.9)'; f.beginPath(); f.ellipse(X(tx - 0.25), Y(0.82), X(0.13), X(0.03), 0, 0, 7); f.fill(); f.beginPath(); f.ellipse(X(tx + 0.25), Y(0.82), X(0.13), X(0.03), 0, 0, 7); f.fill(); }
      f.fillStyle = 'rgba(200,230,255,.7)'; f.fillRect(X(tx) - 3, Y(1.0), 6, X(0.18));
      if (mood === 'candle' || style === 'fine') { f.fillStyle = '#fff8e1'; f.fillRect(X(tx + 0.08) - 3, Y(0.98), 6, X(0.16)); const gl = f.createRadialGradient(X(tx + 0.08), Y(1.0), 1, X(tx + 0.08), Y(1.0), X(0.6)); gl.addColorStop(0, 'rgba(255,200,120,.5)'); gl.addColorStop(1, 'rgba(255,200,120,0)'); f.fillStyle = gl; f.beginPath(); f.arc(X(tx + 0.08), Y(1.0), X(0.6), 0, 7); f.fill(); }
    }
    // kitchen island in front of the cooks
    rr(f, X(3.5), Y(0.9), X(2.9), X(0.9), 4, '#b9c0c6'); f.fillStyle = '#d9dee2'; f.fillRect(X(3.5), Y(0.9), X(2.9), 8); for (let i = 0; i < 3; i++) rr(f, X(3.7 + i * 0.9), Y(0.6), X(0.6), X(0.4), 3, '#a3abb2');
    rr(f, X(4.0), Y(0.98), X(0.5), X(0.08), 2, '#a0703f'); rr(f, X(5.3), Y(1.12), X(0.4), X(0.22), 5, '#5a5d62');
  }

  // --- per-frame
  let last = performance.now();
  function frame(now) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    for (const tw of tweens) { tw.t += dt; const u = Math.min(1, tw.t / tw.d); tw.fn(u); if (u >= 1) { tweens.delete(tw); tw.res(); } }
    if (!visible || !W) return;
    const t = now / 1000;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    if (menu) return drawStreet(t, dt);
    // camera
    if (showcase) { panT += dt; camX = (Math.sin(panT * 0.25) * 0.5 + 0.5) * Math.max(0, WORLD - W / k - KITCHEN + 2) + KITCHEN - 2; }
    else { const target = chef.show ? chef.x : critic.x; camX += (clamp(target - W / k * 0.42, 0, WORLD - W / k) - camX) * Math.min(1, dt * 4); }
    const ox = -X(camX);
    g.drawImage(bg, ox, 0, bg.width / dpr, H);
    g.save(); g.translate(ox, 0);
    const ph = (pp) => pp.walk;
    const draw = (o, h = 1.72) => drawPerson(g, o.p, X(o.x), fy - 4, k * h * ({ round: 1.0, muscle: 1.06, tall: 1.06, chap: 0.97 }[o.p.body] ?? 1), o.dir, { t, ...o.pose });
    for (const c of crew) draw({ ...c, pose: { reach: 0.4 + Math.sin(t * 3 + c.x) * 0.25 } });
    for (const s of diners) draw({ ...s, pose: { sit: true, talk: Math.sin(t * 0.7 + s.talk) > 0.4, mood: Math.sin(t * 0.3 + s.talk) > 0.6 ? 'happy' : 'neutral' } }, 1.68);
    if (!critic.standing) draw(critic, 1.75);
    g.restore();
    g.drawImage(fg, ox, 0, fg.width / dpr, H);
    g.save(); g.translate(ox, 0);
    // kitchen doors
    const dw = X(0.62) * Math.abs(Math.cos(doorSwing)); for (const s of [-1, 1]) { const dx = X(KITCHEN) + (s < 0 ? -dw : 0); rr(g, dx, Y(2.15), dw, X(2.1), 3, '#c3cad0'); if (dw > 8) { g.fillStyle = '#9fc6dc'; g.beginPath(); g.ellipse(dx + dw / 2, Y(1.55), Math.min(dw * 0.3, X(0.14)), X(0.14), 0, 0, 7); g.fill(); g.strokeStyle = '#7a8288'; g.lineWidth = 3; g.stroke(); } }
    for (const pl of placed) drawPlate(g, pl.id, X(pl.x), Y(0.86), X(0.2));
    if (critic.standing) draw(critic, 1.75);
    if (chef.show) { draw(chef); if (chef.carry) drawPlate(g, chef.carry, X(chef.x) + chef.dir * k * 1.72 * 0.27, fy - k * 1.72 * 0.64, X(0.2)); }
    // stove steam
    if (!low) for (let i = 0; i < 3; i++) { const u = (t * 0.5 + i / 3) % 1; g.fillStyle = `rgba(255,255,255,${0.4 * (1 - u)})`; g.beginPath(); g.arc(X(1.25 + i * 0.12) + Math.sin(t + i) * 6, Y(1.45) - u * k * 1.1, X(0.1) + u * X(0.2), 0, 7); g.fill(); }
    g.restore();
    overlay(t, dt);
  }
  function overlay(t, dt) {
    if (mood === 'candle') { g.fillStyle = 'rgba(30,10,0,.32)'; g.fillRect(0, 0, W, H); }
    if (mood === 'neon') { g.fillStyle = 'rgba(80,0,120,.18)'; g.fillRect(0, 0, W, H); }
    if (mood === 'sunset') { g.fillStyle = 'rgba(255,120,40,.12)'; g.fillRect(0, 0, W, H); }
    if (mood === 'disco') for (let i = 0; i < 5; i++) { const x = W * (0.5 + 0.45 * Math.sin(t * 0.8 + i * 1.3)), y = H * (0.5 + 0.35 * Math.cos(t * 1.1 + i)); g.fillStyle = `hsla(${(t * 80 + i * 70) % 360},90%,60%,.18)`; g.beginPath(); g.arc(x, y, H * 0.12, 0, 7); g.fill(); }
    if (mood === 'snow' || mood === 'petals' || (menu && scene === 'autumn')) {
      const n = low ? 25 : 70; if (particles.length < n) particles.push({ x: Math.random() * W, y: -10, v: 20 + Math.random() * 40, s: Math.random() * 6.3 });
      for (const p of particles) { p.y += p.v * dt; p.x += Math.sin(t + p.s) * 15 * dt; if (p.y > H) { p.y = -10; p.x = Math.random() * W; } g.fillStyle = mood === 'snow' ? 'rgba(255,255,255,.9)' : mood === 'petals' ? '#f7b6c9' : '#e76f51'; g.beginPath(); g.ellipse(p.x, p.y, 3, mood === 'snow' ? 3 : 2, t + p.s, 0, 7); g.fill(); }
    }
    if (shade === 'dark' && menu) { g.fillStyle = 'rgba(10,10,40,.25)'; g.fillRect(0, 0, W, H); }
  }
  function drawStreet(t, dt) {
    const { c, pad, gy, ke } = street, px = -lookX * 18, py = -lookY * 8;
    g.drawImage(c, -pad + px * 0.4, py * 0.3, c.width / dpr, H);
    const cx = W * 0.64 + px, bw = Math.min(W * 0.5, ke * 8.5), bh = ke * 3.8;
    facade(g, style, rest, cx, gy - H * 0.04 + py * 0.3, bw, bh, ke, t);
    for (const w of walkers) { w.x += w.v * dt; if (w.x > 1.15) w.x = -0.15; if (w.x < -0.15) w.x = 1.15; w.ph += dt * 7; drawPerson(g, w.p, w.x * W + px, gy + H * 0.02, ke * 1.75, Math.sign(w.v), { walk: w.ph, t }); }
    overlay(t, dt);
  }

  resize(); addEventListener('resize', resize); raf = requestAnimationFrame(frame);
  const walkTo = async (o, x, speed = 1.5) => { const from = o.x, d = Math.abs(x - from); o.dir = x > from ? 1 : -1; const start = performance.now(); await tween(d / speed, (u) => { o.x = lerp(from, x, u); o.pose = { ...o.pose, walk: (performance.now() - start) / 1000 * 7.5 }; if (o === chef && Math.abs(o.x - KITCHEN) < 0.8) doorSwing = (0.8 - Math.abs(o.x - KITCHEN)) * 2; else if (o === chef) doorSwing *= 0.9; }); o.pose = { ...o.pose, walk: null }; doorSwing = 0; };
  const MEET = 13.15, CRITIC_MEET = 14.25;

  return {
    setLook(nx, ny) { lookX = nx; lookY = ny; },
    async walkIn() { chef.show = true; chef.x = 2.4; chef.carry = null; await walkTo(chef, MEET, 1.65); },
    async handshake() {
      critic.pose = { sit: false }; critic.standing = true;
      await tween(0.35, () => {});
      await walkTo(critic, CRITIC_MEET, 1.3); critic.dir = -1;
      await tween(0.6, (u) => { chef.pose = { reach: ease(u) }; critic.pose = { reach: ease(u), mood: 'happy' }; });
      await tween(1.1, (u) => { chef.pose = { reach: 1, shake: u }; critic.pose = { reach: 1, shake: u, mood: 'happy', talk: true }; });
    },
    async releaseHand() { await tween(0.45, (u) => { chef.pose = { reach: 1 - ease(u) }; critic.pose = { reach: 1 - ease(u) }; }); },
    seatCritic() { critic.x = CRITIC_T + 0.78; critic.dir = -1; critic.pose = { sit: true }; critic.standing = false; chef.show = false; placed.length = 0; },
    async walkBack(dishId) {
      chef.show = true; chef.x = 2.4; chef.carry = dishId; chef.pose = { carry: true };
      await walkTo(chef, CRITIC_T - 0.85, 1.5); chef.dir = 1;
      const id = chef.carry; await tween(0.5, (u) => { chef.pose = { carry: true, reach: u }; });
      chef.carry = null; placed.push({ id, x: CRITIC_T - 0.05 }); chef.pose = {};
      await tween(0.6, (u) => { critic.pose = { sit: true, mood: 'neutral', reach: Math.sin(u * Math.PI) * 0.4 }; });
    },
    critic: {
      react(letter) { const mood = { 'A+': 'happy', A: 'happy', B: 'happy', C: 'neutral', D: 'angry' }[letter] ?? 'neutral'; critic.pose = { sit: !(letter === 'A+' || letter === 'D'), mood, cheer: letter === 'A+', red: letter === 'D' ? 0.5 : 0, talk: true }; critic.standing = !critic.pose.sit; },
      async fume() { critic.standing = true; await tween(1.2, (u) => { critic.pose = { fume: true, red: ease(u), mood: 'shout' }; }); },
      calm() { critic.pose = { ...critic.pose, talk: false }; },
    },
    setVisible(v) { visible = v; canvas.hidden = !v; },
    dispose() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', resize); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); for (const tw of tweens) tw.res(); tweens.clear(); },
  };
}
