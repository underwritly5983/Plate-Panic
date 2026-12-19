// 3D restaurant: exterior (menu backdrop), kitchen → swinging doors → dining room, cartoon critic + customers.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { restaurantFor } from './restaurants.js';
import { DISHES } from './dishes.js';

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
let LOW = false; // low graphics: set per createWorld, read by the builders below
const few = (n) => (LOW ? Math.ceil(n * 0.15) : n);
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
// stainless diamond plate: the food truck's walls and floor
const diamond = (rep) => canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#b9bec3'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.06, 1500); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.save(); g.translate(x * 16 + (y % 2) * 8, y * 16 + 8); g.rotate((x + y) % 2 ? 0.8 : -0.8); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(-5, -1.5, 10, 3); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(-5, 1.5, 10, 1.2); g.restore(); } }, rep);
const FLOORS = {
  checker: () => checker('#1d1d1f', '#f2f2ee', 8, [3, 3]), tile: () => terra(0x2a9d8f, [4, 4]), tatami: () => tatami([3, 3]), marble: () => marble([4, 4]),
  wood: () => planks('#8b5a2b', [3, 3]), terracotta: () => terra(0xc0663a, [4, 4]), stone: () => terra(0xd8d2c4, [3, 3]),
};
const stripes = (a, b) => canvasTex(128, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(i * 16, 0, 16, h); } });

// ---------- toon characters
const gradientMap = (() => { const d = new Uint8Array([90, 170, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
// people use a flatter, motion-graphics look: two close tones and no outlines (props keep the toon + ink style)
const softMap = (() => { const d = new Uint8Array([205, 255]); const t = new THREE.DataTexture(d, 2, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
let flatPeople = false;
const toon = (color) => new THREE.MeshToonMaterial({ color, gradientMap: flatPeople ? softMap : gradientMap });
const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x1b1420, side: THREE.BackSide });
function part(geo, mat, x = 0, y = 0, z = 0, outline = 0.03) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true;
  if (outline && !flatPeople) { const o = new THREE.Mesh(geo, OUTLINE); o.scale.setScalar(1 + outline); m.add(o); }
  return m;
}
const sph = (r) => new THREE.SphereGeometry(r, flatPeople ? 48 : 32, flatPeople ? 32 : 24);
const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 8, 20);

const SKINS = [0xf3c9a4, 0xe0a57a, 0xb97a52, 0x8a5a3c, 0xffd9b8];
const HAIRS = [0x2b1d14, 0x6b3e1f, 0xd9a441, 0x1a1a1a, 0xb83a2a, 0x9a9a9a];
const OUTFITS = [0x3d6fb6, 0x6aa84f, 0xd9534f, 0x8e6cc4, 0xf0ad4e, 0x2a9d8f, 0xe76f9a];

function makePerson(opts) {
  flatPeople = true;
  try { return buildPerson(opts); } finally { flatPeople = false; }
}
function buildPerson({ skin, hair, outfit, critic = false, seed = 1, look = {} }) {
  rngSeed = seed * 7919 + 11;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  // skin is one flat colour: a clean round head with no shading bands across the face
  const skinM = new THREE.MeshBasicMaterial({ color: skin }), outfitM = toon(outfit), pants = toon(critic ? 0x23232f : 0x3a3f4a);
  const legs = [-0.11, 0.11].map((x) => { const p = new THREE.Group(); p.position.set(x, 0.82, 0); p.add(part(cap(0.075, 0.5), pants, 0, -0.38, 0)); p.add(part(new THREE.SphereGeometry(0.09, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon(0x2a1d16), 0, -0.74, 0.04)); body.add(p); return p; });
  const torso = part(cap(0.25, 0.42), outfitM, 0, 1.18, 0); torso.scale.set(look.body === 'round' ? 1.25 : look.body === 'muscle' ? 1.35 : look.body === 'slim' || look.body === 'chap' ? 0.85 : 1, look.body === 'tall' ? 1.12 : 1, 0.8 * (look.body === 'round' ? 1.2 : 1)); body.add(torso);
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
  head.add(part(sph(0.045), new THREE.MeshBasicMaterial({ color: new THREE.Color(skin).offsetHSL(0, 0.05, -0.06) }), 0, -0.035, 0.24, 0.05));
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
  } else if (DISHES[id]?.plated) buildPlated(g, DISHES[id].plated, id);
  else {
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

// any other dish, from its `plated` data in dishes.js: a vessel, then parts piled (centred) or scattered (spread) on it
function buildPlated(g, { vessel = 'plate', color, parts = [] }, id) {
  rngSeed = ([...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 2147483646) + 1;
  const vm = color != null ? std(color, { roughness: 0.4, side: THREE.DoubleSide }) : null;
  let base = 0.014;
  if (vessel === 'bowl') {
    const pts = [[0, 0], [0.05, 0], [0.06, 0.01], [0.13, 0.08], [0.135, 0.09], [0.125, 0.09], [0.055, 0.02], [0, 0.02]].map(([x, y]) => new THREE.Vector2(x, y));
    const b = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), vm ?? std(0xfbfbf8, { roughness: 0.25, side: THREE.DoubleSide })); b.castShadow = true; g.add(b); base = 0.022;
  } else if (vessel === 'board') { g.add(box(0.34, 0.024, 0.22, vm ?? std(0xb07a45, { roughness: 0.7 }), 0, 0.012, 0)); base = 0.024; }
  else if (vessel === 'basket') {
    const pts = [[0, 0], [0.1, 0], [0.13, 0.05], [0.125, 0.05], [0.095, 0.008], [0, 0.008]].map(([x, y]) => new THREE.Vector2(x, y));
    g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 24), vm ?? std(0xc0392b, { roughness: 0.8, side: THREE.DoubleSide })));
    const paper = new THREE.Mesh(new THREE.CircleGeometry(0.1, 6), std(0xf3ead2, { side: THREE.DoubleSide })); paper.rotation.x = -Math.PI / 2; paper.position.y = 0.012; g.add(paper); base = 0.012;
  } else { const p = plate(0.16); if (vm) p.material = vm; g.add(p); }
  let acc = 0; // height of the centred pile so far
  for (const pt of parts) {
    const sz = pt.size ?? 0.04, n = pt.n ?? 1, spread = pt.spread ?? 0, m = std(pt.color ?? 0xcccccc, { roughness: 0.55, side: THREE.DoubleSide });
    for (let i = 0; i < (pt.shape === 'strands' ? 1 : n); i++) {
      const a = rnd() * 6.28, r = spread * Math.sqrt(rnd()), x = Math.cos(a) * r, z = Math.sin(a) * r;
      let o, h;
      switch (pt.shape) {
        case 'disc': case 'stack': h = pt.h ?? Math.max(0.008, sz * 0.3); o = new THREE.Mesh(new THREE.CylinderGeometry(sz, sz * 1.02, h, 32), m); break;
        case 'box': h = sz * 0.5; o = new THREE.Mesh(new THREE.BoxGeometry(sz, h, sz * 0.8), m); o.rotation.y = rnd() * 3; break;
        case 'roll': h = sz * 0.8; o = new THREE.Mesh(new THREE.CylinderGeometry(sz * 0.4, sz * 0.4, sz * 2, 20), m); o.rotation.set(0, rnd() * 3, Math.PI / 2, 'YXZ'); break;
        case 'stick': h = 0.006; o = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, Math.max(0.12, sz * 4), 6), m); o.rotation.set(0, rnd() * 3, Math.PI / 2 - 0.08, 'YXZ'); break;
        case 'leaf': h = 0.002; o = new THREE.Mesh(leafGeo, m); o.scale.setScalar(sz); o.rotation.set(-Math.PI / 2 + (rnd() - 0.5) * 0.4, 0, rnd() * 6.3); break;
        case 'pool': h = 0.004; o = new THREE.Mesh(new THREE.CylinderGeometry(sz, sz, h, 32), std(pt.color ?? 0x8a3c0c, { roughness: 0.1 })); break;
        case 'strands': {
          h = 0.008; o = new THREE.Group();
          for (let k = 0; k < (pt.n ?? 14); k++) { const p3 = [], b = rnd() * 6.28; for (let j = 0; j < 6; j++) p3.push(new THREE.Vector3(Math.cos(b) * sz * 0.4 * j + (rnd() - 0.5) * 0.02, rnd() * 0.006, Math.sin(b) * sz * 0.4 * j + (rnd() - 0.5) * 0.02)); o.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p3), 16, 0.0035, 5), m)); }
          break;
        }
        default: h = sz * 1.6; o = new THREE.Mesh(sph(sz), m); o.scale.y = 0.8;
      }
      const pile = !spread && !['pool', 'strands', 'leaf', 'stick'].includes(pt.shape);
      // centred parts sit on the pile (garnish on top); scattered ones and sauce pools sit on the vessel
      const on = spread || pt.shape === 'pool' ? 0 : acc;
      o.position.set(x, base + (pt.y ?? 0) + on + (pt.shape === 'leaf' || pt.shape === 'strands' ? 0.002 : h / 2), z);
      o.castShadow = true; g.add(o);
      if (pile) acc += h;
    }
  }
}

