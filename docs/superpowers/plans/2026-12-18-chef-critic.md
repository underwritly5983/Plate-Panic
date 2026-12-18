# Chef vs. Critic Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A browser game: menu → 3D walk-in, handshake and naming the critic → 2D counter cooking minigames → 3D walk back → score /1000 with a grade.

**Architecture:** Plain ES modules with no build step. Pure logic (config, scoring, accuracy math, timer, dish data, settings parsing, name sanitizing) lives in DOM-free modules tested with `node --test`. Rendering modules (three.js 3D, canvas counter, HTML overlays, Web Audio) are checked by hand in the browser pane. `main.js` is a small state machine that wires the phases together.

**Tech Stack:** HTML/CSS, ES modules, three.js 0.170 from a CDN via importmap, Canvas 2D, Web Audio API, Node 26 (`node --test`, and a stdlib static server for local play).

**Spec:** `docs/2026-12-18-chef-critic-design.md`

**Deviation from the spec (builder's call):** the spec says "single index.html with inline module". Testable logic needs separate module files, and browsers block module imports over `file://`, so the game is `index.html` plus `js/*.js` served by `serve.mjs`. There's still no build step.

## Global Constraints
- Difficulties: Easy 60 s, Medium 50 s, Hard 40 s, Nightmare 30 s, Freestyle no limit (counts up).
- BPM: Easy 90, Medium 110, Hard 130, Nightmare 150, Freestyle 110.
- Step limits: Easy 10 s, Medium 8 s, Hard 6.5 s, Nightmare 5 s. Freestyle has none, and step bars are hidden. Freestyle uses Medium's zone sizes and beat windows.
- Score = accuracy (avg step accuracy 0–1 × 700, skipped steps = 0) + speed (max 300).
- Timed speed: `timeLeft / total × 300`. Finishing every step before time runs out gives at least 60. A timed-out dish gets 0 speed.
- Freestyle speed: 300 if ≤ 25 s, linear to 0 at 120 s.
- Grades: 950–1000 "A+" "Employee of the month!" · 850–949 "A" "Good job!" · 700–849 "B" "Nice!" · 500–699 "C" "Meh." · 0–499 "D" "Bro..."
- The round clock starts at the counter, and pauses during station pans, feedback pops, impact-frame pauses, and when the tab is hidden.
- A multi-cut item counts as one step (its accuracy is the average of its cuts).
- Light/Dark applies to the menu only. Flashing Off means no flash and no shake, only a scale-pop.
- Critic name: max 16 characters, default "The Critic", rendered via `textContent` only.
- Settings and the best score per difficulty are kept in localStorage under the key `chefcritic.v1`.
- Desktop mouse + keyboard only. All music is original synth.

## Review Focus
1. **Corrupt or old localStorage** (bad JSON, unknown scene id): the game loads with defaults, with no crash. → test in Task 3.
2. **Name entry with whitespace, >16 characters, or HTML like `<b>x</b>`**: it's trimmed and capped, an empty name falls back to "The Critic", and nothing is injected. → test in Task 3.
3. **Tab hidden or alt-tabbed mid-round**: the round clock doesn't run while hidden. → test in Task 2 (pause/resume), with wiring in Task 7.
4. **Mashing keys in Type it / Number pad**: accuracy drops and never goes below 0 or above 1. Keys outside an active minigame are ignored. → test in Task 2.
5. **Audio blocked until a user gesture**: the AudioContext is created/resumed on the first menu click, and the game works silently if audio fails. → manual check in Task 4.

---

## File Structure
```
index.html          markup: canvas3d, canvas2d, overlays (menu, settings, name, dialogue, hud, results, flash)
style.css           menu light/dark themes, dialogue bar styles, HUD, results
serve.mjs           stdlib static server on :5173
package.json        { "type": "module", "scripts": { "test": "node --test", "start": "node serve.mjs" } }
.claude/launch.json preview config → node serve.mjs, port 5173
js/config.js        DIFFICULTIES, GRADES, SCENES, SONGS, BAR_STYLES (pure data)
js/scoring.js       speedScore, totalScore, gradeFor (pure)
js/accuracy.js      per-minigame accuracy math (pure)
js/timer.js         createRoundTimer (pure, injectable clock)
js/dishes.js        DISHES step lists (pure data)
js/settings.js      parseStore, loadStore, saveStore, sanitizeName (pure + thin localStorage wrapper)
js/audio.js         music engine (Web Audio)
js/world3d.js       three.js scenes, walk-in/out, handshake, critic
js/dialogue.js      name prompt + DDLC-style dialogue bar
js/counter.js       2D counter view, station pans, minigame runners
js/fx.js            impact frames / scale-pop
js/main.js          phase state machine, menu wiring, results screen
test/*.test.js      node tests for pure modules
```

---

### Task 1: Scaffold, config and scoring

**Files:**
- Create: `package.json`, `serve.mjs`, `.claude/launch.json`, `js/config.js`, `js/scoring.js`, `test/scoring.test.js`

**Interfaces:**
- Produces:
  - `DIFFICULTIES: Record<'easy'|'medium'|'hard'|'nightmare'|'freestyle', {label, seconds: number|null, bpm, stepLimit: number|null, zoneScale, beatWindowMs: {perfect, good}}>`. zoneScale: easy 1.3, medium 1, hard 0.8, nightmare 0.6, freestyle 1. Beat windows: perfect/good ms are easy 90/180, medium 70/140, hard 55/110, nightmare 45/90, freestyle = medium.
  - `GRADES: Array<{min, letter, line}>` sorted descending.
  - `SCENES: ['blossom','autumn','japanese','urban','rural']`, `SONGS` (same ids), `BAR_STYLES: ['scene','pink','wood','paper','midnight']`.
  - `speedScore({mode, elapsed, finished}) -> number` (0–300, integer)
  - `totalScore(stepAccuracies: number[], totalSteps: number, speed: number) -> number` (0–1000, integer, rounded)
  - `gradeFor(score) -> {letter, line}`

- [ ] **Step 1: git init, write package.json, and a failing test `test/scoring.test.js`**
```js
assert.equal(speedScore({mode:'easy', elapsed:30, finished:true}), 150);
assert.equal(speedScore({mode:'easy', elapsed:59, finished:true}), 60);   // floor
assert.equal(speedScore({mode:'easy', elapsed:60, finished:false}), 0);   // timed out
assert.equal(speedScore({mode:'freestyle', elapsed:20, finished:true}), 300);
assert.equal(speedScore({mode:'freestyle', elapsed:72.5, finished:true}), 150);
assert.equal(speedScore({mode:'freestyle', elapsed:200, finished:true}), 0);
assert.equal(totalScore([1,1,1,1,1,1], 6, 300), 1000);
assert.equal(totalScore([1,1,1], 6, 0), 350);                              // skipped = 0
assert.deepEqual(gradeFor(950), {letter:'A+', line:'Employee of the month!'});
assert.equal(gradeFor(949).letter, 'A'); assert.equal(gradeFor(850).letter, 'A');
assert.equal(gradeFor(849).letter, 'B'); assert.equal(gradeFor(700).letter, 'B');
assert.equal(gradeFor(699).letter, 'C'); assert.equal(gradeFor(500).letter, 'C');
assert.equal(gradeFor(499).line, 'Bro...'); assert.equal(gradeFor(0).letter, 'D');
```
- [ ] **Step 2:** Run `npm test`. Expected: FAIL (module not found).
- [ ] **Step 3:** Implement `js/config.js` and `js/scoring.js` with the values from Global Constraints. Write `serve.mjs` (node:http + node:fs, MIME map for html/js/css, serving the cwd on port 5173) and `.claude/launch.json` (`node serve.mjs`, port 5173).
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit "scaffold, config, scoring".

### Task 2: Accuracy math and round timer

**Files:** Create `js/accuracy.js`, `js/timer.js`, `test/accuracy.test.js`, `test/timer.test.js`

**Interfaces:**
- Produces (all return values clamped to 0..1):
  - `zoneAccuracy(value, center, halfWidth) -> number`: 1 at the center, linear to 0 at 2×halfWidth away. Used by knob, gauge and flip.
  - `typeAccuracy(correctKeys, keysPressed) -> number` (0 keys pressed → 0)
  - `numberAccuracy(target: string, typed: string, wrongKeys: number) -> number`: 1 if exact and no wrong keys, minus 0.2 per wrong key; 0 if never matched.
  - `judgeBeat(offsetMs, windows) -> 'perfect'|'good'|'miss'`, and `beatAccuracy(judgements[]) -> number` (perfect 1, good 0.6, miss 0)
  - `swipeAccuracy(avgDeviationPx, completed: boolean, tolerancePx) -> number` (0 if not completed)
  - `averageCuts(acc[]) -> number`
  - `createRoundTimer({limit: number|null, now: () => number}) -> {start(), pause(), resume(), elapsed(), remaining(): number|null, expired(): boolean, paused: boolean}`

- [ ] **Step 1: Write failing tests**
```js
assert.equal(zoneAccuracy(50, 50, 10), 1);
assert.equal(zoneAccuracy(65, 50, 10), 0.25);
assert.equal(zoneAccuracy(500, 50, 10), 0);
assert.equal(typeAccuracy(0, 0), 0);
assert.equal(typeAccuracy(4, 40), 0.1);         // mashing lowers, stays ≥ 0
assert.equal(numberAccuracy('12', '12', 0), 1);
assert.equal(numberAccuracy('12', '12', 2), 0.6);
assert.equal(numberAccuracy('12', '1', 9), 0);
const w = {perfect:70, good:140};
assert.equal(judgeBeat(-60, w), 'perfect'); assert.equal(judgeBeat(100, w), 'good'); assert.equal(judgeBeat(200, w), 'miss');
assert.equal(beatAccuracy(['perfect','good','miss','perfect']), 0.65);
assert.equal(swipeAccuracy(5, false, 20), 0);
// timer with a fake clock
let t = 0; const rt = createRoundTimer({limit: 30, now: () => t});
rt.start(); t = 10; rt.pause(); t = 25; rt.resume(); t = 30;
assert.equal(rt.elapsed(), 15); assert.equal(rt.remaining(), 15); assert.equal(rt.expired(), false);
t = 46; assert.equal(rt.expired(), true); assert.equal(rt.remaining(), 0);
const free = createRoundTimer({limit: null, now: () => t}); free.start();
assert.equal(free.remaining(), null); assert.equal(free.expired(), false);
```
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement both modules. pause()/resume() are idempotent (a double pause doesn't double-count).
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit "accuracy math and round timer".

### Task 3: Dishes data, settings store, name sanitizing

**Files:** Create `js/dishes.js`, `js/settings.js`, `test/dishes.test.js`, `test/settings.test.js`

**Interfaces:**
- Produces:
  - `DISHES: Record<'steak'|'ramen'|'pancakes', {name, steps: Array<{id, game: 'knob'|'type'|'number'|'beat'|'swipe'|'pour'|'flip', station: 'board'|'stove'|'prep', label, params}>}>`. params examples: type `{word}`, number `{value}`, swipe `{cuts}`, beat `{notes: 8}`.
    - steak: knob(stove) · swipe butter `{cuts:1}` · beat sizzle · number salt `{value:'12'}` · flip · type `{word:'PLATE'}`
    - ramen: knob boil · swipe onions `{cuts:3}` · beat noodles · pour broth · swipe egg `{cuts:1}` · type `{word:'TONKOTSU'}`
    - pancakes: beat eggs+whisk · pour batter · knob medium · flip · swipe butter `{cuts:1}` · pour syrup
  - `DEFAULTS = {theme:'dark', flashing:true, scene:'blossom', song:'scene', barStyle:'scene', volume:0.7, best:{}}`
  - `parseStore(raw: string|null) -> settings`: merges valid fields over DEFAULTS and drops invalid ones.
  - `loadStore() / saveStore(s)`: localStorage wrapper, swallows errors.
  - `sanitizeName(raw) -> string`

- [ ] **Step 1: Write failing tests**
```js
assert.equal(DISHES.steak.steps.length, 6); assert.equal(DISHES.ramen.steps.length, 6); assert.equal(DISHES.pancakes.steps.length, 6);
assert.equal(DISHES.ramen.steps[1].params.cuts, 3);
for (const d of Object.values(DISHES)) for (const s of d.steps) assert.ok(['knob','type','number','beat','swipe','pour','flip'].includes(s.game));
assert.deepEqual(parseStore(null), DEFAULTS);
assert.deepEqual(parseStore('{not json'), DEFAULTS);
assert.equal(parseStore('{"scene":"mars","theme":"light"}').scene, 'blossom');
assert.equal(parseStore('{"scene":"mars","theme":"light"}').theme, 'light');
assert.equal(parseStore('{"volume":5}').volume, 0.7);
assert.equal(sanitizeName('   '), 'The Critic');
assert.equal(sanitizeName('  Gordon  '), 'Gordon');
assert.equal(sanitizeName('abcdefghijklmnopqrstuvwxyz').length, 16);
assert.equal(sanitizeName('<b>x</b>'), '<b>x</b>'.slice(0,16)); // kept literal; safety comes from textContent rendering
```
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement. Strip control characters in sanitizeName.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit "dishes, settings, names".

### Task 4: Page shell, menu, settings UI, audio engine

**Files:** Create `index.html`, `style.css`, `js/audio.js`, `js/main.js` (menu phase only)

**Interfaces:**
- Consumes: `DIFFICULTIES, SCENES, SONGS, BAR_STYLES` (Task 1); `loadStore, saveStore` (Task 3).
- Produces:
  - `audio.js`: `initAudio() -> Promise<boolean>` (call it on the first user click; false if unavailable), `playSong(id, bpm)`, `setIntensity('menu'|'walk'|'counter'|'focus')`, `setVolume(v)`, `audioNow() -> seconds` (AudioContext time), `nextBeatTimes(n) -> number[]` (seconds), `sfx(name)` for 'chop','sizzle','click','ding','whoosh'. Each song is a 16-step pattern per instrument in a data table keyed by song id.
  - `main.js` exports nothing. Its phase order is `menu → walkIn → handshake → order → counter → walkBack → verdict → results`.
- [ ] **Step 1:** Menu: title, 5 difficulty buttons (selected state), Play disabled with the hint "Pick a difficulty" until one is chosen, and a Settings panel (theme, flashing, scene, song, bar style, volume) that saves on change. The theme toggles `body.menu-light/menu-dark` only while the menu is visible.
- [ ] **Step 2:** Audio: create the AudioContext on the first click, then start the menu music at intensity 'menu'. Song 'scene' resolves to the current scene's id.
- [ ] **Step 3: Verify** with `preview_start` (launch config) and a screenshot. Play is disabled until a difficulty is picked, and settings survive a reload. Run `localStorage.setItem('chefcritic.v1','{bad')` and reload: the menu still loads. Music starts after the first click, with no console errors.
- [ ] **Step 4:** Commit "menu, settings, audio".

### Task 5: 3D world — walk-in, critic, handshake, walk back

**Files:** Create `js/world3d.js`. Modify `index.html` (importmap for `three` → `https://unpkg.com/three@0.170.0/build/three.module.js`) and `js/main.js`.

**Interfaces:**
- Produces: `createWorld(canvas, sceneId) -> {walkIn(): Promise, awaitHandshake(): Promise /* resolves on click on hand prompt */, walkBack(): Promise, critic: {react(grade)}, dispose()}`. Space skips walkIn/walkBack.
- [ ] **Step 1:** Build the kitchen (steel counters, a stove), a swinging door, and a dining room with big windows plus the scene's exterior per the spec (petal/leaf particles, torii/lanterns/koi, skyline + neon + rain, fields/barn/windmill). The critic is a primitive low-poly figure, and the first-person hands are visible.
- [ ] **Step 2:** walkIn: about 6 s of camera spline with head bob, ending at the table. The critic stands. A handshake prompt appears, and on click the hands meet, then the canvas dims (CSS overlay).
- [ ] **Step 3: Verify** each of the 5 scenes in the browser pane (screenshot each): the walk plays, Space skips, and the handshake click resolves.
- [ ] **Step 4:** Commit "3D world".

### Task 6: Name prompt and dialogue bar

**Files:** Create `js/dialogue.js`. Modify `style.css`, `js/main.js`.

**Interfaces:**
- Consumes: `sanitizeName` (Task 3).
- Produces: `askName() -> Promise<string>`, `say(speaker, lines: string[], styleId) -> Promise` (typewriter at 35 chars/s; click/Space finishes a line, then advances it), `CHEF_REPLIES: string[]` including "Sounds good, I'll be back in a couple of minutes!", "Coming right up!", "You won't regret this.", and `criticLines(name, dish)`, `verdictLines(grade)`.
- [ ] **Step 1:** The name box has maxlength 16, Enter confirms, and the name is rendered with textContent. The bar style 'scene' maps blossom→pink, autumn→wood, japanese→paper, urban→midnight, rural→wood.
- [ ] **Step 2:** Flow: the critic greets you using the name, then orders a random dish. The chef replies with a random line, then the screen fades to the counter.
- [ ] **Step 3: Verify:** a name of `<img src=x onerror=alert(1)>` shows as literal text with no alert, an empty name shows "The Critic", and all 4 bar styles look right.
- [ ] **Step 4:** Commit "dialogue".

### Task 7: Counter view and minigames

**Files:** Create `js/counter.js`, `js/fx.js`. Modify `js/main.js`.

**Interfaces:**
- Consumes: `DISHES` (Task 3), all of `accuracy.js` and `createRoundTimer` (Task 2), `DIFFICULTIES` (Task 1), `nextBeatTimes, audioNow, setIntensity, sfx` (Task 4).
- Produces: `runCounter(canvas, dishId, mode, {flashing}) -> Promise<{accuracies: number[], totalSteps, elapsed, finished}>`. `fx.js`: `impact(flashing)`, which returns a Promise of the pause length (about 60 ms); the caller pauses the round timer around it.
- [ ] **Step 1:** Canvas counter with 3 stations. Pan between stations takes about 400 ms, with the timer paused. The HUD shows the round timer (counts up in Freestyle), the step label plus instruction, and a step bar (hidden in Freestyle). The cursor is a knife on swipe steps.
- [ ] **Step 2:** Runners, one per `game`, each resolving with an accuracy: knob drag-rotate to a zone; type (keydown, only while active); number; beat (8 notes scrolling to a hit line, locked to `nextBeatTimes`; Space or click); swipe (drag along a dashed line, for `cuts` lines, accuracy `averageCuts`); pour (hold → gauge, release in band); flip (swinging needle). Zones scale by `zoneScale`. The step limit ends a step with its partial accuracy. Round expiry skips the rest.
- [ ] **Step 3:** After each step: a PERFECT (≥0.9) / GOOD (≥0.6) / SLOPPY pop with the timer paused, and the food art changes. `impact()` fires on each correct key, beat hit, completed cut and flip. `document.visibilitychange` pauses/resumes the round timer.
- [ ] **Step 4: Verify** in the browser pane: play each dish once on Easy and once on Nightmare. Check that every prompt is readable at a glance. Mash keys in a Type step: the accuracy only drops. Let the clock expire on Nightmare: the remaining steps are skipped. Turning flashing Off removes the flash and shake. Alt-tab for 5 s: the timer hasn't moved.
- [ ] **Step 5:** Commit "counter and minigames".

### Task 8: Walk back, verdict, results, full loop

**Files:** Modify `js/main.js`, `style.css`.

**Interfaces:**
- Consumes: `speedScore, totalScore, gradeFor` (Task 1), `runCounter` (Task 7), `createWorld().walkBack/critic.react` (Task 5), `say, verdictLines` (Task 6), `loadStore/saveStore` (Task 3).
- [ ] **Step 1:** After the counter: walk back, the critic's verdict dialogue for the grade, then the results screen with the big score, letter and line, a breakdown (speed points, each step's accuracy %), the time taken, and the best for the difficulty (updated in localStorage). Buttons: Play again (same difficulty and settings) and Menu. Dispose the 3D world between rounds.
- [ ] **Step 2: Verify** with a full playthrough in the browser pane. The score matches `totalScore` for the shown breakdown, the grade text matches the band, and Play again ×3 shows no leaks (no console errors, steady frame rate). Run `npm test` again: all pass.
- [ ] **Step 3:** Commit "results and full loop".
