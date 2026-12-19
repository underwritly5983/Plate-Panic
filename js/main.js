// Phase flow: menu → walkIn → handshake → order → counter → walkBack → verdict → results (+coins)
import { DIFFICULTIES, SCENES, SCENE_LABELS, BAR_STYLES, CUSTOMERS } from './config.js';
import { loadStore, saveStore, sanitizeName, VOWELS } from './settings.js';
import { speedScore, totalScore, gradeFor } from './scoring.js';
import { DISHES, DISH_IDS } from './dishes.js';
import { initAudio, playSong, setIntensity, setVolume, sfx, previewVoice } from './audio.js';
import { runFight, FIGHT_LEVELS, GLOVES } from './fight.js';
import { say, barClass, criticLines, chefReply, verdictLines } from './dialogue.js';
import { runCounter } from './counter.js';
import { RESTAURANTS, BY_LEVEL, restaurantFor, diffFor, coinMultiplier } from './restaurants.js';
import { flagEl } from './flags.js';
import { TYPES, itemById, coinsFor, dailyOffers, today, buy, equip } from './shop.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const store = loadStore();
// mode: a restaurant id (each restaurant is its own level) or 'freestyle'
let mode = null, busy = false, menuWorld = null, lastWorld = null, worldMod = null, menuRest = null;
const fade = (on) => new Promise((r) => { $('fade').classList.toggle('on', on); setTimeout(r, 480); });
const loadWorld = async () => (worldMod ??= await import('./world3d.js')); // cooking: 3D restaurant + 2D counter
const loadFightWorld = () => import('./world2d.js'); // Food Fight stays flat 2D
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// Each weekday has a special dish: the critic orders it when the restaurant serves it, and it pays 25% more.
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], day = new Date().getDay();
const SPECIAL = DISH_IDS[(day * 5 + Math.floor(Date.now() / 6048e5)) % DISH_IDS.length];
const servedAt = (id) => RESTAURANTS.find((r) => r.dishes.includes(id));
$('special').textContent = `📅 ${DAYS[day]} special: ${DISHES[SPECIAL].icon} ${DISHES[SPECIAL].name} at ${servedAt(SPECIAL).name} · +25% coins`;

const restId = () => (mode === 'freestyle' ? store.freeRestaurant : mode ?? 'burger');
const diffNow = () => (mode === 'freestyle' ? DIFFICULTIES.freestyle : diffFor(restaurantFor(restId())));
// some places get a genre instead of their country's style: lofi menu, rock diner, hip hop grill
const GENRE = { menu: 'lofi', burger: 'rock', kbbq: 'hiphop', fight: 'rock' };
const songFor = (where) => { if (store.song !== 'auto') return store.song; const k = where === 'menu' || where === 'fight' ? where : restId(); return GENRE[k] ?? k; };
const hexNum = (css) => parseInt(css.slice(1), 16);
// The chef you play: each restaurant has its own (wearing the attire you equipped for its tier); Freestyle is yours to style.
function chefFor(rest) {
  if (mode === 'freestyle') return { name: store.chef.name, coat: store.chef.coat };
  const at = itemById(store.equipped.attire[rest.tier]);
  return { name: rest.chef.name, coat: '#' + at.coat.toString(16).padStart(6, '0') };
}