// ---------- world
export function createWorld(canvas, { scene: sceneId = 'blossom', shade = 'light', customers = 2, menu = false, showcase = false, restaurant = 'bistro', mood = 'default', coat = 0xf7f7f4, low = false } = {}) {
  LOW = low;
  const look = LOOKS[sceneId] ?? LOOKS.blossom, rest = restaurantFor(restaurant), rl = rest.look;
  rngSeed = 3;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: low ? 'low-power' : 'default' });
  renderer.setPixelRatio(low ? Math.min(devicePixelRatio, 1) * 0.85 : Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = !low; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = look.night ? 1.15 : 1;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(look.sky);
  scene.fog = new THREE.Fog(look.sky, low ? 25 : 35, low ? 60 : 110);
  const pmrem = low ? null : new THREE.PMREMGenerator(renderer);
  if (pmrem) scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = look.night ? 0.25 : 0.4;
  const camera = new THREE.PerspectiveCamera(68, 1, 0.03, low ? 120 : 250);
  scene.add(camera);

  scene.add(new THREE.HemisphereLight(look.sky, 0x9a8a78, (look.night ? 0.35 : 0.6) + (low ? 0.45 : 0))); // low: no environment map, so more sky fill
  const sun = new THREE.DirectionalLight(look.sun, look.sunI); sun.position.set(-6, 12, -22); sun.target.position.set(0, 0, -2);
  sun.castShadow = !low; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 }); sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);

  const wallColor = rl.walls[shade === 'dark' ? 1 : 0];
  buildInterior(scene, look, rest, wallColor);
  buildStyle(scene, rest, wallColor);
  const facadeFx = buildFacade(scene, look, rest);
  // soft key light over the dining room: real contact shadows under tables, chairs and people
  const key = new THREE.SpotLight(rl.light, 55, 22, 1.3, 0.75, 1.3); key.position.set(0.5, 3.35, -0.5); key.target.position.set(0.5, 0, -1.5);
  key.castShadow = !low; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0003; key.shadow.radius = 5; scene.add(key, key.target);
  const back = new THREE.SpotLight(0xfff4e0, 70, 14, 0.9, 0.6, 1.2); back.position.set(0.4, rest.style === 'truck' ? 2.7 : 3.2, 12.2); back.target.position.set(0, 0, 5);
  back.castShadow = !low; back.shadow.mapSize.set(1024, 1024); back.shadow.bias = -0.0004; back.shadow.radius = 4; scene.add(back, back.target);
  // the chef's own body: invisible to the camera, but it casts a shadow that walks with you
  const self = makePerson({ skin: SKINS[0], hair: HAIRS[0], outfit: coat ?? 0xffffff, seed: 99 });
  self.root.traverse((o) => { if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); o.castShadow = true; o.receiveShadow = false; } });
  if (!low) scene.add(self.root);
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
  for (let i = 0; i < Math.min(customers, TABLES.length * 2, low ? 6 : 99); i++) {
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
  // the food truck has no street front: the menu stands on its patio and looks back at the truck
  const truck = rest.style === 'truck', MENU_POS = truck ? new THREE.Vector3(0, 1.75, -4.7) : new THREE.Vector3(0, 1.7, -13.2), MENU_AT = truck ? new THREE.Vector3(0, 2.0, 6) : new THREE.Vector3(0, 2.3, -6);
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
    moodFx?.(dt, time); facadeFx?.(dt, time);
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
      scene.environment?.dispose(); pmrem?.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.replaceWith(canvas.cloneNode()); // a lost context can't be reused: the next world gets a fresh canvas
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
  scene.add(box(6, 0.1, 6.2, new THREE.MeshStandardMaterial(st === 'truck' ? { map: diamond([6, 6]), metalness: 0.6, roughness: 0.4 } : { map: checker('#e9e9e4', '#bfc3c6', 8, [3, 3]), roughness: 0.4 }), 0, -0.04, 9.1));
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
  if (open) { scene.add(box(5, H, 0.25, truckM, -3.5, H / 2, 6), box(5, H, 0.25, truckM, 3.5, H / 2, 6)); for (const sx of [-1, 1]) wall(HW - 6, sx * (6 + (HW - 6) / 2), 6, Math.PI); } else { wall(HW - 1, -(1 + (HW - 1) / 2), 6, Math.PI, 0.25, true); wall(HW - 1, 1 + (HW - 1) / 2, 6, Math.PI, 0.25, true); }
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
    if (!LOW || critic) { const lamp = new THREE.PointLight(0xffd29a, critic ? 4 : 2.5, 4, 2); lamp.position.set(0, 2.4, 0); t.add(lamp); }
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
  const tileM = open ? new THREE.MeshStandardMaterial({ map: diamond([8, 4]), metalness: 0.65, roughness: 0.35 }) : new THREE.MeshStandardMaterial({ map: tiles([6, 3]), roughness: 0.3 });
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
  const kTop = open ? 2.85 : H; // inside the truck: a low steel ceiling, and a serving hatch looking out over the left counter
  for (const z of [8, 10.5]) { const l = new THREE.PointLight(0xf2f6ff, 2.5, 8, 2); l.position.set(0, kTop - 0.3, z); scene.add(l); scene.add(box(1.2, 0.05, 0.3, std(0xffffff, { emissive: 0xffffff, emissiveIntensity: 1 }), 0, kTop - 0.07, z)); }
  if (open) {
    scene.add(box(6, 0.08, 6.2, tileM, 0, kTop, 9.1), box(1.0, 0.02, 0.7, std(0xdff3ff, { emissive: look.sky, emissiveIntensity: 0.8 }), 0, kTop - 0.04, 9.4));
    const hatch = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.9), std(0xffffff, { emissive: look.sky, emissiveIntensity: 0.9 })); hatch.rotation.y = Math.PI / 2; hatch.position.set(-2.88, 1.85, 9.6); scene.add(hatch);
    const ch = std(0xe3e7ea, { metalness: 0.85, roughness: 0.15 }); scene.add(box(0.06, 0.07, 2.3, ch, -2.86, 2.32, 9.6), box(0.06, 0.07, 2.3, ch, -2.86, 1.38, 9.6));
  }
}

// ---------- outside of the building (the menu backdrop): every style has its own silhouette
const glowM = (c, i = 1.4) => std(c, { emissive: c, emissiveIntensity: i });
const metal = (c, r = 0.3) => std(c, { metalness: 0.85, roughness: r });
// text on a canvas, shrunk to fit; bg null = transparent
function textTex(text, { w = 1024, h = 256, bg = null, fg = '#fff', font = '800 120px Fredoka, Nunito, sans-serif', border = null, glow = null, stroke = null } = {}) {
  return canvasTex(w, h, (g) => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    if (border) { g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(16, 16, w - 32, h - 32); g.lineWidth = 3; g.strokeRect(30, 30, w - 60, h - 60); }
    let size = +font.match(/(\d+)px/)[1]; const f = () => (g.font = font.replace(/\d+px/, size + 'px')); f();
    while (g.measureText(text).width > w * 0.84 && size > 16) { size -= 4; f(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; const y = h / 2 + size * 0.05;
    if (stroke) { g.lineWidth = size * 0.14; g.lineJoin = 'round'; g.strokeStyle = stroke; g.strokeText(text, w / 2, y); }
    if (glow) { g.shadowColor = glow; g.shadowBlur = size * 0.35; }
    g.fillStyle = fg; g.fillText(text, w / 2, y); if (glow) g.fillText(text, w / 2, y);
  });
}
const decal = (tex, extra = {}) => new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.05, roughness: 0.6, ...extra });
// a flat panel facing the street (-z)
const face = (w, h, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = Math.PI; return m; };
// a box whose texture is tiled in metres (T = metres per texture tile), so bricks and boards keep their size on any panel
const wbox = (w, h, d, mat, x, y, z, T = 1) => { const b = box(w, h, d, mat, x, y, z), uv = b.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / T, (uv.getY(i) * h) / T); return b; };
function rod(a, b, r, mat) { const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), mat); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.castShadow = true; return m; }
// many small things in one draw call: items = [x, y, z, scale, color, rotation?]; without a rotation they tumble randomly
function instanced(scene, geo, mat, items) {
  if (!items.length) return null;
  const im = new THREE.InstancedMesh(geo, mat, items.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  items.forEach(([x, y, z, k, c, r], i) => { if (r) e.set(...r); else e.set(rnd() * 6, rnd() * 6, rnd() * 6); m4.compose(v.set(x, y, z), q.setFromEuler(e), s.set(k, k, k)); im.setMatrixAt(i, m4); im.setColorAt(i, new THREE.Color(c)); });
  im.castShadow = true; scene.add(im); return im;
}
// points hanging between a and b: garlands, bunting, string lights
const swag = (a, b, n, sag) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag; return p; });
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function chair(scene, x, z, rotY, seatM, legM) { const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = rotY; c.add(box(0.42, 0.05, 0.42, seatM, 0, 0.46, 0), box(0.42, 0.45, 0.05, seatM, 0, 0.7, -0.2)); for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) c.add(box(0.035, 0.46, 0.035, legM, lx, 0.23, lz)); scene.add(c); }
function cafeTable(scene, x, z, topM, legM, seatM, round = true) {
  const top = round ? new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 24), topM) : box(0.72, 0.04, 0.72, topM); top.position.set(x, 0.74, z); top.castShadow = true;
  scene.add(top, box(0.05, 0.72, 0.05, legM, x, 0.36, z), box(0.4, 0.03, 0.4, legM, x, 0.015, z)); chair(scene, x - 0.55, z, Math.PI / 2, seatM, legM); chair(scene, x + 0.55, z, -Math.PI / 2, seatM, legM);
}
// a pointed (Mughal) arch outline, base at y=0
function archShape(w, hs, ht, s = new THREE.Shape()) { s.moveTo(-w / 2, 0); s.lineTo(-w / 2, hs); s.bezierCurveTo(-w / 2, hs + (ht - hs) * 0.6, -w * 0.12, ht - (ht - hs) * 0.2, 0, ht); s.bezierCurveTo(w * 0.12, ht - (ht - hs) * 0.2, w / 2, hs + (ht - hs) * 0.6, w / 2, hs); s.lineTo(w / 2, 0); s.closePath(); return s; }
function barrel(scene, x, y, z, lying, s = 1) {
  const pts = [[0, -0.45], [0.27, -0.45], [0.32, -0.2], [0.34, 0], [0.32, 0.2], [0.27, 0.45], [0, 0.45]].map(([a, b]) => new THREE.Vector2(a * s, b * s));
  const g = new THREE.Group(); g.position.set(x, y, z); if (lying) g.rotation.x = Math.PI / 2;
  const b = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), new THREE.MeshStandardMaterial({ map: planks('#8a5a2b', [1, 2]), roughness: 0.8 })); b.castShadow = true; g.add(b);
  for (const hy of [-0.3, 0.3]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.315 * s, 0.015, 6, 24), std(0x2a2a2a, { metalness: 0.6 })); h.rotation.x = Math.PI / 2; h.position.y = hy * s; g.add(h); }
  scene.add(g); return g;
}

