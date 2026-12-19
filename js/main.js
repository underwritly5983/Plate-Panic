// Phase flow: menu → walkIn → handshake → order → counter → walkBack → verdict → results (+coins)
import { DIFFICULTIES, SCENES, SCENE_LABELS, BAR_STYLES, CUSTOMERS } from './config.js';
import { loadStore, saveStore, sanitizeName, VOWELS } from './settings.js';
import { speedScore, totalScore, gradeFor } from './scoring.js';
import { DISHES } from './dishes.js';
import { initAudio, playSong, setIntensity, setVolume, startAmbience, stopAmbience, previewVoice, sfx } from './audio.js';
import { say, barClass, criticLines, chefReply, verdictLines } from './dialogue.js';
import { runCounter } from './counter.js';
import { RESTAURANTS, DIFF_RESTAURANT, restaurantFor } from './restaurants.js';
import { flagEl } from './flags.js';
import { TYPES, itemById, coinsFor, dailyOffers, today, buy, equip } from './shop.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const store = loadStore();
let mode = null, busy = false, menuWorld = null, lastWorld = null, worldMod = null, menuRest = null;
const fade = (on) => new Promise((r) => { $('fade').classList.toggle('on', on); setTimeout(r, 480); });
const loadWorld = async () => (worldMod ??= await import('./world3d.js'));

// Each weekday has a special: the critic is likelier to order it, and cooking it pays 25% more coins.
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], DISH_ICON = { steak: '🥩', ramen: '🍜', pancakes: '🥞' };
const SPECIAL = ['pancakes', 'steak', 'ramen', 'pancakes', 'steak', 'ramen', 'steak'][new Date().getDay()];
$('special').textContent = `📅 ${DAYS[new Date().getDay()]} special: ${DISH_ICON[SPECIAL]} ${DISHES[SPECIAL].name} · +25% coins`;
const restId = () => (mode === 'freestyle' ? store.freeRestaurant : DIFF_RESTAURANT[mode] ?? 'bistro');
const songFor = (where) => (store.song !== 'auto' ? store.song : where === 'menu' ? 'menu' : restId());
const hexNum = (css) => parseInt(css.slice(1), 16);
// The chef you play: each difficulty has its own (in the attire you equipped); Freestyle is yours to style.
function chefFor(rest) {
  if (mode === 'freestyle') return { name: store.chef.name, voice: { pitch: store.chef.pitch, vowel: store.chef.vowel, wave: 'triangle' }, coat: store.chef.coat };
  const at = itemById(store.equipped.attire[mode]);
  return { name: rest.chef.name, voice: rest.chef.voice, coat: '#' + at.coat.toString(16).padStart(6, '0') };
}

