// 3D restaurant: exterior (menu backdrop), kitchen → swinging doors → dining room, cartoon critic + customers.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RESTAURANT } from './config.js';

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
const TABLES = [[-2.8, -4.2], [-3.7, -0.4], [3.9, 0.4], [-3.7, 3.2], [3.9, 3.4]];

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
const bricks = (rep) => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#5a4a44'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { g.fillStyle = hex(new THREE.Color(0x9a4a34).offsetHSL(0, 0, (rnd() - 0.5) * 0.12)); g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); }
  noise(g, w, h, 0.08);
}, rep);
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

function makePerson({ skin, hair, outfit, critic = false, seed = 1 }) {
  rngSeed = seed * 7919 + 11;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const skinM = toon(skin), outfitM = toon(outfit), pants = toon(critic ? 0x23232f : 0x3a3f4a);
  const legs = [-0.11, 0.11].map((x) => { const p = new THREE.Group(); p.position.set(x, 0.82, 0); p.add(part(cap(0.075, 0.5), pants, 0, -0.38, 0)); p.add(part(new THREE.SphereGeometry(0.09, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), toon(0x2a1d16), 0, -0.74, 0.04)); body.add(p); return p; });
  const torso = part(cap(0.25, 0.42), outfitM, 0, 1.18, 0); torso.scale.set(1, 1, 0.8); body.add(torso);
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
  if (critic) {
    for (const s of [-1, 1]) { const m = part(new THREE.TorusGeometry(0.045, 0.016, 8, 16, Math.PI * 1.2), hairM, s * 0.05, -0.075, 0.225, 0.08); m.rotation.z = s > 0 ? -0.3 : Math.PI + 0.3; head.add(m); }
    const beret = part(new THREE.CylinderGeometry(0.25, 0.23, 0.07, 32), toon(0x1c1c22), 0.03, 0.2, -0.02); beret.rotation.z = -0.25; head.add(beret);
    head.add(part(sph(0.025), toon(0x1c1c22), 0.0, 0.25, 0, 0));
    const gold = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 1, roughness: 0.2 });
    const mono = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.01, 10, 28), gold); mono.position.set(0.085, 0.03, 0.245); head.add(mono);
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.003, 4, 20, 1.6), gold); chain.position.set(0.12, -0.08, 0.22); chain.rotation.z = -1.2; head.add(chain);
  } else {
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
export function createWorld(canvas, { scene: sceneId = 'blossom', shade = 'light', customers = 2, menu = false } = {}) {
  const look = LOOKS[sceneId] ?? LOOKS.blossom;
  rngSeed = 3;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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

  const wallColor = look.walls[shade === 'dark' ? 1 : 0];
  buildInterior(scene, look, sceneId, wallColor);
  buildFacade(scene, look, sceneId);
  buildExterior(scene, look, sceneId);
  const doors = buildDoors(scene);
  const particles = look.particle ? buildParticles(scene, look) : null;
  const windmill = scene.getObjectByName('blades');

  const critic = makePerson({ skin: 0xf1c7a3, hair: 0x3b2a20, outfit: 0x2a2a3a, critic: true, seed: 99 });
  critic.root.position.copy(CRITIC_SEAT); scene.add(critic.root);
  const sit = (p, on) => { p.body.position.y = on ? -0.36 : 0; p.legs.forEach((l) => (l.rotation.x = on ? -1.45 : 0)); };
  sit(critic, true);

  const guests = [];
  for (let i = 0; i < Math.min(customers, TABLES.length); i++) {
    const [tx, tz] = TABLES[i], side = i % 2 ? 1 : -1;
    const p = makePerson({ skin: SKINS[i % SKINS.length], hair: HAIRS[(i * 2 + 1) % HAIRS.length], outfit: OUTFITS[(i * 3) % OUTFITS.length], seed: i + 1 });
    p.root.position.set(tx, 0, tz + side * 0.72); p.root.rotation.y = side > 0 ? Math.PI : 0; sit(p, true);
    p.phase = i * 1.7; scene.add(p.root); guests.push(p);
  }

  const arm = buildArm(camera);
  let carried = null;

  let visible = true, skip = false, walking = null, menuMode = menu, lookX = 0, lookY = 0, curX = 0, curY = 0, reactT = -1, reactGrade = 'B';
  const tweens = [];
  const tween = (dur, fn) => new Promise((resolve) => tweens.push({ t: 0, dur, fn, resolve }));
  const clock = new THREE.Clock();
  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  resize(); addEventListener('resize', resize);
  const onKey = (e) => { if (e.code === 'Space' && walking) { skip = true; e.preventDefault(); } };
  addEventListener('keydown', onKey);
  const MENU_POS = new THREE.Vector3(0, 1.7, -13.2), MENU_AT = new THREE.Vector3(0, 2.3, -6);
  if (menuMode) { camera.position.copy(MENU_POS); camera.lookAt(MENU_AT); arm.visible = false; } else { camera.position.copy(PATH_IN[0]); camera.lookAt(PATH_IN[1]); }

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
      camera.position.set(MENU_POS.x + curX * 0.4, MENU_POS.y - curY * 0.2, MENU_POS.z);
      camera.lookAt(MENU_AT.x + curX * 2.2, MENU_AT.y - curY * 1.1, MENU_AT.z);
    }
    // doors swing away from the chef (into the dining room) as he passes z≈6
    const z = camera.position.z, open = menuMode ? 0 : THREE.MathUtils.clamp((9.2 - z) / 1.4, 0, 1) * THREE.MathUtils.clamp((z - 2.6) / 1.6, 0, 1);
    doors[0].rotation.y = ease(open) * 1.45; doors[1].rotation.y = -ease(open) * 1.45;
    for (const p of [critic, ...guests]) p.head.rotation.z = Math.sin(time * 0.9 + (p.phase ?? 0)) * 0.05;
    for (const p of guests) { const k = Math.max(0, Math.sin(time * 1.3 + p.phase)); p.armR.rotation.x = -0.9 - k * 0.7; p.head.rotation.y = Math.sin(time * 0.4 + p.phase) * 0.4; }
    if (reactT >= 0) animateReaction(critic, reactGrade, (reactT += dt));
    if (particles) particles.update(dt, time);
    if (windmill) windmill.rotation.z += dt * 0.6;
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
      await tween(1.1, (u) => {
        critic.root.position.lerpVectors(from, MEET_SPOT, ease(u));
        critic.root.rotation.y = THREE.MathUtils.lerp(0, faceY, ease(Math.min(1, u * 1.6)));
        critic.legs[0].rotation.x = Math.sin(u * 18) * 0.5 * (1 - u); critic.legs[1].rotation.x = -critic.legs[0].rotation.x;
      });
      critic.legs.forEach((l) => (l.rotation.x = 0));
      // meeting point: exactly where the critic's hand can reach toward the chef, so the hands really touch
      critic.root.updateMatrixWorld(true);
      const shoulder = critic.armR.getWorldPosition(new THREE.Vector3());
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
        aim(critic.armR, meet, e);
      });
      await tween(1.0, (u) => {
        const s = Math.sin(u * Math.PI * 6) * 0.035 * (1 - u * 0.3);
        arm.position.copy(meetLocal).add(new THREE.Vector3(0, s, 0));
        aim(critic.armR, meet.clone().add(new THREE.Vector3(0, s, 0)), 1);
        critic.head.rotation.x = Math.sin(u * Math.PI * 3) * 0.08;
      });
    },
    async releaseHand() {
      const from = arm.position.clone(), armQ = arm.quaternion.clone(), q0 = critic.armR.quaternion.clone(), qRest = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.12));
      await tween(0.5, (u) => { arm.position.lerpVectors(from, arm.userData.rest, ease(u)); arm.quaternion.slerpQuaternions(armQ, new THREE.Quaternion(), ease(u)); critic.armR.quaternion.slerpQuaternions(q0, qRest, ease(u)); });
    },
    seatCritic() { critic.root.position.copy(CRITIC_SEAT); critic.root.rotation.set(0, 0, 0); critic.armR.rotation.set(0, 0, 0.12); critic.head.rotation.set(0, 0, 0); sit(critic, true); },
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
      scene.environment?.dispose(); pmrem.dispose(); renderer.dispose();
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
function buildArm(camera) {
  const g = new THREE.Group();
  const skin = std(0xe9b994, { roughness: 0.6 }), cloth = std(0xf7f7f4, { roughness: 0.9 });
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
    const h = new THREE.Mesh(cap(0.032, 0.09), skin); h.rotation.set(Math.PI / 2, 0, s * 0.3); h.position.set(s * 0.21, -0.4, -0.6); g.add(h);
    const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.5, 20), cloth); sl.rotation.x = Math.PI / 2; sl.position.set(s * 0.26, -0.45, -0.3); g.add(sl);
  }
  camera.add(g); return g;
}

