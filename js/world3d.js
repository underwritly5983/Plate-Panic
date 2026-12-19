// 3D restaurant: exterior (menu backdrop), kitchen → swinging doors → dining room, cartoon critic + customers.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { restaurantFor } from './restaurants.js';

// Wall paint per scene: [light, dark]
const LOOKS = {
  blossom:  { sky: 0xbfe3ff, ground: 0x9ccf7a, walls: [0xf6d9e0, 0xa8687a], trim: 0xfff7f2, floor: '#c9a27a', foliage: [0xffb7d0, 0xffc9dc, 0xff9fc2], particle: 0xffc4d6, pSpeed: 0.6, sun: 0xfff4e8, sunI: 2.6, night: false },
  autumn:   { sky: 0xffc98a, ground: 0xb98a4a, walls: [0xf0c99a, 0x8a4f2a], trim: 0xfbe9d0, floor: '#8b5a2b', foliage: [0xe8742a, 0xc8401e, 0xf2b234], particle: 0xe8742a, pSpeed: 0.8, sun: 0xffc98a, sunI: 2.4, night: false },
  japanese: { sky: 0x4a3f6b, ground: 0x5f7a4c, walls: [0xefe6d2, 0x5d4a3a], trim: 0x3b2a1e, floor: '#b89a68', foliage: [0x4f7a3a, 0x3e6a30], particle: 0xffe7a8, pSpeed: 0.15, sun: 0xb9a8ff, sunI: 0.8, night: true },
  urban:    { sky: 0x0b1030, ground: 0x23262e, walls: [0xc06a4f, 0x4a2f2a], trim: 0x222222, floor: '#4b4f55', foliage: [], particle: 0x9fc6ff, pSpeed: 14, sun: 0x8090ff, sunI: 0.5, night: true },
  rural:    { sky: 0x8fd3ff, ground: 0x6cbf4a, walls: [0xd6e6c8, 0x5f7a52], trim: 0xfaf3e0, floor: '#a0703f', foliage: [0x4c9a35, 0x5fae42], particle: null, pSpeed: 0, sun: 0xffffff, sunI: 2.8, night: false },
};
const CAM_Y = 1.65;
const P = (x, z) => new THREE.Vector3(x, CAM_Y, z);
const PATH_IN = [P(0, 11), P(0, 8), P(0, 5.4), P(0.5, 1.8), P(1.4, -1.75)];
const PATH_BACK = [P(0, 11), P(0, 8), P(0, 5.4), P(0.6, 1.8), P(1.9, -2.5)];
const CRITIC_TABLE = new THREE.Vector3(2.6, 0, -4.2);
const CRITIC_SEAT = new THREE.Vector3(2.6, 0, -4.95);
const MEET_SPOT = new THREE.Vector3(1.85, 0, -2.95);
const HW = 9; // half the dining room's width
const TABLES = [[-2.8, -4.2], [-3.7, -0.4], [3.9, 0.4], [-3.7, 3.2], [3.9, 3.4], [-6.6, -3.8], [6.4, -2.6], [-6.6, 0.4], [6.4, 1.2], [-6.6, 3.9], [6.4, 4.4], [5.6, -4.9]];

const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2;
let rngSeed = 3; const rnd = () => ((rngSeed = (rngSeed * 16807) % 2147483647) / 2147483647);
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };

// ---------- procedural textures
function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 4; return t;
}
const noise = (g, w, h, a = 0.05, n = 4000) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${a * rnd()})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); } };
const hex = (c) => '#' + new THREE.Color(c).getHexString();
const planks = (base, rep) => canvasTex(512, 512, (g, w, h) => {
  for (let y = 0; y < 8; y++) for (let x = -1; x < 2; x++) {
    const off = (y % 2) * 128, c = new THREE.Color(base).offsetHSL(0, 0, (rnd() - 0.5) * 0.08);
    g.fillStyle = hex(c); g.fillRect(x * 256 + off, y * 64, 256, 64);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x * 256 + off, y * 64, 2, 64);
  }
  g.strokeStyle = 'rgba(0,0,0,.07)';
  for (let y = 0; y < 8; y++) for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(0, y * 64 + 8 + k * 9); g.bezierCurveTo(170, y * 64 + rnd() * 64, 340, y * 64 + rnd() * 64, 512, y * 64 + 8 + k * 9); g.stroke(); }
  g.fillStyle = 'rgba(0,0,0,.35)'; for (let y = 0; y < 8; y++) g.fillRect(0, y * 64, w, 2);
  noise(g, w, h, 0.04);
}, rep);
const paint = (color) => canvasTex(256, 256, (g, w, h) => { g.fillStyle = hex(color); g.fillRect(0, 0, w, h); noise(g, w, h, 0.03, 3000); }, [4, 2]);
const tiles = (rep) => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#cfd3d6'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) {
    const ox = (y % 2) * 32; const gr = g.createLinearGradient(0, y * 32, 0, y * 32 + 30); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#e8ecee');
    g.fillStyle = gr; g.beginPath(); g.roundRect(x * 64 + ox + 2, y * 32 + 2, 60, 28, 4); g.fill();
  }
}, rep);
const checker = (a, b, n, rep) => canvasTex(256, 256, (g, w, h) => { const s = w / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(x * s, y * s, s, s); } noise(g, w, h, 0.04); }, rep);
const bricks = (rep, color = 0x9a4a34) => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#5a4a44'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { g.fillStyle = hex(new THREE.Color(color).offsetHSL(0, 0, (rnd() - 0.5) * 0.12)); g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); }
  noise(g, w, h, 0.08);
}, rep);
// paper screen: wood lattice over warm paper
const shoji = (color) => canvasTex(256, 256, (g, w, h) => { g.fillStyle = hex(color); g.fillRect(0, 0, w, h); noise(g, w, h, 0.03); g.fillStyle = '#4a3324'; for (let i = 0; i <= 4; i++) { g.fillRect(i * 64 - 3, 0, 6, h); g.fillRect(0, i * 64 - 3, w, 6); } }, [6, 2]);
const marble = (rep) => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#ece9e4'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,90,100,.25)'; for (let k = 0; k < 9; k++) { g.lineWidth = 1 + rnd() * 2; g.beginPath(); let y = rnd() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, (y += (rnd() - 0.5) * 30)); g.stroke(); } g.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i <= 2; i++) { g.fillRect(i * 128, 0, 1, h); g.fillRect(0, i * 128, w, 1); } }, rep);
const tatami = (rep) => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c9bd7c'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(80,70,20,.25)'; for (let y = 0; y < h; y += 3) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.fillStyle = '#2d3a2a'; g.fillRect(0, 0, w, 8); g.fillRect(0, 124, w, 8); g.fillRect(124, 0, 8, h); }, rep);
const terra = (base, rep) => canvasTex(256, 256, (g, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = hex(new THREE.Color(base).offsetHSL(0, 0, (rnd() - 0.5) * 0.1)); g.fillRect(x * 64, y * 64, 64, 64); } g.fillStyle = 'rgba(255,255,255,.45)'; for (let i = 0; i <= 4; i++) { g.fillRect(i * 64 - 2, 0, 4, h); g.fillRect(0, i * 64 - 2, w, 4); } noise(g, w, h, 0.06); }, rep);
const FLOORS = {
  checker: () => checker('#1d1d1f', '#f2f2ee', 8, [3, 3]), tile: () => terra(0x2a9d8f, [4, 4]), tatami: () => tatami([3, 3]), marble: () => marble([4, 4]),
  wood: () => planks('#8b5a2b', [3, 3]), terracotta: () => terra(0xc0663a, [4, 4]), stone: () => terra(0xd8d2c4, [3, 3]),
};
const stripes = (a, b) => canvasTex(128, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(i * 16, 0, 16, h); } });

// ---------- toon characters
const gradientMap = (() => { const d = new Uint8Array([90, 170, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap });
const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x1b1420, side: THREE.BackSide });
function part(geo, mat, x = 0, y = 0, z = 0, outline = 0.03) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true;
  if (outline) { const o = new THREE.Mesh(geo, OUTLINE); o.scale.setScalar(1 + outline); m.add(o); }
  return m;
}
const sph = (r) => new THREE.SphereGeometry(r, 32, 24);
const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 8, 20);

const SKINS = [0xf3c9a4, 0xe0a57a, 0xb97a52, 0x8a5a3c, 0xffd9b8];
const HAIRS = [0x2b1d14, 0x6b3e1f, 0xd9a441, 0x1a1a1a, 0xb83a2a, 0x9a9a9a];
const OUTFITS = [0x3d6fb6, 0x6aa84f, 0xd9534f, 0x8e6cc4, 0xf0ad4e, 0x2a9d8f, 0xe76f9a];

function makePerson({ skin, hair, outfit, critic = false, seed = 1, look = {} }) {
  rngSeed = seed * 7919 + 11;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const skinM = toon(skin), outfitM = toon(outfit), pants = toon(critic ? 0x23232f : 0x3a3f4a);
  const legs = [-0.11, 0.11].map((x) => { const p = new THREE.Group(); p.position.set(x, 0.82, 0); p.add(part(cap(0.075, 0.5), pants, 0, -0.38, 0)); p.add(part(new THREE.SphereGeometry(0.09, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon(0x2a1d16), 0, -0.74, 0.04)); body.add(p); return p; });
  const torso = part(cap(0.25, 0.42), outfitM, 0, 1.18, 0); torso.scale.set(look.body === 'round' ? 1.25 : look.body === 'slim' ? 0.85 : 1, look.body === 'tall' ? 1.12 : 1, 0.8 * (look.body === 'round' ? 1.2 : 1)); body.add(torso);
  if (critic) {
    const shirt = part(new THREE.ConeGeometry(0.11, 0.3, 3), toon(0xffffff), 0, 1.33, 0.17, 0); shirt.rotation.x = Math.PI; body.add(shirt);
    const bow = new THREE.Group(); bow.position.set(0, 1.47, 0.2);
    for (const s of [-1, 1]) { const w = part(new THREE.ConeGeometry(0.05, 0.09, 12), toon(0xb3261e), s * 0.045, 0, 0, 0.06); w.rotation.z = s * Math.PI / 2; bow.add(w); }
    body.add(bow);
  }
  const head = new THREE.Group(); head.position.set(0, 1.78, 0); body.add(head);
  head.add(part(sph(0.24), skinM));
  for (const s of [-1, 1]) {
    const eye = part(sph(0.058), toon(0xffffff), s * 0.085, 0.03, 0.2, 0.08); eye.scale.z = 0.6; head.add(eye);
    const pupil = new THREE.Mesh(sph(0.032), new THREE.MeshBasicMaterial({ color: 0x1a1220 })); pupil.position.set(s * 0.085, 0.025, 0.235); head.add(pupil);
    const glint = new THREE.Mesh(sph(0.01), new THREE.MeshBasicMaterial({ color: 0xffffff })); glint.position.set(s * 0.085 + 0.012, 0.04, 0.262); head.add(glint);
    const cheek = new THREE.Mesh(sph(0.04), new THREE.MeshBasicMaterial({ color: 0xff8a8a, transparent: true, opacity: 0.45 })); cheek.position.set(s * 0.14, -0.06, 0.17); cheek.scale.z = 0.3; head.add(cheek);
    const brow = part(cap(0.012, 0.06), toon(hair), s * 0.085, 0.115, 0.215, 0); brow.rotation.z = Math.PI / 2 + s * (critic ? 0.35 : 0.1); head.add(brow);
    const ear = part(sph(0.05), skinM, s * 0.235, 0, 0); ear.scale.z = 0.6; head.add(ear);
  }
  head.add(part(sph(0.045), toon(new THREE.Color(skin).offsetHSL(0, 0.05, -0.06).getHex()), 0, -0.035, 0.24, 0.05));
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 20, Math.PI), new THREE.MeshBasicMaterial({ color: 0x7a1f2b })); mouth.position.set(0, -0.11, 0.205); mouth.rotation.z = Math.PI; head.add(mouth);
  const hairM = toon(hair);
  if (critic) dressCritic(head, hairM, look);
  else {
    const style = Math.floor(rnd() * 3);
    const top = part(new THREE.SphereGeometry(0.255, 32, 16, 0, Math.PI * 2, 0, Math.PI * (style === 1 ? 0.6 : 0.45)), hairM, 0, 0.02, -0.02, 0.02); top.rotation.x = -0.25; head.add(top);
    if (style === 1) head.add(part(sph(0.1), hairM, 0, 0.2, -0.16));
    if (style === 2) for (const s of [-1, 1]) head.add(part(cap(0.06, 0.2), hairM, s * 0.2, -0.08, -0.05));
  }
  const arm = (s) => {
    const p = new THREE.Group(); p.position.set(s * 0.33, 1.42, 0);
    p.add(part(cap(0.07, 0.42), outfitM, 0, -0.27, 0));
    const hand = new THREE.Group(); hand.position.set(0, -0.58, 0);
    hand.add(part(sph(0.075), skinM)); const th = part(cap(0.025, 0.05), skinM, s * -0.06, 0.02, 0.03, 0.05); th.rotation.z = s * 0.6; hand.add(th);
    p.add(hand); p.rotation.z = s * 0.12; body.add(p); return p;
  };
  const armL = arm(-1), armR = arm(1);
  return { root, body, head, armL, armR, legs };
}