function buildFacade(scene, look, rest) {
  const rl = rest.look, st = rest.style, zf = -6.2, zo = zf - 0.07; // zo: just in front of the wall
  const NF = makeNature(scene);
  const light = (l, x, y, z) => { if (LOW) return l; l.position.set(x, y, z); scene.add(l); return l; };
  const gold = metal(0xd4af37, 0.25), dark = std(0x1d1f22, { roughness: 0.8 }), darkWood = std(0x3b2616, { roughness: 0.7 });
  // sidewalk and curb: every style
  scene.add(box(2 * HW + 8, 0.08, 3, std(0x9a9a96, { roughness: 0.95 }), 0, 0, zf - 1.6), box(2 * HW + 8, 0.14, 0.2, std(0x7d7d78), 0, 0.03, zf - 3.1));
  if (st === 'truck') { buildTruck(scene, look, rest, NF); NF.flush(); return null; }
  for (const x of [-7.6, 7.6]) { // street lamps
    scene.add(box(0.12, 3.4, 0.12, metal(0x222222, 0.5), x, 1.7, zf - 2.6), box(0.3, 0.3, 0.3, metal(0x222222, 0.5), x, 0.15, zf - 2.6));
    const b = new THREE.Mesh(sph(0.16), new THREE.MeshBasicMaterial({ color: 0xffe2a8 })); b.position.set(x, 3.45, zf - 2.6); scene.add(b); light(new THREE.PointLight(0xffd29a, 6, 9, 2), x, 3.45, zf - 2.6);
  }
  // the building: front wall with the two real window openings (x=±3) the dining room looks out of
  const shell = (mat, H, T = 1, roof = 0x3a3a3a) => {
    for (const [x0, x1] of [[-HW - 0.3, -4.2], [-1.8, 1.8], [4.2, HW + 0.3]]) scene.add(wbox(x1 - x0, H, 0.12, mat, (x0 + x1) / 2, H / 2, zf, T));
    for (const x of [-3, 3]) scene.add(wbox(2.4, 0.85, 0.12, mat, x, 0.425, zf, T), wbox(2.4, H - 2.75, 0.12, mat, x, 2.75 + (H - 2.75) / 2, zf, T));
    scene.add(wbox(0.12, H, 12.4, mat, -HW - 0.25, H / 2, 0, T), wbox(0.12, H, 12.4, mat, HW + 0.25, H / 2, 0, T), box(HW * 2 + 0.8, 0.25, 12.8, std(roof), 0, H, 0));
  };
  const band = (y, h, d, mat, gap = 0.72, T = 1) => { for (const [x0, x1] of [[-HW - 0.3, -gap], [gap, HW + 0.3]]) scene.add(wbox(x1 - x0, h, d, mat, (x0 + x1) / 2, y, zf - d / 2, T)); };
  const frames = (mat, t = 0.1, d = 0.12) => { for (const x of [-3, 3]) scene.add(box(2.4 + 2 * t, t, d, mat, x, 2.75 + t / 2, zf - d / 2), box(2.6 + 2 * t, 0.08, 0.3, mat, x, 0.81, zf - 0.15), box(t, 1.9, d, mat, x - 1.2 - t / 2, 1.8, zf - d / 2), box(t, 1.9, d, mat, x + 1.2 + t / 2, 1.8, zf - d / 2)); };
  const door = (mat, { w = 1.2, h = 2.3, glass = null, handle = gold, trim = null } = {}) => {
    scene.add(box(w, h, 0.08, mat, 0, h / 2, zf - 0.07), box(0.05, 0.32, 0.06, handle, w * 0.36, 1.1, zf - 0.14));
    if (glass) scene.add(face(w * 0.55, h * 0.42, glass, 0, h * 0.64, zf - 0.115));
    if (trim) scene.add(box(w + 0.24, 0.12, 0.14, trim, 0, h + 0.06, zf - 0.07), box(0.12, h, 0.14, trim, -w / 2 - 0.06, h / 2, zf - 0.07), box(0.12, h, 0.14, trim, w / 2 + 0.06, h / 2, zf - 0.07));
  };
  const warmGlass = std(0xffe2a8, { emissive: 0xffc870, emissiveIntensity: 0.7 });
  const sloped = (w, depth, slope, mat, under, x, y, z) => { // a roof slab: front edge low toward the street
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.x = -slope;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(w, depth), mat); top.rotation.x = -Math.PI / 2; top.position.y = 0.07; top.receiveShadow = true;
    g.add(top, box(w, 0.12, depth, under, 0, 0, 0)); scene.add(g); return g;
  };
  let fx = null;

  if (st === 'diner') { // chrome streamline diner, checkerboard base, big neon roof sign
    const H = 4.2, red = std(rl.accent, { roughness: 0.3 }), chrome = metal(0xe3e7ea, 0.15);
    shell(new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#b9bfc6'); gr.addColorStop(0.5, '#f4f6f8'); gr.addColorStop(1, '#a9b0b8'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }), metalness: 0.55, roughness: 0.3 }), H, 0.22, 0x2b2b2b);
    const chk = checker('#141414', '#f4f4f4', 8, [1, 1]); band(0.3, 0.6, 0.05, new THREE.MeshStandardMaterial({ map: chk, roughness: 0.4 }), 0.72, 2);
    band(0.66, 0.12, 0.08, red); band(3.05, 0.3, 0.08, red, 0); band(3.3, 0.05, 0.1, chrome, 0);
    for (const y of [1.95, 2.15, 2.35]) for (const s of [-1, 1]) scene.add(box(3.2, 0.04, 0.05, chrome, s * 5.95, y, zf - 0.05)); // streamline speed lines
    frames(chrome, 0.12, 0.14);
    for (const x of [-3, 3]) for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.9, 16), chrome); c.position.set(x + s * 1.2, 1.8, zf - 0.1); scene.add(c); } // rounded glass corners
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 2 * HW + 0.8, 20), chrome); cap.rotation.z = Math.PI / 2; cap.position.set(0, H, zf - 0.05); scene.add(cap);
    door(red, { glass: warmGlass, handle: chrome, trim: chrome });
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 2.0, 24, 1, false, Math.PI / 2, Math.PI / 2), std(rl.accent, { roughness: 0.3, side: THREE.DoubleSide })); hood.rotation.z = Math.PI / 2; hood.position.set(0, 2.45, zf); scene.add(hood);
    // neon roof sign on legs, ringed with chaser bulbs
    const signT = canvasTex(1024, 400, (g, w, h) => {
      g.fillStyle = '#7a0f14'; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 60); g.fill();
      g.shadowColor = '#5ce1ff'; g.shadowBlur = 30; g.strokeStyle = '#bff4ff'; g.lineWidth = 12; g.beginPath(); g.roundRect(34, 34, w - 68, h - 68, 44); g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ffd23f'; g.fillStyle = '#fff6c9'; g.font = '900 150px Fredoka, Nunito, sans-serif'; g.fillText('BIG STACK', w / 2, 150); g.fillText('BIG STACK', w / 2, 150);
      g.shadowColor = '#ff3b3b'; g.fillStyle = '#ffe0e0'; g.font = '800 96px Fredoka, Nunito, sans-serif'; g.fillText('★ BURGERS ★', w / 2, 290); g.fillText('★ BURGERS ★', w / 2, 290);
    });
    scene.add(face(6.2, 2.4, new THREE.MeshStandardMaterial({ map: signT, emissive: 0xffffff, emissiveMap: signT, emissiveIntensity: 0.9, roughness: 0.4 }), 0, H + 1.55, zf + 0.25), box(6.3, 2.5, 0.12, dark, 0, H + 1.55, zf + 0.33));
    for (const x of [-2, 2]) scene.add(box(0.14, 1.2, 0.14, chrome, x, H + 0.3, zf + 0.35));
    const bulbs = []; for (let i = 0; i < 44; i++) { const t = i / 44, p = t < 0.5 ? [-3 + t * 12, H + 2.8] : [3 - (t - 0.5) * 12, H + 0.3]; bulbs.push([p[0], p[1], zf + 0.2, 1, 0xfff3b0, [0, 0, 0]]); }
    instanced(scene, sph(0.06), new THREE.MeshBasicMaterial({ color: 0xffffff }), bulbs);
    const open = face(0.9, 0.36, new THREE.MeshBasicMaterial({ map: textTex('OPEN', { w: 256, h: 100, bg: '#000', fg: '#fff', glow: '#ff2b6b', font: '900 80px Fredoka, sans-serif' }), blending: THREE.AdditiveBlending, transparent: true }), -3.7, 2.35, -6.05); scene.add(open);
    light(new THREE.PointLight(0xff4a6a, 8, 9, 2), 0, H + 1.4, zf - 1.6);
    scene.add(box(0.5, 1.0, 0.45, std(0x1d6fd6, { roughness: 0.4 }), -5.4, 0.54, zf - 0.5), box(0.42, 0.3, 0.02, std(0xbfe3ff, { roughness: 0.1 }), -5.4, 0.8, zf - 0.73));
  }

  if (st === 'sushi') { // dark timber, kawara tile roof, noren, red chochin lanterns, bamboo
    const H = 4.2, ink = std(0x1d2a44, { roughness: 1 });
    shell(new THREE.MeshStandardMaterial({ roughness: 0.85, map: canvasTex(256, 64, (g, w, h) => { for (let x = 0; x < w; x += 32) { g.fillStyle = hex(new THREE.Color(0x45301f).offsetHSL(0, 0, (rnd() - 0.5) * 0.03)); g.fillRect(x, 0, 32, h); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, 0, 2, h); } noise(g, w, h, 0.05, 600); }) }), H, 2, 0x2b2b2b); // vertical cedar boards
    band(0.35, 0.7, 0.16, new THREE.MeshStandardMaterial({ map: bricks([1, 1], 0x8f8f88), roughness: 0.95 }), 0.72, 1.2);
    const kawara = (w, d) => new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.2, map: canvasTex(256, 128, (g, cw, ch) => { g.fillStyle = '#23272b'; g.fillRect(0, 0, cw, ch); for (let x = 0; x < cw; x += 32) { const gr = g.createLinearGradient(x, 0, x + 32, 0); gr.addColorStop(0, '#30363c'); gr.addColorStop(0.5, '#7d8891'); gr.addColorStop(1, '#262a2f'); g.fillStyle = gr; g.fillRect(x + 2, 0, 28, ch); } g.fillStyle = 'rgba(0,0,0,.45)'; for (let y = 0; y < ch; y += 32) g.fillRect(0, y, cw, 5); }, [w, d]) });
    sloped(2 * HW + 1.6, 3.4, 0.6, kawara(2 * HW + 1.6, 3.4), darkWood, 0, H + 0.5, zf + 0.3);
    scene.add(box(2 * HW + 1.8, 0.28, 0.34, std(0x1c1f22, { roughness: 0.5 }), 0, H + 1.5, zf + 1.75), box(2 * HW + 1.7, 0.16, 0.16, std(0x6b4a2f), 0, H - 0.02, zf - 1.1));
    sloped(2.8, 1.1, 0.5, kawara(2.8, 1.1), darkWood, 0, 2.78, zf - 0.5); // little tiled hood over the door
    // sliding lattice door, koshi slats over the windows
    door(std(0x5a3a22), { glass: std(0xf3e6c4, { emissive: 0xffd9a0, emissiveIntensity: 0.5 }), handle: dark, trim: darkWood });
    const slats = []; for (const x of [-3, 3]) for (let i = -1.1; i <= 1.11; i += 0.14) slats.push([x + i, 1.8, zf - 0.08, 1, 0x3b2616, [0, 0, 0]]);
    instanced(scene, new THREE.BoxGeometry(0.045, 1.9, 0.05), std(0xffffff, { roughness: 0.7 }), slats); frames(darkWood, 0.12);
    // noren: indigo split curtain with a white mark
    const noren = canvasTex(512, 256, (g, w, h) => { for (let i = 0; i < 3; i++) { g.fillStyle = '#1d2f55'; g.fillRect(i * 172, 0, 168, h); } g.fillStyle = '#fff'; g.font = '700 150px "Yu Gothic", "MS Gothic", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('鮨', w / 2, h / 2 + 10); g.fillStyle = '#1d2f55'; g.fillRect(0, 0, w, 26); });
    scene.add(face(1.4, 0.72, new THREE.MeshStandardMaterial({ map: noren, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 }), 0, 1.98, zf - 0.32), rod(V(-0.8, 2.34, zf - 0.32), V(0.8, 2.34, zf - 0.32), 0.025, std(0x6f9a3a)));
    for (const x of [-1.25, 1.25]) { const l = new THREE.Mesh(sph(0.22), glowM(0xd62828, 0.9)); l.scale.y = 1.35; l.position.set(x, 2.1, zf - 0.4); scene.add(l, box(0.2, 0.06, 0.2, dark, x, 2.41, zf - 0.4), box(0.2, 0.06, 0.2, dark, x, 1.8, zf - 0.4), box(0.04, 0.04, 0.3, dark, x, 2.5, zf - 0.25)); }
    light(new THREE.PointLight(0xff7a4a, 5, 5, 2), 0, 2.2, zf - 1.0);
    scene.add(face(3.0, 0.55, new THREE.MeshStandardMaterial({ map: textTex(rest.name, { bg: '#2b1d14', fg: '#f3e6c4', border: '#c9a227', font: '700 130px Georgia, serif' }), roughness: 0.6 }), 0, 3.45, zo - 0.02));
    // bamboo clumps in gravel beds
    for (const cx of [-6.2, 6.2]) {
      scene.add(box(2.2, 0.12, 0.9, std(0xbdb8ac, { roughness: 1 }), cx, 0.06, zf - 0.55));
      const stalks = [], nodes = [], leaves = [];
      for (let i = 0; i < 9; i++) { const x = cx + (rnd() - 0.5) * 1.8, z = zf - 0.3 - rnd() * 0.5, h = 3 + rnd() * 1.6; stalks.push([x, h - 2, z, 1, 0x6f9a3a, [0, 0, (rnd() - 0.5) * 0.08]]); for (let y = 0.5; y < h; y += 0.5) nodes.push([x, y, z, 1, 0x557a2c, [Math.PI / 2, 0, 0]]); for (let k = 0; k < 10; k++) leaves.push([x + (rnd() - 0.5) * 0.7, h - rnd() * 1.4, z + (rnd() - 0.5) * 0.5, 0.35, 0x5f9a3a]); }
      instanced(scene, new THREE.CylinderGeometry(0.035, 0.04, 4, 8), std(0xffffff), stalks);
      instanced(scene, new THREE.TorusGeometry(0.04, 0.008, 4, 10), std(0xffffff), nodes); instanced(scene, leafGeo, std(0xffffff, { side: THREE.DoubleSide }), leaves);
    }
  }

  if (st === 'fine') { // limestone, columns, cornice + balustrade, navy canopy on brass posts, red carpet, topiaries
    const H = 5.6, stone = new THREE.MeshStandardMaterial({ map: marble([1, 1]), color: 0xeadfca, roughness: 0.6 }), stone2 = std(0xd9ceb8, { roughness: 0.7 }), navy = std(rl.walls[0], { roughness: 0.6 });
    shell(stone, H, 1.6, 0x4a4a52);
    band(0.25, 0.5, 0.3, std(0xb8ae9c, { roughness: 0.8 }), 0.75);
    scene.add(box(2 * HW + 0.9, 0.25, 0.5, stone2, 0, H - 0.55, zf - 0.2), box(2 * HW + 1.1, 0.18, 0.7, stone2, 0, H - 0.34, zf - 0.3), box(2 * HW + 0.8, 0.35, 0.2, stone, 0, H - 0.85, zf - 0.08));
    scene.add(box(2 * HW + 0.8, 0.12, 0.4, stone2, 0, H + 0.05, zf - 0.15), box(2 * HW + 0.8, 0.12, 0.4, stone2, 0, H + 0.72, zf - 0.15));
    const baluster = new THREE.LatheGeometry([[0, 0], [0.09, 0], [0.09, 0.05], [0.05, 0.12], [0.1, 0.3], [0.05, 0.5], [0.08, 0.55], [0.08, 0.6], [0, 0.6]].map(([a, b]) => new THREE.Vector2(a, b)), 10);
    const bals = []; for (let x = -HW; x <= HW; x += 0.34) bals.push([x, H + 0.1, zf - 0.15, 1, 0xd9ceb8, [0, 0, 0]]); instanced(scene, baluster, std(0xffffff, { roughness: 0.7 }), bals);
    for (const x of [-4.45, -1.55, 1.55, 4.45]) {
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, H - 1.65, 20), stone); sh.position.set(x, 0.65 + (H - 1.65) / 2, zf - 0.35); sh.castShadow = true;
      scene.add(sh, box(0.6, 0.15, 0.6, stone2, x, 0.57, zf - 0.35), box(0.62, 0.2, 0.62, stone2, x, H - 0.92, zf - 0.35));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 20), gold); ring.rotation.x = Math.PI / 2; ring.position.set(x, H - 1.06, zf - 0.35); scene.add(ring);
    }
    scene.add(face(2.7, 0.62, decal(textTex(rest.name, { fg: '#f0cf6a', stroke: '#5a4510', font: 'italic 700 140px Georgia, serif' }), { metalness: 0.5, emissive: 0x8a6a10, emissiveIntensity: 0.35 }), 0, H - 1.55, zo - 0.04));
    door(std(0x111114, { roughness: 0.2 }), { w: 1.4, h: 2.5, handle: gold, trim: gold });
    scene.add(box(0.03, 2.3, 0.04, gold, 0, 1.25, zf - 0.12));
    // navy canopy on brass posts, gold valance lettering
    scene.add(box(2.6, 0.14, 1.8, navy, 0, 2.78, zf - 0.9), box(2.66, 0.05, 1.86, gold, 0, 2.7, zf - 0.9));
    scene.add(face(2.6, 0.3, new THREE.MeshStandardMaterial({ map: textTex('MAISON · ÉTOILE · ★', { w: 1024, h: 120, bg: hex(rl.walls[0]), fg: '#e6c35c', font: '700 70px Georgia, serif' }) }), 0, 2.58, zf - 1.82));
    for (const x of [-1.25, 1.25]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.7, 12), gold); p.position.set(x, 1.38, zf - 1.75); const b = new THREE.Mesh(sph(0.06), gold); b.position.set(x, 2.9, zf - 1.75); scene.add(p, b); }
    const under = new THREE.Mesh(new THREE.CircleGeometry(0.25, 20), glowM(0xfff2d0, 1.2)); under.rotation.x = Math.PI / 2; under.position.set(0, 2.7, zf - 1.0); scene.add(under);

    scene.add(box(1.4, 0.02, 2.9, std(0x8f0f1c, { roughness: 1 }), 0, 0.05, zf - 1.5), box(1.44, 0.015, 2.9, gold, 0, 0.045, zf - 1.5));
    const velvet = std(0x8f0f1c, { roughness: 0.8 });
    for (const s of [-1, 1]) {
      const posts = [V(s * 0.95, 0.95, zf - 0.6), V(s * 0.95, 0.95, zf - 2.5)];
      for (const p of posts) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 10), gold); c.position.set(p.x, 0.5, p.z); const b = new THREE.Mesh(sph(0.05), gold); b.position.copy(p); scene.add(c, b, box(0.22, 0.03, 0.22, gold, p.x, 0.06, p.z)); }
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(swag(posts[0], posts[1], 8, 0.22)), 16, 0.02, 6), velvet));
    }
    const hedge = std(0x2f5a2a, { roughness: 0.95, flatShading: true });
    for (const s of [-1, 1]) {
      scene.add(box(0.6, 0.55, 0.6, std(0x3a3a40, { roughness: 0.5 }), s * 5.5, 0.3, zf - 0.6), box(0.04, 1.0, 0.04, darkWood, s * 5.5, 1.0, zf - 0.6));
      for (const [y, r] of [[0.95, 0.3], [1.45, 0.24], [1.85, 0.17]]) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), hedge); b.position.set(s * 5.5, y, zf - 0.6); b.castShadow = true; scene.add(b); }
      scene.add(box(0.5, 0.5, 0.5, std(0x3a3a40, { roughness: 0.5 }), s * 7.0, 0.27, zf - 0.6)); const cone = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.6, 10), hedge); cone.position.set(s * 7.0, 1.3, zf - 0.6); cone.castShadow = true; scene.add(cone);
    }
    frames(gold, 0.06, 0.08);
    for (const x of [-3, 3]) { const up = new THREE.SpotLight(0xffe7c0, 14, 7, 0.5, 0.6); up.target.position.set(x, H, zf); light(up, x, 0.2, zf - 1.4); if (!LOW) scene.add(up.target); }
  }

  if (st === 'bistro') { // Parisian: green shopfront with gold letters, iron balcony, zinc mansard, café tables
    const H = 6.4, green = std(0x1f4a3a, { roughness: 0.45 }), iron = std(0x161616, { metalness: 0.5, roughness: 0.5 });
    shell(new THREE.MeshStandardMaterial({ map: paint(0xeee3cf), roughness: 0.85 }), H, 2, 0x4a5560);
    for (const x of [-7.4, -4.45, -1.55, 1.55, 4.45, 7.4]) scene.add(box(0.34, 2.95, 0.2, green, x, 1.48, zf - 0.1), box(0.44, 0.14, 0.26, green, x, 0.07, zf - 0.13));
    scene.add(box(16, 0.62, 0.22, green, 0, 3.22, zf - 0.11), box(16.3, 0.1, 0.34, green, 0, 3.58, zf - 0.17));
    scene.add(face(9, 0.5, decal(textTex(rest.name, { w: 2048, h: 128, fg: '#e8c766', stroke: '#5a4510', font: 'italic 700 104px Georgia, serif' }), { metalness: 0.5, emissive: 0x6a5010, emissiveIntensity: 0.3 }), 0, 3.22, zf - 0.23));
    for (const x of [-3, 3]) scene.add(box(2.4, 0.8, 0.12, green, x, 0.42, zf - 0.08), box(2.0, 0.5, 0.04, std(0x2a5e4a, { roughness: 0.5 }), x, 0.42, zf - 0.16));
    frames(green, 0.08);
    door(green, { glass: warmGlass, trim: green });
    // first floor: tall French windows behind a long wrought-iron balcony
    const glass = std(0x2b3a4a, { roughness: 0.08, metalness: 0.4 });
    for (const x of [-6.3, -3.15, 0, 3.15, 6.3]) scene.add(face(1.1, 1.7, glass, x, 4.75, zo - 0.01), box(1.3, 0.1, 0.1, std(0xf4ecdc), x, 5.65, zf - 0.05), box(1.5, 0.16, 0.26, std(0xe0d4bc), x, 5.8, zf - 0.13), box(0.05, 1.7, 0.06, std(0xf4ecdc), x, 4.75, zf - 0.06));
    scene.add(box(14.6, 0.12, 0.6, std(0xe0d4bc), 0, 3.92, zf - 0.3), box(14.6, 0.04, 0.04, iron, 0, 4.62, zf - 0.58), box(14.6, 0.04, 0.04, iron, 0, 4.0, zf - 0.58));
    const bars = []; for (let x = -7.25; x <= 7.25; x += 0.12) bars.push([x, 4.31, zf - 0.58, 1, 0x161616, [0, 0, 0]]); instanced(scene, new THREE.BoxGeometry(0.018, 0.62, 0.018), iron, bars);
    sloped(2 * HW + 0.8, 2.2, 1.05, new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, (g) => { g.fillStyle = '#5d6b78'; g.fillRect(0, 0, 64, 64); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 0, 3, 64); noise(g, 64, 64, 0.05, 200); }, [36, 4]), metalness: 0.5, roughness: 0.45 }), std(0x3d4650), 0, H + 0.85, zf + 0.5);
    for (const x of [-5, 0, 5]) scene.add(box(1.1, 1.0, 0.8, std(0xeee3cf), x, H + 0.9, zf + 0.05), face(0.55, 0.65, glass, x, H + 0.88, zf - 0.36), box(1.3, 0.12, 0.95, std(0x5d6b78, { metalness: 0.5 }), x, H + 1.45, zf + 0.05));
    for (const x of [-7, 7]) { scene.add(box(0.8, 1.4, 0.5, new THREE.MeshStandardMaterial({ map: bricks([1, 1], 0xc0663a) }), x, H + 1.5, zf + 1.4)); for (let i = 0; i < 3; i++) scene.add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.25, 10), std(0xc0663a)).translateX(x - 0.22 + i * 0.22).translateY(H + 2.3).translateZ(zf + 1.4)); }
    // striped awnings with scalloped valances
    const awn = new THREE.MeshStandardMaterial({ map: stripes(hex(rl.accent), '#f7f1e3'), side: THREE.DoubleSide, roughness: 0.9 });
    const scallop = canvasTex(256, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f7f1e3' : hex(rl.accent); g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 32, 0); g.lineTo(i * 32 + 32, 30); g.arc(i * 32 + 16, 30, 16, 0, Math.PI); g.fill(); } });
    for (const x of [-3, 3]) { const a = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.1), awn); a.position.set(x, 2.68, zf - 0.45); a.rotation.x = 1.0; scene.add(a, face(2.8, 0.22, new THREE.MeshStandardMaterial({ map: scallop, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }), x, 2.3, zf - 0.92)); }
    // window boxes of geraniums
    const blooms = []; for (const x of [-3, 3]) { scene.add(box(2.4, 0.22, 0.28, green, x, 0.97, zf - 0.3)); for (let i = 0; i < 26; i++) blooms.push([x + (rnd() - 0.5) * 2.2, 1.12 + rnd() * 0.14, zf - 0.3 + (rnd() - 0.5) * 0.2, 0.9 + rnd() * 0.6, i % 3 ? 0xd62839 : 0x3f8a3a]); }
    instanced(scene, new THREE.IcosahedronGeometry(0.06, 0), std(0xffffff, { roughness: 0.7 }), blooms);
    const rattan = new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, (g) => { g.fillStyle = '#c99a5b'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#8a6232'; g.lineWidth = 2; for (let i = -64; i < 64; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.stroke(); g.beginPath(); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke(); } }, [2, 2]), roughness: 0.9 });
    const marbleTop = new THREE.MeshStandardMaterial({ map: marble([1, 1]), roughness: 0.3 });
    for (const x of [-6.3, 6.1]) cafeTable(scene, x, zf - 1.05, marbleTop, std(0x2a1d14), rattan);
    const cb = new THREE.Group(); const cbT = new THREE.MeshStandardMaterial({ map: canvasTex(128, 192, (g, w, h) => { g.fillStyle = '#1f2622'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a6232'; g.lineWidth = 10; g.strokeRect(0, 0, w, h); g.fillStyle = '#f4f1e8'; g.font = 'italic 22px Georgia, serif'; g.textAlign = 'center'; g.fillText('Plat du jour', w / 2, 40); g.font = '17px Georgia, serif'; ['Soupe à l\'oignon', 'Coq au vin', 'Crème brûlée'].forEach((t, i) => g.fillText(t, w / 2, 86 + i * 34)); }), roughness: 1 });
    for (const s of [-1, 1]) { const p = box(0.55, 0.85, 0.03, cbT, 0, 0.42, s * 0.12); p.rotation.x = s * 0.22; p.rotation.y = s > 0 ? Math.PI : 0; cb.add(p); } cb.position.set(1.35, 0.04, zf - 1.15); scene.add(cb);
    for (const x of [-1.0, 1.0]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.28, 6), glowM(0xffd9a0, 1.0)); l.position.set(x, 2.55, zf - 0.22); scene.add(l, box(0.04, 0.04, 0.2, iron, x, 2.75, zf - 0.12)); }
    light(new THREE.PointLight(0xffd29a, 5, 6, 2), 0, 2.6, zf - 0.9);
  }

  if (st === 'trattoria') { // rustic stucco and stone, terracotta roof and door hood, green shutters, vines, wine barrels
    const H = 4.6, terracotta = (w, d) => new THREE.MeshStandardMaterial({ roughness: 0.8, map: canvasTex(128, 128, (g, cw, ch) => { for (let x = 0; x < cw; x += 32) { const gr = g.createLinearGradient(x, 0, x + 32, 0); gr.addColorStop(0, '#8f3e1e'); gr.addColorStop(0.5, '#d9733f'); gr.addColorStop(1, '#7f3418'); g.fillStyle = gr; g.fillRect(x, 0, 32, ch); } g.fillStyle = 'rgba(60,20,5,.4)'; for (let y = 0; y < ch; y += 42) g.fillRect(0, y, cw, 4); noise(g, cw, ch, 0.08, 600); }, [w * 2, d * 1.5]) });
    const stucco = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#e9b977'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.08, 9000);
      for (let k = 0; k < 2; k++) { const cx = 40 + rnd() * (w - 80), cy = 40 + rnd() * (h - 80), r = 22 + rnd() * 16; g.save(); g.beginPath(); g.ellipse(cx, cy, r * 1.4, r, rnd(), 0, 7); g.clip(); g.fillStyle = '#8d7b66'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = hex(new THREE.Color(0xb9a58a).offsetHSL(0, 0, (rnd() - 0.5) * 0.2)); g.beginPath(); g.roundRect(cx - r * 1.5 + rnd() * r * 3, cy - r + rnd() * r * 2, 14 + rnd() * 14, 9 + rnd() * 8, 4); g.fill(); } g.restore(); }
    });
    shell(new THREE.MeshStandardMaterial({ map: stucco, roughness: 0.95 }), H, 5, 0x6b3a22);
    sloped(2 * HW + 1.2, 1.6, 0.45, terracotta(2 * HW + 1.2, 1.6), darkWood, 0, H + 0.2, zf - 0.25);
    const ends = []; for (let x = -HW; x <= HW; x += 0.55) ends.push([x, H - 0.12, zf - 0.25, 1, 0x5a3a22, [0, 0, 0]]); instanced(scene, new THREE.BoxGeometry(0.12, 0.14, 0.6), std(0xffffff), ends);
    sloped(2.6, 1.0, 0.5, terracotta(2.6, 1.0), darkWood, 0, 2.78, zf - 0.5);
    for (const s of [-1, 1]) { const b = box(0.08, 0.7, 0.08, darkWood, s * 1.1, 2.5, zf - 0.45); b.rotation.x = -0.75; scene.add(b); }
    frames(std(0xe0d2b4, { roughness: 0.9 }), 0.16, 0.14);
    const louver = new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvasTex(64, 128, (g, w, h) => { g.fillStyle = hex(rl.trim); g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.3)'; for (let y = 6; y < h; y += 9) g.fillRect(4, y, w - 8, 3); g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 0, 4, h); g.fillRect(w - 4, 0, 4, h); }) });
    for (const x of [-3, 3]) for (const s of [-1, 1]) scene.add(box(0.96, 1.95, 0.05, louver, x + s * 1.75, 1.8, zf - 0.08));
    door(std(0x5a3a22), { glass: warmGlass, handle: metal(0x2a2a2a, 0.5), trim: std(0xe0d2b4) });
    scene.add(face(5.6, 0.7, decal(textTex(rest.name, { fg: hex(rl.trim), stroke: '#f3e2c0', font: 'italic 700 140px Georgia, serif' })), 0, 3.42, zo - 0.03));
    // grapevine along the eaves and down beside the door, with bunches
    const vine = [], grapes = [];
    for (let i = 0; i < (LOW ? 90 : 320); i++) { const t = rnd(); const p = t < 0.7 ? [-HW + rnd() * 2 * HW, H - 0.35 - rnd() * 0.45, zf - 0.12 - rnd() * 0.2] : [-1.05 + (rnd() - 0.5) * 0.35, rnd() * (H - 0.4), zf - 0.12 - rnd() * 0.2]; vine.push([...p, 0.18 + rnd() * 0.1, [0x3f7a2a, 0x5a9a3a, 0x4c8a35][i % 3]]); }
    for (let b = 0; b < 9; b++) { const x = -7.5 + b * 1.9, z = zf - 0.25; for (let k = 0; k < 10; k++) grapes.push([x + (rnd() - 0.5) * 0.1, H - 0.75 - k * 0.025 - rnd() * 0.04, z + (rnd() - 0.5) * 0.08, 1, 0x4a1f4f]); }
    instanced(scene, leafGeo, std(0xffffff, { side: THREE.DoubleSide, roughness: 0.8 }), vine); instanced(scene, sph(0.035), std(0xffffff, { roughness: 0.3 }), grapes);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-1.0, 0, zf - 0.15), V(-1.15, 1.2, zf - 0.15), V(-0.95, 2.4, zf - 0.15), V(-1.2, 3.6, zf - 0.15), V(-0.6, H - 0.5, zf - 0.15)]), 24, 0.05, 6), darkWood));
    barrel(scene, 5.75, 0.36, zf - 0.6, true); barrel(scene, 6.45, 0.36, zf - 0.6, true); barrel(scene, 6.1, 0.94, zf - 0.6, true);
    const tb = barrel(scene, -5.8, 0.5, zf - 0.7, false, 1.1); tb.rotation.y = 0.3;
    for (let i = 0; i < 2; i++) { const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.3, 12), std(0x1d3b1d, { roughness: 0.15 })); bt.position.set(-5.9 + i * 0.16, 1.15, zf - 0.7); scene.add(bt); }
    const easel = new THREE.Group(); easel.add(box(0.7, 0.95, 0.04, new THREE.MeshStandardMaterial({ map: canvasTex(128, 176, (g, w, h) => { g.fillStyle = '#20261f'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'italic 22px Georgia, serif'; g.textAlign = 'center'; g.fillText('Oggi', w / 2, 34); g.font = '17px Georgia, serif'; ['Lasagne', 'Carbonara', 'Tiramisù'].forEach((t, i) => g.fillText(t, w / 2, 76 + i * 30)); }) }), 0, 1.1, 0)); for (const s of [-1, 1]) { const l = box(0.04, 1.5, 0.04, darkWood, s * 0.3, 0.75, 0.05); l.rotation.z = s * 0.08; easel.add(l); } easel.position.set(1.6, 0.04, zf - 1.1); easel.rotation.y = Math.PI - 0.2; scene.add(easel);
    const lant = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.3, 6), glowM(0xffd08a, 1.1)); lant.position.set(0, 2.45, zf - 0.75); scene.add(lant);
    light(new THREE.PointLight(0xffc070, 5, 6, 2), 0, 2.4, zf - 1.0);
    pottedPlant(scene, -7.2, zf - 0.6, 1.5);
  }

  if (st === 'curry') { // saffron and teal, pointed arches with jali screens, chhatri domes, marigold garlands, rangoli
    const H = 4.8, teal = std(rl.accent, { roughness: 0.45 }), jali = new THREE.MeshStandardMaterial({ color: rl.accent, roughness: 0.5, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, map: canvasTex(64, 64, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.globalCompositeOperation = 'destination-out'; for (const [x, y] of [[16, 16], [48, 48], [48, 16], [16, 48]]) { g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); } }, [6, 6]) });
    shell(new THREE.MeshStandardMaterial({ map: paint(0xf0a43a), roughness: 0.85 }), H, 2, 0x8a3b2a);
    band(H - 0.3, 0.3, 0.2, teal, 0); band(0.25, 0.5, 0.14, std(0x8a3b2a, { roughness: 0.7 }), 0.72);
    const arch = (x, w, y0, hs, ht, wi, hsi, hti) => { // frame between an outer and inner pointed arch, jali screen in the tympanum above the opening
      const outer = archShape(w, hs, ht); outer.holes.push(archShape(wi, hsi, hti));
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth: 0.1, bevelEnabled: false, curveSegments: 16 }), teal); m.position.set(x, y0, zf - 0.17); m.castShadow = true; scene.add(m);
      const top = new THREE.Shape(); top.moveTo(-wi / 2, hsi); top.bezierCurveTo(-wi / 2, hsi + (hti - hsi) * 0.6, -wi * 0.12, hti - (hti - hsi) * 0.2, 0, hti); top.bezierCurveTo(wi * 0.12, hti - (hti - hsi) * 0.2, wi / 2, hsi + (hti - hsi) * 0.6, wi / 2, hsi); top.closePath();
      const t = new THREE.Mesh(new THREE.ShapeGeometry(top, 16), jali); t.position.set(x, y0, zf - 0.12); scene.add(t);
    };
    for (const x of [-3, 3]) arch(x, 3.0, 0.7, 2.15, 3.05, 2.4, 2.05, 2.85);
    arch(0, 1.75, 0, 2.45, 3.35, 1.3, 2.3, 3.0);
    door(std(0x1f6f66, { roughness: 0.5 }), { handle: gold });
    const studs = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 8; j++) studs.push([-0.45 + i * 0.225, 0.25 + j * 0.27, zf - 0.12, 1, 0xd4af37, [0, 0, 0]]); instanced(scene, sph(0.025), gold, studs);
    // scalloped parapet of little domes, chhatri pavilions on the corners
    const merl = []; for (let x = -HW; x <= HW; x += 0.5) merl.push([x, H + 0.12, zf - 0.08, 1, 0xf0a43a, [0, 0, 0]]); instanced(scene, new THREE.SphereGeometry(0.2, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), std(0xffffff, { roughness: 0.8 }), merl);
    for (const x of [-6.4, 6.4]) {
      const c = new THREE.Group(); c.position.set(x, H + 0.12, zf + 0.6);
      for (const [a, b] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) c.add(box(0.1, 0.95, 0.1, std(0xf4e3c3), a, 0.47, b));
      c.add(box(1.2, 0.1, 1.2, teal, 0, 0.98, 0)); const d = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), std(0xf4e3c3, { roughness: 0.6 })); d.position.y = 1.03; d.scale.y = 1.25; c.add(d);
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.35, 8), gold); fin.position.y = 1.85; c.add(fin); scene.add(c);
    }
    scene.add(face(4.2, 0.7, new THREE.MeshStandardMaterial({ map: textTex(rest.name, { bg: '#9b2226', fg: '#ffd27a', border: '#2a9d8f', font: '800 130px Georgia, serif' }), roughness: 0.5 }), 0, 4.15, zo - 0.03));
    // marigold garlands swagged over every arch, strands down the sides
    const mg = [], add = (pts) => pts.forEach((p, i) => mg.push([p.x, p.y, p.z, 1, i % 3 ? 0xff9f1c : 0xffd23f]));
    for (const x of [-3, 3]) { add(swag(V(x - 1.5, 3.72, zf - 0.25), V(x + 1.5, 3.72, zf - 0.25), 34, 0.35)); for (const s of [-1, 1]) add(swag(V(x + s * 1.5, 3.7, zf - 0.25), V(x + s * 1.5, 2.6, zf - 0.25), 12, 0)); }
    add(swag(V(-0.9, 3.38, zf - 0.25), V(0.9, 3.38, zf - 0.25), 22, 0.25));
    instanced(scene, new THREE.IcosahedronGeometry(0.055, 1), std(0xffffff, { roughness: 0.8 }), mg);
    for (const x of [-1.3, 1.3]) { const l = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), std(0xc9a227, { metalness: 0.9, roughness: 0.3, emissive: 0xff9a3c, emissiveIntensity: 0.7 })); l.scale.y = 1.4; l.position.set(x, 2.55, zf - 0.45); scene.add(l, box(0.012, 0.6, 0.012, dark, x, 3.0, zf - 0.45)); }
    light(new THREE.PointLight(0xffa24a, 5, 6, 2), 0, 2.4, zf - 1.0);
    const rangoli = new THREE.Mesh(new THREE.CircleGeometry(0.75, 40), new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, map: canvasTex(256, 256, (g, w) => { const c = w / 2; [['#e63946', 120], ['#ffbe0b', 100], ['#2a9d8f', 78], ['#9b5de5', 56], ['#ffffff', 34], ['#ff9f1c', 16]].forEach(([col, r], k) => { g.fillStyle = col; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + k * 0.26; g.beginPath(); g.ellipse(c + Math.cos(a) * r * 0.55, c + Math.sin(a) * r * 0.55, r * 0.42, r * 0.18, a, 0, 7); g.fill(); } g.beginPath(); g.arc(c, c, r * 0.4, 0, 7); g.fill(); }); }) }));
    rangoli.rotation.x = -Math.PI / 2; rangoli.position.set(0, 0.045, zf - 1.5); scene.add(rangoli);
    for (const x of [-5.6, 5.6]) pottedPlant(scene, x, zf - 0.5, 1.2);
  }

  if (st === 'kbbq') { // modern charcoal + wood slats, lightbox sign, vertical hangul blade signs, smoke ducts on the roof
    const H = 5.0, wood = std(0xffffff, { roughness: 0.6 }), steel = metal(0xb8bec4, 0.3);
    shell(new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#2b2d33'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.04, 800); g.fillStyle = '#18191d'; g.fillRect(0, 0, 3, h); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(3, 0, 2, h); }) }), H, 1.2, 0x18191d);
    const sl = []; for (let x = -HW; x <= HW; x += 0.16) sl.push([x, 4.05, zf - 0.07, 1, x % 1 > 0.5 ? 0xb07a45 : 0xa06a38, [0, 0, 0]]); instanced(scene, new THREE.BoxGeometry(0.07, 1.9, 0.07), wood, sl);
    const lb = canvasTex(1024, 200, (g, w, h) => { g.fillStyle = hex(rl.accent); g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 104px Fredoka, Nunito, sans-serif'; g.fillText(rest.name.toUpperCase(), w / 2, 80); g.font = '700 52px "Malgun Gothic", sans-serif'; g.fillText('서울 그릴 · 숯불구이', w / 2, 160); });
    scene.add(box(5.8, 1.1, 0.32, dark, 0, 3.75, zf - 0.22), face(5.6, 0.95, new THREE.MeshBasicMaterial({ map: lb }), 0, 3.75, zf - 0.39));
    for (const [x, chars, cols] of [[-6.6, '고기구이', ['#d62828', '#f4a300']], [6.6, '숯불갈비', ['#1d6fd6', '#d62828']]]) {
      scene.add(box(0.12, 0.12, 0.9, steel, x, 4.55, zf - 0.45), box(0.12, 0.12, 0.9, steel, x, 1.75, zf - 0.45));
      [...chars].forEach((ch, i) => {
        const t = canvasTex(128, 128, (g) => { g.fillStyle = cols[i % 2]; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; g.font = '900 92px "Malgun Gothic", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 64, 70); });
        const glyph = new THREE.MeshBasicMaterial({ map: t }), mats = Array(6).fill(dark); mats[x < 0 ? 0 : 1] = glyph; mats[x < 0 ? 1 : 0] = glyph;
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.62, 0.62), mats); b.position.set(x, 4.2 - i * 0.68, zf - 0.6); scene.add(b);
      });
    }
    scene.add(box(11, 0.12, 1.2, std(0x1a1a1a, { metalness: 0.6, roughness: 0.4 }), 0, 2.95, zf - 0.6), box(11, 0.035, 0.035, glowM(0xffe2b0, 2), 0, 2.88, zf - 1.19));
    for (const x of [-4.5, -1.5, 1.5, 4.5]) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.08, 12), glowM(0xfff2d0, 2)); d.rotation.x = Math.PI / 2; d.position.set(x, 2.885, zf - 0.6); scene.add(d); }
    frames(std(0x111111, { metalness: 0.5, roughness: 0.4 }), 0.06);
    door(std(0x2b3a4a, { roughness: 0.05, metalness: 0.5 }), { glass: warmGlass, handle: steel, trim: std(0x111111) });
    for (const [x, z] of [[-3.5, 1.2], [0.5, 1.8], [3.5, 1.0]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.6, 16), steel); p.position.set(x, H + 0.8, zf + z); const c = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.3, 16), steel); c.position.set(x, H + 1.85, zf + z); scene.add(p, c, box(0.12, 0.12, 0.12, steel, x, H + 1.65, zf + z)); }
    scene.add(box(1.2, 0.7, 1.0, steel, 6.0, H + 0.35, zf + 1.5));
    scene.add(rod(V(-7.2, 1.0, zf - 0.25), V(-7.2, H + 1.0, zf - 0.25), 0.18, steel), rod(V(-7.2, 1.0, zf - 0.25), V(-7.2, 1.0, zf - 0.02), 0.18, steel));
    const puffs = []; for (let i = 0; i < 9; i++) puffs.push([-3.5 + (i % 3) * 3.5 + (rnd() - 0.5) * 0.4, H + 2.2 + Math.floor(i / 3) * 0.45, zf + 1.4, 0.8 + Math.floor(i / 3) * 0.35, 0xdddddd]);
    instanced(scene, sph(0.3), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false }), puffs).castShadow = false;
    for (const s of [-1, 1]) { scene.add(box(1.8, 0.5, 0.5, std(0x8a8a86, { roughness: 0.9 }), s * 5.9, 0.25, zf - 0.4)); for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 1), std(0x2f6b3a, { roughness: 0.9, flatShading: true })); b.position.set(s * 5.9 - 0.55 + k * 0.55, 0.72, zf - 0.4); scene.add(b); } }
    light(new THREE.PointLight(rl.accent, 6, 7, 2), 0, 3.3, zf - 1.3);
  }

  if (st === 'taverna') { // whitewash, blue door and shutters, blue dome, bougainvillea
    const H = 4.0, blue = std(0x1d5fbf, { roughness: 0.5 }), white = new THREE.MeshStandardMaterial({ roughness: 0.95, map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#f7f6f1'; g.fillRect(0, 0, w, h); for (let i = 0; i < 20; i++) { g.fillStyle = `rgba(200,195,180,${rnd() * 0.12})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 6 + rnd() * 18, 0, 7); g.fill(); } }) });
    shell(white, H, 2, 0xeeeae0);
    scene.add(wbox(2 * HW + 0.6, 0.5, 0.3, white, 0, H + 0.25, zf - 0.1, 2)); const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2 * HW + 0.6, 16), white); lip.rotation.z = Math.PI / 2; lip.position.set(0, H + 0.5, zf - 0.1); scene.add(lip);
    band(0.12, 0.24, 0.12, blue, 0.72);
    frames(blue, 0.12, 0.12);
    const shut = new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#1d5fbf'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.25)'; for (let x = 10; x < w; x += 14) g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(0, 30, w, 5); g.fillRect(0, 94, w, 5); }) });
    for (const x of [-3, 3]) for (const s of [-1, 1]) scene.add(box(0.95, 1.95, 0.05, shut, x + s * 1.75, 1.8, zf - 0.08));
    door(blue, { handle: metal(0x222222, 0.5), trim: std(0xffffff) });
    for (let i = 0; i < 3; i++) scene.add(box(1.8 - i * 0.2, 0.08, 0.35 - i * 0.08, std(0xffffff), 0, 0.08 + i * 0.08, zf - 0.25 + i * 0.04));
    const dome = new THREE.Group(); dome.position.set(-5.4, H + 0.3, zf + 2.0);
    dome.add(new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.8, 24), white).translateY(0.4)); const dm = new THREE.Mesh(new THREE.SphereGeometry(1.15, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), std(0x1d5fbf, { roughness: 0.35 })); dm.position.y = 0.8; dome.add(dm, box(0.06, 0.5, 0.06, white, 0, 2.15, 0), box(0.3, 0.06, 0.06, white, 0, 2.25, 0)); scene.add(dome);
    const bell = new THREE.Group(); bell.position.set(5.6, H + 0.5, zf + 0.1); bell.add(box(1.4, 1.6, 0.3, white, 0, 0.8, 0)); const hole = face(0.6, 0.8, std(0x1d5fbf), 0, 0.9, -0.16); bell.add(hole); const bl = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.3], [0.08, 0.28], [0.12, 0.1], [0.18, 0], [0, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 16), metal(0xc9a227, 0.3)); bl.position.set(0, 0.65, -0.2); bell.add(bl); scene.add(bell);
    // bougainvillea arching over the door and spilling along the top
    const fl = [];
    for (let i = 0; i < (LOW ? 120 : 460); i++) {
      const t = rnd(); let p;
      if (t < 0.55) { const a = rnd() * Math.PI, r = 1.05 + rnd() * 0.45; p = [Math.cos(a) * r * 1.1, 2.4 + Math.sin(a) * r * 0.9, zf - 0.15 - rnd() * 0.35]; }
      else if (t < 0.85) p = [0.6 + rnd() * 5.5, H - 0.2 + (rnd() - 0.3) * 0.7, zf - 0.15 - rnd() * 0.3];
      else p = [1.15 + (rnd() - 0.5) * 0.4, rnd() * 2.6, zf - 0.2 - rnd() * 0.2];
      fl.push([...p, 0.8 + rnd() * 0.6, rnd() < 0.22 ? 0x3f7a2a : [0xd6246e, 0xe83e8c, 0xff5fa2, 0xc2185b][i % 4]]);
    }
    instanced(scene, new THREE.IcosahedronGeometry(0.07, 0), std(0xffffff, { roughness: 0.7 }), fl);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(1.25, 0, zf - 0.2), V(1.1, 1.3, zf - 0.22), V(1.3, 2.5, zf - 0.2), V(0.6, 3.4, zf - 0.25)]), 20, 0.06, 6), darkWood));
    scene.add(face(3.6, 0.62, new THREE.MeshStandardMaterial({ map: textTex(rest.name, { bg: '#ffffff', fg: '#1d5fbf', border: '#1d5fbf', font: '800 130px Georgia, serif' }) }), -4.2, 3.4, zo - 0.03));
    for (const x of [-6.4, 5.4]) { const cloth = std(0xffffff, { roughness: 0.9 }); cafeTable(scene, x, zf - 1.05, cloth, blue, blue, false); scene.add(box(0.76, 0.12, 0.76, cloth, x, 0.68, zf - 1.05)); }
    const amph = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.12, 0.02], [0.28, 0.35], [0.26, 0.6], [0.1, 0.8], [0.09, 0.9], [0.13, 0.95]].map(([a, b]) => new THREE.Vector2(a, b)), 18), std(0xc0663a, { roughness: 0.8, side: THREE.DoubleSide })); amph.position.set(7.4, 0.04, zf - 0.5); amph.castShadow = true; scene.add(amph);
    for (const x of [-1.6, 1.6]) { const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.35, 16), blue); pot.position.set(x, 0.2, zf - 0.4); scene.add(pot); const gr = []; for (let i = 0; i < 16; i++) gr.push([x + (rnd() - 0.5) * 0.35, 0.45 + rnd() * 0.2, zf - 0.4 + (rnd() - 0.5) * 0.3, 1, i % 3 ? 0xd62839 : 0x3f8a3a]); instanced(scene, new THREE.IcosahedronGeometry(0.06, 0), std(0xffffff), gr); }
    light(new THREE.PointLight(0xfff0c8, 4, 6, 2), 0, 2.6, zf - 1.0);
  }

  if (st === 'churrasco') { // brick and heavy timber, pergola with bunting, an open fire grill out front
    const H = 4.8, timber = std(0x5a3a22, { roughness: 0.8 }), brick = new THREE.MeshStandardMaterial({ map: bricks([1, 1], 0x9a4a34), roughness: 0.9 });
    shell(brick, H, 1.2, 0x3b2a1e);
    scene.add(wbox(2 * HW + 0.6, H - 3.0, 0.1, new THREE.MeshStandardMaterial({ map: planks('#7a4a28', [1, 1]), roughness: 0.85 }), 0, 3.0 + (H - 3.0) / 2, zf - 0.08, 2));
    frames(timber, 0.16, 0.16);
    door(std(0x4a2a17), { handle: metal(0x222222, 0.5), trim: timber });
    for (const y of [0.6, 1.7]) scene.add(box(1.0, 0.08, 0.1, metal(0x222222, 0.5), 0, y, zf - 0.12));
    const posts = [-7.6, -3.5, 3.5, 7.6];
    for (const x of posts) { scene.add(box(0.3, 3.4, 0.3, timber, x, 1.7, zf - 1.6)); for (const s of [-1, 1]) { const br = box(0.12, 0.8, 0.12, timber, x + s * 0.3, 3.0, zf - 1.6); br.rotation.z = s * 0.7; scene.add(br); } }
    scene.add(box(2 * HW - 1, 0.3, 0.3, timber, 0, 3.45, zf - 1.6));
    const raf = []; for (let x = -8; x <= 8; x += 0.8) raf.push([x, 3.62, zf - 0.85, 1, 0x4a2f1b, [0.06, 0, 0]]); instanced(scene, new THREE.BoxGeometry(0.14, 0.2, 1.9), std(0xffffff, { roughness: 0.8 }), raf);
    scene.add(face(4.4, 0.8, new THREE.MeshStandardMaterial({ map: textTex(rest.name.toUpperCase(), { bg: '#009c3b', fg: '#ffdf00', border: '#002776', font: '900 140px Fredoka, Nunito, sans-serif' }), roughness: 0.5 }), 0, 3.97, zf - 1.82));
    // green-yellow-blue bunting between the posts
    const tri = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.12, 0), new THREE.Vector2(0.12, 0), new THREE.Vector2(0, -0.28)]));
    const flags = []; for (let i = 0; i < posts.length - 1; i++) swag(V(posts[i], 3.3, zf - 1.75), V(posts[i + 1], 3.3, zf - 1.75), 12, 0.35).forEach((p, k) => flags.push([p.x, p.y, p.z, 1, [0x009c3b, 0xffdf00, 0x002776][k % 3], [0, 0, 0]]));
    instanced(scene, tri, std(0xffffff, { side: THREE.DoubleSide, roughness: 0.9 }), flags);
    const brz = canvasTex(160, 112, (g, w, h) => { g.fillStyle = '#009c3b'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffdf00'; g.beginPath(); g.moveTo(w / 2, 10); g.lineTo(w - 12, h / 2); g.lineTo(w / 2, h - 10); g.lineTo(12, h / 2); g.fill(); g.fillStyle = '#002776'; g.beginPath(); g.arc(w / 2, h / 2, 26, 0, 7); g.fill(); });
    scene.add(box(0.06, 2.2, 0.06, metal(0xcccccc, 0.3), 7.2, H + 1.1, zf + 0.2), face(1.1, 0.75, new THREE.MeshStandardMaterial({ map: brz, side: THREE.DoubleSide }), 6.6, H + 1.8, zf + 0.2));
    // the churrasqueira: brick grill, glowing coals, skewers, dancing flames, a chimney hood
    const gx = -5.6, gz = zf - 0.7, grill = new THREE.Group(); grill.position.set(gx, 0, gz);
    grill.add(wbox(2.0, 0.85, 0.9, brick, 0, 0.43, 0, 1.2), box(1.8, 0.06, 0.7, glowM(0xff5a1f, 2.4), 0, 0.88, 0));
    for (let i = 0; i < 5; i++) { grill.add(rod(V(-0.8 + i * 0.4, 1.2, -0.45), V(-0.8 + i * 0.4, 1.2, 0.45), 0.012, metal(0xcfd4da, 0.2))); for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(sph(0.075), std(0x7a3311, { roughness: 0.5 })); m.scale.set(1, 0.85, 1.25); m.position.set(-0.8 + i * 0.4, 1.2, -0.3 + k * 0.2); grill.add(m); } }
    const flames = []; for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.38, 8), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffb12b : 0xff5a1f, transparent: true, opacity: 0.85 })); f.position.set(-0.75 + i * 0.25, 1.05, (rnd() - 0.5) * 0.3); grill.add(f); flames.push(f); }
    const hood = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.7, 4, 1, true), std(0x2a2a2a, { metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide })); hood.rotation.y = Math.PI / 4; hood.scale.z = 0.6; hood.position.y = 2.1; grill.add(hood, box(0.5, 3.4, 0.5, brick, 0, 4.1, 0.2));
    for (const s of [-1, 1]) grill.add(box(0.12, 1.3, 0.12, metal(0x2a2a2a, 0.5), s * 0.9, 1.5, 0));
    scene.add(grill);
    const logs = []; for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) logs.push([-7.6 + i * 0.22 + r * 0.11, 0.12 + r * 0.19, zf - 0.6, 1, 0x6b4426, [Math.PI / 2, 0, 0]]); instanced(scene, new THREE.CylinderGeometry(0.1, 0.1, 0.7, 10), std(0xffffff, { roughness: 0.9 }), logs);
    for (const x of [-1.6, 1.6]) { const l = new THREE.Mesh(sph(0.14), glowM(0xffd166, 1.2)); l.position.set(x, 3.0, zf - 1.6); scene.add(l, box(0.01, 0.3, 0.01, dark, x, 3.2, zf - 1.6)); }
    const fire = light(new THREE.PointLight(0xff6a1f, 10, 8, 2), gx, 1.6, gz - 0.6);
    fx = (dt, t) => { flames.forEach((f, i) => { f.scale.y = 1 + Math.sin(t * 11 + i * 1.7) * 0.35; f.scale.x = f.scale.z = 1 - Math.sin(t * 9 + i) * 0.15; }); fire.intensity = 9 + Math.sin(t * 13) * 1.5 + Math.sin(t * 7.3) * 1.2; };
  }
  NF.flush();
  return fx;
}