// ---------- interior
function buildInterior(scene, look, sceneId, wallColor) {
  const H = 3.4;
  const wallM = new THREE.MeshStandardMaterial({ map: sceneId === 'urban' ? bricks([3, 2]) : paint(wallColor), color: sceneId === 'urban' ? new THREE.Color(wallColor).lerp(new THREE.Color(0xffffff), 0.3) : 0xffffff, roughness: 0.9 });
  const wainM = std(sceneId === 'japanese' ? 0x3b2a1e : new THREE.Color(wallColor).offsetHSL(0, -0.1, -0.25).getHex(), { roughness: 0.6 });
  const trimM = std(look.trim, { roughness: 0.5 });
  const floorTex = sceneId === 'urban' ? checker('#2b2d31', '#5b5f66', 8, [3, 3]) : planks(look.floor, [3, 3]);
  scene.add(box(12, 0.1, 12, new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.55 }), 0, -0.05, 0));
  scene.add(box(6, 0.1, 6.2, new THREE.MeshStandardMaterial({ map: checker('#e9e9e4', '#bfc3c6', 8, [3, 3]), roughness: 0.4 }), 0, -0.04, 9.1));
  scene.add(box(12, 0.1, 12, std(0xf4efe8), 0, H, 0), box(6, 0.1, 6.2, std(0xe3e5e6), 0, H, 9.1));
  for (let x = -4.5; x <= 4.5; x += 3) scene.add(box(0.22, 0.25, 12, std(0x6b4a2f), x, H - 0.12, 0));
  // wall with wainscot, chair rail, baseboard and crown (decor faces +z of the group)
  const wall = (w, x, z, rotY, depth = 0.25) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
    g.add(box(w, H, depth, wallM, 0, H / 2, 0));
    g.add(box(w, 1.0, 0.04, wainM, 0, 0.5, depth / 2 + 0.02), box(w, 0.06, 0.07, trimM, 0, 1.02, depth / 2 + 0.03), box(w, 0.14, 0.05, trimM, 0, 0.07, depth / 2 + 0.03), box(w, 0.12, 0.08, trimM, 0, H - 0.06, depth / 2 + 0.04));
    scene.add(g); return g;
  };
  wall(12, -6, 0, Math.PI / 2); wall(12, 6, 0, -Math.PI / 2);
  wall(5, -3.5, 6, Math.PI); wall(5, 3.5, 6, Math.PI);
  scene.add(box(2, H - 2.35, 0.25, wallM, 0, 2.35 + (H - 2.35) / 2, 6), box(2.2, 0.12, 0.3, trimM, 0, 2.4, 6));
  // window wall (z=-6): two windows at x=±3, solid wall elsewhere
  const ww = 2.4, y0 = 0.85, y1 = 2.75;
  for (const [x0, x1] of [[-6, -4.2], [-1.8, 1.8], [4.2, 6]]) wall(x1 - x0, (x0 + x1) / 2, -6, 0);
  const frame = std(sceneId === 'urban' ? 0x1e1e1e : 0xf2efe8, { roughness: 0.5 });
  for (const x of [-3, 3]) {
    scene.add(box(ww, y0, 0.25, wallM, x, y0 / 2, -6), box(ww, H - y1, 0.25, wallM, x, y1 + (H - y1) / 2, -6));
    scene.add(box(ww, y0 - 0.1, 0.04, wainM, x, (y0 - 0.1) / 2, -5.86));
    scene.add(box(ww + 0.16, 0.1, 0.4, frame, x, y0, -5.95), box(ww + 0.16, 0.1, 0.3, frame, x, y1, -6), box(0.1, y1 - y0, 0.3, frame, x - ww / 2, (y0 + y1) / 2, -6), box(0.1, y1 - y0, 0.3, frame, x + ww / 2, (y0 + y1) / 2, -6));
    scene.add(box(0.05, y1 - y0, 0.08, frame, x, (y0 + y1) / 2, -6), box(ww, 0.05, 0.08, frame, x, y0 + (y1 - y0) * 0.62, -6));
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(ww, y1 - y0), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.08, roughness: 0.05 }));
    glass.position.set(x, (y0 + y1) / 2, -6); scene.add(glass);
    const cur = std(sceneId === 'japanese' ? 0xd9cfb8 : new THREE.Color(wallColor).offsetHSL(0.02, 0.2, -0.15).getHex(), { roughness: 0.95, side: THREE.DoubleSide });
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, y1 - y0 + 0.5, 14, 1, true, 0, Math.PI), cur); c.position.set(x + s * (ww / 2 + 0.05), (y0 + y1) / 2 + 0.15, -5.75); c.rotation.y = Math.PI; c.castShadow = true; scene.add(c); }
    scene.add(box(ww + 0.8, 0.04, 0.04, std(0xb08d57, { metalness: 0.7, roughness: 0.3 }), x, y1 + 0.35, -5.75));
  }
  const art = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1), new THREE.MeshStandardMaterial({ map: canvasTex(256, 192, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, hex(look.sky)); gr.addColorStop(1, hex(look.ground)); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(w * 0.7, h * 0.3, 22, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(0, h); g.lineTo(w * 0.35, h * 0.45); g.lineTo(w * 0.6, h); g.fill(); }) }));
  art.position.set(0, 2.0, -5.84); scene.add(art, box(1.52, 1.12, 0.04, std(0xb08d57, { metalness: 0.6, roughness: 0.35 }), 0, 2.0, -5.87));
  for (const [x, z] of [[-5.85, -2], [-5.85, 2.5], [5.85, -2], [5.85, 2.5]]) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(0xfff2d0, { emissive: 0xffd9a0, emissiveIntensity: 1.6 }));
    s.position.set(x, 2.3, z); s.rotation.x = Math.PI; scene.add(s);
    const l = new THREE.PointLight(0xffc98a, 3, 6, 2); l.position.set(x - Math.sign(x) * 0.3, 2.2, z); scene.add(l);
  }
  const clothM = sceneId === 'rural' ? new THREE.MeshStandardMaterial({ map: checker('#c8302a', '#ffffff', 8, [2, 2]), roughness: 0.9 }) : std(sceneId === 'urban' ? 0x2b2b2b : 0xffffff, { roughness: 0.9 });
  const woodM = std(0x5a3a22, { roughness: 0.6 });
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
    t.add(box(0.01, H - 2.66, 0.01, std(0x111111), 0, 2.66 + (H - 2.66) / 2, 0));
    scene.add(t);
  };
  table(CRITIC_TABLE.x, CRITIC_TABLE.z, true);
  for (const [x, z] of TABLES) table(x, z, false);
  for (const [x, z] of [[-5.4, -5.4], [5.4, -5.4], [5.4, 5.4]]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.45, 20), std(0xb5651d)); pot.position.set(x, 0.22, z); scene.add(pot);
    for (let i = 0; i < 7; i++) { const lf = new THREE.Mesh(sph(0.2), std(0x3f8a3a, { roughness: 0.8 })); lf.scale.set(0.5, 1.4, 0.5); lf.position.set(x + (rnd() - 0.5) * 0.3, 0.75 + rnd() * 0.4, z + (rnd() - 0.5) * 0.3); lf.rotation.z = (rnd() - 0.5); scene.add(lf); }
  }
  if (sceneId === 'japanese') {
    for (const x of [-0.5, 0.5]) scene.add(box(0.95, 0.9, 0.02, std(0x2b3f73, { roughness: 1 }), x, 1.92, 5.84));
    for (const [x, z] of [[-4, -3], [4, 2], [-4, 2]]) { const l = new THREE.Mesh(sph(0.25), std(0xd6402e, { emissive: 0xd6402e, emissiveIntensity: 1.2 })); l.scale.y = 1.3; l.position.set(x, 2.7, z); scene.add(l); }
  }
  if (sceneId === 'urban') {
    const neon = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshBasicMaterial({ map: canvasTex(256, 64, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 64); g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.shadowColor = '#ff3fa4'; g.shadowBlur = 16; g.fillStyle = '#ffd1ec'; g.fillText('OPEN LATE', 128, 48); }), transparent: true, blending: THREE.AdditiveBlending }));
    neon.position.set(-5.84, 2.4, 0); neon.rotation.y = Math.PI / 2; scene.add(neon);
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
  for (const z of [8, 10.5]) { const l = new THREE.PointLight(0xf2f6ff, 6, 8, 2); l.position.set(0, 3.1, z); scene.add(l); scene.add(box(1.2, 0.05, 0.3, std(0xffffff, { emissive: 0xffffff, emissiveIntensity: 1 }), 0, 3.33, z)); }
}