// ---------- plated dishes (3D)
const porcelain = () => std(0xfbfbf8, { roughness: 0.25 });
function plate(r = 0.15) {
  const pts = [[0, 0], [r * 0.7, 0], [r * 0.75, 0.008], [r * 0.95, 0.02], [r, 0.026], [r * 0.98, 0.03], [r * 0.7, 0.012], [0, 0.012]].map(([x, y]) => new THREE.Vector2(x, y));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), porcelain()); m.castShadow = m.receiveShadow = true; return m;
}
export function makeDish(id) {
  const g = new THREE.Group();
  if (id === 'steak') {
    g.add(plate(0.17));
    const shape = new THREE.Shape(); shape.ellipse(0, 0, 0.08, 0.055, 0, Math.PI * 2);
    const steak = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 4, curveSegments: 32 }), std(0x5a2a12, { roughness: 0.55 }));
    steak.rotation.x = -Math.PI / 2; steak.position.set(-0.015, 0.02, 0.01); g.add(steak);
    for (let i = -2; i <= 2; i++) { const m = box(0.006, 0.002, 0.09, std(0x1f0d05), -0.015 + i * 0.022, 0.052, 0.01); m.rotation.y = 0.6; g.add(m); }
    const butter = box(0.03, 0.012, 0.025, std(0xffe58a, { roughness: 0.3 }), 0.0, 0.058, -0.005); butter.rotation.y = 0.4; g.add(butter);
    const mash = new THREE.Mesh(sph(0.032), std(0xf3e6c4, { roughness: 0.9 })); mash.scale.y = 0.5; mash.position.set(0.095, 0.025, 0.06); g.add(mash);
    for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(cap(0.003, 0.05), std(0x3f7a2a)); s.position.set(0.075 + i * 0.006, 0.05, -0.06); s.rotation.set(Math.PI / 2, 0, 0.3 * i); g.add(s); }
  } else if (id === 'ramen') {
    const pts = [[0, 0], [0.05, 0], [0.06, 0.01], [0.13, 0.08], [0.135, 0.09], [0.125, 0.09], [0.055, 0.02], [0, 0.02]].map(([x, y]) => new THREE.Vector2(x, y));
    const bowl = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), std(0xb3261e, { roughness: 0.3, side: THREE.DoubleSide })); bowl.castShadow = true; g.add(bowl);
    const inner = new THREE.Mesh(new THREE.CircleGeometry(0.118, 48), std(0xd9a066, { roughness: 0.15 })); inner.rotation.x = -Math.PI / 2; inner.position.y = 0.075; g.add(inner);
    for (let k = 0; k < 14; k++) {
      const pts3 = []; const a = rnd() * 6.28; for (let i = 0; i < 6; i++) pts3.push(new THREE.Vector3(Math.cos(a) * 0.02 * i + (rnd() - 0.5) * 0.02, 0.078, Math.sin(a) * 0.02 * i + (rnd() - 0.5) * 0.02));
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts3), 20, 0.0035, 6), std(0xf3d98a, { roughness: 0.4 })));
    }
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0xfff8ec)); e.scale.y = 0.6; e.position.set(0.035 + s * 0.028, 0.078, -0.03); g.add(e); const y = new THREE.Mesh(new THREE.CircleGeometry(0.013, 20), std(0xff9a1f, { roughness: 0.2 })); y.rotation.x = -Math.PI / 2; y.position.set(0.035 + s * 0.028, 0.094, -0.03); g.add(y); }
    for (let i = 0; i < 2; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.01, 24), std(0xc98a6a)); c.position.set(-0.045, 0.082 + i * 0.006, 0.03 - i * 0.02); c.rotation.x = 0.3; g.add(c); }
    for (let i = 0; i < 10; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.006, 0.0025, 6, 12), std(0x5fae42)); r.rotation.x = Math.PI / 2; r.position.set((rnd() - 0.5) * 0.1, 0.08, (rnd() - 0.5) * 0.1); g.add(r); }
    const nori = box(0.05, 0.07, 0.003, std(0x1d2a1a), -0.08, 0.1, -0.03); nori.rotation.set(-0.3, 0.6, 0); g.add(nori);
    for (const s of [-1, 1]) { const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.003, 0.24), std(0x6b3e1f)); ch.rotation.z = Math.PI / 2; ch.position.set(0.02, 0.1, 0.1 + s * 0.008); g.add(ch); }
  } else {
    g.add(plate(0.16));
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.088, 0.018, 40), [std(0xe8b86a), std(0xb8732e, { roughness: 0.6 }), std(0xc98a3e)]);
      p.position.y = 0.025 + i * 0.019; p.rotation.y = rnd(); p.castShadow = true; g.add(p);
    }
    const syrupM = std(0x8a3c0c, { roughness: 0.05, transparent: true, opacity: 0.9 });
    const syrup = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.006, 40), syrupM); syrup.position.y = 0.084; g.add(syrup);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28 + 0.3; const d = new THREE.Mesh(cap(0.006, 0.03 + rnd() * 0.02), syrupM); d.position.set(Math.cos(a) * 0.084, 0.06, Math.sin(a) * 0.084); g.add(d); }
    g.add(box(0.03, 0.012, 0.03, std(0xffe58a, { roughness: 0.3 }), 0, 0.093, 0));
    for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(sph(0.009), std(i % 2 ? 0x3a3f9a : 0xc0213a, { roughness: 0.3 })); b.position.set(0.1 + rnd() * 0.03, 0.02, (rnd() - 0.5) * 0.08); g.add(b); }
  }
  return g;
}

