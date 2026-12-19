// A small library of ingredients drawn on a 2D canvas, centred on (0, 0) with radius ≈ s.
// cooked: 0 raw → 1 done (meat browns, onions go golden). n: how many bits to scatter for piles.
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const mix = (a, b, t) => { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };
const circle = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const ell = (g, x, y, rx, ry, a, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); g.fill(); };
// a lumpy organic outline
function blob(g, rx, ry, c, amp = 0.1, sd = 3) {
  seed = sd; const pts = 22, off = Array.from({ length: pts }, () => 1 + (rnd() - 0.5) * amp * 2);
  g.fillStyle = c; g.beginPath();
  for (let i = 0; i <= pts; i++) { const a = (i / pts) * Math.PI * 2, k = off[i % pts]; i ? g.lineTo(Math.cos(a) * rx * k, Math.sin(a) * ry * k) : g.moveTo(Math.cos(a) * rx * k, Math.sin(a) * ry * k); }
  g.closePath(); g.fill();
}
const shine = (g, x, y, rx, ry) => ell(g, x, y, rx, ry, -0.5, 'rgba(255,255,255,.28)');
// scatter n copies of a small drawer inside radius s
function pile(g, s, n, sd, fn) { seed = sd; const pts = Array.from({ length: n }, () => { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * s; return [Math.cos(a) * d, Math.sin(a) * d, rnd() * 6.28]; }); for (const [x, y, r] of pts) { g.save(); g.translate(x, y); g.rotate(r); fn(); g.restore(); } }

