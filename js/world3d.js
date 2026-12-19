// 3D walk-in / walk-back: kitchen → swinging door → dining room → critic by the window.
import * as THREE from 'three';

const LOOKS = {
  blossom:  { sky: 0xbfe3ff, ground: 0x9ccf7a, floor: 0xd9b98c, wall: 0xfff1f3, foliage: [0xffb7d0, 0xffc9dc, 0xff9fc2], particle: 0xffb7d0, pSpeed: 0.6, sun: 0xffffff },
  autumn:   { sky: 0xffc98a, ground: 0xb98a4a, floor: 0x8b5a2b, wall: 0xf3e0c8, foliage: [0xe8742a, 0xc8401e, 0xf2b234], particle: 0xe8742a, pSpeed: 0.8, sun: 0xffd29a },
  japanese: { sky: 0x4a3f6b, ground: 0x5f7a4c, floor: 0xc8b07a, wall: 0xf5ecd9, foliage: [0x4f7a3a, 0x3e6a30], particle: 0xffe7a8, pSpeed: 0.15, sun: 0xb9a8ff },
  urban:    { sky: 0x0b1030, ground: 0x23262e, floor: 0x5b5f66, wall: 0x7a3b2e, foliage: [], particle: 0x9fc6ff, pSpeed: 14, sun: 0x8090ff },
  rural:    { sky: 0x8fd3ff, ground: 0x6cbf4a, floor: 0xa0703f, wall: 0xfaf3e0, foliage: [0x4c9a35, 0x5fae42], particle: null, pSpeed: 0, sun: 0xffffff },
};
const CAM_Y = 1.65;
const PATH = [[0, 11], [0, 8], [0, 5.2], [0.5, 1.5], [0, -2.1]].map(([x, z]) => new THREE.Vector3(x, CAM_Y, z));
const CRITIC_POS = new THREE.Vector3(0, 0, -4.3);

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8, ...extra });
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
const ease = (t) => 0.5 - Math.cos(Math.PI * t) / 2;
let rngSeed = 3; const rnd = () => ((rngSeed = (rngSeed * 16807) % 2147483647) / 2147483647);