// ---------- world
export function createWorld(canvas, { scene: sceneId = 'blossom', shade = 'light', customers = 2, menu = false, showcase = false, restaurant = 'bistro', mood = 'default', coat = 0xf7f7f4 } = {}) {
  const look = LOOKS[sceneId] ?? LOOKS.blossom, rest = restaurantFor(restaurant), rl = rest.look;
  rngSeed = 3;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = look.night ? 1.15 : 1;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(look.sky);
  scene.fog = new THREE.Fog(look.sky, 35, 110);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = look.night ? 0.25 : 0.4;
  const camera = new THREE.PerspectiveCamera(68, 1, 0.03, 250);
  scene.add(camera);

  scene.add(new THREE.HemisphereLight(look.sky, 0x9a8a78, look.night ? 0.35 : 0.6));
  const sun = new THREE.DirectionalLight(look.sun, look.sunI); sun.position.set(-6, 12, -22); sun.target.position.set(0, 0, -2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 }); sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);

  const wallColor = rl.walls[shade === 'dark' ? 1 : 0];
  buildInterior(scene, look, rest, wallColor);
  buildStyle(scene, rest, wallColor);
  buildFacade(scene, look, rest);
  // soft key light over the dining room: real contact shadows under tables, chairs and people
  const key = new THREE.SpotLight(rl.light, 55, 22, 1.3, 0.75, 1.3); key.position.set(0.5, 3.35, -0.5); key.target.position.set(0.5, 0, -1.5);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0003; key.shadow.radius = 5; scene.add(key, key.target);
  const back = new THREE.SpotLight(0xfff4e0, 70, 14, 0.9, 0.6, 1.2); back.position.set(0.4, 3.2, 12.2); back.target.position.set(0, 0, 5);
  back.castShadow = true; back.shadow.mapSize.set(1024, 1024); back.shadow.bias = -0.0004; back.shadow.radius = 4; scene.add(back, back.target);
  // the chef's own body: invisible to the camera, but it casts a shadow that walks with you
  const self = makePerson({ skin: SKINS[0], hair: HAIRS[0], outfit: coat ?? 0xffffff, seed: 99 });
  self.root.traverse((o) => { if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); o.castShadow = true; o.receiveShadow = false; } });
  scene.add(self.root);
  const moodFx = applyMood(scene, mood, key, sun);
  buildExterior(scene, look, sceneId);
  const doors = buildDoors(scene);
  const particles = look.particle ? buildParticles(scene, look) : null;
  const walkers = buildWalkers(scene);
  const windmill = scene.getObjectByName('blades');

  const cr = rest.critic;
  const critic = makePerson({ skin: cr.skin, hair: cr.hair, outfit: cr.coat, critic: true, seed: 99, look: cr });
  critic.root.position.copy(CRITIC_SEAT); scene.add(critic.root);
  const sit = (p, on) => { p.body.position.y = on ? -0.36 : 0; p.legs.forEach((l) => (l.rotation.x = on ? -1.45 : 0)); };
  sit(critic, true);

  const guests = [];
  for (let i = 0; i < Math.min(customers, TABLES.length * 2); i++) {
    const [tx, tz] = TABLES[i % TABLES.length], side = (i < TABLES.length ? -1 : 1) * (i % 2 ? -1 : 1);
    const p = makePerson({ skin: SKINS[i % SKINS.length], hair: HAIRS[(i * 2 + 1) % HAIRS.length], outfit: OUTFITS[(i * 3) % OUTFITS.length], seed: i + 1 });
    p.root.position.set(tx, 0, tz + side * 0.72); p.root.rotation.y = side > 0 ? Math.PI : 0; sit(p, true);
    p.phase = i * 1.7; scene.add(p.root); guests.push(p);
  }
  // kitchen crew busy at their stations as you walk out
  const cooks = [[-1.75, 8.3, -Math.PI / 2], [1.75, 8.4, Math.PI / 2], [-1.75, 10.4, -Math.PI / 2], [0.6, 11.55, Math.PI]].map(([x, z, ry], i) => {
    const c = makePerson({ skin: SKINS[(i + 2) % SKINS.length], hair: HAIRS[i], outfit: 0xf7f7f4, seed: 40 + i });
    const toque = new THREE.Group(); toque.add(part(new THREE.CylinderGeometry(0.2, 0.19, 0.2, 24), toon(0xffffff), 0, 0.26, 0, 0.03)); for (let k = 0; k < 5; k++) toque.add(part(sph(0.11), toon(0xffffff), Math.cos(k * 1.26) * 0.1, 0.42, Math.sin(k * 1.26) * 0.1, 0.03)); c.head.add(toque);
    const apron = part(new THREE.CylinderGeometry(0.27, 0.3, 0.55, 20, 1, true, -1, 2), toon(i % 2 ? 0x2b2d42 : 0x9b2226), 0, 0.95, 0.02, 0); c.body.add(apron);
    c.root.position.set(x, 0, z); c.root.rotation.y = ry; c.phase = i * 2.1; scene.add(c.root); return c;
  });

  const arm = buildArm(camera, coat);
  let carried = null;

  let visible = true, skip = false, walking = null, menuMode = menu, lookX = 0, lookY = 0, curX = 0, curY = 0, reactT = -1, reactGrade = 'B';
  const tweens = [];
  const tween = (dur, fn) => new Promise((resolve) => tweens.push({ t: 0, dur, fn, resolve }));
  const clock = new THREE.Clock();
  const resize = () => { const cw = canvas.clientWidth || innerWidth, ch = canvas.clientHeight || innerHeight; renderer.setSize(cw, ch, false); camera.aspect = cw / ch; camera.updateProjectionMatrix(); };
  resize(); addEventListener('resize', resize);
  const onKey = (e) => { if (e.code === 'Space' && walking) { skip = true; e.preventDefault(); } };
  addEventListener('keydown', onKey);
  const MENU_POS = new THREE.Vector3(0, 1.7, -13.2), MENU_AT = new THREE.Vector3(0, 2.3, -6);
  if (showcase) arm.visible = false; else if (menuMode) { camera.position.copy(MENU_POS); camera.lookAt(MENU_AT); arm.visible = false; } else { camera.position.copy(PATH_IN[0]); camera.lookAt(PATH_IN[1]); }

  const lookTarget = new THREE.Vector3();
  function walk(path, duration, endLook) {
    const curve = new THREE.CatmullRomCurve3(path);
    skip = false;
    return new Promise((resolve) => { walking = { curve, t: 0, duration, endLook, resolve }; });
  }

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05), time = clock.elapsedTime;
    if (walking) {
      const w = walking; w.t = skip ? 1 : Math.min(1, w.t + dt / w.duration);
      const u = ease(w.t); camera.position.copy(w.curve.getPointAt(u));
      camera.position.y += Math.abs(Math.sin(u * w.duration * 5.2)) * 0.05 * (1 - u * 0.5);
      const ahead = w.curve.getPointAt(Math.min(1, u + 0.06));
      lookTarget.copy(ahead).lerp(w.endLook, Math.max(0, (u - 0.55) / 0.45)); lookTarget.y = THREE.MathUtils.lerp(CAM_Y, w.endLook.y, u);
      camera.lookAt(lookTarget);
      arm.rotation.x = Math.sin(u * w.duration * 5.2) * 0.06;
      if (w.t >= 1) { walking = null; camera.lookAt(w.endLook); w.resolve(); }
    }
    for (let i = tweens.length - 1; i >= 0; i--) { const tw = tweens[i]; tw.t = Math.min(1, tw.t + dt / tw.dur); tw.fn(tw.t, dt); if (tw.t >= 1) { tweens.splice(i, 1); tw.resolve(); } }
    if (menuMode) {
      curX += (lookX - curX) * 0.06; curY += (lookY - curY) * 0.06;
      // the camera faces +z, so screen-right is -x: turn toward the cursor, not away from it
      camera.position.set(MENU_POS.x - curX * 0.4, MENU_POS.y - curY * 0.2, MENU_POS.z);
      camera.lookAt(MENU_AT.x - curX * 2.2, MENU_AT.y - curY * 1.1, MENU_AT.z);
    }
    // doors swing away from the chef (into the dining room) as he passes z≈6
    const z = camera.position.z, open = menuMode ? 0 : THREE.MathUtils.clamp((9.2 - z) / 1.4, 0, 1) * THREE.MathUtils.clamp((z - 2.6) / 1.6, 0, 1);
    doors[0].rotation.y = ease(open) * 1.45; doors[1].rotation.y = -ease(open) * 1.45;
    for (const p of [critic, ...guests]) p.head.rotation.z = Math.sin(time * 0.9 + (p.phase ?? 0)) * 0.05;
    for (const w of walkers) { w.root.position.x += w.dir * w.speed * dt; if (Math.abs(w.root.position.x) > 32) w.root.position.x = -w.dir * 32; const k = Math.sin(time * 6 * w.speed + w.phase); w.legs[0].rotation.x = k * 0.5; w.legs[1].rotation.x = -k * 0.5; w.armL.rotation.x = -k * 0.4; w.armR.rotation.x = k * 0.4; w.body.position.y = Math.abs(k) * 0.03; }
    for (const c of cooks) { const k = Math.sin(time * (c.phase > 4 ? 9 : 5) + c.phase); c.armR.rotation.x = -1.1 + k * 0.35; c.armL.rotation.x = -0.9 - k * 0.1; c.head.rotation.x = 0.35; c.body.rotation.y = Math.sin(time * 0.7 + c.phase) * 0.15; }
    for (const p of guests) { const k = Math.max(0, Math.sin(time * 1.3 + p.phase)); p.armR.rotation.x = -0.9 - k * 0.7; p.head.rotation.y = Math.sin(time * 0.4 + p.phase) * 0.4; }
    if (reactT >= 0) animateReaction(critic, reactGrade, (reactT += dt));
    if (particles) particles.update(dt, time);
    moodFx?.(dt, time);
    if (showcase) { const a = time * 0.35; camera.position.set(Math.sin(a) * 3.6, 2.5, -0.6 + Math.cos(a) * 3.6); camera.lookAt(0, 1.0, -0.6); }
    if (windmill) windmill.rotation.z += dt * 0.6;
    { // shadow body follows the camera's feet and facing; legs swing while it moves
      const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ'), px = self.root.position.x, pz = self.root.position.z;
      self.root.position.set(camera.position.x, 0, camera.position.z); self.root.rotation.y = e.y + Math.PI;
      const mv = Math.hypot(camera.position.x - px, camera.position.z - pz) / Math.max(dt, 1e-3), k = Math.sin(time * 9) * Math.min(1, mv) * 0.5;
      self.legs[0].rotation.x = k; self.legs[1].rotation.x = -k; self.root.visible = !menuMode && !showcase;
    }
    if (visible) renderer.render(scene, camera);
  });

  // Point an arm (pivot pointing down -Y) at a world target.
  const aim = (pivot, target, amount) => {
    pivot.parent.updateMatrixWorld(true);
    const parentInv = pivot.parent.matrixWorld.clone().invert();
    const localT = target.clone().applyMatrix4(parentInv).sub(pivot.position).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), localT);
    pivot.quaternion.slerpQuaternions(new THREE.Quaternion(), q, amount);
  };
  let meetLocal = null;

  return {
    setLook(nx, ny) { lookX = nx; lookY = ny; },
    async walkIn() {
      menuMode = false; arm.visible = true; arm.position.copy(arm.userData.rest);
      await walk(PATH_IN, 6.5, new THREE.Vector3(MEET_SPOT.x, 1.45, MEET_SPOT.z));
    },
    // The critic stands, steps out to meet you, and the two hands meet and shake: no click needed.
    async handshake() {
      await tween(0.6, (u) => { critic.body.position.y = THREE.MathUtils.lerp(-0.36, 0, ease(u)); critic.legs.forEach((l) => (l.rotation.x = -1.45 * (1 - ease(u)))); });
      const from = critic.root.position.clone(), faceY = Math.atan2(camera.position.x - MEET_SPOT.x, camera.position.z - MEET_SPOT.z);
      // step out sideways past the table's edge first, then walk over: never through the table
      const side = new THREE.Vector3(CRITIC_TABLE.x - 1.05, 0, from.z), legs = (u) => { critic.legs[0].rotation.x = Math.sin(u * 14) * 0.5; critic.legs[1].rotation.x = -critic.legs[0].rotation.x; };
      await tween(0.6, (u) => { critic.root.position.lerpVectors(from, side, ease(u)); critic.root.rotation.y = THREE.MathUtils.lerp(0, -Math.PI / 2, ease(u)); legs(u); });
      await tween(1.0, (u) => { critic.root.position.lerpVectors(side, MEET_SPOT, ease(u)); critic.root.rotation.y = THREE.MathUtils.lerp(-Math.PI / 2 + Math.PI * 2 * (faceY > Math.PI / 2 ? 1 : 0), faceY, ease(Math.min(1, u * 1.5))); legs(u * (1 - u) * 2); });
      critic.legs.forEach((l) => (l.rotation.x = 0));
      // meeting point: exactly where the critic's hand can reach toward the chef, so the hands really touch
      critic.root.updateMatrixWorld(true);
      const shoulder = critic.armL.getWorldPosition(new THREE.Vector3());
      const toCam = camera.position.clone().sub(shoulder); toCam.y = 0; toCam.normalize();
      const reach = toCam.clone().multiplyScalar(0.5).setY(-0.04).normalize();
      const meet = shoulder.clone().addScaledVector(reach, 0.6);
      camera.updateMatrixWorld();
      const restLocal = arm.userData.rest.clone();
      meetLocal = meet.clone().applyMatrix4(camera.matrixWorld.clone().invert()).add(new THREE.Vector3(0.01, 0, 0.07));
      // aim the arm from the chef's shoulder toward the hands' meeting point, palm turned sideways
      const shoulderLocal = new THREE.Vector3(0.3, -0.55, 0.2), reachDir = meetLocal.clone().sub(shoulderLocal).normalize();
      const reachQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), reachDir).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -1.35));
      await tween(0.7, (u) => {
        const e = ease(u);
        arm.position.lerpVectors(restLocal, meetLocal, e); arm.quaternion.slerpQuaternions(new THREE.Quaternion(), reachQ, e);
        aim(critic.armL, meet, e);
      });
      await tween(1.0, (u) => {
        const s = Math.sin(u * Math.PI * 6) * 0.035 * (1 - u * 0.3);
        arm.position.copy(meetLocal).add(new THREE.Vector3(0, s, 0));
        aim(critic.armL, meet.clone().add(new THREE.Vector3(0, s, 0)), 1);
        critic.head.rotation.x = Math.sin(u * Math.PI * 3) * 0.08;
      });
    },
    async releaseHand() {
      const from = arm.position.clone(), armQ = arm.quaternion.clone(), q0 = critic.armL.quaternion.clone(), qRest = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.12));
      await tween(0.5, (u) => { arm.position.lerpVectors(from, arm.userData.rest, ease(u)); arm.quaternion.slerpQuaternions(armQ, new THREE.Quaternion(), ease(u)); critic.armL.quaternion.slerpQuaternions(q0, qRest, ease(u)); });
    },
    seatCritic() { critic.root.position.copy(CRITIC_SEAT); critic.root.rotation.set(0, 0, 0); critic.armL.rotation.set(0, 0, -0.12); critic.head.rotation.set(0, 0, 0); sit(critic, true); },
    async walkBack(dishId) {
      arm.visible = false;
      carried = makeDish(dishId); carried.scale.setScalar(0.85); carried.position.set(0, -0.34, -0.62); camera.add(carried);
      const hands = buildCarryHands(camera);
      await walk(PATH_BACK, 5.5, new THREE.Vector3(CRITIC_SEAT.x, 1.15, CRITIC_SEAT.z));
      const start = new THREE.Vector3(); carried.getWorldPosition(start); scene.attach(carried); camera.remove(hands);
      const to = new THREE.Vector3(CRITIC_TABLE.x, 0.81, CRITIC_TABLE.z - 0.15);
      await tween(0.8, (u) => { carried.position.lerpVectors(start, to, ease(u)); carried.position.y += Math.sin(u * Math.PI) * 0.12; carried.scale.setScalar(THREE.MathUtils.lerp(0.85, 1, u)); });
      await tween(0.6, (u) => { critic.body.rotation.x = Math.sin(u * Math.PI) * 0.25; });
    },
    critic: { react(letter) { reactGrade = letter; reactT = 0; } },
    setVisible(v) { visible = v; canvas.hidden = !v; },
    dispose() {
      renderer.setAnimationLoop(null);
      removeEventListener('resize', resize); removeEventListener('keydown', onKey);
      scene.traverse((o) => { o.geometry?.dispose(); [].concat(o.material ?? []).forEach((m) => { m.map?.dispose(); m.emissiveMap?.dispose(); m.dispose(); }); });
      scene.environment?.dispose(); pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.replaceWith(canvas.cloneNode()); // a lost context can't be reused: the next world gets a fresh canvas
    },
  };
}

function animateReaction(c, letter, t) {
  if (t > 3) return;
  if (letter === 'A+' || letter === 'A') { c.armL.rotation.z = -Math.min(1, t * 3) * 2.5; c.armR.rotation.z = Math.min(1, t * 3) * 2.5; c.body.position.y = -0.36 + Math.abs(Math.sin(t * 7)) * 0.12; }
  else if (letter === 'B') c.head.rotation.x = Math.sin(t * 8) * 0.22;
  else if (letter === 'C') c.head.rotation.y = Math.sin(t * 4) * 0.4;
  else { c.armL.rotation.set(-1.3, 0, 0.6); c.armR.rotation.set(-1.3, 0, -0.6); c.head.rotation.y = Math.sin(t * 9) * 0.45; }
}

// ---------- first-person arm: chef sleeve, cuff, a real hand
function buildArm(camera, coat) {
  const g = new THREE.Group();
  const skin = std(0xe9b994, { roughness: 0.6 }), cloth = std(coat, { roughness: 0.9 });
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.5, 24), cloth); sleeve.rotation.x = Math.PI / 2; sleeve.position.z = 0.3; g.add(sleeve);
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.012, 10, 24), cloth); cuff.position.z = 0.06; g.add(cuff);
  const wrist = new THREE.Mesh(cap(0.035, 0.05), skin); wrist.rotation.x = Math.PI / 2; wrist.position.z = 0.03; g.add(wrist);
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.03, 0.09, 4, 2, 4), skin); palm.position.z = -0.04; g.add(palm);
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(cap(0.0105, 0.055 - Math.abs(i - 1.5) * 0.008), skin);
    f.rotation.x = Math.PI / 2 + 0.25; f.position.set(-0.03 + i * 0.02, -0.005, -0.115); g.add(f);
  }
  const thumb = new THREE.Mesh(cap(0.012, 0.04), skin); thumb.position.set(0.055, 0.005, -0.03); thumb.rotation.set(Math.PI / 2, 0, -0.8); g.add(thumb);
  g.userData.rest = new THREE.Vector3(0.3, -0.36, -0.5);
  g.position.copy(g.userData.rest); camera.add(g); return g;
}
function buildCarryHands(camera) {
  const g = new THREE.Group(), skin = std(0xe9b994, { roughness: 0.6 }), cloth = std(0xf7f7f4, { roughness: 0.9 });
  for (const s of [-1, 1]) {
    // palm under the rim, thumb over it: the hands really hold the plate
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.022, 0.08), skin); palm.position.set(s * 0.15, -0.352, -0.62); g.add(palm);
    const thumb = new THREE.Mesh(cap(0.011, 0.05), skin); thumb.rotation.set(0, 0, Math.PI / 2); thumb.position.set(s * 0.135, -0.322, -0.6); g.add(thumb);
    const wrist = new THREE.Mesh(cap(0.03, 0.1), skin); wrist.rotation.set(Math.PI / 2, 0, -s * 0.5); wrist.position.set(s * 0.2, -0.37, -0.55); g.add(wrist);
    const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.5, 20), cloth); sl.rotation.set(Math.PI / 2, 0, -s * 0.5); sl.position.set(s * 0.33, -0.42, -0.33); g.add(sl);
  }
  camera.add(g); return g;
}