// ---------- menu backdrop: the selected restaurant from outside, turning slightly toward the cursor
async function showMenuWorld() {
  const id = restId();
  const mr = restaurantFor(id); $('menuRest').replaceChildren(flagEl(mr.flag, mr.country), ` ${mr.name}`);
  if (menuWorld && menuRest === id) return;
  menuWorld?.dispose(); menuWorld = null; menuRest = id;
  try {
    const { createWorld } = await loadWorld(); if (menuRest !== id) return;
    menuWorld = createWorld($('menu3d'), { scene: store.scene, shade: store.theme, customers: 2, menu: true, restaurant: id, mood: itemById(store.equipped.atmosphere).mood });
  } catch { $('loadErr').hidden = false; }
}
const rebuildMenuWorld = () => { menuWorld?.dispose(); menuWorld = null; menuRest = null; showMenuWorld(); };
addEventListener('pointermove', (e) => menuWorld?.setLook((e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2));
function showBest() { $('bestLine').textContent = mode && store.best[mode] != null ? `Best on ${DIFFICULTIES[mode].label}: ${store.best[mode]}` : ''; }
const showCoins = () => { for (const e of document.querySelectorAll('.coins')) e.textContent = `🪙 ${store.coins}`; };

const DIFF_ICON = { easy: '🍔', medium: '🌮', hard: '🍣', nightmare: '⭐', freestyle: '🎨' };
for (const [id, d] of Object.entries(DIFFICULTIES)) {
  const b = el('button'); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false'); b.dataset.mode = id;
  const r = DIFF_RESTAURANT[id] ? restaurantFor(DIFF_RESTAURANT[id]) : null;
  const meta = el('small'); if (r) meta.append(flagEl(r.flag, r.country), ` ${r.name} · `); meta.append(d.seconds ? (d.seconds === 60 ? '1:00' : `0:${d.seconds}`) : 'no limit');
  b.append(el('span', 'ico', DIFF_ICON[id]), el('span', 'lbl', d.label), meta);
  b.onclick = () => {
    mode = id;
    for (const o of $('difficulties').children) o.setAttribute('aria-checked', String(o === b));
    $('playBtn').disabled = false; $('playHint').textContent = ''; showBest();
    $('freestyle').hidden = id !== 'freestyle'; if (id !== 'freestyle') stopPreview();
    showMenuWorld();
  };
  $('difficulties').append(b);
}

// ---------- settings
const opt = (sel, items) => { for (const [v, l] of items) { const o = el('option', null, l); o.value = v; sel.append(o); } };
const SCENE_ICON = { blossom: '🌸', autumn: '🍂', japanese: '🏯', urban: '🌃', rural: '🌾' };
opt($('setScene'), SCENES.map((s) => [s, `${SCENE_ICON[s]} ${SCENE_LABELS[s]}`]));
opt($('setSong'), [['auto', '🎵 Match the restaurant'], ['menu', '🍷 Lounge (menu song)'], ...RESTAURANTS.map((r) => [r.id, `${r.icon} ${r.name}`])]);
opt($('setBar'), BAR_STYLES.map((s) => [s, s === 'scene' ? '🎬 Match scene' : { pink: '🌸 Classic Pink', wood: '🪵 Wood', paper: '📜 Paper', midnight: '🌙 Midnight' }[s]]));
$('setTheme').value = store.theme; $('setFlashing').checked = store.flashing; $('setScene').value = store.scene;
$('setSong').value = store.song; $('setBar').value = store.barStyle; $('setVolume').value = store.volume;
const bind = (id, key, read = (e) => e.value) => $(id).addEventListener('input', (e) => {
  store[key] = read(e.target); saveStore(store);
  if (key === 'scene' || key === 'theme') rebuildMenuWorld();
  if (key === 'volume') { setVolume(store.volume); sfx('click'); } // hear the new level while dragging
  if (key === 'song') playSong(songFor('menu'), 100); // hear the pick right away
});
bind('setTheme', 'theme'); bind('setFlashing', 'flashing', (e) => e.checked); bind('setScene', 'scene');
bind('setSong', 'song'); bind('setBar', 'barStyle'); bind('setVolume', 'volume', (e) => Number(e.value));
const panel = (id) => { for (const p of ['menu', 'settings', 'shop']) $(p).hidden = p !== id; $('freestyle').hidden = id !== 'menu' || mode !== 'freestyle'; if ($('freestyle').hidden) stopPreview(); };
$('settingsBtn').onclick = () => panel('settings');
$('settingsClose').onclick = () => panel('menu');
$('shopBtn').onclick = () => { renderShop(); panel('shop'); };
$('shopClose').onclick = () => panel('menu');

// ---------- freestyle: style your own chef, pick any of the 10 restaurants (hover = 360° preview)
$('chefName').value = store.chef.name;
$('chefName').addEventListener('input', (e) => { store.chef.name = sanitizeName(e.target.value, 'Chef'); saveStore(store); });
$('chefPitch').value = store.chef.pitch;
$('pitchVal').textContent = `${store.chef.pitch} Hz`;
$('chefPitch').addEventListener('input', (e) => { store.chef.pitch = Number(e.target.value); $('pitchVal').textContent = `${store.chef.pitch} Hz`; });
// when you let go of the slider you hear about a second of the voice
$('chefPitch').addEventListener('change', () => { saveStore(store); previewVoice({ pitch: store.chef.pitch, vowel: store.chef.vowel, wave: 'triangle' }, 1); });
for (const v of VOWELS) {
  const b = el('button', 'chip', `🗣️ ${v}`); b.setAttribute('aria-pressed', String(store.chef.vowel === v));
  b.onclick = () => { store.chef.vowel = v; saveStore(store); for (const o of $('vowels').children) o.setAttribute('aria-pressed', String(o === b)); previewVoice({ pitch: store.chef.pitch, vowel: v, wave: 'triangle' }, 1); };
  $('vowels').append(b);
}
$('chefCoat').value = store.chef.coat;
$('chefCoat').addEventListener('change', (e) => { store.chef.coat = e.target.value; saveStore(store); });

let preview = null, previewId = null, previewTimer = 0;
function stopPreview() { clearTimeout(previewTimer); preview?.dispose(); preview = null; previewId = null; $('previewBox').classList.remove('on'); }
function showPreview(id) {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(async () => {
    if (previewId === id) return;
    const r = restaurantFor(id), { createWorld } = await loadWorld();
    preview?.dispose(); previewId = id;
    $('previewName').replaceChildren(flagEl(r.flag, r.country), ` ${r.name}`); $('previewCritic').textContent = `Critic: ${r.critic.name} · “${r.critic.expects}”`;
    $('previewBox').classList.add('on');
    preview = createWorld($('previewCanvas'), { scene: store.scene, shade: store.theme, customers: 2, showcase: true, restaurant: id });
  }, 120);
}
for (const r of RESTAURANTS) {
  const b = el('button', 'rest'); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(store.freeRestaurant === r.id));
  const where = el('small'); where.append(flagEl(r.flag, r.country), ` ${r.country}`);
  b.append(el('span', 'ico', r.icon), el('span', 'lbl', r.name), where);
  b.onpointerenter = b.onfocus = () => showPreview(r.id);
  b.onclick = () => { store.freeRestaurant = r.id; saveStore(store); for (const o of $('restList').children) o.setAttribute('aria-checked', String(o === b)); showMenuWorld(); };
  $('restList').append(b);
}