export function createWorld(canvas, sceneId) {
  const look = LOOKS[sceneId] ?? LOOKS.blossom;
  rngSeed = 3;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(look.sky);
  scene.fog = new THREE.Fog(look.sky, 30, 90);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 200);
  scene.add(camera);

  // --- lights
  scene.add(new THREE.HemisphereLight(look.sky, 0x9a8a78, sceneId === 'urban' || sceneId === 'japanese' ? 0.7 : 1.1));
  const sun = new THREE.DirectionalLight(look.sun, sceneId === 'urban' ? 0.4 : 1.4); sun.position.set(-8, 14, -20); scene.add(sun);
  for (const z of [9, 2, -3]) { const p = new THREE.PointLight(0xffd9a8, 14, 12); p.position.set(0, 2.8, z); scene.add(p); }

  buildInterior(scene, look, sceneId);
  buildExterior(scene, look, sceneId);
  const doors = buildDoors(scene);
  const critic = buildCritic(scene);
  const hand = buildHand(camera);
  const plate = buildPlate(camera);
  const particles = look.particle ? buildParticles(scene, look) : null;
  const windmill = scene.getObjectByName('blades');

  // --- animation state
  let visible = true, tween = null, skip = false, reactT = -1, reactGrade = 'B', standT = 0, shake = null;
  const clock = new THREE.Clock();
  const curve = new THREE.CatmullRomCurve3(PATH);
  const lookAtCritic = new THREE.Vector3(0, 1.55, CRITIC_POS.z);
  camera.position.copy(PATH[0]); camera.lookAt(PATH[1]);

  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  resize(); addEventListener('resize', resize);
  const onKey = (e) => { if (e.code === 'Space' && tween) { skip = true; e.preventDefault(); } };
  addEventListener('keydown', onKey);

  function walk(duration) {
    return new Promise((resolve) => { tween = { t: 0, duration, resolve }; skip = false; });
  }

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05), time = clock.elapsedTime;
    if (tween) {
      tween.t = skip ? 1 : Math.min(1, tween.t + dt / tween.duration);
      const u = ease(tween.t), pos = curve.getPointAt(u);
      camera.position.copy(pos);
      camera.position.y += Math.sin(u * 40) * 0.035 * (1 - u * 0.6);
      const ahead = curve.getPointAt(Math.min(1, u + 0.08));
      const target = ahead.clone().lerp(lookAtCritic, Math.max(0, (u - 0.6) / 0.4));
      target.y = THREE.MathUtils.lerp(CAM_Y, 1.55, u);
      camera.lookAt(target);
      if (tween.t >= 1) { const r = tween.resolve; tween = null; camera.lookAt(lookAtCritic); r(); }
    }
    // doors swing open as the camera passes z≈5
    const open = THREE.MathUtils.clamp((9.5 - camera.position.z) / 1.5, 0, 1) * THREE.MathUtils.clamp((camera.position.z - 2) / 2, 0, 1);
    doors[0].rotation.y = -open * 1.4; doors[1].rotation.y = open * 1.4;
    // critic rises from the chair once you're close
    if (camera.position.z < 1.5) standT = Math.min(1, standT + dt * 1.5);
    critic.group.position.y = THREE.MathUtils.lerp(-0.45, 0, ease(standT));
    critic.head.rotation.y = Math.sin(time * 0.7) * 0.08;
    if (reactT >= 0) animateReaction(critic, reactGrade, (reactT += dt));
    if (shake) shake(dt);
    if (particles) particles.update(dt, time);
    if (windmill) windmill.rotation.z += dt * 0.8;
    if (visible) renderer.render(scene, camera);
  });

  return {
    async walkIn() { hand.visible = true; plate.visible = false; standT = 0; await walk(6); },
    awaitHandshake() {
      const prompt = document.getElementById('prompt');
      prompt.textContent = 'Click to shake hands';
      prompt.hidden = false;
      return new Promise((resolve) => {
        const go = () => {
          removeEventListener('pointerdown', go); prompt.hidden = true;
          let t = 0;
          shake = (dt) => {
            t += dt;
            const reach = Math.min(1, t / 0.4);
            hand.position.set(THREE.MathUtils.lerp(0.32, 0.08, reach), THREE.MathUtils.lerp(-0.42, -0.3, reach), THREE.MathUtils.lerp(-0.6, -0.95, reach));
            critic.armR.rotation.x = -reach * 1.25;
            if (t > 0.4) { const s = Math.sin((t - 0.4) * 22) * 0.05; hand.position.y += s; critic.armR.rotation.x += s; }
            if (t > 1.2) { shake = null; resolve(); }
          };
        };
        setTimeout(() => addEventListener('pointerdown', go), 50);
      });
    },
    releaseHand() { hand.position.set(0.32, -0.42, -0.6); critic.armR.rotation.x = 0; hand.visible = false; },
    async walkBack(dishColor) {
      hand.visible = false; plate.visible = true; plate.userData.food.material.color.set(dishColor);
      plate.position.set(0, -0.42, -0.7);
      await walk(5);
      // set the plate on the table
      const world = new THREE.Vector3(); plate.getWorldPosition(world);
      scene.attach(plate);
      let t = 0; const from = world.clone(), to = new THREE.Vector3(0, 0.86, -3.45);
      await new Promise((r) => { shake = (dt) => { t = Math.min(1, t + dt / 0.6); plate.position.lerpVectors(from, to, ease(t)); if (t >= 1) { shake = null; r(); } }; });
    },
    critic: { react(letter) { reactGrade = letter; reactT = 0; } },
    setVisible(v) { visible = v; canvas.hidden = !v; },
    dispose() {
      renderer.setAnimationLoop(null);
      removeEventListener('resize', resize); removeEventListener('keydown', onKey);
      scene.traverse((o) => { o.geometry?.dispose(); [].concat(o.material ?? []).forEach((m) => { m.map?.dispose(); m.dispose(); }); });
      renderer.dispose();
    },
  };
}