const FOODS = {
  // ---- burger
  patty(g, s, c) { blob(g, s, s * 0.95, mix('#c9505a', '#5a2e1a', c), 0.08, 5); if (c > 0.3) { pile(g, s * 0.75, 14, 7, () => circle(g, 0, 0, s * 0.05, 'rgba(30,12,4,.5)')); } shine(g, -s * 0.3, -s * 0.3, s * 0.3, s * 0.1); },
  bunB(g, s) { circle(g, 0, 0, s, '#d99a4e'); circle(g, 0, 0, s * 0.86, '#f3d6a2'); },
  bunT(g, s) { const gr = g.createRadialGradient(-s * 0.3, -s * 0.3, s * 0.1, 0, 0, s); gr.addColorStop(0, '#f2b96a'); gr.addColorStop(1, '#b8692a'); circle(g, 0, 0, s, gr); pile(g, s * 0.75, 22, 3, () => ell(g, 0, 0, s * 0.05, s * 0.025, 0, '#fff6dc')); },
  cheese(g, s) { g.fillStyle = '#ffc83a'; g.beginPath(); g.moveTo(-s, -s * 0.9); g.lineTo(s, -s); g.lineTo(s * 0.95, s * 0.7); g.quadraticCurveTo(s * 0.7, s * 1.1, s * 0.5, s * 0.75); g.lineTo(-s * 0.9, s * 0.9); g.closePath(); g.fill(); },
  lettuce(g, s) { g.fillStyle = '#6cbf4a'; g.beginPath(); for (let i = 0; i <= 24; i++) { const a = (i / 24) * 6.28, r = s * (1 + Math.sin(i * 2.7) * 0.12); i ? g.lineTo(Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); circle(g, 0, 0, s * 0.55, '#a7dc7a'); g.strokeStyle = '#4f9a35'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, s * 0.8); g.lineTo(0, -s * 0.6); g.stroke(); },
  tomato(g, s) { circle(g, 0, 0, s, '#d6342a'); shine(g, -s * 0.35, -s * 0.35, s * 0.3, s * 0.15); g.fillStyle = '#3f8a3a'; for (let i = 0; i < 5; i++) { g.save(); g.rotate(i * 1.26); ell(g, 0, -s * 0.18, s * 0.07, s * 0.2, 0, '#3f8a3a'); g.restore(); } },
  tomatoSlice(g, s) { circle(g, 0, 0, s, '#c82a22'); circle(g, 0, 0, s * 0.82, '#e85a44'); for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * 1.57); ell(g, s * 0.42, 0, s * 0.22, s * 0.16, 0, '#f59a7a'); pile(g, s * 0.1, 3, i + 2, () => ell(g, s * 0.42, 0, s * 0.04, s * 0.025, 0, '#ffe9b0')); g.restore(); } },
  onion(g, s) { circle(g, 0, 0, s, '#e9d7e6'); for (let k = 1; k < 4; k++) { g.strokeStyle = 'rgba(150,90,140,.35)'; g.lineWidth = 2; g.beginPath(); g.ellipse(0, 0, s * (1 - k * 0.2), s * (0.95 - k * 0.2), 0, 0, 7); g.stroke(); } shine(g, -s * 0.3, -s * 0.4, s * 0.3, s * 0.1); },
  onionRings(g, s) { for (const [x, y, r] of [[0, 0, 0.6], [s * 0.3, s * 0.2, 0.45], [-s * 0.3, s * 0.15, 0.4]]) { g.strokeStyle = '#efe2f0'; g.lineWidth = s * 0.1; g.beginPath(); g.arc(x, y, s * r, 0, 7); g.stroke(); } },
  onionBits(g, s, c, n = 10) { pile(g, s, n, 11, () => { g.fillStyle = mix('#f1e6ef', '#d9a050', c); g.fillRect(-s * 0.1, -s * 0.07, s * 0.2, s * 0.14); }); },
  // ---- tacos
  pork(g, s, c) { blob(g, s * 1.1, s * 0.75, mix('#e98a7a', '#b5401e', c), 0.08, 9); g.strokeStyle = 'rgba(255,240,230,.6)'; g.lineWidth = 3; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(-s * 0.8, i * s * 0.3); g.quadraticCurveTo(0, i * s * 0.3 + s * 0.1, s * 0.8, i * s * 0.25); g.stroke(); } },
  pastor(g, s, c, n = 9) { pile(g, s, n, 13, () => { g.fillStyle = mix('#e0705a', '#a8331a', Math.max(0.4, c)); g.fillRect(-s * 0.14, -s * 0.09, s * 0.28, s * 0.18); g.fillStyle = 'rgba(60,10,0,.4)'; g.fillRect(-s * 0.14, s * 0.04, s * 0.28, s * 0.05); }); },
  pineapple(g, s) { g.save(); ell(g, 0, s * 0.1, s * 0.7, s * 0.95, 0, '#e8a838'); g.clip(); g.strokeStyle = 'rgba(120,70,10,.6)'; g.lineWidth = 2; for (let i = -6; i <= 6; i++) { g.beginPath(); g.moveTo(i * s * 0.2 - s, -s); g.lineTo(i * s * 0.2 + s, s * 1.2); g.stroke(); g.beginPath(); g.moveTo(i * s * 0.2 + s, -s); g.lineTo(i * s * 0.2 - s, s * 1.2); g.stroke(); } g.restore(); for (let i = -2; i <= 2; i++) { g.save(); g.translate(0, -s * 0.8); g.rotate(i * 0.35); ell(g, 0, -s * 0.3, s * 0.08, s * 0.35, 0, '#3f8a3a'); g.restore(); } },
  pineBits(g, s, c, n = 8) { pile(g, s, n, 17, () => { g.fillStyle = '#f7c843'; g.fillRect(-s * 0.08, -s * 0.08, s * 0.16, s * 0.16); }); },
  tortilla(g, s) { circle(g, 0, 0, s, '#efd9a0'); pile(g, s * 0.85, 16, 19, () => circle(g, 0, 0, s * 0.05, 'rgba(140,90,30,.35)')); },
  tortilla3(g, s) { for (const [x, y] of [[-s * 0.55, -s * 0.15], [s * 0.55, -s * 0.15], [0, s * 0.45]]) { g.save(); g.translate(x, y); FOODS.tortilla(g, s * 0.5); g.restore(); } },
  cilantro(g, s, c, n = 3) { pile(g, s * 0.6, n * 4, 23, () => { ell(g, 0, 0, s * 0.09, s * 0.06, 0, '#3f8a3a'); ell(g, s * 0.06, s * 0.03, s * 0.07, s * 0.05, 0.5, '#57a043'); }); },
  lime(g, s, c, n = 1) { pile(g, n > 1 ? s : 0, n, 29, () => { g.fillStyle = '#4f9a2a'; g.beginPath(); g.arc(0, 0, s * 0.35, 0, Math.PI); g.fill(); g.fillStyle = '#c8e68a'; g.beginPath(); g.arc(0, 0, s * 0.29, 0, Math.PI); g.fill(); }); },
  salsa(g, s) { pile(g, s * 0.25, 1, 31, () => { blob(g, s * 0.25, s * 0.18, '#b8281c', 0.2, 31); pile(g, s * 0.15, 8, 32, () => circle(g, 0, 0, s * 0.03, '#f0e0a0')); }); },
  // ---- pasta
  guanciale(g, s) { g.fillStyle = '#d98a86'; g.fillRect(-s * 1.1, -s * 0.6, s * 2.2, s * 1.2); g.fillStyle = '#f7ebe0'; for (const y of [-0.35, 0.05, 0.38]) g.fillRect(-s * 1.1, y * s, s * 2.2, s * 0.12); g.fillStyle = '#7a3a2a'; g.fillRect(-s * 1.1, -s * 0.6, s * 2.2, s * 0.1); },
  guancialeBits(g, s, c, n = 10) { pile(g, s, n, 37, () => { g.fillStyle = mix('#e0908a', '#b8603a', c); g.fillRect(-s * 0.09, -s * 0.06, s * 0.18, s * 0.12); g.fillStyle = 'rgba(255,240,220,.8)'; g.fillRect(-s * 0.09, -s * 0.01, s * 0.18, s * 0.03); }); },
  spaghetti(g, s) { strands(g, s, 26, '#f2d27a'); },
  spaghettiNest(g, s) { circle(g, 0, 0, s * 0.85, '#e8c868'); strands(g, s * 0.85, 34, '#f5da86'); },
  creamy(g, s) { ell(g, 0, 0, s * 0.8, s * 0.8, 0, 'rgba(250,225,140,.45)'); },
  pecorino(g, s, c, n = 1) { pile(g, s * 0.5, 30, 41, () => circle(g, 0, 0, s * 0.03, '#fbf3d6')); },
  pepper(g, s) { pile(g, s * 0.6, 26, 43, () => circle(g, 0, 0, s * 0.018, '#2a2420')); },
  yolk(g, s) { circle(g, 0, 0, s * 0.18, '#ff9a1f'); shine(g, -s * 0.05, -s * 0.06, s * 0.06, s * 0.03); },
  egg(g, s) { ell(g, 0, 0, s * 0.42, s * 0.55, 0.3, '#f6ead8'); shine(g, -s * 0.12, -s * 0.2, s * 0.12, s * 0.06); },
  // ---- omelette
  eggsWet(g, s, c) { blob(g, s * 0.9, s * 0.88, mix('#f6d365', '#f2c648', c), 0.06, 47); pile(g, s * 0.6, Math.round(c * 14), 48, () => ell(g, 0, 0, s * 0.12, s * 0.07, 0, '#fbe48a')); },
  omelette(g, s) { const gr = g.createLinearGradient(0, -s * 0.5, 0, s * 0.5); gr.addColorStop(0, '#fbe07a'); gr.addColorStop(1, '#e8b840'); g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, s * 0.9, s * 0.42, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(200,140,30,.4)'; g.lineWidth = 2; g.beginPath(); g.ellipse(0, -s * 0.05, s * 0.8, s * 0.18, 0, 3.4, 6); g.stroke(); shine(g, -s * 0.3, -s * 0.2, s * 0.3, s * 0.07); },
  butterGloss(g, s) { ell(g, s * 0.1, -s * 0.15, s * 0.35, s * 0.08, 0, 'rgba(255,240,170,.55)'); },
  butter(g, s) { g.fillStyle = '#ffe58a'; g.fillRect(-s * 0.6, -s * 0.35, s * 1.2, s * 0.7); g.fillStyle = '#fff3c0'; g.fillRect(-s * 0.6, -s * 0.35, s * 1.2, s * 0.15); },
  chives(g, s) { g.lineCap = 'round'; for (let i = -4; i <= 4; i++) { g.strokeStyle = i % 2 ? '#3f8a3a' : '#57a043'; g.lineWidth = s * 0.07; g.beginPath(); g.moveTo(-s * 1.1, i * s * 0.07); g.lineTo(s * 1.1, i * s * 0.07 + s * 0.04); g.stroke(); } },
  chivesBits(g, s, c, n = 12) { pile(g, s * 0.7, n, 53, () => { g.fillStyle = '#3f8a3a'; g.fillRect(-s * 0.05, -s * 0.012, s * 0.1, s * 0.024); }); },
  // ---- souvlaki
  skewer(g, s, c, n = 1) { for (let k = 0; k < n; k++) { g.save(); g.translate(0, (k - (n - 1) / 2) * s * 0.42); g.fillStyle = '#c8a070'; g.fillRect(-s * 1.1, -s * 0.03, s * 2.2, s * 0.06); for (let i = -3; i <= 3; i++) { g.fillStyle = mix('#e98a7a', '#8a4a22', Math.max(0.3, c)); g.fillRect(i * s * 0.26 - s * 0.11, -s * 0.12, s * 0.22, s * 0.24); g.fillStyle = 'rgba(40,10,0,.35)'; g.fillRect(i * s * 0.26 - s * 0.11, -s * 0.02, s * 0.22, s * 0.04); } g.restore(); } },
  pita(g, s) { circle(g, 0, 0, s, '#e8c88a'); circle(g, 0, 0, s * 0.9, '#f0d9a0'); pile(g, s * 0.8, 12, 59, () => circle(g, 0, 0, s * 0.05, 'rgba(160,100,40,.35)')); },
  feta(g, s, c, n = 1) { pile(g, n > 1 ? s * 0.5 : 0, n, 61, () => { g.fillStyle = '#fbfbf4'; g.fillRect(-s * 0.1, -s * 0.1, s * 0.2, s * 0.2); }); },
  tzatziki(g, s) { pile(g, 0, 1, 67, () => { blob(g, s * 0.3, s * 0.22, '#f1f3ea', 0.12, 67); pile(g, s * 0.2, 10, 68, () => circle(g, 0, 0, s * 0.015, '#4f8a3a')); }); },
  olive(g, s, c, n = 1) { pile(g, s * 0.8, n, 71, () => ell(g, 0, 0, s * 0.07, s * 0.05, 0, '#3b2140')); },
  lemon(g, s) { ell(g, 0, 0, s * 0.8, s * 0.6, 0.2, '#f7d33a'); shine(g, -s * 0.2, -s * 0.2, s * 0.25, s * 0.1); },
  // ---- curry
  chicken(g, s, c) { blob(g, s * 1.05, s * 0.8, mix('#f1b9a8', '#e08a3a', c), 0.1, 73); shine(g, -s * 0.3, -s * 0.25, s * 0.3, s * 0.1); },
  chickenBits(g, s, c, n = 8) { pile(g, s, n, 79, () => blob(g, s * 0.12, s * 0.09, mix('#f1b9a8', '#e08a3a', Math.max(0.5, c)), 0.2, 79)); },
  curry(g, s) { circle(g, 0, 0, s * 0.85, '#d9692a'); circle(g, -s * 0.2, -s * 0.2, s * 0.3, 'rgba(255,170,80,.35)'); },
  creamSwirl(g, s) { g.strokeStyle = 'rgba(255,248,232,.9)'; g.lineWidth = s * 0.05; g.beginPath(); for (let k = 0; k < 40; k++) { const a = k * 0.4, r = (k / 40) * s * 0.45; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); },
  naan(g, s) { g.save(); g.translate(s * 0.6, s * 0.4); g.rotate(-0.5); blob(g, s * 0.45, s * 0.3, '#efd29a', 0.1, 83); pile(g, s * 0.3, 8, 84, () => circle(g, 0, 0, s * 0.04, 'rgba(90,50,10,.5)')); g.restore(); },
  rice(g, s) { g.save(); g.translate(-s * 0.55, -s * 0.45); circle(g, 0, 0, s * 0.35, '#fbfaf3'); pile(g, s * 0.3, 30, 89, () => ell(g, 0, 0, s * 0.03, s * 0.012, 0, 'rgba(200,200,190,.8)')); g.restore(); },
  garlic(g, s) { blob(g, s * 0.5, s * 0.45, '#f6efe2', 0.12, 97); g.strokeStyle = 'rgba(160,140,120,.5)'; g.lineWidth = 1.5; for (const a of [-0.4, 0, 0.4]) { g.beginPath(); g.moveTo(0, -s * 0.45); g.quadraticCurveTo(a * s, 0, 0, s * 0.45); g.stroke(); } },
  chili(g, s) { g.strokeStyle = '#c8201a'; g.lineWidth = s * 0.25; g.lineCap = 'round'; g.beginPath(); g.moveTo(-s * 0.7, 0); g.quadraticCurveTo(0, -s * 0.3, s * 0.7, s * 0.15); g.stroke(); circle(g, -s * 0.78, 0, s * 0.1, '#3f8a3a'); },
  // ---- kbbq
  beef(g, s, c) { blob(g, s * 1.15, s * 0.75, mix('#b8303a', '#5a2a14', c), 0.07, 101); g.strokeStyle = 'rgba(255,235,225,.55)'; g.lineWidth = 1.5; pile(g, s * 0.6, 10, 102, () => { g.beginPath(); g.moveTo(-s * 0.12, 0); g.quadraticCurveTo(0, s * 0.05, s * 0.12, 0); g.stroke(); }); },
  beefStrips(g, s, c, n = 7) { pile(g, s * 0.8, n, 103, () => { g.fillStyle = mix('#b8303a', '#5a2a14', Math.max(0.3, c)); g.beginPath(); g.ellipse(0, 0, s * 0.26, s * 0.07, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(30,10,0,.35)'; g.fillRect(-s * 0.2, -s * 0.01, s * 0.4, s * 0.02); }); },
  scallion(g, s) { g.lineCap = 'round'; for (let i = -1; i <= 1; i++) { g.strokeStyle = '#4f9a35'; g.lineWidth = s * 0.14; g.beginPath(); g.moveTo(-s * 0.2, i * s * 0.18); g.lineTo(s * 1.1, i * s * 0.2); g.stroke(); g.strokeStyle = '#eef3dc'; g.beginPath(); g.moveTo(-s * 1.1, i * s * 0.17); g.lineTo(-s * 0.2, i * s * 0.18); g.stroke(); } },
  scallionBits(g, s, c, n = 12) { pile(g, s * 0.8, n, 107, () => { g.strokeStyle = '#5fae42'; g.lineWidth = s * 0.025; g.beginPath(); g.arc(0, 0, s * 0.035, 0, 7); g.stroke(); }); },
  sesame(g, s) { pile(g, s * 0.7, 24, 109, () => ell(g, 0, 0, s * 0.02, s * 0.01, 0, '#fff3d0')); },
  kimchi(g, s) { g.save(); g.translate(s * 0.6, -s * 0.5); blob(g, s * 0.28, s * 0.22, '#d0402a', 0.25, 113); pile(g, s * 0.18, 6, 114, () => ell(g, 0, 0, s * 0.06, s * 0.03, 0, '#f2a07a')); g.restore(); },
  // ---- churrasco
  picanha(g, s, c) { g.save(); blob(g, s * 1.15, s * 0.8, mix('#b83038', '#6a2a18', c), 0.06, 127); g.beginPath(); g.ellipse(0, -s * 0.55, s * 1.05, s * 0.3, 0, Math.PI, 0); g.fillStyle = mix('#f7ead8', '#d9a050', c); g.fill(); g.restore(); if (c > 0.4) { g.strokeStyle = 'rgba(40,15,0,.6)'; g.lineWidth = 3; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * s * 0.35 - s * 0.2, -s * 0.6); g.lineTo(i * s * 0.35 + s * 0.2, s * 0.5); g.stroke(); } } },
  picanhaCooked(g, s) { FOODS.picanha(g, s, 1); },
  picanhaSlices(g, s, c, n = 5) { for (let i = 0; i < n; i++) { g.save(); g.translate((i - (n - 1) / 2) * s * 0.34, 0); g.rotate(0.15); g.fillStyle = '#5a2a14'; g.fillRect(-s * 0.15, -s * 0.5, s * 0.3, s * 1); g.fillStyle = '#d9605a'; g.fillRect(-s * 0.11, -s * 0.36, s * 0.22, s * 0.78); g.fillStyle = '#f3e3c0'; g.fillRect(-s * 0.15, -s * 0.56, s * 0.3, s * 0.12); g.restore(); } },
  chimichurri(g, s) { g.save(); g.translate(-s * 0.55, s * 0.4); blob(g, s * 0.28, s * 0.2, '#4c7a2a', 0.15, 131); pile(g, s * 0.18, 12, 132, () => circle(g, 0, 0, s * 0.02, '#b8281c')); g.restore(); },
  farofa(g, s) { g.save(); g.translate(s * 0.55, s * 0.45); pile(g, s * 0.22, 40, 137, () => circle(g, 0, 0, s * 0.02, '#e0c88a')); g.restore(); },
  rocksalt(g, s) { pile(g, s * 0.6, 14, 139, () => { g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(-s * 0.02, -s * 0.02, s * 0.04, s * 0.04); }); },
  // ---- sushi
  salmon(g, s) { g.fillStyle = '#ff8a50'; g.beginPath(); g.moveTo(-s * 1.1, -s * 0.5); g.lineTo(s * 1.1, -s * 0.35); g.lineTo(s * 1.0, s * 0.5); g.lineTo(-s * 1.1, s * 0.45); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,240,230,.85)'; g.lineWidth = 2.5; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(i * s * 0.24 - s * 0.1, -s * 0.45); g.quadraticCurveTo(i * s * 0.24 + s * 0.08, 0, i * s * 0.24 - s * 0.05, s * 0.45); g.stroke(); } },
  cucumber(g, s) { g.fillStyle = '#3f7a2a'; g.beginPath(); g.ellipse(0, 0, s * 1.1, s * 0.22, 0, 0, 7); g.fill(); g.fillStyle = '#b8dc8a'; g.beginPath(); g.ellipse(s * 1.05, 0, s * 0.06, s * 0.2, 0, 0, 7); g.fill(); },
  nori(g, s) { g.fillStyle = '#1d2a1a'; g.fillRect(-s * 0.8, -s * 0.6, s * 1.6, s * 1.2); g.fillStyle = 'rgba(80,120,70,.3)'; for (let k = 0; k < 8; k++) g.fillRect(-s * 0.8, -s * 0.6 + k * s * 0.15, s * 1.6, 1); },
  roll(g, s) { g.fillStyle = '#1d2a1a'; g.beginPath(); g.roundRect(-s * 1.2, -s * 0.32, s * 2.4, s * 0.64, s * 0.3); g.fill(); g.fillStyle = 'rgba(80,120,70,.25)'; for (let k = -5; k <= 5; k++) g.fillRect(k * s * 0.2, -s * 0.32, 1, s * 0.64); circle(g, -s * 1.15, 0, s * 0.3, '#fbfaf3'); circle(g, -s * 1.15, 0, s * 0.1, '#ff8a50'); },
  makiRow(g, s) { for (let i = 0; i < 6; i++) { const x = (i - 2.5) * s * 0.3; circle(g, x, 0, s * 0.14, '#1d2a1a'); circle(g, x, 0, s * 0.12, '#fbfaf3'); circle(g, x - s * 0.02, 0, s * 0.05, '#ff8a50'); circle(g, x + s * 0.035, s * 0.02, s * 0.025, '#8fc93a'); } },
  wasabi(g, s) { g.save(); g.translate(s * 0.7, s * 0.4); blob(g, s * 0.12, s * 0.09, '#8fc93a', 0.2, 149); g.restore(); },
  gari(g, s) { g.save(); g.translate(s * 0.7, -s * 0.4); for (let i = 0; i < 4; i++) { g.rotate(0.6); ell(g, s * 0.05, 0, s * 0.13, s * 0.06, 0, '#f7b8c4'); } g.restore(); },
  shoyu(g, s) { g.save(); g.translate(-s * 0.75, s * 0.45); circle(g, 0, 0, s * 0.16, '#f4f2ea'); circle(g, 0, 0, s * 0.12, '#3a1a0a'); g.restore(); },
  // ---- bisque
  lobster(g, s) { g.save(); g.fillStyle = '#d9452b'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(-s * 0.9 + i * s * 0.3, 0, s * 0.2, s * (0.34 - i * 0.02), 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(120,20,10,.5)'; g.lineWidth = 1.5; g.stroke(); } g.beginPath(); g.moveTo(s * 0.75, 0); g.lineTo(s * 1.2, -s * 0.3); g.lineTo(s * 1.2, s * 0.3); g.closePath(); g.fill(); for (const sy of [-1, 1]) { g.strokeStyle = '#b83020'; g.lineWidth = s * 0.08; g.beginPath(); g.moveTo(-s * 0.9, sy * s * 0.2); g.quadraticCurveTo(-s * 1.2, sy * s * 0.5, -s * 1.1, sy * s * 0.8); g.stroke(); ell(g, -s * 1.1, sy * s * 0.85, s * 0.18, s * 0.11, 0.3, '#d9452b'); } g.restore(); },
  lobsterBits(g, s, c, n = 5) { pile(g, s * 0.4, n, 151, () => { blob(g, s * 0.09, s * 0.07, '#fff2e8', 0.2, 151); ell(g, 0, -s * 0.04, s * 0.08, s * 0.03, 0, '#d9452b'); }); },
  shells(g, s, c, n = 8) { pile(g, s, n, 157, () => { g.fillStyle = mix('#a83a2a', '#d9452b', c); g.beginPath(); g.arc(0, 0, s * 0.12, 3.4, 6.1); g.lineTo(0, 0); g.fill(); }); },
  bisquePool(g, s) { circle(g, 0, 0, s * 0.85, '#e8834a'); circle(g, -s * 0.2, -s * 0.25, s * 0.35, 'rgba(255,190,130,.35)'); },
  caviar(g, s) { pile(g, s * 0.08, 14, 163, () => circle(g, 0, 0, s * 0.025, '#1a1a1a')); },
  tarragon(g, s) { g.strokeStyle = '#4b6b2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(-s * 0.7, 0); g.lineTo(s * 0.7, 0); g.stroke(); for (let k = 0; k < 10; k++) ell(g, -s * 0.6 + k * s * 0.13, (k % 2 ? -1 : 1) * s * 0.08, s * 0.1, s * 0.03, (k % 2 ? -1 : 1) * 0.5, '#5a8a35'); },
  shallot(g, s) { ell(g, 0, 0, s * 0.35, s * 0.45, 0.4, '#c98a8a'); shine(g, -s * 0.1, -s * 0.15, s * 0.1, s * 0.05); },
};
function strands(g, r, count, col) {
  seed = 5; g.lineCap = 'round';
  for (let k = 0; k < count; k++) {
    const a = rnd() * 6.28, r0 = rnd() * r * 0.6; g.strokeStyle = k % 3 ? col : '#e2bf5e'; g.lineWidth = 3; g.beginPath();
    for (let s = 0; s < 14; s++) { const t = s / 13, x = Math.cos(a) * r0 + Math.cos(a + 1.6) * (t - 0.5) * r * 0.9 + Math.sin(t * 12 + k) * 4, y = Math.sin(a) * r0 + Math.sin(a + 1.6) * (t - 0.5) * r * 0.9 + Math.cos(t * 12 + k) * 4; if (Math.hypot(x, y) > r * 0.92) continue; s ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  }
}

export const FOOD_KINDS = Object.keys(FOODS);
export function drawFood(g, kind, s, cooked = 0, n) {
  const f = FOODS[kind]; if (!f) return;
  g.save(); f(g, s, cooked, n); g.restore();
}