// ---------- shop: 10 daily offers on a sideways wheel; inventory with filter, sort and search
let invType = 'all', invSort = 'type', invQuery = '';
const TYPE_ICON = Object.fromEntries(TYPES.map((t) => [t.id, t.icon]));
const forWhom = (it) => (it.type === 'attire' ? ` · ${restaurantFor(DIFF_RESTAURANT[it.for]).chef.name}` : '');
function renderShop() {
  showCoins();
  const offers = $('offers'); offers.replaceChildren();
  for (const o of dailyOffers(today())) {
    const it = itemById(o.id), owned = store.owned.includes(o.id), card = el('div', 'card');
    if (o.price < it.price) card.append(el('span', 'deal', '-25%'));
    card.append(el('div', 'big', it.icon), el('div', 'name', it.name), el('div', 'type', `${TYPE_ICON[it.type]} ${it.type}${forWhom(it)}`));
    const price = el('div', 'price'); if (o.price < it.price) price.append(el('s', null, `${it.price}`), ' '); price.append(`🪙 ${o.price}`); card.append(price);
    const b = el('button', 'buy', owned ? '✓ Owned' : store.coins < o.price ? '🔒 Not enough' : '🛒 Buy');
    b.disabled = owned || store.coins < o.price;
    b.onclick = () => { if (buy(store, o)) { equip(store, o.id); saveStore(store); renderShop(); } };
    card.append(b); offers.append(card);
  }
  const mid = new Date(); mid.setHours(24, 0, 0, 0); const m = Math.round((mid - new Date()) / 60000);
  $('offersReset').textContent = `⏳ New offers in ${Math.floor(m / 60)}h ${m % 60}m`;
  renderInventory();
}
function renderInventory() {
  const grid = $('invGrid'); grid.replaceChildren();
  const order = TYPES.map((t) => t.id);
  const items = store.owned.map(itemById).filter((it) => (invType === 'all' || it.type === invType) && it.name.toLowerCase().includes(invQuery))
    .sort((a, b) => invSort === 'name' ? a.name.localeCompare(b.name) : invSort === 'price' ? b.price - a.price : order.indexOf(a.type) - order.indexOf(b.type) || a.name.localeCompare(b.name));
  for (const it of items) {
    const on = it.type === 'attire' ? store.equipped.attire[it.for] === it.id : store.equipped[it.type] === it.id;
    const b = el('button', 'inv'); b.setAttribute('aria-pressed', String(on));
    b.append(el('span', 'big', it.icon), el('span', 'name', it.name), el('small', null, on ? '✓ Equipped' : `${TYPE_ICON[it.type]} ${it.type}${forWhom(it)}`));
    b.onclick = () => { equip(store, it.id); saveStore(store); renderInventory(); if (it.type === 'atmosphere') rebuildMenuWorld(); };
    grid.append(b);
  }
  if (!items.length) grid.append(el('p', 'empty', '🔍 Nothing here yet.'));
}
for (const t of TYPES) {
  const b = el('button', 'chip', `${t.icon} ${t.label}`); b.setAttribute('aria-pressed', String(t.id === invType));
  b.onclick = () => { invType = t.id; for (const o of $('invTypes').children) o.setAttribute('aria-pressed', String(o === b)); renderInventory(); };
  $('invTypes').append(b);
}
$('invFilterBtn').onclick = () => { const f = $('invFilters'); f.hidden = !f.hidden; $('invFilterBtn').setAttribute('aria-expanded', String(!f.hidden)); };
$('invSort').onchange = (e) => { invSort = e.target.value; renderInventory(); };
$('invSearch').oninput = (e) => { invQuery = e.target.value.trim().toLowerCase(); renderInventory(); };
$('offers').addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { $('offers').scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });

// Audio may only start after a user gesture.
let audioReady = false;
addEventListener('pointerdown', async () => {
  if (audioReady) return; audioReady = true;
  // A keyboard player may first click mid-round: start that round's tempo, not the menu's.
  if (await initAudio()) { setVolume(store.volume); playSong(songFor(busy ? 'round' : 'menu'), busy ? DIFFICULTIES[mode].bpm : 100); if (!busy) setIntensity('menu'); }
}, { capture: true });

$('playBtn').onclick = () => { if (mode && !busy) safeRound(); };
$('againBtn').onclick = () => { if (busy) return; $('results').hidden = true; lastWorld?.dispose(); lastWorld = null; safeRound(); };

// Any error mid-round goes back to the menu with a message instead of a blank screen.
async function safeRound() {
  try { await playRound(); }
  catch (err) {
    console.error(err); busy = false;
    for (const id of ['dialogue', 'prompt', 'dim', 'hud', 'c2d']) $(id).hidden = true;
    $('fade').classList.remove('on');
    $('loadErr').textContent = 'Something went wrong in that round (your browser may not support 3D). Back to the menu.'; $('loadErr').hidden = false;
    toMenu();
  }
}
$('menuBtn').onclick = () => { $('results').hidden = true; lastWorld?.dispose(); lastWorld = null; toMenu(); };

function toMenu() {
  stopAmbience(); panel('menu'); document.body.classList.add('in-menu'); rebuildMenuWorld();
  setIntensity('menu'); playSong(songFor('menu'), 100); showBest(); showCoins();
}