function buildInterior(scene, look, sceneId) {
  const floorM = mat(look.floor), wallM = mat(look.wall), steel = mat(0xb8bec6, { metalness: 0.6, roughness: 0.35 }), tile = mat(0xe8e8e4);
  // dining floor + kitchen tiles
  const floor = box(12, 0.1, 12, floorM, 0, -0.05, 0); scene.add(floor);
  scene.add(box(6, 0.1, 6.2, tile, 0, -0.04, 9.1));
  // ceilings
  scene.add(box(12, 0.1, 12, mat(0xf4efe8), 0, 3.2, 0), box(6, 0.1, 6.2, mat(0xdadada), 0, 3.2, 9.1));
  // dining side walls
  scene.add(box(0.2, 3.2, 12, wallM, -6, 1.6, 0), box(0.2, 3.2, 12, wallM, 6, 1.6, 0));
  // dividing wall with doorway (x -1.2..1.2, height 2.4)
  scene.add(box(4.8, 3.2, 0.2, wallM, -3.6, 1.6, 6), box(4.8, 3.2, 0.2, wallM, 3.6, 1.6, 6), box(2.4, 0.8, 0.2, wallM, 0, 2.8, 6));
  // kitchen walls
  const kWall = mat(0xeef2f3);
  scene.add(box(0.2, 3.2, 6.2, kWall, -3, 1.6, 9.1), box(0.2, 3.2, 6.2, kWall, 3, 1.6, 9.1), box(6, 3.2, 0.2, kWall, 0, 1.6, 12.2));
  // kitchen counters, stove, pots, hanging lamps
  scene.add(box(1, 0.95, 4.5, steel, -2.4, 0.475, 9.2), box(1, 0.95, 4.5, steel, 2.4, 0.475, 9.2));
  scene.add(box(1.05, 0.06, 1.4, mat(0x222222), 2.4, 0.98, 8.2));
  for (const [x, z, c] of [[-2.4, 8, 0x555555], [-2.4, 10, 0xb04a2a], [2.4, 8.2, 0x333333]]) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.25, 10), mat(c, { metalness: 0.4 })); pot.position.set(x, 1.1, z); scene.add(pot);
  }
  for (const z of [8, 10.5]) {
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.3, 8, 1, true), mat(0x333333, { side: THREE.DoubleSide })); shade.position.set(0, 2.7, z); scene.add(shade);
  }
  // window wall at z=-6: frame posts + glass
  const frameM = mat(sceneId === 'urban' ? 0x222222 : 0x6b4a2f);
  scene.add(box(12, 0.5, 0.25, frameM, 0, 0.25, -6), box(12, 0.4, 0.25, frameM, 0, 3, -6));
  for (let x = -6; x <= 6; x += 2.4) scene.add(box(0.18, 3.2, 0.25, frameM, x, 1.6, -6));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(12, 2.4), new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: sceneId === 'urban' ? 0.18 : 0.1, roughness: 0.05 }));
  glass.position.set(0, 1.7, -6); scene.add(glass);
  // critic's table + chairs
  const clothM = sceneId === 'rural' ? new THREE.MeshStandardMaterial({ map: checkerTexture() }) : mat(sceneId === 'urban' ? 0x2b2b2b : 0xffffff);
  scene.add(box(1.6, 0.06, 1.1, clothM, 0, 0.8, -3.6));
  const leg = mat(0x5a3a22);
  for (const [x, z] of [[-0.7, -3.15], [0.7, -3.15], [-0.7, -4.05], [0.7, -4.05]]) scene.add(box(0.07, 0.8, 0.07, leg, x, 0.4, z));
  scene.add(box(0.55, 0.06, 0.55, leg, 0, 0.47, -4.5), box(0.55, 0.7, 0.06, leg, 0, 0.85, -4.8));
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.2, 8), mat(0x7fb3d5)); vase.position.set(0.5, 0.93, -3.7); scene.add(vase);
  // other (empty) tables
  for (const [x, z] of [[-3.6, -1], [3.6, -1], [-3.6, 2.6], [3.6, 2.6]]) {
    scene.add(box(1.2, 0.06, 1.2, clothM, x, 0.8, z), box(0.12, 0.8, 0.12, leg, x, 0.4, z));
  }
  // scene-specific interior accents
  if (sceneId === 'japanese') {
    for (const x of [-0.6, 0.6]) scene.add(box(1.15, 0.9, 0.02, mat(0x2b3f73), x, 1.95, 5.85)); // noren curtain
    for (const [x, z] of [[-4, -4], [4, -4], [-4, 3], [4, 3]]) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), mat(0xd6402e, { emissive: 0xd6402e, emissiveIntensity: 0.8 }));
      l.scale.y = 1.3; l.position.set(x, 2.6, z); scene.add(l);
    }
  }
  if (sceneId === 'urban') {
    const neon = box(2.2, 0.35, 0.05, mat(0xff3fa4, { emissive: 0xff3fa4, emissiveIntensity: 2 }), 0, 2.55, -5.8); scene.add(neon);
  }
}