// ---------- La Troquita: the kitchen is the truck, parked at the back of its patio
function buildTruck(scene, look, rest, NF) {
  const rl = rest.look, z0 = 5.85, Ht = 3.4, body = std(rl.walls[0], { roughness: 0.35, metalness: 0.3 }), trim = std(rl.trim, { roughness: 0.4 }), red = std(rl.accent, { roughness: 0.4 });
  const dark = std(0x1d1f22, { roughness: 0.8 }), chrome = metal(0xe3e7ea, 0.15), glass = std(0x1c2a36, { roughness: 0.05, metalness: 0.4, side: THREE.DoubleSide });
  // body shell around the kitchen: ends, back, roof with a rounded front lip
  scene.add(box(0.2, Ht, 6.6, body, -6.1, Ht / 2, 9.15), box(0.2, Ht, 6.6, body, 6.1, Ht / 2, 9.15), box(12.4, 0.14, 6.6, body, 0, Ht + 0.05, 9.15), box(12.4, Ht, 0.15, body, 0, Ht / 2, 12.45));
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 12.4, 16), body); lip.rotation.z = Math.PI / 2; lip.position.set(0, Ht, 5.98); scene.add(lip);
  for (const [x0, x1] of [[-6.2, -1.05], [1.05, 6.2]]) { const w = x1 - x0, cx = (x0 + x1) / 2; scene.add(box(w, 0.42, 0.12, dark, cx, 0.21, z0 - 0.02), box(w, 0.28, 0.05, trim, cx, 0.6, z0 - 0.04), box(w, 0.08, 0.04, red, cx, 0.86, z0 - 0.04)); }
  scene.add(box(1.8, 0.18, 0.55, new THREE.MeshStandardMaterial({ map: diamond([3, 1]), metalness: 0.7, roughness: 0.35 }), 0, 0.09, 5.55)); // door step
  scene.add(box(0.08, 2.4, 0.08, chrome, -1.04, 1.2, z0 - 0.04), box(0.08, 2.4, 0.08, chrome, 1.04, 1.2, z0 - 0.04), box(2.16, 0.08, 0.08, chrome, 0, 2.4, z0 - 0.04));
  // wheels: tyre, hubcap, lug nuts, arch
  for (const x of [-7.35, 2.9, 4.3]) {
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.36, 28), dark); tyre.rotation.x = Math.PI / 2; tyre.position.set(x, 0.55, z0 + 0.05); tyre.castShadow = true;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.06, 24), chrome); hub.rotation.x = Math.PI / 2; hub.position.set(x, 0.55, z0 - 0.15);
    const capM = new THREE.Mesh(sph(0.1), chrome); capM.scale.z = 0.5; capM.position.set(x, 0.55, z0 - 0.18);
    const arch = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.74, 24, 1, 0, Math.PI), red); arch.rotation.y = Math.PI; arch.position.set(x, 0.55, z0 - 0.08);
    scene.add(tyre, hub, capM, arch);
    for (let i = 0; i < 5; i++) { const n = new THREE.Mesh(sph(0.025), dark); n.position.set(x + Math.cos(i * 1.257) * 0.18, 0.55 + Math.sin(i * 1.257) * 0.18, z0 - 0.19); scene.add(n); }
  }
  // the cab: one extruded side profile with a raked windshield
  const prof = new THREE.Shape([[1.2, 0.38], [-1.2, 0.38], [-1.2, 1.5], [-0.75, 1.62], [-0.55, 1.65], [-0.05, 2.95], [1.2, 2.95]].map(([a, b]) => new THREE.Vector2(a, b)));
  const cab = new THREE.Group(); cab.position.set(-7.4, 0, 9.15);
  const shellG = new THREE.ExtrudeGeometry(prof, { depth: 6.3, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }); shellG.translate(0, 0, -3.15);
  const cabM = new THREE.Mesh(shellG, body); cabM.castShadow = true; cab.add(cabM);
  const ws = box(0.04, 1.36, 5.9, glass, -0.33, 2.3, 0); ws.rotation.z = -0.367; ws.position.x -= 0.05; cab.add(ws);
  const sideWin = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[-0.38, 1.85], [0.04, 2.78], [0.95, 2.78], [0.95, 1.85]].map(([a, b]) => new THREE.Vector2(a, b)))), glass); sideWin.position.z = -3.23; cab.add(sideWin);
  cab.add(box(0.03, 1.3, 0.02, dark, 1.0, 1.4, -3.23), box(0.03, 1.3, 0.02, dark, -0.45, 1.25, -3.23), box(0.2, 0.05, 0.04, chrome, 0.75, 1.55, -3.25));
  cab.add(box(0.2, 0.28, 6.5, chrome, -1.3, 0.5, 0), box(0.04, 0.6, 2.4, chrome, -1.24, 1.0, 0));
  for (const z of [-2.4, 2.4]) { const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 16), glowM(0xfff5d6, 1.2)); hl.rotation.z = Math.PI / 2; hl.position.set(-1.24, 1.12, z); cab.add(hl); }
  cab.add(rod(V(-0.55, 2.2, -3.2), V(-0.7, 2.2, -3.55), 0.02, dark), box(0.08, 0.3, 0.18, dark, -0.72, 2.2, -3.6));
  const logo = textTex('🌮', { w: 256, h: 256, font: '190px "Segoe UI Emoji", "Apple Color Emoji", sans-serif' }); const lg = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85), decal(logo)); lg.position.set(0.3, 1.05, -3.24); lg.rotation.y = Math.PI; cab.add(lg);
  scene.add(cab);
  // serving window with a propped-up awning flap, counter ledge and condiments
  const sx = 3.5, sw = 3.4;
  scene.add(face(sw, 1.15, std(0x3a2416, { emissive: 0xffa040, emissiveIntensity: 0.45 }), sx, 1.85, z0 - 0.03));
  scene.add(box(sw + 0.12, 0.08, 0.08, chrome, sx, 2.45, z0 - 0.06), box(0.08, 1.2, 0.08, chrome, sx - sw / 2, 1.85, z0 - 0.06), box(0.08, 1.2, 0.08, chrome, sx + sw / 2, 1.85, z0 - 0.06));
  scene.add(box(sw + 0.3, 0.06, 0.45, chrome, sx, 1.27, z0 - 0.24), box(0.05, 0.3, 0.3, chrome, sx - 1.4, 1.1, z0 - 0.17), box(0.05, 0.3, 0.3, chrome, sx + 1.4, 1.1, z0 - 0.17));
  [[0xd62828, 2.2], [0xffbf00, 2.35], [0x3f8a3a, 2.5], [0xd62828, 4.6], [0xffbf00, 4.75]].forEach(([c, x]) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.2, 12), std(c, { roughness: 0.3 })); b.position.set(x, 1.4, z0 - 0.28); scene.add(b, new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 8), std(0xffffff)).translateX(x).translateY(1.53).translateZ(z0 - 0.28)); });
  scene.add(box(0.22, 0.16, 0.14, chrome, 3.3, 1.38, z0 - 0.28), new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.18, 16), std(0xffffff, { transparent: true, opacity: 0.4, roughness: 0.05 })).translateX(3.8).translateY(1.39).translateZ(z0 - 0.28));
  const flap = new THREE.Group(); flap.position.set(sx, 2.47, z0 - 0.06); flap.rotation.x = -1.15;
  flap.add(box(sw + 0.3, 1.1, 0.05, body, 0, 0.55, 0), face(sw + 0.3, 1.1, new THREE.MeshStandardMaterial({ map: stripes(hex(rl.accent), '#fff4dc'), roughness: 0.8 }), 0, 0.55, -0.03)); scene.add(flap);
  for (const s of [-1, 1]) scene.add(rod(V(sx + s * 1.6, 2.0, z0 - 0.07), V(sx + s * 1.6, 2.92, z0 - 1.06), 0.015, chrome));
  // painted menu board and the name across the body
  const menuT = canvasTex(512, 384, (g, w, h) => {
    g.fillStyle = '#1f2421'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ff9f1c'; g.lineWidth = 12; g.strokeRect(8, 8, w - 16, h - 16);
    g.textAlign = 'center'; g.fillStyle = '#ffbf00'; g.font = '800 56px Fredoka, Nunito, sans-serif'; g.fillText('MENÚ', w / 2, 70);
    g.font = '600 34px Fredoka, Nunito, sans-serif'; [['Tacos al pastor', '$3'], ['Burrito', '$8'], ['Quesadilla', '$6'], ['Elote', '$4'], ['Horchata', '$3']].forEach(([a, b], i) => { const y = 128 + i * 50; g.textAlign = 'left'; g.fillStyle = ['#ffffff', '#5ee0d4', '#ffffff', '#ff8a8a', '#ffffff'][i]; g.fillText(a, 40, y); g.textAlign = 'right'; g.fillStyle = '#ffbf00'; g.fillText(b, w - 40, y); });
  });
  scene.add(face(2.4, 1.8, new THREE.MeshStandardMaterial({ map: menuT, roughness: 0.8 }), -3.9, 1.65, z0 - 0.04), box(2.56, 1.96, 0.05, trim, -3.9, 1.65, z0 + 0.01));
  scene.add(face(4.6, 0.9, decal(textTex(rest.name, { fg: '#ffffff', stroke: hex(rl.accent), font: '900 170px Fredoka, Nunito, sans-serif' })), -3.5, 2.95, z0 - 0.05));
  // a giant taco on the roof
  const taco = new THREE.Group(); taco.position.set(1.6, Ht + 0.15, 6.8);
  const shellM = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.5, 28, 1, false, -Math.PI / 2, Math.PI), std(0xf2c14e, { roughness: 0.7 })); shellM.rotation.x = Math.PI / 2; shellM.position.y = 0.9; shellM.castShadow = true; taco.add(shellM);
  const fill = []; for (let i = 0; i < 46; i++) fill.push([(rnd() - 0.5) * 1.55, 0.92 + rnd() * 0.1, (rnd() - 0.5) * 0.4, 0.8 + rnd() * 0.5, [0x5fae42, 0x5fae42, 0xd62828, 0x7a3b1a, 0xffffff][i % 5]]);
  instanced(taco, sph(0.07), std(0xffffff, { roughness: 0.6 }), fill);
  for (const x of [-0.5, 0.5]) taco.add(box(0.08, 0.3, 0.08, chrome, x, 0.12, 0)); scene.add(taco);
  // around the truck: generator + cable, cooler, propane, bin, A-frame sign
  scene.add(box(1.0, 0.75, 0.7, std(0xf2c230, { roughness: 0.5 }), 7.2, 0.4, 7.2), box(0.6, 0.3, 0.02, dark, 7.2, 0.45, 6.84), rod(V(6.7, 0.1, 7.2), V(6.2, 0.6, 7.6), 0.02, dark));
  scene.add(box(0.75, 0.45, 0.45, std(0x1d6fd6, { roughness: 0.4 }), -1.8, 0.23, 5.25), box(0.78, 0.08, 0.48, std(0xffffff), -1.8, 0.49, 5.25));
  const tank = new THREE.Mesh(cap(0.2, 0.5), std(0xf4f4f0, { roughness: 0.4 })); tank.position.set(6.6, 0.45, 6.4); scene.add(tank);
  const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.9, 16), std(0x2d6a4f)); bin.position.set(6.7, 0.45, 5.1); scene.add(bin);
  const af = new THREE.Group(), afT = new THREE.MeshStandardMaterial({ map: canvasTex(128, 176, (g, w, h) => { g.fillStyle = '#20261f'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.fillStyle = '#ff9f1c'; g.font = '800 30px Fredoka, sans-serif'; g.fillText('TACOS', w / 2, 52); g.fillStyle = '#fff'; g.font = '700 26px Fredoka, sans-serif'; g.fillText('3 x $8', w / 2, 100); g.fillStyle = '#5ee0d4'; g.fillText('¡Hoy!', w / 2, 146); }) });
  for (const s of [-1, 1]) { const p = box(0.55, 0.85, 0.03, afT, 0, 0.42, s * 0.12); p.rotation.x = s * 0.22; p.rotation.y = s > 0 ? 0 : Math.PI; af.add(p); } af.position.set(1.75, 0, 4.7); scene.add(af);
  // a hedge and trees behind, so the truck isn't parked at the edge of the world
  scene.add(box(30, 1.4, 1.0, std(0x3f7a3a, { roughness: 1, flatShading: true }), 0, 0.7, 14.5));
  for (const [x, z, s] of [[-11, 16, 1.3], [10, 17, 1.2], [-4, 19, 1.4], [4, 21, 1.5], [13, 22, 1.3], [-14, 22, 1.4], [0, 25, 1.6]]) NF.tree(x, z, s, look.foliage.length > 2 ? 'blossom' : 'round', look.foliage.length ? look.foliage : undefined);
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
      if (LOW && Math.abs(Math.round(x * 7 + z * 13)) % 3 > 0 && Math.hypot(x, z + 6) > 12) return; // low: drop ~2/3 of the far trees
      const opt = kind === 'blossom' ? { key: 'blossom', geo: blossomGeo, mat: petalMat, per: LOW ? 22 : 55, spread: 0.75 * s, size: 1.0 * s, splay: 1.5, colors }
        : { key: 'leaf', geo: leafGeo, mat: petalMat, per: LOW ? 28 : 70, spread: 0.85 * s, size: 0.32 * s, splay: 1.1, colors };
      branch(new THREE.Vector3(x, 0, z), new THREE.Vector3((rnd() - 0.5) * 0.15, 1, (rnd() - 0.5) * 0.15).normalize(), 1.9 * s, 0.2 * s, 3, opt);
    },
    pine(x, z, s = 1) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.18 * s, 1.4 * s, 8), bark); t.position.set(x, 0.7 * s, z); scene.add(t);
      for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry((1.5 - i * 0.24) * s, 1.3 * s, 10), std(new THREE.Color(0x2f6b3a).offsetHSL(0, 0, (rnd() - 0.5) * 0.06).getHex(), { roughness: 0.9, flatShading: true })); c.position.set(x, (1.4 + i * 0.75) * s, z); c.rotation.y = rnd() * 3; c.castShadow = true; scene.add(c); }
    },
    grass(n, area, colors) {
      n = few(n);
      const g = new THREE.ConeGeometry(0.025, 0.28, 3); g.translate(0, 0.14, 0);
      for (let i = 0; i < n; i++) { const [x, z] = area(); e.set((rnd() - 0.5) * 0.5, rnd() * 6, (rnd() - 0.5) * 0.5); const k = 0.6 + rnd() * 0.9; m.compose(v.set(x, 0, z), q.setFromEuler(e), sc.set(k, k * (0.8 + rnd()), k)); add('grass', g, std(0xffffff, { roughness: 1 }), m, colors[i % colors.length]); }
    },
    flowers(x, z, n, colors, spread = 0.4) {
      n = Math.max(3, few(n));
      const stemG = new THREE.CylinderGeometry(0.008, 0.008, 0.3, 4); stemG.translate(0, 0.15, 0);
      const headG = new THREE.IcosahedronGeometry(0.05, 0); headG.translate(0, 0.31, 0);
      for (let i = 0; i < n; i++) { e.set((rnd() - 0.5) * 0.4, 0, (rnd() - 0.5) * 0.4); m.compose(v.set(x + (rnd() - 0.5) * spread * 2, 0, z + (rnd() - 0.5) * spread), q.setFromEuler(e), sc.set(1, 0.7 + rnd() * 0.6, 1)); add('stem', stemG, std(0xffffff), m, 0x3f8a3a); add('head', headG, std(0xffffff, { roughness: 0.5 }), m, colors[i % colors.length]); }
    },
    // ground scatter: fallen petals / leaves
    scatter(n, area, colors, size = 0.09) { n = few(n); for (let i = 0; i < n; i++) { const [x, z] = area(); e.set(-Math.PI / 2 + (rnd() - 0.5) * 0.3, 0, rnd() * 6.3); m.compose(v.set(x, 0.01, z), q.setFromEuler(e), sc.set(size, size, size)); add('leaf', leafGeo, petalMat, m, colors[i % colors.length]); } },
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
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 200), std(look.ground, { roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.06, -50); ground.receiveShadow = true; scene.add(ground);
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
  return Array.from({ length: LOW ? 3 : 8 }, (_, i) => {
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
  const n = LOW ? 80 : 500, pos = new Float32Array(n * 3);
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
    for (const z of [0, 3]) for (let i = 0; i < 24; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.36), std(papel[i % 5], { side: THREE.DoubleSide, roughness: 0.9 })); f.position.set(-HW + 0.4 + i * ((HW * 2 - 0.8) / 23), 2.95 - Math.sin((i / 23) * Math.PI) * 0.25, z); realScene.add(f); }
    for (const [x, z] of [[2.6, -4.2], [-2.8, -4.2], [-3.7, -0.4], [3.9, 0.4]]) { scene.add(box(0.05, 2.4, 0.05, std(0xdddddd), x, 1.2, z)); const u = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.45, 8, 1, true), std(papel[Math.abs(Math.round(x * z)) % 5], { side: THREE.DoubleSide })); u.position.set(x, 2.55, z); scene.add(u); }
    for (const z of [-4.5, -1.5, 1.5, 4.5]) for (const x of [-HW + 0.2, HW - 0.2]) realScene.add(box(0.1, 3.2, 0.1, std(0x6b4a2f), x, 1.6, z));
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
    for (let i = 0; i < 5; i++) { const d = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 1.6, 24, 1, true, -0.42, 0.84), std(fab[i], { side: THREE.DoubleSide, roughness: 1 })); d.rotation.set(Math.PI / 2, 0, 0); d.position.set(0, 8.85, -4.8 + i * 2.4); d.scale.set(1, 1, 1); scene.add(d); }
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