// ---------- menu backdrop: the selected restaurant from outside, turning slightly toward the cursor
async function showMenuWorld() {
  const id = restId();
  const mr = restaurantFor(id); $('menuRest').replaceChildren(flagEl(mr.flag, mr.country), ` ${mr.name}`);
  if (menuWorld && menuRest === id) return;
  menuWorld?.dispose(); menuWorld = null; menuRest = id;
  try {
    const { createWorld } = await loadWorld(); if (menuRest !== id) return;
    menuWorld = createWorld($('menu3d'), { scene: store.scene, shade: store.theme, customers: 2, menu: true, restaurant: id, mood: itemById(store.equipped.atmosphere).mood, low: store.low });
  } catch { $('loadErr').hidden = false; }
}
const rebuildMenuWorld = () => { menuWorld?.dispose(); menuWorld = null; menuRest = null; showMenuWorld(); };
addEventListener('pointermove', (e) => menuWorld?.setLook((e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2));
function showBest() {
  const label = mode === 'freestyle' ? 'Freestyle' : mode ? restaurantFor(mode).name : '';
  $('bestLine').textContent = mode && store.best[mode] != null ? `Best at ${label}: ${store.best[mode]}` : '';
}
const showCoins = () => { for (const e of document.querySelectorAll('.coins')) e.textContent = `🪙 ${store.coins}`; };

// ---------- the level list: every restaurant, easiest first, then Freestyle
function pick(id, b) {
  mode = id;
  for (const o of $('difficulties').children) o.setAttribute('aria-checked', String(o === b));
  $('playBtn').disabled = false; $('playHint').textContent = ''; showBest();
  $('freestyle').hidden = false; $('freestyle').classList.toggle('free', id === 'freestyle'); if (id !== 'freestyle') stopPreview(); playLabel();
  showMenuWorld();
}
for (const r of BY_LEVEL) {
  const b = el('button'); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false');
  const name = el('span', 'lbl'); name.append(r.name); const sub = el('small'); sub.append(flagEl(r.flag, r.country), ` ${r.food}`); name.append(sub);
  const meta = el('small'); meta.append(el('span', 'lv', `Lv ${r.level}`), `⏱ ${clock(r.seconds)} `, el('span', 'pay', `🪙×${coinMultiplier(r)}`));
  b.append(el('span', 'ico', r.icon), name, meta);
  b.dataset.mode = r.id; b.onclick = () => pick(r.id, b);
  $('difficulties').append(b);
}
{
  const b = el('button'); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false');
  const name = el('span', 'lbl'); name.append('Freestyle', el('small', null, 'Any dish, any restaurant'));
  b.append(el('span', 'ico', '🎨'), name, el('small', null, 'no limit'));
  b.dataset.mode = 'freestyle'; b.onclick = () => pick('freestyle', b);
  $('difficulties').append(b);
}

// ---------- settings
const opt = (sel, items) => { for (const [v, l] of items) { const o = el('option', null, l); o.value = v; sel.append(o); } };
const SCENE_ICON = { blossom: '🌸', autumn: '🍂', japanese: '🏯', urban: '🌃', rural: '🌾' };
opt($('setScene'), SCENES.map((s) => [s, `${SCENE_ICON[s]} ${SCENE_LABELS[s]}`]));
opt($('setSong'), [['auto', '🎵 Match the restaurant'], ['menu', '🍷 Lounge (menu song)'], ...RESTAURANTS.map((r) => [r.id, `${r.icon} ${r.name}`])]);
opt($('setBar'), BAR_STYLES.map((s) => [s, s === 'scene' ? '🎬 Match scene' : { pink: '🌸 Classic Pink', wood: '🪵 Wood', paper: '📜 Paper', midnight: '🌙 Midnight' }[s]]));
$('setTheme').value = store.theme; $('setFlashing').checked = store.flashing; $('setScene').value = store.scene; $('setLow').checked = store.low;
$('setSong').value = store.song; $('setBar').value = store.barStyle; $('setVolume').value = store.volume;
const bind = (id, key, read = (e) => e.value) => $(id).addEventListener('input', (e) => {
  store[key] = read(e.target); saveStore(store);
  if (key === 'scene' || key === 'theme' || key === 'low') rebuildMenuWorld();
  if (key === 'volume') { setVolume(store.volume); sfx('click'); } // hear the new level while dragging
  if (key === 'song') playSong(songFor('menu'), 100); // hear the pick right away
});
bind('setTheme', 'theme'); bind('setFlashing', 'flashing', (e) => e.checked); bind('setScene', 'scene'); bind('setLow', 'low', (e) => e.checked);
bind('setSong', 'song'); bind('setBar', 'barStyle'); bind('setVolume', 'volume', (e) => Number(e.value));
const panel = (id) => { for (const p of ['menu', 'settings', 'shop']) $(p).hidden = p !== id; $('freestyle').hidden = id !== 'menu' || !mode; if ($('freestyle').hidden) stopPreview(); };
$('settingsBtn').onclick = () => panel('settings');
$('settingsClose').onclick = () => panel('menu');
$('shopBtn').onclick = () => { renderShop(); panel('shop'); };
$('shopClose').onclick = () => panel('menu');

// ---------- freestyle: cook any dish in any of the 10 restaurants (hover a restaurant = 360° preview)
$('chefName').value = store.chef.name;
$('chefName').addEventListener('input', (e) => { store.chef.name = sanitizeName(e.target.value, 'Chef'); saveStore(store); });
$('chefCoat').value = store.chef.coat;
$('chefCoat').addEventListener('change', (e) => { store.chef.coat = e.target.value; saveStore(store); });
// your chef's voice (name and voice apply in every mode; the coat only in freestyle, levels use shop attire)
const chefVoice = () => ({ pitch: store.chef.pitch, vowel: store.chef.vowel, wave: 'square' });
const showPitch = () => { $('chefPitch').value = store.chef.pitch; $('pitchVal').textContent = `${store.chef.pitch} Hz`; };
showPitch();
$('chefPitch').addEventListener('input', (e) => { store.chef.pitch = Number(e.target.value); showPitch(); saveStore(store); });
$('chefPitch').addEventListener('change', () => previewVoice(chefVoice(), 0.6));
// radio-style chip row: one checked, saves on click
function chipRow(box, items, current, onPick) {
  box.replaceChildren();
  for (const [v, label, style] of items) {
    const b = el('button', 'chip', label); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(v === current)); b.dataset.v = v;
    if (style) Object.assign(b.style, style);
    b.onclick = () => { for (const o of box.children) o.setAttribute('aria-checked', String(o === b)); onPick(v); };
    box.append(b);
  }
}
chipRow($('vowels'), VOWELS.map((v) => [v, `"${v}"`]), store.chef.vowel, (v) => { store.chef.vowel = v; saveStore(store); previewVoice(chefVoice(), 0.6); });
$('voiceTest').onclick = () => previewVoice(chefVoice(), 1);
// freestyle mode: cook, or Food Fight against a critic
const playLabel = () => { $('playBtn').textContent = mode === 'freestyle' && store.freeMode === 'fight' ? '🥊 Fight!' : 'Play'; };
const setFreeMode = (v) => { store.freeMode = v; saveStore(store); $('freestyle').classList.toggle('fight', v === 'fight'); playLabel(); if (v === 'fight') stopPreview(); };
for (const b of $('freeMode').children) b.setAttribute('aria-checked', String(b.dataset.v === store.freeMode));
$('freeMode').onclick = (e) => { const b = e.target.closest('[data-v]'); if (!b) return; for (const o of $('freeMode').children) o.setAttribute('aria-checked', String(o === b)); setFreeMode(b.dataset.v); };
setFreeMode(store.freeMode);
chipRow($('fightDiff'), Object.entries(FIGHT_LEVELS).map(([k, L]) => [k, `${L.label}: ${restaurantFor(L.restaurant).critic.name} (${L.hits} slaps)`]), store.fightDiff, (v) => { store.fightDiff = v; saveStore(store); });
chipRow($('gloveList'), Object.entries(GLOVES).map(([k, c]) => [k, '', { background: c }]), store.gloves, (v) => { store.gloves = v; saveStore(store); });
for (const b of $('gloveList').children) { b.classList.add('glove'); b.setAttribute('aria-label', `${b.dataset.v} gloves`); }
for (const id of DISH_IDS) {
  const d = DISHES[id], b = el('button', 'chip', `${d.icon} ${d.name}`); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(store.freeDish === id));
  b.onclick = () => { store.freeDish = id; saveStore(store); for (const o of $('dishList').children) o.setAttribute('aria-checked', String(o === b)); };
  $('dishList').append(b);
}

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
    preview = createWorld($('previewCanvas'), { scene: store.scene, shade: store.theme, customers: 2, showcase: true, restaurant: id, low: store.low });
  }, 120);
}
for (const r of BY_LEVEL) {
  const b = el('button', 'rest'); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(store.freeRestaurant === r.id));
  const where = el('small'); where.append(flagEl(r.flag, r.country), ` ${r.country} · ${r.food}`);
  b.append(el('span', 'ico', r.icon), el('span', 'lbl', r.name), where);
  b.onpointerenter = b.onfocus = () => showPreview(r.id);
  b.onclick = () => { store.freeRestaurant = r.id; saveStore(store); for (const o of $('restList').children) o.setAttribute('aria-checked', String(o === b)); showMenuWorld(); };
  $('restList').append(b);
}