function buildExterior(scene, look, sceneId) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 120), mat(look.ground)); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.06, -66); scene.add(ground);
  const trunkM = mat(0x5b3a24);
  const tree = (x, z, s = 1) => {
    const g = new THREE.Group();
    g.add(box(0.35 * s, 2.4 * s, 0.35 * s, trunkM, 0, 1.2 * s, 0));
    for (let i = 0; i < 3; i++) {
      const c = look.foliage[Math.floor(rnd() * look.foliage.length)];
      const f = new THREE.Mesh(new THREE.IcosahedronGeometry((1.1 + rnd() * 0.6) * s, 0), mat(c));
      f.position.set((rnd() - 0.5) * 1.4 * s, (2.6 + rnd() * 1) * s, (rnd() - 0.5) * 1.2 * s); g.add(f);
    }
    g.position.set(x, 0, z); scene.add(g);
  };
  if (sceneId === 'blossom' || sceneId === 'autumn') {
    for (let i = 0; i < 26; i++) tree((rnd() - 0.5) * 50, -9 - rnd() * 30, 0.9 + rnd() * 0.7);
    if (sceneId === 'autumn') for (let i = 0; i < 40; i++) { // leaf piles
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.4, 6, 4), mat(look.foliage[i % 3])); p.scale.y = 0.3; p.position.set((rnd() - 0.5) * 40, 0, -8 - rnd() * 25); scene.add(p);
    }
  }
  if (sceneId === 'japanese') {
    const red = mat(0xc8321f);
    const torii = new THREE.Group();
    torii.add(box(0.4, 5, 0.4, red, -2.2, 2.5, 0), box(0.4, 5, 0.4, red, 2.2, 2.5, 0), box(6.4, 0.4, 0.5, red, 0, 5.1, 0), box(5.4, 0.3, 0.35, red, 0, 4.2, 0), box(6.8, 0.15, 0.6, mat(0x222222), 0, 5.4, 0));
    torii.position.set(0, 0, -20); scene.add(torii);
    const stone = mat(0x9a9a92);
    for (const x of [-4, 4]) for (const z of [-11, -16]) {
      const l = new THREE.Group();
      l.add(box(0.3, 1, 0.3, stone, 0, 0.5, 0), box(0.7, 0.45, 0.7, mat(0xfff0b0, { emissive: 0xffd36b, emissiveIntensity: 1.2 }), 0, 1.2, 0), box(0.95, 0.18, 0.95, stone, 0, 1.5, 0));
      l.position.set(x, 0, z); scene.add(l);
    }
    const pond = new THREE.Mesh(new THREE.CircleGeometry(3, 20), mat(0x2f6f9a, { roughness: 0.1 })); pond.rotation.x = -Math.PI / 2; pond.position.set(-7, -0.03, -13); scene.add(pond);
    for (let i = 0; i < 5; i++) { const k = box(0.4, 0.05, 0.15, mat(i % 2 ? 0xff7a2f : 0xffffff), -7 + (rnd() - 0.5) * 3, 0.01, -13 + (rnd() - 0.5) * 3); k.rotation.y = rnd() * 6; scene.add(k); }
    const bamboo = mat(0x6f9a3a);
    for (let i = 0; i < 30; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6 + rnd() * 3, 6), bamboo); b.position.set(8 + rnd() * 6, 3.5, -9 - rnd() * 10); scene.add(b); }
    for (let i = 0; i < 10; i++) tree((rnd() - 0.5) * 60, -28 - rnd() * 15, 1.4);
  }
  if (sceneId === 'urban') {
    const winTex = windowTexture();
    for (let i = 0; i < 40; i++) {
      const w = 4 + rnd() * 6, h = 8 + rnd() * 34, d = 4 + rnd() * 6;
      const t = winTex.clone(); t.needsUpdate = true; t.repeat.set(Math.round(w / 2), Math.round(h / 3));
      const b = box(w, h, d, new THREE.MeshStandardMaterial({ color: 0x1a1d2b, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.9 }), (rnd() - 0.5) * 120, h / 2, -25 - rnd() * 40);
      scene.add(b);
    }
    scene.add(box(200, 0.02, 8, mat(0x15171c), 0, -0.04, -12)); // street
    for (let x = -20; x <= 20; x += 8) { const pole = box(0.15, 4, 0.15, mat(0x333333), x, 2, -9); scene.add(pole); const bulb = new THREE.PointLight(0xffc070, 6, 10); bulb.position.set(x, 4, -9); scene.add(bulb); }
  }
  if (sceneId === 'rural') {
    const barn = new THREE.Group(), red = mat(0xb5302a);
    barn.add(box(8, 5, 6, red, 0, 2.5, 0));
    const roofM = mat(0x6b2a20), l = box(5, 0.25, 6.4, roofM, -2, 6.1, 0), r = box(5, 0.25, 6.4, roofM, 2, 6.1, 0);
    l.rotation.z = 0.55; r.rotation.z = -0.55;
    const gable = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 6, 3), red); gable.rotation.x = Math.PI / 2; gable.rotation.y = Math.PI / 2; gable.scale.set(1.55, 1, 0.75); gable.position.set(0, 5.6, 0);
    barn.add(l, r, gable, box(2.2, 3, 0.1, mat(0xffffff), 0, 1.5, 3.05));
    barn.position.set(-12, 0, -28); scene.add(barn);
    const mill = new THREE.Group(); mill.add(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.2, 10, 8), mat(0xe8e2d0))); mill.children[0].position.y = 5;
    const blades = new THREE.Group(); blades.name = 'blades';
    for (let i = 0; i < 4; i++) { const b = box(0.5, 4.5, 0.08, mat(0xffffff), 0, 2.25, 0); const arm = new THREE.Group(); arm.add(b); arm.rotation.z = (i * Math.PI) / 2; blades.add(arm); }
    blades.position.set(0, 9.5, 0.8); mill.add(blades); mill.position.set(14, 0, -32); scene.add(mill);
    const post = mat(0xdcc7a0);
    for (let x = -30; x <= 30; x += 2.5) scene.add(box(0.15, 1.1, 0.15, post, x, 0.55, -10));
    scene.add(box(62, 0.12, 0.08, post, 0, 0.9, -10), box(62, 0.12, 0.08, post, 0, 0.5, -10));
    for (let i = 0; i < 14; i++) { const hill = new THREE.Mesh(new THREE.SphereGeometry(10 + rnd() * 10, 10, 6), mat(i % 2 ? 0x5fae42 : 0x79c25a)); hill.scale.y = 0.3; hill.position.set((rnd() - 0.5) * 150, 0, -55 - rnd() * 20); scene.add(hill); }
    for (let i = 0; i < 8; i++) tree(6 + rnd() * 30, -14 - rnd() * 20, 1);
  }
}