// ---------- interior
const AO_TEX = canvasTex(4, 64, (g) => { const gr = g.createLinearGradient(0, 64, 0, 0); gr.addColorStop(0, 'rgba(0,0,0,.42)'); gr.addColorStop(0.35, 'rgba(0,0,0,.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 64); });
function buildInterior(scene, look, rest, wallColor) {
  const H = 3.4, rl = rest.look, st = rest.style;
  const wallM = new THREE.MeshStandardMaterial({ map: st === 'sushi' ? shoji(wallColor) : st === 'kbbq' || st === 'churrasco' ? bricks([3, 2], wallColor) : paint(wallColor), roughness: 0.9 });
  const wainM = std(new THREE.Color(wallColor).offsetHSL(0, -0.1, -0.22).getHex(), { roughness: 0.6 });
  const trimM = std(rl.trim, { roughness: 0.5 });
  const floorTex = FLOORS[rl.floor]();
  floorTex.repeat.x *= HW / 6; scene.add(box(HW * 2, 0.1, 12, new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.55 }), 0, -0.05, 0));
  scene.add(box(6, 0.1, 6.2, new THREE.MeshStandardMaterial({ map: checker('#e9e9e4', '#bfc3c6', 8, [3, 3]), roughness: 0.4 }), 0, -0.04, 9.1));
  const open = st === 'truck';
  if (!open) { scene.add(box(HW * 2, 0.1, 12, std(st === 'fine' ? 0x23243a : 0xf4efe8), 0, H, 0)); for (let x = -HW + 1.5; x <= HW - 1.5; x += 3) scene.add(box(0.22, 0.25, 12, std(st === 'fine' ? 0xc9a227 : 0x6b4a2f, st === 'fine' ? { metalness: 0.8, roughness: 0.3 } : {}), x, H - 0.12, 0)); }
  scene.add(box(6, 0.1, 6.2, std(0xe3e5e6), 0, H, 9.1));
  // wall with wainscot, chair rail, baseboard and crown (decor faces +z of the group)
  const wall = (w, x, z, rotY, depth = 0.25, solid = false) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
    if (open && !solid) { // low picket fence instead of a wall
      const fm = std(0xf7f3e8); g.add(box(w, 0.08, 0.06, fm, 0, 0.85, 0), box(w, 0.08, 0.06, fm, 0, 0.4, 0));
      for (let i = -w / 2 + 0.1; i < w / 2; i += 0.3) g.add(box(0.09, 1.0, 0.04, fm, i, 0.5, 0.03));
      scene.add(g); return g;
    }
    g.add(box(w, H, depth, wallM, 0, H / 2, 0));
    // ambient occlusion: walls darken into the floor and ceiling instead of meeting them flat
    const ao = (y, h, flip) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: AO_TEX, transparent: true, depthWrite: false })); m.position.set(0, y, depth / 2 + 0.065); if (flip) m.rotation.z = Math.PI; g.add(m); };
    ao(0.45, 0.9, false); ao(H - 0.35, 0.7, true);
    g.add(box(w, 1.0, 0.04, wainM, 0, 0.5, depth / 2 + 0.02), box(w, 0.06, 0.07, trimM, 0, 1.02, depth / 2 + 0.03), box(w, 0.14, 0.05, trimM, 0, 0.07, depth / 2 + 0.03), box(w, 0.12, 0.08, trimM, 0, H - 0.06, depth / 2 + 0.04));
    scene.add(g); return g;
  };
  wall(12, -HW, 0, Math.PI / 2); wall(12, HW, 0, -Math.PI / 2);
  const truckM = open ? std(rl.walls[0], { roughness: 0.35, metalness: 0.3 }) : null;
  if (open) { scene.add(box(5, H, 0.25, truckM, -3.5, H / 2, 6), box(5, H, 0.25, truckM, 3.5, H / 2, 6), box(12.2, 0.3, 0.3, std(rl.accent), 0, H, 6)); for (const sx of [-1, 1]) wall(HW - 6, sx * (6 + (HW - 6) / 2), 6, Math.PI); } else { wall(HW - 1, -(1 + (HW - 1) / 2), 6, Math.PI, 0.25, true); wall(HW - 1, 1 + (HW - 1) / 2, 6, Math.PI, 0.25, true); }
  scene.add(box(2, H - 2.35, 0.25, wallM, 0, 2.35 + (H - 2.35) / 2, 6), box(2.2, 0.12, 0.3, trimM, 0, 2.4, 6));
  // window wall (z=-6): two windows at x=±3, solid wall elsewhere
  const ww = 2.4, y0 = 0.85, y1 = 2.75;
  if (open) wall(HW * 2, 0, -6, 0);
  else for (const [x0, x1] of [[-HW, -4.2], [-1.8, -0.75], [0.75, 1.8], [4.2, HW]]) wall(x1 - x0, (x0 + x1) / 2, -6, 0);
  if (!open) { // the entrance: a real door in the front wall, matching the one outside
    scene.add(box(1.5, H - 2.4, 0.25, wallM, 0, 2.4 + (H - 2.4) / 2, -6), box(1.4, 2.35, 0.06, std(0x4a2a17, { roughness: 0.5 }), 0, 1.18, -5.95), box(0.8, 1.0, 0.02, std(0xbfe3ff, { transparent: true, opacity: 0.4, roughness: 0.05 }), 0, 1.55, -5.91));
    scene.add(box(1.6, 0.1, 0.12, trimM, 0, 2.4, -5.85), box(0.08, 2.4, 0.12, trimM, -0.76, 1.2, -5.85), box(0.08, 2.4, 0.12, trimM, 0.76, 1.2, -5.85), box(0.05, 0.3, 0.06, std(0xd4af37, { metalness: 1, roughness: 0.2 }), 0.5, 1.1, -5.9));
    const mat = box(1.4, 0.02, 0.9, std(rl.accent, { roughness: 1 }), 0, 0.01, -5.4); scene.add(mat);
  }
  const frame = std(rl.trim, { roughness: 0.5 });
  for (const x of open ? [] : [-3, 3]) {
    scene.add(box(ww, y0, 0.25, wallM, x, y0 / 2, -6), box(ww, H - y1, 0.25, wallM, x, y1 + (H - y1) / 2, -6));
    scene.add(box(ww, y0 - 0.1, 0.04, wainM, x, (y0 - 0.1) / 2, -5.86));
    scene.add(box(ww + 0.16, 0.1, 0.4, frame, x, y0, -5.95), box(ww + 0.16, 0.1, 0.3, frame, x, y1, -6), box(0.1, y1 - y0, 0.3, frame, x - ww / 2, (y0 + y1) / 2, -6), box(0.1, y1 - y0, 0.3, frame, x + ww / 2, (y0 + y1) / 2, -6));
    scene.add(box(0.05, y1 - y0, 0.08, frame, x, (y0 + y1) / 2, -6), box(ww, 0.05, 0.08, frame, x, y0 + (y1 - y0) * 0.62, -6));
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(ww, y1 - y0), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.05 }));
    glass.position.set(x, (y0 + y1) / 2, -6); scene.add(glass);
    const cur = std(new THREE.Color(rl.accent).offsetHSL(0, -0.1, -0.05).getHex(), { roughness: 0.95, side: THREE.DoubleSide });
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, y1 - y0 + 0.5, 14, 1, true, 0, Math.PI), cur); c.position.set(x + s * (ww / 2 + 0.05), (y0 + y1) / 2 + 0.15, -5.75); c.rotation.y = Math.PI; c.castShadow = true; scene.add(c); }
    scene.add(box(ww + 0.8, 0.04, 0.04, std(0xb08d57, { metalness: 0.7, roughness: 0.3 }), x, y1 + 0.35, -5.75));
  }
  const art = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1), new THREE.MeshStandardMaterial({ map: canvasTex(256, 192, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, hex(look.sky)); gr.addColorStop(1, hex(look.ground)); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(w * 0.7, h * 0.3, 22, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(0, h); g.lineTo(w * 0.35, h * 0.45); g.lineTo(w * 0.6, h); g.fill(); }) }));
  art.position.set(-6.6, 2.0, -5.84); if (!open) scene.add(art, box(1.52, 1.12, 0.04, std(0xb08d57, { metalness: 0.6, roughness: 0.35 }), -6.6, 2.0, -5.87));
  for (const [x, z] of open ? [] : [[-HW + 0.15, -2], [-HW + 0.15, 2.5], [HW - 0.15, -2], [HW - 0.15, 2.5]]) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0xfff2d0, { emissive: 0xffd9a0, emissiveIntensity: 1.6 }));
    s.position.set(x, 2.3, z); s.rotation.x = Math.PI; scene.add(s);
    const l = new THREE.PointLight(0xffc98a, 3, 6, 2); l.position.set(x - Math.sign(x) * 0.3, 2.2, z); scene.add(l);
  }
  const clothM = st === 'trattoria' || st === 'diner' ? new THREE.MeshStandardMaterial({ map: checker(hex(rl.accent), '#ffffff', 8, [2, 2]), roughness: 0.9 }) : std(st === 'fine' ? 0xfbfaf5 : st === 'sushi' || st === 'kbbq' || st === 'churrasco' ? 0x6b4a2f : st === 'taverna' ? 0xffffff : 0xf4efe6, { roughness: 0.9 });
  const woodM = std(st === 'taverna' ? 0x1d5fbf : st === 'diner' ? 0xd62828 : st === 'fine' ? 0x1a1a1a : 0x5a3a22, { roughness: st === 'diner' ? 0.35 : 0.6 });
  const table = (x, z, critic) => {
    const t = new THREE.Group(); t.position.set(x, 0, z);
    t.add(box(1.3, 0.05, 1.0, clothM, 0, 0.78, 0), box(1.34, 0.22, 0.02, clothM, 0, 0.67, 0.51), box(1.34, 0.22, 0.02, clothM, 0, 0.67, -0.51));
    t.add(box(0.08, 0.76, 0.08, woodM, 0, 0.38, 0), box(0.5, 0.04, 0.5, woodM, 0, 0.02, 0));
    for (const s of [-1, 1]) {
      const c = new THREE.Group(); c.position.set(0, 0, s * 0.78); c.rotation.y = s > 0 ? Math.PI : 0;
      c.add(box(0.46, 0.05, 0.46, woodM, 0, 0.46, 0), box(0.46, 0.55, 0.05, woodM, 0, 0.74, -0.22));
      for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) c.add(box(0.04, 0.46, 0.04, woodM, lx, 0.23, lz));
      t.add(c);
    }
    const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.1, 16), std(0xfff8e6)); cl.position.set(0, 0.86, 0); t.add(cl);
    const flame = new THREE.Mesh(sph(0.015), new THREE.MeshBasicMaterial({ color: 0xffc04d })); flame.scale.y = 1.8; flame.position.set(0, 0.93, 0); t.add(flame);
    const glass = new THREE.Mesh(new THREE.LatheGeometry([[0.03, 0], [0.004, 0.005], [0.004, 0.09], [0.035, 0.11], [0.04, 0.17]].map(([a, b]) => new THREE.Vector2(a, b)), 24), std(0xffffff, { transparent: true, opacity: 0.35, roughness: 0.05 }));
    glass.position.set(0.4, 0.8, critic ? 0.25 : -0.2); t.add(glass);
    if (!critic) for (const s of [-1, 1]) { const p = plate(0.12); p.position.set(0, 0.805, s * 0.3); t.add(p); }
    const lamp = new THREE.PointLight(0xffd29a, critic ? 4 : 2.5, 4, 2); lamp.position.set(0, 2.4, 0); t.add(lamp);
    const shadeM = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.22, 24, 1, true), std(0x2a2a2a, { side: THREE.DoubleSide, metalness: 0.5, roughness: 0.4 })); shadeM.position.set(0, 2.55, 0); t.add(shadeM);
    const bulb = new THREE.Mesh(sph(0.06), new THREE.MeshBasicMaterial({ color: 0xfff0c8 })); bulb.position.set(0, 2.47, 0); t.add(bulb);
    if (!open) t.add(box(0.01, H - 2.66, 0.01, std(0x111111), 0, 2.66 + (H - 2.66) / 2, 0)); else { shadeM.visible = false; bulb.position.y = 2.2; }
    scene.add(t);
  };
  table(CRITIC_TABLE.x, CRITIC_TABLE.z, true);
  for (const [x, z] of TABLES) table(x, z, false);
  for (const [x, z] of [[-HW + 0.6, -5.4], [HW - 0.6, -5.4], [HW - 0.6, 5.4], [-HW + 0.6, 5.4]]) {
    pottedPlant(scene, x, z, 1.3);
  }
  // ---- kitchen
  const steel = std(0xc9ced4, { metalness: 0.85, roughness: 0.3 });
  const tileM = new THREE.MeshStandardMaterial({ map: tiles([6, 3]), roughness: 0.3 });
  scene.add(box(0.2, H, 6.2, tileM, -3, H / 2, 9.1), box(0.2, H, 6.2, tileM, 3, H / 2, 9.1), box(6, H, 0.2, tileM, 0, H / 2, 12.2));
  scene.add(box(2, H, 0.05, tileM, -2, H / 2, 6.15), box(2, H, 0.05, tileM, 2, H / 2, 6.15));
  for (const s of [-1, 1]) {
    scene.add(box(0.9, 0.9, 4.6, steel, s * 2.45, 0.45, 9.3), box(0.95, 0.05, 4.7, steel, s * 2.43, 0.92, 9.3));
    for (let z = 7.4; z < 11.5; z += 0.95) scene.add(box(0.02, 0.6, 0.85, std(0xaab0b6, { metalness: 0.9, roughness: 0.25 }), s * 2.0, 0.45, z));
  }
  scene.add(box(0.9, 0.04, 1.4, std(0x111111, { roughness: 0.2, metalness: 0.4 }), 2.45, 0.96, 8.4));
  for (const dz of [-0.35, 0.35]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 8, 24), std(0xff5a1f, { emissive: 0xff4a10, emissiveIntensity: 2 })); r.rotation.x = Math.PI / 2; r.position.set(2.45, 0.99, 8.4 + dz); scene.add(r); }
  scene.add(box(1.1, 0.5, 1.6, steel, 2.45, 2.6, 8.4));
  const potM = std(0x8f969c, { metalness: 0.9, roughness: 0.25 });
  for (const [x, z] of [[2.45, 8.05], [-2.45, 9.8], [-2.45, 8.2]]) { const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.24, 24), potM); pot.position.set(x, 1.08, z); pot.castShadow = true; scene.add(pot); }
  scene.add(box(2.4, 0.04, 0.04, steel, 0, 2.55, 11.9));
  for (let i = 0; i < 4; i++) { const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.04, 24), std(0x2a2a2a, { metalness: 0.6, roughness: 0.4 })); pan.rotation.x = Math.PI / 2; pan.position.set(-0.9 + i * 0.6, 2.25, 11.95); scene.add(pan); }
  scene.add(box(3, 0.05, 0.35, steel, 0, 1.7, 12.0));
  for (let i = 0; i < 8; i++) { const j = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 16), std([0xe8742a, 0x5fae42, 0xd9534f, 0xf0ad4e][i % 4], { transparent: true, opacity: 0.85, roughness: 0.2 })); j.position.set(-1.3 + i * 0.37, 1.83, 12.0); scene.add(j); }
  // ticket rail above the left counter, out of the walkway
  scene.add(box(0.05, 0.05, 1.8, steel, -2.15, 1.75, 9.3)); for (let i = 0; i < 6; i++) { const t = box(0.005, 0.24, 0.16, std(0xfffbe6), -2.13, 1.61, 8.55 + i * 0.3); t.rotation.x = (rnd() - 0.5) * 0.2; scene.add(t); }
  for (const [x, z] of [[-2.45, 11.2], [2.45, 10.6]]) for (let i = 0; i < 7; i++) { const p = plate(0.13); p.position.set(x, 0.95 + i * 0.03, z); scene.add(p); }
  for (const [x, z] of [[-2.45, 8.3], [-2.45, 10.4]]) { scene.add(box(0.45, 0.03, 0.7, std(0xc89a62, { roughness: 0.6 }), x, 0.96, z)); for (let i = 0; i < 6; i++) { const v = new THREE.Mesh(sph(0.04 + rnd() * 0.02), std([0xd62828, 0x6ab04c, 0xf4a261, 0xffffff][i % 4], { roughness: 0.5 })); v.position.set(x + (rnd() - 0.5) * 0.3, 1.0, z + (rnd() - 0.5) * 0.5); scene.add(v); } }
  for (let i = 0; i < 3; i++) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 16), steel); h.position.set(-1.2 + i * 0.25, 2.62, 11.9); scene.add(h); const ladle = box(0.02, 0.35, 0.02, steel, -1.2 + i * 0.25, 2.4, 11.9); scene.add(ladle); }
  for (const z of [8, 10.5]) { const l = new THREE.PointLight(0xf2f6ff, 2.5, 8, 2); l.position.set(0, 3.1, z); scene.add(l); scene.add(box(1.2, 0.05, 0.3, std(0xffffff, { emissive: 0xffffff, emissiveIntensity: 1 }), 0, 3.33, z)); }
}