// ---------- outside of the building (the menu backdrop)
function buildFacade(scene, look, sceneId) {
  const stone = new THREE.MeshStandardMaterial({ map: sceneId === 'urban' ? bricks([4, 2]) : paint(sceneId === 'japanese' ? 0x2e2620 : 0xf1e9dc), roughness: 0.9 });
  const zf = -6.2, H = 4.6;
  for (const [x0, x1] of [[-6.3, -4.2], [-1.8, 1.8], [4.2, 6.3]]) scene.add(box(x1 - x0, H, 0.12, stone, (x0 + x1) / 2, H / 2, zf));
  for (const x of [-3, 3]) scene.add(box(2.4, 0.85, 0.12, stone, x, 0.425, zf), box(2.4, H - 2.75, 0.12, stone, x, 2.75 + (H - 2.75) / 2, zf));
  scene.add(box(0.12, H, 12.4, stone, -6.25, H / 2, 0), box(0.12, H, 12.4, stone, 6.25, H / 2, 0), box(12.8, 0.25, 12.8, std(0x3a3a3a), 0, H, 0));
  scene.add(box(12.9, 0.2, 0.4, std(sceneId === 'urban' ? 0x111111 : 0x2f3b33), 0, H - 0.3, zf - 0.2));
  const awn = new THREE.MeshStandardMaterial({ map: stripes(sceneId === 'urban' ? '#1d1d1d' : '#b3261e', '#f7f1e3'), side: THREE.DoubleSide, roughness: 0.9 });
  for (const x of [-3, 3]) { const a = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.0), awn); a.position.set(x, 3.05, zf - 0.42); a.rotation.x = -1.0; scene.add(a); }
  scene.add(box(1.2, 2.3, 0.08, std(0x4a2a17, { roughness: 0.5 }), 0, 1.15, zf - 0.07), box(0.7, 1.1, 0.02, std(0xffe2a8, { emissive: 0xffc870, emissiveIntensity: 0.8 }), 0, 1.5, zf - 0.12));
  scene.add(box(0.06, 0.06, 0.1, std(0xd4af37, { metalness: 1, roughness: 0.2 }), 0.45, 1.1, zf - 0.15));
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.8), new THREE.MeshStandardMaterial({
    map: canvasTex(1024, 228, (g, w, h) => { g.fillStyle = '#1f2a24'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d4af37'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28); g.font = 'italic 700 110px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f4e3b5'; g.fillText(RESTAURANT, w / 2, h / 2 + 6); }),
    emissive: 0xffffff, emissiveIntensity: 0.15, roughness: 0.4 }));
  sign.position.set(0, 3.25, zf - 0.08); sign.rotation.y = Math.PI; scene.add(sign);
  for (const x of [-1.9, 1.9]) { const l = new THREE.SpotLight(0xffe2b0, 25, 6, 0.6, 0.5); l.position.set(x, 4.2, zf - 0.8); l.target.position.set(x * 0.6, 3.2, zf); scene.add(l, l.target); }
  scene.add(box(16, 0.08, 3, std(0x9a9a96, { roughness: 0.95 }), 0, 0, zf - 1.6));
  for (const x of [-5, 5]) { scene.add(box(1.2, 0.45, 0.45, std(0x5a3a22), x, 0.27, zf - 0.6)); for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(sph(0.1), std(look.foliage[i % Math.max(1, look.foliage.length)] ?? 0xff7aa8)); f.position.set(x - 0.45 + i * 0.22, 0.55, zf - 0.6); scene.add(f); } }
  for (const x of [-7.5, 7.5]) { scene.add(box(0.12, 3.4, 0.12, std(0x222222, { metalness: 0.6 }), x, 1.7, zf - 2.6)); const b = new THREE.Mesh(sph(0.16), new THREE.MeshBasicMaterial({ color: 0xffe2a8 })); b.position.set(x, 3.45, zf - 2.6); scene.add(b); const pl = new THREE.PointLight(0xffd29a, 6, 9, 2); pl.position.copy(b.position); scene.add(pl); }
}