function buildDoors(scene) {
  const m = mat(0xc9ccd1, { metalness: 0.5, roughness: 0.4 });
  return [-1.2, 1.2].map((hx) => {
    const pivot = new THREE.Group(); pivot.position.set(hx, 0, 6);
    const panel = box(1.18, 2.3, 0.06, m, hx < 0 ? 0.6 : -0.6, 1.2, 0);
    const porthole = new THREE.Mesh(new THREE.CircleGeometry(0.16, 14), mat(0x9fd3ff)); porthole.position.set(hx < 0 ? 0.6 : -0.6, 1.6, 0.04);
    pivot.add(panel, porthole); scene.add(pivot); return pivot;
  });
}

function buildCritic(scene) {
  const group = new THREE.Group(), suit = mat(0x2a2a3a), skin = mat(0xe9bf9a);
  group.add(box(0.16, 0.85, 0.18, suit, -0.12, 0.42, 0), box(0.16, 0.85, 0.18, suit, 0.12, 0.42, 0));
  group.add(box(0.56, 0.7, 0.3, suit, 0, 1.2, 0), box(0.16, 0.5, 0.02, mat(0xffffff), 0, 1.3, 0.16), box(0.06, 0.38, 0.03, mat(0xb3261e), 0, 1.27, 0.17));
  const head = new THREE.Group(); head.position.set(0, 1.72, 0);
  head.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), skin));
  const beret = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.07, 14), mat(0x1c1c1c)); beret.position.set(0.03, 0.18, 0); beret.rotation.z = -0.2; head.add(beret);
  for (const x of [-0.07, 0.07]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), mat(0x111111)); e.position.set(x, 0.03, 0.18); head.add(e); }
  const mono = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 14), mat(0xd4af37, { metalness: 0.9, roughness: 0.2 })); mono.position.set(0.07, 0.03, 0.19); head.add(mono);
  head.add(box(0.14, 0.03, 0.03, mat(0x3b2a20), 0, -0.06, 0.19)); // mustache
  group.add(head);
  const arm = (x) => { const a = new THREE.Group(); a.position.set(x, 1.48, 0); a.add(box(0.13, 0.6, 0.14, suit, 0, -0.3, 0)); const h = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), skin); h.position.y = -0.64; a.add(h); group.add(a); return a; };
  const armL = arm(-0.36), armR = arm(0.36);
  group.position.copy(CRITIC_POS); scene.add(group);
  return { group, head, armL, armR };
}