// ---------- shop: 10 daily offers on a sideways wheel; inventory with filter, sort and search
let invType = 'all', invSort = 'type', invQuery = '';
const TYPE_ICON = Object.fromEntries(TYPES.map((t) => [t.id, t.icon]));
const TIER_LABEL = { easy: 'Lv 1–2 chefs', medium: 'Lv 3–5 chefs', hard: 'Lv 6–8 chefs', nightmare: 'Lv 9–10 chefs' };
const forWhom = (it) => (it.type === 'attire' ? ` · ${TIER_LABEL[it.for]}` : '');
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
  if (await initAudio()) { setVolume(store.volume); playSong(songFor(busy ? 'round' : 'menu'), busy ? diffNow().bpm : 100); if (!busy) setIntensity('menu'); }
}, { capture: true });

// a tiny tick when the pointer moves onto a button (once per button, not on every pixel)
let hoverEl = null;
document.addEventListener('pointerover', (e) => { const b = e.target.closest?.('button, .chip, .rest, [role=radio], select, input[type=checkbox]'); if (b && b !== hoverEl && !b.disabled) sfx('hover'); hoverEl = b; });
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
  panel('menu'); document.body.classList.add('in-menu'); rebuildMenuWorld();
  setIntensity('menu'); playSong(songFor('menu'), 100); showBest(); showCoins();
}

