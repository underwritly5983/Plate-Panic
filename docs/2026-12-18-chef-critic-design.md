# Chef vs. Critic — design

## Intent
A browser game for fun: you're a chef who meets a master critic, takes their order, and cooks it through fast minigames against the clock. The score out of 1000 is the payoff: funny grades, replay to beat it. It should feel snappy, juicy (impact frames, music), and have a visual-novel charm in the dialogue.

## Goals
- Menu → difficulty → 3D walk-in → handshake + name the critic → order → 2D counter minigames → 3D walk back → score & grade.
- Always first person. The player never sees the chef from outside.
- 3 dishes (steak, ramen, pancakes) with 4–6 minigames each, built from a shared minigame library.
- 5 scenes that change what's outside the dining-room windows and the default music.

## Non-goals
- Mobile/touch support (desktop mouse + keyboard only).
- Saved accounts or an online leaderboard. (Best score per difficulty kept in localStorage: builder's call, cheap.)
- Real licensed music. All music is original and generated in the browser.
- More than one critic or dish per round.

## Anti-goals (failure even if it "works")
- Minigames that are unclear: the player must always know what to do within half a second (a big prompt plus an icon).
- Input lag or missed clicks during rhythm/typing parts.
- Impact frames that can't be turned off (photosensitivity).

## Approaches considered
1. All 2D illustrated: quickest and most cohesive, but the walk-in feels flat.
2. All 3D (three.js): most immersive, but precise minigames are hard to read in 3D, and it's the most work.
3. **Mix: 3D walk-in/out, 2D counter (chosen by the user).** The 3D parts (walk from the kitchen, dining room, handshake, walk back) give immersion. The counter is a crisp 2D first-person view where the minigames live. Tradeoff: two rendering styles. Mitigate with a shared palette and a short dim/fade transition between them.

## Tech
- A single `index.html` with an inline ES module. three.js is loaded from a CDN via an importmap, so it needs internet once; there's no build step.
- 3D: low-poly geometry built from primitives (no external models). The 2D counter is drawn on a `<canvas>`. Menus and dialogue are HTML/CSS overlays.
- Audio: Web Audio API synth (drums, bass, chords, lead) driven by a step sequencer, so the BPM can change exactly.

## Screens and flow

### Menu
- Title, a **Play** button (disabled with the hint "Pick a difficulty" until one is chosen), difficulty buttons, and **Settings**.
- Difficulty: Easy 1:00 · Medium 0:50 · Hard 0:40 · Nightmare 0:30 · Freestyle (no limit; shows the elapsed time).
- Settings (saved in localStorage):
  - **Menu theme:** Light / Dark. Affects the menu only.
  - **Flashing lights (impact frames):** On / Off.
  - **Scene:** Cherry Blossom, Autumn, Japanese, Urban, Rural.
  - **Song:** one of 5 original tracks. The default follows the scene; you can pick any.
  - **Dialogue bar style:** Follow scene (default), Classic Pink, Wood, Paper, Midnight.
  - **Volume** slider (builder's call; needed with music).

### Scenes (what's outside the windows, plus a matching dining-room accent)
- **Cherry Blossom:** pink-blossom trees, falling petal particles, soft spring sky, light oak interior.
- **Autumn:** orange and red trees, falling leaves, golden-hour sky, warm wood.
- **Japanese:** a torii gate, stone lanterns, a koi pond and bamboo, dusk with paper lanterns inside, a noren curtain at the kitchen door.
- **Urban:** a city skyline at night, lit windows, a neon sign, rain streaks on the glass, a concrete/brick interior.
- **Rural:** rolling green fields, a red barn, a windmill, a fence, a blue midday sky, a checkered tablecloth.

### Walk-in (3D, about 6 s, skippable with Space)
The camera walks from the kitchen (steel counters, stove) through a swinging door into the dining room, with a slight head bob, toward the critic's table by the window. The critic stands up.

### Handshake and naming
- The chef's right hand reaches out (a first-person hand model). Prompt: "Click to shake hands." On click, the hands meet, time freezes, and the screen dims.
- A name box appears: "What's the critic's name?" (max 16 characters, Enter to confirm, defaults to "The Critic").
- Dialogue then plays in the DDLC-style bar at the bottom: a name tag above a rounded text box, text typed out letter by letter, and click/Space to advance. The critic greets you and orders a random dish of the three. The chef replies with one of several lines ("Sounds good, I'll be back in a couple of minutes!", "Coming right up!", "You won't regret this."). Fade to the counter.
- Critic look: a stylized low-poly figure (suit, beret or chef-critic hat, monocle optional), gender-neutral by design so the typed name fits any critic.

### Counter (2D first person, the core)
- The view looks down at the counter with the chef's hands visible. There are stations: cutting board, stove, prep and plate. The chef "moves on his own": the view pans or slides between stations automatically between steps.
- HUD: the round timer (counts down, or up in Freestyle), the current step name plus an instruction, and a per-step bar showing the time left for that step.
- The **round timer starts at the counter** (not during the walk-in or dialogue). If it hits 0, the remaining steps are skipped, they score 0, and the dish is served as is.
- Each step has its own short limit (Easy 10 s → Nightmare 5 s, builder tunes). Running out ends the step with whatever accuracy you had so far.
- **Freestyle is chill mode (user's choice):** no step limits and no round limit. It uses Medium's zone sizes and beat windows at 110 BPM. Step bars are hidden, and only the elapsed time shows.
- *(Designer's call)* The round clock **pauses** during automatic station pans, the PERFECT/GOOD/SLOPPY pops, and the impact-frame pauses, so the flashing setting never affects the score.
- *(Designer's call)* A multi-cut item (e.g. ramen's 3 onion cuts) is **one step**: the step's accuracy is the average of its cuts, and its step limit covers all of them.
- The cursor is a chef's knife during knife steps and a hand otherwise.

### Minigame library (shared across dishes)
| Minigame | Input | Accuracy measure |
|---|---|---|
| **Knob turn** | Drag the stove knob around to a highlighted heat zone and let go | Distance from the zone center |
| **Type it** | Type the shown word (e.g. SEAR, TONKOTSU, FLUFFY) | Correct keys ÷ keys pressed |
| **Number pad** | Type the shown number (e.g. grams of salt "12", temp "450") | Exact = full, every wrong key costs |
| **Beat tap** | Press Space/click on 8 beats of the current song (notes scroll to a hit line) | Timing per note: perfect / good / miss |
| **Knife swipe** | Drag the knife along a dashed cut line on an item | Average deviation from the line, plus whether it was completed |
| **Hold & pour** | Hold the mouse to fill a gauge, release inside the target band | Distance from the band center |
| **Flip timing** | Click when a swinging needle is in the green zone | Distance from the zone center |

Difficulty scales the BPM (Easy 90, Medium 110, Hard 130, Nightmare 150, Freestyle 110), the beat windows, the zone sizes, and the step limits.

### Dishes
- **Steak:** Knob turn (stove on) → Knife swipe (cut butter) → Beat tap (lay steak in, "sizzle") → Number pad (salt grams) → Flip timing (flip) → Type it ("PLATE").
- **Ramen:** Knob turn (boil water) → Knife swipe ×3 (green onions) → Beat tap (noodles in) → Hold & pour (broth) → Knife swipe (halve egg) → Type it ("TONKOTSU").
- **Pancakes:** Beat tap (crack 2 eggs + whisk) → Hold & pour (batter) → Knob turn (medium heat) → Flip timing (flip) → Knife swipe (butter pat) → Hold & pour (syrup).

Each step ends with a quick feedback pop (PERFECT / GOOD / SLOPPY) and the food visibly changing on the counter.

### Impact frames (when Flashing lights is On)
On every correct keystroke in typing minigames, every beat hit, and every completed knife cut or flip: a 1–2 frame high-contrast flash (inverted or white with black silhouettes), a small screen shake, and a short pause. When Off: no flash, no shake, and a gentle scale-pop on the element instead.

### Music
- 5 original synth tracks, one style per scene (lo-fi blossom, warm acoustic-ish autumn, pentatonic koto-like Japanese, synthwave urban, banjo-ish folky rural).
- Plays through the whole game. Quieter in the menu and walk, full volume and with drums at the counter, extra lead during Beat tap/Type it.
- Beat tap notes are locked to the actual sequencer clock.

### Walk back and verdict
- Fade back to 3D: carry the plate from the kitchen to the critic. The critic tastes it, then gives dialogue (bar style as set) with a reaction matched to the grade.
- Score screen: big score /1000, letter grade with its line, a breakdown (speed, accuracy per step), the time taken, and the best for that difficulty. Buttons: Play again (same settings), Menu.

## Scoring (max 1000)
- **Accuracy: 700.** The average step accuracy (0–1) across the dish × 700. Skipped steps count as 0.
- **Speed: 300.**
  - Timed modes: time left ÷ total time × 300 (plus a floor: finishing every step before the clock runs out gives at least 60). *(Designer's call)* A timed-out dish gets 0 speed points.
  - Freestyle: 300 if done in ≤ 25 s, falling linearly to 0 at 120 s.
- Grades: 1000–950 **A+ "Employee of the month!"** · 949–850 **A "Good job!"** · 849–700 **B "Nice!"** · 699–500 **C "Meh."** · 499–0 **D "Bro..."**
- The builder tunes the step limits so a strong player can reach A+ on each difficulty.

## Left to the builder
Exact art and colors, the dialogue script lines, the per-step timing constants, the critic's model details, sound effects, and code structure.