function animateReaction(c, letter, t) {
  if (t > 2.5) return;
  if (letter === 'A+' || letter === 'A') { c.armL.rotation.z = -Math.min(1, t * 3) * 2.6; c.armR.rotation.z = Math.min(1, t * 3) * 2.6; c.group.position.y = Math.abs(Math.sin(t * 8)) * 0.15; }
  else if (letter === 'B') c.head.rotation.x = Math.sin(t * 8) * 0.25;
  else if (letter === 'C') c.head.rotation.y = Math.sin(t * 4) * 0.4;
  else { c.armL.rotation.set(-1.4, 0, -0.9); c.armR.rotation.set(-1.4, 0, 0.9); c.head.rotation.y = Math.sin(t * 9) * 0.5; }
}

function buildHand(camera) {
  const g = new THREE.Group();
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.45, 10), mat(0xffffff)); sleeve.rotation.x = Math.PI / 2; sleeve.position.z = 0.2;
  const palm = box(0.1, 0.05, 0.16, mat(0xe2b48c), 0, 0, -0.1);
  const thumb = box(0.03, 0.03, 0.08, mat(0xe2b48c), 0.06, 0.02, -0.07);
  g.add(sleeve, palm, thumb); g.rotation.z = -0.6;
  g.position.set(0.32, -0.42, -0.6); camera.add(g); return g;
}

function buildPlate(camera) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.025, 20), mat(0xffffff)));
  const food = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 6), mat(0x7a3b1d)); food.scale.y = 0.45; food.position.y = 0.03; g.add(food);
  g.userData.food = food; g.visible = false; camera.add(g); return g;
}

function buildParticles(scene, look) {
  const n = 500, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = (rnd() - 0.5) * 60; pos[i * 3 + 1] = rnd() * 14; pos[i * 3 + 2] = -6.5 - rnd() * 35; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rain = look.pSpeed > 5;
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: look.particle, size: rain ? 0.06 : 0.16, transparent: true, opacity: rain ? 0.55 : 0.9 }));
  scene.add(pts);
  return { update(dt, time) {
    for (let i = 0; i < n; i++) {
      pos[i * 3 + 1] -= look.pSpeed * dt * (0.7 + (i % 5) * 0.1);
      if (!rain) pos[i * 3] += Math.sin(time + i) * dt * 0.6;
      if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] = 14;
    }
    geo.attributes.position.needsUpdate = true;
  } };
}

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function checkerTexture() {
  const t = canvasTex(64, 64, (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#ffffff' : '#c8302a'; g.fillRect(x * 8, y * 8, 8, 8); } });
  t.magFilter = THREE.NearestFilter; return t;
}
function windowTexture() {
  const t = canvasTex(32, 32, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 32, 32); for (const [x, y] of [[4, 4], [18, 4], [4, 18], [18, 18]]) { g.fillStyle = Math.random() < 0.6 ? '#ffd88a' : '#1a1a2a'; g.fillRect(x, y, 10, 10); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