// ---------- one round
async function playRound() {
  if (mode === 'freestyle' && store.freeMode === 'fight') return playFight();
  busy = true;
  let createWorld;
  try { ({ createWorld } = await loadWorld()); }
  catch { $('loadErr').hidden = false; busy = false; return; }
  await fade(true);
  for (const p of ['menu', 'settings', 'shop', 'freestyle']) $(p).hidden = true;
  document.body.classList.remove('in-menu'); stopPreview();
  menuWorld?.dispose(); menuWorld = null; menuRest = null; // one big WebGL scene at a time
  const rest = restaurantFor(restId()), critic = rest.critic, chef = chefFor(rest), free = mode === 'freestyle';
  const bar = barClass(store.barStyle, store.scene), diff = diffNow(), crowd = CUSTOMERS[free ? 'freestyle' : rest.tier];
  playSong(songFor('round'), diff.bpm); setIntensity('walk');
  const world = createWorld($('c3d'), { scene: store.scene, shade: store.theme, customers: crowd, restaurant: rest.id, mood: itemById(store.equipped.atmosphere).mood, coat: hexNum(chef.coat), low: store.low });
  world.setVisible(true);
  await fade(false);

  await world.walkIn();
  await world.handshake();
  $('dim').hidden = false;
  // Freestyle cooks what you picked; otherwise the critic orders off this restaurant's menu (the daily special if it's on it)
  const dishId = free ? store.freeDish : rest.dishes.includes(SPECIAL) && Math.random() < 0.6 ? SPECIAL : rest.dishes[Math.floor(Math.random() * rest.dishes.length)];
  await say(critic.name, criticLines(critic, rest.name, dishId), bar, critic.voice);
  await say(chef.name, [chefReply()], bar, chefVoice()); // your chef speaks with the voice from the chef panel; the crowd only murmurs
  $('dim').hidden = true; await world.releaseHand();

  await fade(true); world.setVisible(false); world.seatCritic(); setIntensity('counter');
  const kn = itemById(store.equipped.knife);
  const skin = { phys: kn.phys, shape: kn.id, color: itemById(store.equipped.color).color, trail: itemById(store.equipped.trail).fx, coat: chef.coat };
  const counterP = runCounter($('c2d'), dishId, free ? 'freestyle' : rest.tier, { flashing: store.flashing, scene: store.scene, skin, diff, low: store.low });
  await fade(false);
  const res = await counterP;

  await fade(true); world.setVisible(true); setIntensity('walk'); await fade(false);
  await world.walkBack(dishId);
  const speed = speedScore({ mode: 'freestyle', elapsed: res.elapsed, finished: res.finished, seconds: diff.seconds });
  const score = totalScore(res.accuracies, res.totalSteps, speed, res.fires), grade = gradeFor(score);
  world.critic.react(grade.letter);
  await say(critic.name, verdictLines(grade.letter), bar, critic.voice);

  const isBest = store.best[mode] == null || score > store.best[mode];
  if (isBest) store.best[mode] = score;
  const mult = free ? 1 : coinMultiplier(rest);
  const earned = Math.round(coinsFor(grade.letter) * mult * (dishId === SPECIAL ? 1.25 : 1)); store.coins += earned;
  saveStore(store);
  showResults({ score, grade, speed, res, dishId, isBest, earned, rest, mult, label: free ? 'Freestyle' : diff.label });
  lastWorld = world; // stays behind the results card until you leave it
  busy = false;
}