function buildExterior(scene, look, sceneId) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 160), std(look.ground, { roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.06, -70); ground.receiveShadow = true; scene.add(ground);
  const clear = (x, z) => Math.abs(x) < 8 && z > -18; // keep the menu view and windows clear
  const trunkM = std(0x5b3a24);
  const tree = (x, z, s = 1) => {
    if (clear(x, z)) return;
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.22 * s, 2.6 * s, 10), trunkM); trunk.position.y = 1.3 * s; trunk.castShadow = true; g.add(trunk);
    for (let i = 0; i < 5; i++) {
      const c = look.foliage[Math.floor(rnd() * look.foliage.length)];
      const f = new THREE.Mesh(new THREE.SphereGeometry((0.9 + rnd() * 0.6) * s, 18, 14), std(c, { roughness: 0.85 }));
      f.position.set((rnd() - 0.5) * 1.6 * s, (2.8 + rnd() * 1.1) * s, (rnd() - 0.5) * 1.4 * s); f.castShadow = true; g.add(f);
    }
    g.position.set(x, 0, z); scene.add(g);
  };
  if (sceneId === 'blossom' || sceneId === 'autumn') {
    for (let i = 0; i < 40; i++) tree((rnd() - 0.5) * 70, -8 - rnd() * 40, 0.9 + rnd() * 0.7);
    if (sceneId === 'autumn') for (let i = 0; i < 60; i++) { const p = new THREE.Mesh(sph(0.35), std(look.foliage[i % 3])); p.scale.y = 0.25; p.position.set((rnd() - 0.5) * 50, 0, -8 - rnd() * 30); scene.add(p); }
  }
  if (sceneId === 'japanese') {
    const red = std(0xc8321f, { roughness: 0.5 });
    const torii = new THREE.Group();
    torii.add(box(0.4, 5, 0.4, red, -2.2, 2.5, 0), box(0.4, 5, 0.4, red, 2.2, 2.5, 0), box(6.4, 0.4, 0.5, red, 0, 5.1, 0), box(5.4, 0.3, 0.35, red, 0, 4.2, 0), box(6.8, 0.15, 0.6, std(0x222222), 0, 5.4, 0));
    torii.position.set(9, 0, -22); scene.add(torii);
    const stoneM = std(0x9a9a92);
    for (const x of [-10, 10]) for (const z of [-12, -18]) {
      const l = new THREE.Group();
      l.add(box(0.3, 1, 0.3, stoneM, 0, 0.5, 0), box(0.7, 0.45, 0.7, std(0xfff0b0, { emissive: 0xffd36b, emissiveIntensity: 1.5 }), 0, 1.2, 0), box(0.95, 0.18, 0.95, stoneM, 0, 1.5, 0));
      l.position.set(x, 0, z); scene.add(l);
      const pl = new THREE.PointLight(0xffd36b, 4, 6, 2); pl.position.set(x, 1.3, z); scene.add(pl);
    }
    const pond = new THREE.Mesh(new THREE.CircleGeometry(3, 40), std(0x2f6f9a, { roughness: 0.05, metalness: 0.2 })); pond.rotation.x = -Math.PI / 2; pond.position.set(-11, -0.03, -14); scene.add(pond);
    for (let i = 0; i < 6; i++) { const k = new THREE.Mesh(cap(0.06, 0.25), std(i % 2 ? 0xff7a2f : 0xffffff)); k.rotation.set(Math.PI / 2, 0, rnd() * 6); k.position.set(-11 + (rnd() - 0.5) * 3, 0.02, -14 + (rnd() - 0.5) * 3); scene.add(k); }
    for (let i = 0; i < 40; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 6 + rnd() * 3, 8), std(0x6f9a3a)); b.position.set(9 + rnd() * 8, 3.5, -9 - rnd() * 8); scene.add(b); }
    for (let i = 0; i < 14; i++) tree((rnd() - 0.5) * 70, -26 - rnd() * 15, 1.3);
  }
  if (sceneId === 'urban') {
    const winTex = canvasTex(32, 32, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 32, 32); for (const [x, y] of [[4, 4], [18, 4], [4, 18], [18, 18]]) { g.fillStyle = rnd() < 0.6 ? '#ffd88a' : '#1a1a2a'; g.fillRect(x, y, 10, 10); } });
    for (let i = 0; i < 46; i++) {
      const w = 4 + rnd() * 6, h = 8 + rnd() * 34, d = 4 + rnd() * 6, x = (rnd() - 0.5) * 130, z = -26 - rnd() * 45;
      const t = winTex.clone(); t.needsUpdate = true; t.repeat.set(Math.round(w / 2), Math.round(h / 3));
      scene.add(box(w, h, d, new THREE.MeshStandardMaterial({ color: 0x1a1d2b, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.9 }), x, h / 2, z));
    }
    scene.add(box(200, 0.02, 9, std(0x15171c, { roughness: 0.3, metalness: 0.3 }), 0, -0.04, -14));
    for (let x = -24; x <= 24; x += 8) { if (Math.abs(x) < 8) continue; scene.add(box(0.15, 4, 0.15, std(0x333333), x, 2, -10)); const bulb = new THREE.PointLight(0xffc070, 6, 10); bulb.position.set(x, 4, -10); scene.add(bulb); }
  }
  if (sceneId === 'rural') {
    const barn = new THREE.Group(), red = std(0xb5302a);
    barn.add(box(8, 5, 6, red, 0, 2.5, 0));
    const roofM = std(0x6b2a20), l = box(5, 0.25, 6.4, roofM, -2, 6.1, 0), r = box(5, 0.25, 6.4, roofM, 2, 6.1, 0);
    l.rotation.z = 0.55; r.rotation.z = -0.55;
    const gable = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 6, 3), red); gable.rotation.x = Math.PI / 2; gable.rotation.y = Math.PI / 2; gable.scale.set(1.55, 1, 0.75); gable.position.set(0, 5.6, 0);
    barn.add(l, r, gable, box(2.2, 3, 0.1, std(0xffffff), 0, 1.5, 3.05));
    barn.position.set(-14, 0, -28); scene.add(barn);
    const mill = new THREE.Group(); const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.2, 10, 16), std(0xe8e2d0)); tower.position.y = 5; mill.add(tower);
    const blades = new THREE.Group(); blades.name = 'blades';
    for (let i = 0; i < 4; i++) { const a = new THREE.Group(); a.add(box(0.5, 4.5, 0.08, std(0xffffff), 0, 2.25, 0)); a.rotation.z = (i * Math.PI) / 2; blades.add(a); }
    blades.position.set(0, 9.5, 0.8); mill.add(blades); mill.position.set(15, 0, -32); scene.add(mill);
    const post = std(0xdcc7a0);
    for (let x = -30; x <= 30; x += 2.5) if (Math.abs(x) > 8) scene.add(box(0.15, 1.1, 0.15, post, x, 0.55, -11));
    for (let i = 0; i < 14; i++) { const hill = new THREE.Mesh(new THREE.SphereGeometry(10 + rnd() * 10, 24, 12), std(i % 2 ? 0x5fae42 : 0x79c25a, { roughness: 1 })); hill.scale.y = 0.3; hill.position.set((rnd() - 0.5) * 150, 0, -55 - rnd() * 20); scene.add(hill); }
    for (let i = 0; i < 14; i++) tree((rnd() - 0.5) * 60, -14 - rnd() * 22, 1);
  }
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
