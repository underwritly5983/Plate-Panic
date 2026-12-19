// Phase flow: menu → walkIn → handshake → order → counter → walkBack → verdict → results
import { DIFFICULTIES, SCENES, SCENE_LABELS, BAR_STYLES, CUSTOMERS } from './config.js';
import { loadStore, saveStore } from './settings.js';
import { speedScore, totalScore, gradeFor } from './scoring.js';
import { DISHES } from './dishes.js';
import { initAudio, playSong, setIntensity, setVolume } from './audio.js';
import { askName, say, barClass, criticLines, chefReply, verdictLines } from './dialogue.js';
import { runCounter } from './counter.js';

const $ = (id) => document.getElementById(id);
const store = loadStore();
let mode = null, busy = false, menuWorld = null, lastWorld = null, worldMod = null;
const songFor = () => (store.song === 'scene' ? store.scene : store.song);
const fade = (on) => new Promise((r) => { $('fade').classList.toggle('on', on); setTimeout(r, 480); });

const loadWorld = async () => (worldMod ??= await import('./world3d.js'));

// ---------- menu: the restaurant from outside, looking slightly toward the cursor
async function showMenuWorld() {
  menuWorld?.dispose(); menuWorld = null;
  try { const { createWorld } = await loadWorld(); menuWorld = createWorld($('menu3d'), { scene: store.scene, shade: store.theme, customers: 2, menu: true }); }
  catch { $('loadErr').hidden = false; }
}
addEventListener('pointermove', (e) => menuWorld?.setLook((e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2));
function showBest() { $('bestLine').textContent = mode && store.best[mode] != null ? `Best on ${DIFFICULTIES[mode].label}: ${store.best[mode]}` : ''; }

for (const [id, d] of Object.entries(DIFFICULTIES)) {
  const b = document.createElement('button');
  b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false'); b.dataset.mode = id;
  b.innerHTML = `${d.label}<small>${d.seconds ? (d.seconds === 60 ? '1:00' : `0:${d.seconds}`) : 'no limit'}</small>`;
  b.onclick = () => {
    mode = id;
    for (const o of $('difficulties').children) o.setAttribute('aria-checked', String(o === b));
    $('playBtn').disabled = false; $('playHint').textContent = ''; showBest();
  };
  $('difficulties').append(b);
}

const opt = (sel, items) => { for (const [v, l] of items) { const o = document.createElement('option'); o.value = v; o.textContent = l; sel.append(o); } };
opt($('setScene'), SCENES.map((s) => [s, SCENE_LABELS[s]]));
opt($('setSong'), [['scene', 'Match scene'], ...SCENES.map((s) => [s, `${SCENE_LABELS[s]} theme`])]);
opt($('setBar'), BAR_STYLES.map((s) => [s, s === 'scene' ? 'Match scene' : { pink: 'Classic Pink', wood: 'Wood', paper: 'Paper', midnight: 'Midnight' }[s]]));
$('setTheme').value = store.theme; $('setFlashing').checked = store.flashing; $('setScene').value = store.scene;
$('setSong').value = store.song; $('setBar').value = store.barStyle; $('setVolume').value = store.volume;

const bind = (id, key, read = (el) => el.value) => $(id).addEventListener('input', (e) => {
  store[key] = read(e.target); saveStore(store);
  if (key === 'scene' || key === 'theme') showMenuWorld();
  if (key === 'volume') setVolume(store.volume);
  if (key === 'song' || key === 'scene') playSong(songFor(), 100);
});
bind('setTheme', 'theme'); bind('setFlashing', 'flashing', (el) => el.checked); bind('setScene', 'scene');
bind('setSong', 'song'); bind('setBar', 'barStyle'); bind('setVolume', 'volume', (el) => Number(el.value));
$('settingsBtn').onclick = () => { $('settings').hidden = false; $('menu').hidden = true; };
$('settingsClose').onclick = () => { $('settings').hidden = true; $('menu').hidden = false; };

// Audio may only start after a user gesture.
let audioReady = false;
addEventListener('pointerdown', async () => {
  if (audioReady) return; audioReady = true;
  // A keyboard player may first click mid-round: start that round's tempo, not the menu's.
  if (await initAudio()) { setVolume(store.volume); playSong(songFor(), busy ? DIFFICULTIES[mode].bpm : 100); if (!busy) setIntensity('menu'); }
}, { capture: true });

$('playBtn').onclick = () => { if (mode && !busy) safeRound(); };
$('againBtn').onclick = () => { if (busy) return; $('results').hidden = true; lastWorld?.dispose(); lastWorld = null; safeRound(); };

// Any error mid-round goes back to the menu with a message instead of a blank screen.
async function safeRound() {
  try { await playRound(); }
  catch (err) {
    console.error(err); busy = false;
    for (const id of ['dialogue', 'nameBox', 'prompt', 'dim', 'hud', 'c2d']) $(id).hidden = true;
    $('fade').classList.remove('on');
    $('loadErr').textContent = 'Something went wrong in that round (your browser may not support 3D). Back to the menu.'; $('loadErr').hidden = false;
    toMenu();
  }
}
$('menuBtn').onclick = () => { $('results').hidden = true; lastWorld?.dispose(); lastWorld = null; toMenu(); };

function toMenu() {
  $('menu').hidden = false; document.body.classList.add('in-menu'); showMenuWorld();
  setIntensity('menu'); playSong(songFor(), 100); showBest();
}

// ---------- one round
async function playRound() {
  busy = true;
  let createWorld;
  try { ({ createWorld } = await loadWorld()); }
  catch { $('loadErr').hidden = false; busy = false; return; }
  await fade(true);
  $('menu').hidden = true; document.body.classList.remove('in-menu');
  menuWorld?.dispose(); menuWorld = null; // one WebGL scene at a time
  const bar = barClass(store.barStyle, store.scene), diff = DIFFICULTIES[mode];
  playSong(songFor(), diff.bpm); setIntensity('walk');
  const world = createWorld($('c3d'), { scene: store.scene, shade: store.theme, customers: CUSTOMERS[mode] });
  world.setVisible(true);
  await fade(false);

  await world.walkIn();
  await world.handshake();
  $('dim').hidden = false;
  const name = await askName();
  const dishId = Object.keys(DISHES)[Math.floor(Math.random() * 3)];
  await say(name, criticLines(name, dishId), bar);
  await say('Chef', [chefReply()], bar);
  $('dim').hidden = true; await world.releaseHand();

  await fade(true); world.setVisible(false); world.seatCritic(); setIntensity('counter');
  const counterP = runCounter($('c2d'), dishId, mode, { flashing: store.flashing, scene: store.scene });
  await fade(false);
  const res = await counterP;

  await fade(true); world.setVisible(true); setIntensity('walk'); await fade(false);
  await world.walkBack(dishId);
  const speed = speedScore({ mode, elapsed: res.elapsed, finished: res.finished });
  const score = totalScore(res.accuracies, res.totalSteps, speed), grade = gradeFor(score);
  world.critic.react(grade.letter);
  await say(name, verdictLines(grade.letter), bar);

  const isBest = store.best[mode] == null || score > store.best[mode];
  if (isBest) { store.best[mode] = score; saveStore(store); }
  showResults({ score, grade, speed, res, dishId, isBest });
  lastWorld = world; // stays behind the results card until you leave it
  busy = false;
}

function showResults({ score, grade, speed, res, dishId, isBest }) {
  $('resGrade').textContent = grade.letter; $('resLine').textContent = grade.line; $('resScore').textContent = `${score} / 1000`;
  const list = $('resBreakdown'); list.replaceChildren();
  const li = (t) => { const e = document.createElement('li'); e.textContent = t; list.append(e); };
  DISHES[dishId].steps.forEach((s, i) => li(`${s.label}: ${res.accuracies[i] == null ? 'skipped' : Math.round(res.accuracies[i] * 100) + '%'}`));
  li(`Speed: ${speed} / 300`);
  const t = res.elapsed;
  $('resMeta').textContent = `${DISHES[dishId].name} · ${DIFFICULTIES[mode].label} · ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}${res.finished ? '' : ' (time ran out)'} · ${isBest ? 'New best!' : `Best: ${store.best[mode]}`}`;
  $('results').hidden = false;
}

showBest(); showMenuWorld();