// ---------- outside of the building (the menu backdrop)
function buildFacade(scene, look, rest) {
  const rl = rest.look;
  const stone = new THREE.MeshStandardMaterial({ map: rest.style === 'kbbq' || rest.style === 'churrasco' ? bricks([4, 2], rl.walls[1]) : paint(new THREE.Color(rl.walls[0]).lerp(new THREE.Color(0xf1e9dc), 0.45).getHex()), roughness: 0.9 });
  const zf = -6.2, H = 4.6;
  for (const [x0, x1] of [[-HW - 0.3, -4.2], [-1.8, 1.8], [4.2, HW + 0.3]]) scene.add(box(x1 - x0, H, 0.12, stone, (x0 + x1) / 2, H / 2, zf));
  for (const x of [-3, 3]) scene.add(box(2.4, 0.85, 0.12, stone, x, 0.425, zf), box(2.4, H - 2.75, 0.12, stone, x, 2.75 + (H - 2.75) / 2, zf));
  scene.add(box(0.12, H, 12.4, stone, -HW - 0.25, H / 2, 0), box(0.12, H, 12.4, stone, HW + 0.25, H / 2, 0), box(HW * 2 + 0.8, 0.25, 12.8, std(0x3a3a3a), 0, H, 0));
  scene.add(box(HW * 2 + 0.9, 0.2, 0.4, std(rl.trim), 0, H - 0.3, zf - 0.2));
  const awn = new THREE.MeshStandardMaterial({ map: stripes(hex(rl.accent), '#f7f1e3'), side: THREE.DoubleSide, roughness: 0.9 });
  for (const x of [-3, 3]) { const a = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.0), awn); a.position.set(x, 3.05, zf - 0.42); a.rotation.x = -1.0; scene.add(a); }
  scene.add(box(1.2, 2.3, 0.08, std(0x4a2a17, { roughness: 0.5 }), 0, 1.15, zf - 0.07), box(0.7, 1.1, 0.02, std(0xffe2a8, { emissive: 0xffc870, emissiveIntensity: 0.8 }), 0, 1.5, zf - 0.12));
  scene.add(box(0.06, 0.06, 0.1, std(0xd4af37, { metalness: 1, roughness: 0.2 }), 0.45, 1.1, zf - 0.15));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.8), new THREE.MeshStandardMaterial({
    map: canvasTex(1024, 228, (g, w, h) => { g.fillStyle = hex(new THREE.Color(rl.walls[1]).offsetHSL(0, 0, -0.12)); g.fillRect(0, 0, w, h); g.strokeStyle = hex(rl.trim === rl.walls[1] ? 0xd4af37 : rl.accent); g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28); g.font = `${rest.style === 'fine' || rest.style === 'bistro' ? 'italic 700 96px Georgia, serif' : '800 92px Fredoka, Nunito, sans-serif'}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff4dc'; g.fillText(rest.name, w / 2, h / 2 + 6); }),
    emissive: 0xffffff, emissiveIntensity: 0.15, roughness: 0.4 }));
  sign.position.set(0, 3.25, zf - 0.08); sign.rotation.y = Math.PI; scene.add(sign);
  for (const x of [-1.9, 1.9]) { const l = new THREE.SpotLight(0xffe2b0, 9, 6, 0.6, 0.5); l.position.set(x, 4.2, zf - 0.8); l.target.position.set(x * 0.6, 3.2, zf); scene.add(l, l.target); }
  scene.add(box(16, 0.08, 3, std(0x9a9a96, { roughness: 0.95 }), 0, 0, zf - 1.6));
  const NF = makeNature(scene); for (const x of [-6.5, 6.5]) { scene.add(box(1.2, 0.45, 0.45, std(0x5a3a22), x, 0.27, zf - 0.6)); NF.flowers(x, zf - 0.6, 22, look.foliage.length ? look.foliage : [0xff7aa8, 0xffe066, 0xffffff], 0.5); } NF.flush();
  for (const x of [-7.5, 7.5]) { scene.add(box(0.12, 3.4, 0.12, std(0x222222, { metalness: 0.6 }), x, 1.7, zf - 2.6)); const b = new THREE.Mesh(sph(0.16), new THREE.MeshBasicMaterial({ color: 0xffe2a8 })); b.position.set(x, 3.45, zf - 2.6); scene.add(b); const pl = new THREE.PointLight(0xffd29a, 6, 9, 2); pl.position.copy(b.position); scene.add(pl); }
}

// ---------- nature: branching trees with thousands of blossoms/leaves (instanced), leaf-shaped plants, grass
const leafGeo = (() => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(0.5, 0.45, 0, 1); sh.quadraticCurveTo(-0.5, 0.45, 0, 0); return new THREE.ShapeGeometry(sh, 6); })();
function makeNature(scene) {
  const bark = std(0x4a3123, { roughness: 0.95 }), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const sets = new Map(); // geometry key → { geo, mat, items: [{m, c}] }
  const add = (key, geo, mat, matrix, color) => { if (!sets.has(key)) sets.set(key, { geo, mat, items: [] }); sets.get(key).items.push({ m: matrix.clone(), c: new THREE.Color(color) }); };
  const branch = (p, dir, len, r, depth, opt) => {
    const end = p.clone().addScaledVector(dir, len);
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r, len, 7), opt.bark ?? bark); cyl.position.copy(p).lerp(end, 0.5); cyl.quaternion.setFromUnitVectors(up, dir); cyl.castShadow = true; scene.add(cyl);
    if (depth === 0) { // a cluster of blossoms/leaves at every twig tip
      for (let i = 0; i < opt.per; i++) {
        v.set(rnd() - 0.5, rnd() * 0.8 - 0.25, rnd() - 0.5).normalize().multiplyScalar(opt.spread * Math.cbrt(rnd())).add(end);
        e.set(rnd() * 6.3, rnd() * 6.3, rnd() * 6.3); const k = opt.size * (0.6 + rnd() * 0.7);
        m.compose(v, q.setFromEuler(e), sc.set(k, k, k));
        add(opt.key, opt.geo, opt.mat, m, opt.colors[Math.floor(rnd() * opt.colors.length)]);
      }
      return;
    }
    const kids = depth > 1 ? 3 : 2 + Math.floor(rnd() * 2);
    for (let i = 0; i < kids; i++) {
      const nd = dir.clone().add(new THREE.Vector3((rnd() - 0.5) * opt.splay, rnd() * 0.5 + 0.1, (rnd() - 0.5) * opt.splay)).normalize();
      branch(end, nd, len * (0.68 + rnd() * 0.12), r * 0.62, depth - 1, opt);
    }
  };
  const blossomGeo = new THREE.IcosahedronGeometry(0.11, 1), petalMat = new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide });
  const api = {
    // kind: 'blossom' | 'maple' | 'round'
    tree(x, z, s = 1, kind = 'round', colors = [0x4c9a35, 0x5fae42, 0x3f8a3a]) {
      const opt = kind === 'blossom' ? { key: 'blossom', geo: blossomGeo, mat: petalMat, per: 55, spread: 0.75 * s, size: 1.0 * s, splay: 1.5, colors }
        : { key: 'leaf', geo: leafGeo, mat: petalMat, per: 70, spread: 0.85 * s, size: 0.32 * s, splay: 1.1, colors };
      branch(new THREE.Vector3(x, 0, z), new THREE.Vector3((rnd() - 0.5) * 0.15, 1, (rnd() - 0.5) * 0.15).normalize(), 1.9 * s, 0.2 * s, 3, opt);
    },
    pine(x, z, s = 1) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.18 * s, 1.4 * s, 8), bark); t.position.set(x, 0.7 * s, z); scene.add(t);
      for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry((1.5 - i * 0.24) * s, 1.3 * s, 10), std(new THREE.Color(0x2f6b3a).offsetHSL(0, 0, (rnd() - 0.5) * 0.06).getHex(), { roughness: 0.9, flatShading: true })); c.position.set(x, (1.4 + i * 0.75) * s, z); c.rotation.y = rnd() * 3; c.castShadow = true; scene.add(c); }
    },
    grass(n, area, colors) {
      const g = new THREE.ConeGeometry(0.025, 0.28, 3); g.translate(0, 0.14, 0);
      for (let i = 0; i < n; i++) { const [x, z] = area(); e.set((rnd() - 0.5) * 0.5, rnd() * 6, (rnd() - 0.5) * 0.5); const k = 0.6 + rnd() * 0.9; m.compose(v.set(x, 0, z), q.setFromEuler(e), sc.set(k, k * (0.8 + rnd()), k)); add('grass', g, std(0xffffff, { roughness: 1 }), m, colors[i % colors.length]); }
    },
    flowers(x, z, n, colors, spread = 0.4) {
      const stemG = new THREE.CylinderGeometry(0.008, 0.008, 0.3, 4); stemG.translate(0, 0.15, 0);
      const headG = new THREE.IcosahedronGeometry(0.05, 0); headG.translate(0, 0.31, 0);
      for (let i = 0; i < n; i++) { e.set((rnd() - 0.5) * 0.4, 0, (rnd() - 0.5) * 0.4); m.compose(v.set(x + (rnd() - 0.5) * spread * 2, 0, z + (rnd() - 0.5) * spread), q.setFromEuler(e), sc.set(1, 0.7 + rnd() * 0.6, 1)); add('stem', stemG, std(0xffffff), m, 0x3f8a3a); add('head', headG, std(0xffffff, { roughness: 0.5 }), m, colors[i % colors.length]); }
    },
    // ground scatter: fallen petals / leaves
    scatter(n, area, colors, size = 0.09) { for (let i = 0; i < n; i++) { const [x, z] = area(); e.set(-Math.PI / 2 + (rnd() - 0.5) * 0.3, 0, rnd() * 6.3); m.compose(v.set(x, 0.01, z), q.setFromEuler(e), sc.set(size, size, size)); add('leaf', leafGeo, petalMat, m, colors[i % colors.length]); } },
    flush() {
      for (const { geo, mat, items } of sets.values()) {
        const im = new THREE.InstancedMesh(geo, mat, items.length); im.castShadow = true; im.receiveShadow = true;
        items.forEach((it, i) => { im.setMatrixAt(i, it.m); im.setColorAt(i, it.c); });
        scene.add(im);
      }
      sets.clear();
    },
  };
  return api;
}
// a leafy potted plant: real leaf shapes fanning out of the soil
function pottedPlant(scene, x, z, h = 1) {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.45, 20), std(0xb5651d)); pot.position.set(x, 0.22, z); pot.castShadow = true; scene.add(pot);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), std(0x3b2a1e)); soil.rotation.x = -Math.PI / 2; soil.position.set(x, 0.44, z); scene.add(soil);
  const mat = std(0x3f8a3a, { side: THREE.DoubleSide, roughness: 0.7 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rnd() * 0.3, lean = 0.25 + rnd() * 0.6, L = (0.45 + rnd() * 0.35) * h;
    const leaf = new THREE.Mesh(leafGeo, i % 3 ? mat : std(0x5fae42, { side: THREE.DoubleSide, roughness: 0.7 }));
    leaf.scale.set(L * 0.55, L, 1); leaf.position.set(x, 0.44, z); leaf.rotation.set(0, a, 0); leaf.rotateX(-lean); leaf.castShadow = true; scene.add(leaf);
  }
}

function buildExterior(scene, look, sceneId) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 160), std(look.ground, { roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.06, -70); ground.receiveShadow = true; scene.add(ground);
  const clear = (x, z) => Math.abs(x) < HW + 3 && z > -18; // keep the menu view and windows clear
  const N = makeNature(scene);
  const spot = (xr, z0, zr) => () => { let x, z; do { x = (rnd() - 0.5) * xr; z = z0 - rnd() * zr; } while (clear(x, z)); return [x, z]; };
  const tree = (x, z, s, kind, colors) => { if (!clear(x, z)) N.tree(x, z, s, kind, colors); };
  // a path of street, curb and lawn in front of the restaurant
  scene.add(box(200, 0.02, 4, std(0x2b2d31, { roughness: 0.6 }), 0, -0.05, -11.2));
  for (let x = -60; x < 60; x += 4) scene.add(box(2, 0.01, 0.15, std(0xf2f2ee), x, -0.03, -11.2));
  if (sceneId === 'blossom') {
    const pinks = [0xffc4d9, 0xffb3cf, 0xffd6e5, 0xff9ec2, 0xfff0f5, 0xf7a1c4];
    for (const [x, z] of [[-14, -15], [14, -14], [-20, -22], [20, -21], [-9, -24], [9, -26], [-27, -16], [27, -17], [0, -30], [-16, -32], [16, -33]]) tree(x, z, 1.15 + rnd() * 0.4, 'blossom', pinks);
    for (let i = 0; i < 16; i++) tree((rnd() - 0.5) * 90, -36 - rnd() * 20, 1.3, 'blossom', pinks);
    N.scatter(1400, spot(70, -12, 28), pinks, 0.08);
    N.grass(2600, spot(70, -12, 30), [0x7cc26a, 0x8fd17a, 0x6bb35a]);
    for (let i = 0; i < 10; i++) { const [x, z] = spot(50, -13, 18)(); N.flowers(x, z, 14, [0xffffff, 0xffe066, 0xff8fb3]); }
    const pond = new THREE.Mesh(new THREE.CircleGeometry(3.5, 40), std(0x6fb6d9, { roughness: 0.05, metalness: 0.3 })); pond.rotation.x = -Math.PI / 2; pond.position.set(-18, -0.03, -19); scene.add(pond);
    const bridge = new THREE.Mesh(new THREE.TorusGeometry(2, 0.18, 8, 24, Math.PI), std(0xc8321f, { roughness: 0.5 })); bridge.position.set(-18, -0.4, -19); scene.add(bridge);
  }
  if (sceneId === 'autumn') {
    const fall = [0xe8742a, 0xc8401e, 0xf2b234, 0xd9531e, 0xffc65c, 0xa63a1a];
    for (let i = 0; i < 30; i++) tree((rnd() - 0.5) * 80, -13 - rnd() * 40, 1.1 + rnd() * 0.5, 'round', fall);
    N.scatter(2200, spot(80, -12, 40), fall, 0.14);
    N.grass(1500, spot(70, -12, 30), [0xb98a4a, 0x9a7a3a, 0xc9a25a]);
    for (let i = 0; i < 10; i++) { const [x, z] = spot(40, -13, 10)(); const p = new THREE.Mesh(new THREE.SphereGeometry(0.3 + rnd() * 0.2, 16, 12), std(0xe8742a, { roughness: 0.6 })); p.scale.y = 0.75; p.position.set(x, 0.2, z); scene.add(p, box(0.05, 0.15, 0.05, std(0x3f6a2a), x, 0.48, z)); }
    for (let i = 0; i < 6; i++) { const [x, z] = spot(50, -13, 16)(); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.1, 16), std(0xd9b75a, { roughness: 1 })); h.rotation.z = Math.PI / 2; h.position.set(x, 0.6, z); scene.add(h); }
  }
  if (sceneId === 'japanese') {
    const red = std(0xc8321f, { roughness: 0.5 });
    const torii = new THREE.Group();
    torii.add(box(0.4, 5, 0.4, red, -2.2, 2.5, 0), box(0.4, 5, 0.4, red, 2.2, 2.5, 0), box(6.4, 0.4, 0.5, red, 0, 5.1, 0), box(5.4, 0.3, 0.35, red, 0, 4.2, 0), box(6.8, 0.15, 0.6, std(0x222222), 0, 5.4, 0));
    torii.position.set(13, 0, -22); scene.add(torii);
    const stoneM = std(0x9a9a92);
    for (const x of [-13, 13]) for (const z of [-14, -19]) {
      const l = new THREE.Group();
      l.add(box(0.3, 1, 0.3, stoneM, 0, 0.5, 0), box(0.7, 0.45, 0.7, std(0xfff0b0, { emissive: 0xffd36b, emissiveIntensity: 1.5 }), 0, 1.2, 0), box(0.95, 0.18, 0.95, stoneM, 0, 1.5, 0));
      l.position.set(x, 0, z); scene.add(l);
      const pl = new THREE.PointLight(0xffd36b, 4, 6, 2); pl.position.set(x, 1.3, z); scene.add(pl);
    }
    const pond = new THREE.Mesh(new THREE.CircleGeometry(3, 40), std(0x2f6f9a, { roughness: 0.05, metalness: 0.2 })); pond.rotation.x = -Math.PI / 2; pond.position.set(-15, -0.03, -16); scene.add(pond);
    for (let i = 0; i < 6; i++) { const k = new THREE.Mesh(cap(0.06, 0.25), std(i % 2 ? 0xff7a2f : 0xffffff)); k.rotation.set(Math.PI / 2, 0, rnd() * 6); k.position.set(-15 + (rnd() - 0.5) * 3, 0.02, -16 + (rnd() - 0.5) * 3); scene.add(k); }
    for (let i = 0; i < 40; i++) { const bb = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 6 + rnd() * 3, 8), std(0x6f9a3a)); bb.position.set(13 + rnd() * 8, 3.5, -12 - rnd() * 6); scene.add(bb); }
    for (let i = 0; i < 12; i++) tree((rnd() - 0.5) * 70, -20 - rnd() * 18, 1.1, 'round', [0xc0392b, 0xe74c3c, 0xd35400, 0xa93226]); // red maples
    for (let i = 0; i < 10; i++) { const x = (rnd() - 0.5) * 90, z = -30 - rnd() * 15; if (!clear(x, z)) N.pine(x, z, 1.3); }
    N.grass(1200, spot(60, -12, 20), [0x5f7a4c, 0x6f8a5c]);
    // pagoda
    const pg = new THREE.Group(); for (let i = 0; i < 4; i++) { pg.add(box(4 - i * 0.7, 1.4, 4 - i * 0.7, std(0x7a2a1e), 0, 0.7 + i * 1.8, 0)); const roof = new THREE.Mesh(new THREE.ConeGeometry((3.6 - i * 0.6), 0.6, 4), std(0x2b2b2b)); roof.rotation.y = Math.PI / 4; roof.position.y = 1.7 + i * 1.8; pg.add(roof); } pg.position.set(-22, 0, -32); scene.add(pg);
  }
  if (sceneId === 'urban') {
    const winTex = canvasTex(32, 32, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 32, 32); for (const [x, y] of [[4, 4], [18, 4], [4, 18], [18, 18]]) { g.fillStyle = rnd() < 0.6 ? '#ffd88a' : '#1a1a2a'; g.fillRect(x, y, 10, 10); } });
    for (let i = 0; i < 46; i++) {
      const w = 4 + rnd() * 6, h = 8 + rnd() * 34, d = 4 + rnd() * 6, x = (rnd() - 0.5) * 130, z = -26 - rnd() * 45;
      const t = winTex.clone(); t.needsUpdate = true; t.repeat.set(Math.round(w / 2), Math.round(h / 3));
      scene.add(box(w, h, d, new THREE.MeshStandardMaterial({ color: 0x1a1d2b, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.9 }), x, h / 2, z));
    }
    for (let x = -24; x <= 24; x += 8) { if (Math.abs(x) < HW + 2) continue; scene.add(box(0.15, 4, 0.15, std(0x333333), x, 2, -13.6)); const bulb = new THREE.PointLight(0xffc070, 6, 10); bulb.position.set(x, 4, -13.6); scene.add(bulb); }
    for (let i = 0; i < 6; i++) N.tree(-30 + i * 12 + (i > 2 ? 4 : -4), -14.5, 0.8, 'round', [0x3f7a3a, 0x4c8a45]);
  }
  if (sceneId === 'rural') {
    const barn = new THREE.Group(), redM = std(0xb5302a);
    barn.add(box(8, 5, 6, redM, 0, 2.5, 0));
    const roofM = std(0x6b2a20), l = box(5, 0.25, 6.4, roofM, -2, 6.1, 0), r = box(5, 0.25, 6.4, roofM, 2, 6.1, 0);
    l.rotation.z = 0.55; r.rotation.z = -0.55;
    const gable = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 6, 3), redM); gable.rotation.x = Math.PI / 2; gable.rotation.y = Math.PI / 2; gable.scale.set(1.55, 1, 0.75); gable.position.set(0, 5.6, 0);
    barn.add(l, r, gable, box(2.2, 3, 0.1, std(0xffffff), 0, 1.5, 3.05));
    barn.position.set(-18, 0, -30); scene.add(barn);
    const mill = new THREE.Group(); const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.2, 10, 16), std(0xe8e2d0)); tower.position.y = 5; mill.add(tower);
    const blades = new THREE.Group(); blades.name = 'blades';
    for (let i = 0; i < 4; i++) { const a2 = new THREE.Group(); a2.add(box(0.5, 4.5, 0.08, std(0xffffff), 0, 2.25, 0)); a2.rotation.z = (i * Math.PI) / 2; blades.add(a2); }
    blades.position.set(0, 9.5, 0.8); mill.add(blades); mill.position.set(18, 0, -34); scene.add(mill);
    const post = std(0xdcc7a0);
    for (let x = -40; x <= 40; x += 2.5) if (Math.abs(x) > HW + 2) scene.add(box(0.15, 1.1, 0.15, post, x, 0.55, -14), box(2.5, 0.08, 0.06, post, x + 1.25, 0.9, -14), box(2.5, 0.08, 0.06, post, x + 1.25, 0.5, -14));
    for (let i = 0; i < 14; i++) { const hill = new THREE.Mesh(new THREE.SphereGeometry(10 + rnd() * 10, 32, 16), std(i % 2 ? 0x5fae42 : 0x79c25a, { roughness: 1 })); hill.scale.y = 0.3; hill.position.set((rnd() - 0.5) * 150, 0, -58 - rnd() * 20); scene.add(hill); }
    for (let row = 0; row < 10; row++) scene.add(box(30, 0.25, 0.5, std(row % 2 ? 0x6b8f3a : 0x8a6a3a, { roughness: 1 }), 22, 0.1, -20 - row * 1.2));
    for (let i = 0; i < 8; i++) { const x = (rnd() - 0.5) * 100, z = -24 - rnd() * 22; if (!clear(x, z)) N.pine(x, z, 1.1); }
    for (let i = 0; i < 10; i++) tree((rnd() - 0.5) * 70, -18 - rnd() * 20, 1, 'round');
    for (let i = 0; i < 8; i++) { const [x, z] = spot(50, -15, 14)(); const h = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.1, 16), std(0xe0c068, { roughness: 1 })); h.rotation.z = Math.PI / 2; h.position.set(x, 0.6, z); scene.add(h); }
    N.grass(3000, spot(80, -12, 30), [0x5fae42, 0x6cbf4a, 0x4c9a35]);
    for (let i = 0; i < 12; i++) { const [x, z] = spot(60, -13, 20)(); N.flowers(x, z, 12, [0xffe066, 0xffffff, 0x9b5de5]); }
  }
  N.flush();
}

// people strolling past outside, both directions
function buildWalkers(scene) {
  return Array.from({ length: 8 }, (_, i) => {
    const p = makePerson({ skin: SKINS[i % SKINS.length], hair: HAIRS[(i * 3) % HAIRS.length], outfit: OUTFITS[(i * 2 + 1) % OUTFITS.length], seed: 70 + i });
    p.dir = i % 2 ? 1 : -1; p.speed = 1 + rnd() * 0.6; p.root.position.set(-30 + rnd() * 60, 0, i % 2 ? -8.4 : -9.2); p.root.rotation.y = p.dir * Math.PI / 2; p.phase = rnd() * 6;
    scene.add(p.root); return p;
  });
}

// ---------- swinging kitchen doors: brushed steel, porthole windows, kick plates
function buildDoors(scene) {
  const steel = std(0xc3c9cf, { metalness: 0.85, roughness: 0.32 }), kick = std(0x9aa1a8, { metalness: 0.9, roughness: 0.2 });
  return [-1, 1].map((hx) => {
    const pivot = new THREE.Group(); pivot.position.set(hx, 0, 6);
    const c = -hx * 0.49;
    pivot.add(box(0.96, 2.3, 0.05, steel, c, 1.17, 0), box(0.96, 0.3, 0.06, kick, c, 0.2, 0));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 10, 28), kick); ring.position.set(c, 1.6, 0.03); pivot.add(ring);
    const ring2 = ring.clone(); ring2.position.z = -0.03; pivot.add(ring2);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.15, 28), std(0xbfe3ff, { transparent: true, opacity: 0.35, roughness: 0.05, side: THREE.DoubleSide })); glass.position.set(c, 1.6, 0); pivot.add(glass);
    pivot.add(box(0.04, 0.3, 0.07, kick, c - hx * 0.38, 1.15, 0));
    scene.add(pivot); return pivot;
  });
}

function buildParticles(scene, look) {
  const n = 500, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = (rnd() - 0.5) * 60; pos[i * 3 + 1] = rnd() * 14; pos[i * 3 + 2] = -7 - rnd() * 35; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rain = look.pSpeed > 5;
  const dot = canvasTex(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(0.6, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
  scene.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: look.particle, map: dot, size: rain ? 0.05 : 0.14, transparent: true, depthWrite: false, opacity: rain ? 0.5 : 0.95 })));
  return { update(dt, time) {
    for (let i = 0; i < n; i++) {
      pos[i * 3 + 1] -= look.pSpeed * dt * (0.7 + (i % 5) * 0.1);
      if (!rain) pos[i * 3] += Math.sin(time + i) * dt * 0.6;
      if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] = 14;
    }
    geo.attributes.position.needsUpdate = true;
  } };
}

// ---------- critic outfits: hats, hair, glasses, mustache (from restaurants.js)
function dressCritic(head, hairM, look) {
  const dark = toon(0x1c1c22), gold = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 1, roughness: 0.2 });
  if (look.mustache) for (const s of [-1, 1]) { const m = part(new THREE.TorusGeometry(0.045, 0.016, 8, 16, Math.PI * 1.2), hairM, s * 0.05, -0.075, 0.225, 0.08); m.rotation.z = s > 0 ? -0.3 : Math.PI + 0.3; head.add(m); }
  if (look.hairdo === 'bun') { head.add(part(new THREE.SphereGeometry(0.255, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), hairM, 0, 0.02, -0.02, 0.02)); head.add(part(sph(0.1), hairM, 0, 0.24, -0.12)); }
  if (look.hairdo === 'long') { head.add(part(new THREE.SphereGeometry(0.265, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM, 0, 0.02, -0.03, 0.02)); head.add(part(cap(0.2, 0.3), hairM, 0, -0.2, -0.12)); }
  if (look.hairdo === 'bob') { const b = part(new THREE.SphereGeometry(0.28, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), hairM, 0, 0.0, -0.03, 0.02); head.add(b); }
  if (!look.hairdo && !look.hat) head.add(part(new THREE.SphereGeometry(0.255, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), hairM, 0, 0.02, -0.02, 0.02));
  const hat = look.hat;
  if (hat === 'beret') { const b = part(new THREE.CylinderGeometry(0.25, 0.23, 0.07, 32), dark, 0.03, 0.2, -0.02); b.rotation.z = -0.25; head.add(b, part(sph(0.025), dark, 0, 0.25, 0, 0)); }
  if (hat === 'tophat') { head.add(part(new THREE.CylinderGeometry(0.33, 0.33, 0.02, 32), dark, 0, 0.19, 0), part(new THREE.CylinderGeometry(0.19, 0.2, 0.32, 32), dark, 0, 0.36, 0)); head.add(part(new THREE.CylinderGeometry(0.205, 0.205, 0.05, 32), toon(0x8b1e2b), 0, 0.23, 0, 0)); }
  if (hat === 'cap') { head.add(part(new THREE.SphereGeometry(0.255, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), toon(0x2a6f97), 0, 0.04, 0, 0.02)); const v = part(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 24, 1, false, -Math.PI / 2, Math.PI), toon(0x2a6f97), 0, 0.12, 0.12); head.add(v); }
  if (hat === 'sombrero') { head.add(part(new THREE.CylinderGeometry(0.55, 0.6, 0.03, 40), toon(0xd9a441), 0, 0.17, 0), part(new THREE.ConeGeometry(0.2, 0.3, 32), toon(0xd9a441), 0, 0.34, 0), part(new THREE.TorusGeometry(0.19, 0.025, 8, 32), toon(0xc0392b), 0, 0.22, 0, 0)); head.children.at(-1).rotation.x = Math.PI / 2; }
  if (look.glasses) for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.009, 8, 24), dark); r.position.set(s * 0.085, 0.03, 0.245); head.add(r); }
  if (look.glasses) head.add(box(0.05, 0.008, 0.008, dark, 0, 0.04, 0.25));
  if (look.monocle) {
    const mono = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.01, 10, 28), gold); mono.position.set(0.085, 0.03, 0.245); head.add(mono);
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.003, 4, 20, 1.6), gold); chain.position.set(0.12, -0.08, 0.22); chain.rotation.z = -1.2; head.add(chain);
  }
}

// ---------- what makes each restaurant itself
function buildStyle(realScene, rest, wallColor) {
  // props built against the old 6 m side walls slide out to the real ones
  const scene = { add: (...os) => { for (const o of os) { if (Math.abs(o.position.x) > 4.6 && o.position.z < 5.5) o.position.x += Math.sign(o.position.x) * (HW - 6); realScene.add(o); } return scene; } };
  const st = rest.style, rl = rest.look, glow = (c, i = 1.4) => std(c, { emissive: c, emissiveIntensity: i });
  const sign = (text, color, x, y, z, rotY, w = 1.8) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.25), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, map: canvasTex(512, 128, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 128); g.font = '700 84px Fredoka, Nunito, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = color; g.shadowBlur = 24; g.fillStyle = '#fff'; g.fillText(text, 256, 68); g.fillText(text, 256, 68); }) }));
    m.position.set(x, y, z); m.rotation.y = rotY; scene.add(m);
    const l = new THREE.PointLight(color, 3, 4, 2); l.position.set(x + Math.sin(rotY) * 0.4, y, z + Math.cos(rotY) * 0.4); scene.add(l);
  };
  const lantern = (x, y, z, c, s = 1) => { const l = new THREE.Mesh(sph(0.22 * s), glow(c, 1.1)); l.scale.y = 1.25; l.position.set(x, y, z); scene.add(l, box(0.012, 3.4 - y, 0.012, std(0x222222), x, (3.4 + y) / 2, z)); };
  const stringLights = (a, b, n, colors) => { for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * 0.35; const m = new THREE.Mesh(sph(0.045), glow(colors[i % colors.length], 2)); m.position.copy(p); realScene.add(m); } };
  if (st === 'diner') {
    sign('BURGERS', '#ff3b3b', -5.84, 2.4, 0, Math.PI / 2); sign('SHAKES', '#3bc9ff', 5.84, 2.4, 1, -Math.PI / 2, 1.5);
    const jb = new THREE.Group(); jb.add(box(0.8, 1.4, 0.5, std(0x8b2a1a, { roughness: 0.3 }), 0, 0.7, 0), box(0.6, 0.5, 0.02, glow(0xffb347, 1.2), 0, 1.1, 0.26)); const arch = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 10, 24, Math.PI), glow(0x5ce1ff, 1.6)); arch.position.set(0, 1.4, 0.1); jb.add(arch); jb.position.set(-5.4, 0, -1.6); jb.rotation.y = Math.PI / 2; scene.add(jb);
    for (let z = -3.5; z <= 3.5; z += 1.75) { const s = new THREE.Group(); s.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 24), std(0xd62828, { roughness: 0.3 })), box(0.04, 0.7, 0.04, std(0xcfd4da, { metalness: 0.9, roughness: 0.2 }), 0, -0.35, 0)); s.position.set(5.2, 0.72, z); scene.add(s); }
    scene.add(box(0.6, 1.0, 9, std(0xcfd4da, { metalness: 0.8, roughness: 0.25 }), 5.75, 0.5, 0), box(0.7, 0.06, 9.1, std(0xd62828, { roughness: 0.3 }), 5.7, 1.03, 0));
  }
  if (st === 'truck') {
    const papel = ['#e71d36', '#ff9f1c', '#2ec4b6', '#ffbf00', '#9b5de5'].map((c) => new THREE.Color(c).getHex());
    for (const z of [-4.5, -1.5, 1.5, 4.5]) stringLights(new THREE.Vector3(-HW + 0.2, 3.1, z), new THREE.Vector3(HW - 0.2, 3.1, z), 28, [0xfff1c1, 0xffd38a]);
    for (const z of [-3, 0, 3]) for (let i = 0; i < 24; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.5), std(papel[i % 5], { side: THREE.DoubleSide, roughness: 0.9 })); f.position.set(-HW + 0.4 + i * ((HW * 2 - 0.8) / 23), 2.75 - Math.sin((i / 23) * Math.PI) * 0.3, z); realScene.add(f); }
    for (const [x, z] of [[2.6, -4.2], [-2.8, -4.2], [-3.7, -0.4], [3.9, 0.4]]) { scene.add(box(0.05, 2.4, 0.05, std(0xdddddd), x, 1.2, z)); const u = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.45, 8, 1, true), std(papel[Math.abs(Math.round(x * z)) % 5], { side: THREE.DoubleSide })); u.position.set(x, 2.55, z); scene.add(u); }
    for (const x of [-4.5, 4.5]) { const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 24), std(0x1b1b1b)); wh.rotation.z = Math.PI / 2; wh.rotation.y = Math.PI / 2; wh.position.set(x, 0.45, 5.75); scene.add(wh); }
    scene.add(box(2.6, 0.9, 0.05, glow(0xffe8b0, 0.6), -3.5, 2.0, 5.86), box(2.8, 0.12, 0.6, std(0xcfd4da, { metalness: 0.8 }), -3.5, 1.5, 5.6));
    sign('TACOS', '#ff9f1c', 3.5, 2.6, 5.86, Math.PI, 2.2);
  }
  if (st === 'sushi') {
    const noren = std(0x1d3557, { side: THREE.DoubleSide, roughness: 1 });
    for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.6), noren); p.position.set(-0.72 + i * 0.48, 2.05, 5.8); scene.add(p); }
    for (const [x, z] of [[-4, -3], [4, 2], [-4, 2], [0, 0.5], [4, -2]]) lantern(x, 2.6, z, x > 0 ? 0xe63946 : 0xfff1d6);
    scene.add(box(0.7, 1.0, 9, std(0x8b5a2b, { roughness: 0.5 }), -5.6, 0.5, 0.5), box(0.8, 0.06, 9.1, std(0xd9b38c, { roughness: 0.4 }), -5.55, 1.03, 0.5));
    for (let i = 0; i < 12; i++) { const p = plate(0.1); p.position.set(-5.45, 1.06, -3.4 + i * 0.68); scene.add(p); for (let k = 0; k < 2; k++) { const r = new THREE.Mesh(cap(0.025, 0.05), std(0xfaf7f0)); r.rotation.z = Math.PI / 2; r.position.set(-5.45 + (k - 0.5) * 0.06, 1.1, -3.4 + i * 0.68); scene.add(r, box(0.08, 0.012, 0.045, std([0xff7f50, 0xe63946, 0xf4a261][i % 3]), -5.45 + (k - 0.5) * 0.06, 1.13, -3.4 + i * 0.68)); } }
    for (let i = 0; i < 18; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 3.2, 8), std(0x6f9a3a)); b.position.set(5.6 + (i % 3) * 0.12, 1.6, -5.6 + Math.floor(i / 3) * 0.1); scene.add(b); }
    const branch = new THREE.Group(); for (let i = 0; i < 26; i++) { const f = new THREE.Mesh(sph(0.06), std(0xffb7d0)); f.position.set((rnd() - 0.5) * 1.6, rnd() * 0.5, (rnd() - 0.5) * 0.3); branch.add(f); } branch.position.set(0, 3.0, -5.6); scene.add(branch);
  }
  if (st === 'fine') {
    for (const [x, z] of [[2.6, -4.2], [-2.8, -1.6], [2.4, 1.8]]) {
      const ch = new THREE.Group(); ch.position.set(x, 2.75, z);
      ch.add(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.02, 8, 40), std(0xd4af37, { metalness: 1, roughness: 0.2 }))); ch.children[0].rotation.x = Math.PI / 2;
      for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, d = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), std(0xffffff, { metalness: 0.2, roughness: 0, emissive: 0xfff2d0, emissiveIntensity: 0.6 })); d.position.set(Math.cos(a) * 0.4, -0.08 - (i % 3) * 0.06, Math.sin(a) * 0.4); ch.add(d); }
      const l = new THREE.PointLight(0xfff0cc, 5, 6, 2); l.position.y = -0.2; ch.add(l); scene.add(ch, box(0.01, 0.6, 0.01, std(0xd4af37), x, 3.1, z));
    }
    const gold = std(0xd4af37, { metalness: 1, roughness: 0.25 });
    for (const x of [-4.5, 4.5]) for (const z of [-5.6]) scene.add(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 3.4, 20), std(0xf2efe8, { roughness: 0.3 })).translateX(x).translateY(1.7).translateZ(z));
    for (const z of [-2.5, 2.5]) { const f = box(1.2, 0.9, 0.04, gold, -5.84, 1.9, z); f.rotation.y = Math.PI / 2; scene.add(f); const p = box(1.05, 0.75, 0.02, std(0x3b2f4a), -5.8, 1.9, z); p.rotation.y = Math.PI / 2; scene.add(p); }
  }
  if (st === 'bistro') {
    const cb = box(1.1, 1.4, 0.04, std(0x1f2622, { roughness: 1 }), 5.84, 1.9, -2); cb.rotation.y = -Math.PI / 2; scene.add(cb);
    const rack = new THREE.Group(); for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 10), std([0x3b0d14, 0x1d3b1d, 0x5a1a1a][(r + c) % 3], { roughness: 0.15 })); b.rotation.z = Math.PI / 2; b.position.set(0, r * 0.12, c * 0.12); rack.add(b); }
    rack.position.set(5.75, 1.3, 1.6); scene.add(rack, box(0.35, 0.6, 0.8, std(0x5a3a22), 5.8, 1.45, 1.9));
  }
  if (st === 'trattoria') {
    for (let i = 0; i < 10; i++) { const b = new THREE.Group(); b.add(new THREE.Mesh(sph(0.09), std(0x2d6a2d, { roughness: 0.2 })), new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.12, 12), std(0xd9b77a, { roughness: 1 })).translateY(-0.05)); b.position.set(-4.5 + i, 2.85 - (i % 2) * 0.15, -1.5 + (i % 3) * 1.4); scene.add(b, box(0.01, 0.5, 0.01, std(0x6b4a2f), b.position.x, 3.15, b.position.z)); }
    for (let x = -4.5; x <= 4.5; x += 3) for (let i = 0; i < 18; i++) { const lf = new THREE.Mesh(sph(0.08), std(0x4c9a35)); lf.scale.set(1, 0.4, 1.4); lf.position.set(x + (rnd() - 0.5) * 0.3, 3.2 - rnd() * 0.15, -5.5 + i * 0.65); scene.add(lf); }
  }
  if (st === 'curry') {
    const fab = [0xe63946, 0xf4a261, 0x2a9d8f, 0x9b5de5, 0xffbe0b];
    for (let i = 0; i < 5; i++) { const d = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 1.6, 24, 1, true, -0.25, 0.5), std(fab[i], { side: THREE.DoubleSide, roughness: 1 })); d.rotation.set(0, Math.PI / 2, Math.PI / 2); d.position.set(0, 9.0, -4.8 + i * 2.4); d.scale.set(1, 1, 1); scene.add(d); }
    for (const [x, z] of [[-3.5, -3], [3.5, 2], [-3.5, 2], [0, -0.5]]) { const l = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), std(0xc9a227, { metalness: 0.9, roughness: 0.3, emissive: 0xff9a3c, emissiveIntensity: 0.5 })); l.scale.y = 1.4; l.position.set(x, 2.55, z); scene.add(l, box(0.012, 0.6, 0.012, std(0x222222), x, 3.1, z)); const pl = new THREE.PointLight(0xffa24a, 3, 5, 2); pl.position.set(x, 2.4, z); scene.add(pl); }
  }
  if (st === 'kbbq') {
    for (const [x, z] of [[2.6, -4.2], ...TABLES]) {
      const g = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 28), std(0x1a1a1a, { metalness: 0.7, roughness: 0.4 })); g.position.set(x, 0.83, z); scene.add(g);
      const e = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24), glow(0xff5a1f, 2)); e.rotation.x = -Math.PI / 2; e.position.set(x, 0.855, z); scene.add(e);
      scene.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 2.2, 16, 1, true), std(0xb8bec4, { metalness: 0.9, roughness: 0.25, side: THREE.DoubleSide })).translateX(x).translateY(2.3).translateZ(z));
    }
    for (const [x, z] of [[-5.5, -3], [5.5, 2]]) lantern(x, 2.6, z, 0xe07a5f, 0.8);
  }
  if (st === 'taverna') {
    const blue = std(0x1d5fbf, { roughness: 0.5 });
    for (const z of [-3, 2]) for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 10, 30, Math.PI), std(0xffffff)); a.position.set(s * 5.84, 1.8, z); a.rotation.y = Math.PI / 2; scene.add(a, box(0.04, 1.8, 1.7, blue, s * 5.85, 0.9, z)); }
    for (const [x, z] of [[-5.4, -0.5], [5.4, -0.5]]) { const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.6, 20), std(0xc0663a)); pot.position.set(x, 0.3, z); scene.add(pot); for (let i = 0; i < 30; i++) { const lf = new THREE.Mesh(sph(0.07), std(i % 4 ? 0x6b8f3a : 0x2b2b2b)); lf.scale.set(1, 0.5, 2); lf.position.set(x + (rnd() - 0.5) * 0.8, 1.2 + rnd() * 0.8, z + (rnd() - 0.5) * 0.8); scene.add(lf); } scene.add(box(0.08, 0.9, 0.08, std(0x6b4a2f), x, 0.95, z)); }
  }
  if (st === 'churrasco') {
    const pit = new THREE.Group(); pit.add(box(2.4, 0.6, 0.7, bricksMat(0x7a3b22), 0, 0.3, 0), box(2.2, 0.06, 0.5, glow(0xff5a1f, 2.2), 0, 0.62, 0));
    for (let i = 0; i < 5; i++) { const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0), std(0xcfd4da, { metalness: 1 })); sk.rotation.x = Math.PI / 2; sk.position.set(-0.9 + i * 0.45, 0.95, 0); pit.add(sk); for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(sph(0.07), std(0x7a3311, { roughness: 0.5 })); m.scale.set(1, 0.8, 1.2); m.position.set(-0.9 + i * 0.45, 0.95, -0.3 + k * 0.2); pit.add(m); } }
    pit.position.set(-5.3, 0, 1.5); pit.rotation.y = Math.PI / 2; scene.add(pit);
    const f = new THREE.PointLight(0xff6a1f, 5, 5, 2); f.position.set(-5, 1.2, 1.5); scene.add(f);
    for (const [x, z] of [[-4, -3], [4, 2]]) lantern(x, 2.7, z, 0xffd166, 0.8);
  }
}
const bricksMat = (c) => new THREE.MeshStandardMaterial({ map: bricks([1, 1], c), roughness: 0.9 });

// ---------- atmosphere skins (from the shop): returns a per-frame update, or null
function applyMood(scene, mood, key, sun) {
  if (mood === 'candle') { key.color.set(0xffa860); key.intensity = 20; scene.environmentIntensity *= 0.4; return null; }
  if (mood === 'sunset') { sun.color.set(0xff8a3c); sun.intensity *= 1.3; key.color.set(0xffc078); scene.background = new THREE.Color(0xff9a62); return null; }
  if (mood === 'neon') {
    key.intensity = 14; const a = new THREE.PointLight(0xff2bd6, 10, 10, 1.5), b = new THREE.PointLight(0x2bf3ff, 10, 10, 1.5); a.position.set(-4, 2.6, -2); b.position.set(4, 2.6, 2); scene.add(a, b);
    return (dt, t) => { a.intensity = 8 + Math.sin(t * 3) * 3; b.intensity = 8 + Math.cos(t * 2.3) * 3; };
  }
  if (mood === 'disco') {
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.05, flatShading: true })); ball.position.set(0, 2.9, -0.5); scene.add(ball);
    const spots = [0xff3366, 0x33ccff, 0xffee33].map((c, i) => { const s = new THREE.SpotLight(c, 30, 12, 0.35, 0.4); s.position.copy(ball.position); scene.add(s, s.target); s.userData.i = i; return s; });
    key.intensity = 16;
    return (dt, t) => { ball.rotation.y += dt; for (const s of spots) { const a = t * 0.9 + s.userData.i * 2.1; s.target.position.set(Math.cos(a) * 4, 0, -0.5 + Math.sin(a) * 4); } };
  }
  if (mood === 'snow' || mood === 'petals') { const p = buildParticles(scene, { particle: mood === 'snow' ? 0xffffff : 0xffb7d0, pSpeed: mood === 'snow' ? 1 : 0.6 }); return p.update; }
  return null;
}