// ---------- Food Fight (freestyle only): serve a horrible dish, the critic blows up, then the ring
async function playFight() {
  busy = true;
  const { createWorld } = await loadFightWorld();
  const level = store.fightDiff, L = FIGHT_LEVELS[level], rest = restaurantFor(L.restaurant), critic = rest.critic, chef = chefFor(rest);
  const bar = barClass(store.barStyle, store.scene), any = (a) => a[Math.floor(Math.random() * a.length)];
  await fade(true);
  for (const p of ['menu', 'settings', 'shop', 'freestyle']) $(p).hidden = true;
  document.body.classList.remove('in-menu'); stopPreview();
  menuWorld?.dispose(); menuWorld = null; menuRest = null;
  playSong(songFor('fight'), 150); setIntensity('walk');
  const world = createWorld($('c3d'), { scene: store.scene, shade: store.theme, customers: 6, restaurant: rest.id, coat: hexNum(chef.coat), low: store.low, chefName: chef.name });
  world.setVisible(true);
  await fade(false);
  await world.walkBack('slop');
  await world.critic.fume();
  $('dim').hidden = false;
  await say(critic.name, ['DID YOU MAKE THIS?!'], bar, critic.voice);
  await say(chef.name, [any(['...Maybe?', "It's a family recipe!", "It's... deconstructed?", 'The flies are a garnish.'])], bar, chefVoice());
  await say(critic.name, [any(["That's it. You and me. NOW!", 'Put your gloves on, chef!', "I'm gonna review your FACE!"])], bar, critic.voice);
  $('dim').hidden = true;
  await fade(true); world.dispose(); setIntensity('counter');
  const fightP = runFight($('c2d'), { chef: { name: chef.name, skin: 0xf1c27d, hair: 0x3b2314, coat: hexNum(chef.coat), hat: 'toque' }, critic, level, gloves: GLOVES[store.gloves], low: store.low, flashing: store.flashing });
  await fade(false);
  const r = await fightP;
  await fade(true); $('c2d').hidden = true;
  const earned = r.won ? { easy: 20, normal: 35, hard: 50 }[level] : 0; store.coins += earned; saveStore(store);
  $('resGrade').textContent = r.won ? 'K.O.' : 'L'; $('resLine').textContent = r.won ? `${critic.name} is down for the count!` : 'Bro... you got cooked.';
  $('resScore').textContent = `${r.hits} / ${r.needed} slaps landed · ${r.hp} HP left`;
  $('resCoins').textContent = `+${earned} 🪙${r.won ? '' : ' (win to earn coins)'}  · you have ${store.coins}`;
  $('resBreakdown').replaceChildren(el('li', null, `Blocks that dizzied him: ${r.parries}`), el('li', null, `Damage taken: ${r.taken}`));
  $('resMeta').textContent = `Food Fight vs ${critic.name} · ${L.label} · ${Math.floor(r.time / 60)}:${String(Math.floor(r.time % 60)).padStart(2, '0')}`;
  $('results').hidden = false;
  await fade(false);
  busy = false;
}

function showResults({ score, grade, speed, res, dishId, isBest, earned, rest, mult, label }) {
  $('resGrade').textContent = grade.letter; $('resLine').textContent = grade.line; $('resScore').textContent = `${score} / 1000${res.fires ? `  · 🔥 ${res.fires} fire${res.fires > 1 ? 's' : ''} (-${res.fires * 100})` : ''}`;
  $('resCoins').textContent = `+${earned} 🪙${mult > 1 ? ` (level ×${mult})` : ''}${dishId === SPECIAL ? ' (daily special bonus!)' : ''}  · you have ${store.coins}`;
  const list = $('resBreakdown'); list.replaceChildren();
  DISHES[dishId].steps.forEach((s, i) => list.append(el('li', null, `${s.label}: ${res.accuracies[i] == null ? 'skipped' : Math.round(res.accuracies[i] * 100) + '%'}`)));
  list.append(el('li', null, `Speed: ${speed} / 300`));
  const t = res.elapsed;
  $('resMeta').textContent = `${DISHES[dishId].name} at ${rest.name} · ${label} · ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}${res.finished ? '' : ' (time ran out)'} · ${isBest ? 'New best!' : `Best: ${store.best[mode]}`}`;
  $('results').hidden = false;
}

showBest(); showCoins();
// start with tonight's restaurant picked so Play works on the first click
{ const b = $('difficulties').querySelector(`[data-mode="${restId()}"]`); if (b) pick(b.dataset.mode, b); else showMenuWorld(); }