// ---------- one round
async function playRound() {
  busy = true;
  let createWorld;
  try { ({ createWorld } = await loadWorld()); }
  catch { $('loadErr').hidden = false; busy = false; return; }
  await fade(true);
  for (const p of ['menu', 'settings', 'shop', 'freestyle']) $(p).hidden = true;
  document.body.classList.remove('in-menu'); stopPreview();
  menuWorld?.dispose(); menuWorld = null; menuRest = null; // one big WebGL scene at a time
  const rest = restaurantFor(restId()), critic = rest.critic, chef = chefFor(rest);
  const bar = barClass(store.barStyle, store.scene), diff = DIFFICULTIES[mode];
  playSong(songFor('round'), diff.bpm); setIntensity('walk'); startAmbience(CUSTOMERS[mode]);
  const world = createWorld($('c3d'), { scene: store.scene, shade: store.theme, customers: CUSTOMERS[mode], restaurant: rest.id, mood: itemById(store.equipped.atmosphere).mood, coat: hexNum(chef.coat) });
  world.setVisible(true);
  await fade(false);

  await world.walkIn();
  await world.handshake();
  $('dim').hidden = false;
  const dishId = Math.random() < 0.5 ? SPECIAL : Object.keys(DISHES)[Math.floor(Math.random() * 3)];
  await say(critic.name, criticLines(critic, rest.name, dishId), bar, critic.voice);
  await say(chef.name, [chefReply()], bar, chef.voice);
  $('dim').hidden = true; await world.releaseHand();

  await fade(true); world.setVisible(false); world.seatCritic(); setIntensity('counter');
  const kn = itemById(store.equipped.knife);
  const skin = { phys: kn.phys, shape: kn.id, color: itemById(store.equipped.color).color, trail: itemById(store.equipped.trail).fx, coat: chef.coat };
  const counterP = runCounter($('c2d'), dishId, mode, { flashing: store.flashing, scene: store.scene, skin });
  await fade(false);
  const res = await counterP;

  await fade(true); world.setVisible(true); setIntensity('walk'); await fade(false);
  await world.walkBack(dishId);
  const speed = speedScore({ mode, elapsed: res.elapsed, finished: res.finished });
  const score = totalScore(res.accuracies, res.totalSteps, speed, res.fires), grade = gradeFor(score);
  world.critic.react(grade.letter);
  await say(critic.name, verdictLines(grade.letter), bar, critic.voice);

  const isBest = store.best[mode] == null || score > store.best[mode];
  if (isBest) store.best[mode] = score;
  const earned = Math.round(coinsFor(grade.letter) * (dishId === SPECIAL ? 1.25 : 1)); store.coins += earned;
  saveStore(store);
  showResults({ score, grade, speed, res, dishId, isBest, earned, rest });
  lastWorld = world; // stays behind the results card until you leave it
  busy = false;
}

function showResults({ score, grade, speed, res, dishId, isBest, earned, rest }) {
  $('resGrade').textContent = grade.letter; $('resLine').textContent = grade.line; $('resScore').textContent = `${score} / 1000${res.fires ? `  · 🔥 ${res.fires} fire${res.fires > 1 ? 's' : ''} (-${res.fires * 100})` : ''}`;
  $('resCoins').textContent = `+${earned} 🪙${dishId === SPECIAL ? ' (daily special bonus!)' : ''}  · you have ${store.coins}`;
  const list = $('resBreakdown'); list.replaceChildren();
  DISHES[dishId].steps.forEach((s, i) => list.append(el('li', null, `${s.label}: ${res.accuracies[i] == null ? 'skipped' : Math.round(res.accuracies[i] * 100) + '%'}`)));
  list.append(el('li', null, `Speed: ${speed} / 300`));
  const t = res.elapsed;
  $('resMeta').textContent = `${DISHES[dishId].name} at ${rest.name} · ${DIFFICULTIES[mode].label} · ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}${res.finished ? '' : ' (time ran out)'} · ${isBest ? 'New best!' : `Best: ${store.best[mode]}`}`;
  $('results').hidden = false;
}

showBest(); showCoins(); showMenuWorld();
