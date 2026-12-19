// Name prompt + visual-novel dialogue bar. All user text goes through textContent.
import { sanitizeName } from './settings.js';

const $ = (id) => document.getElementById(id);
const SCENE_BAR = { blossom: 'pink', autumn: 'wood', japanese: 'paper', urban: 'midnight', rural: 'wood' };
export const barClass = (style, scene) => 'bar-' + (style === 'scene' ? SCENE_BAR[scene] ?? 'pink' : style);

export function askName() {
  const form = $('nameBox'), input = $('nameInput');
  form.hidden = false; input.value = ''; setTimeout(() => input.focus(), 30);
  // each typed letter shows as a keycap under the field
  const caps = $('nameCaps');
  const showCaps = () => caps.replaceChildren(...[...input.value].map((ch) => Object.assign(document.createElement('span'), { textContent: ch === ' ' ? '\u00a0' : ch })));
  input.oninput = showCaps; showCaps();
  return new Promise((resolve) => {
    form.onsubmit = (e) => { e.preventDefault(); form.hidden = true; form.onsubmit = null; resolve(sanitizeName(input.value)); };
  });
}

export function say(speaker, lines, barCls) {
  const box = $('dialogue'), text = $('dlgText');
  box.className = barCls; box.hidden = false; $('dlgName').textContent = speaker;
  return new Promise((resolve) => {
    let i = 0, shown = 0, timer = null;
    const line = () => {
      const full = lines[i]; shown = 0; box.classList.remove('ready');
      clearInterval(timer);
      timer = setInterval(() => { shown++; text.textContent = full.slice(0, shown); if (shown >= full.length) { clearInterval(timer); box.classList.add('ready'); } }, 1000 / 35);
    };
    const advance = (e) => {
      if (e.type === 'keydown' && (e.repeat || (e.code !== 'Space' && e.code !== 'Enter'))) return;
      e.preventDefault();
      if (shown < lines[i].length) { shown = lines[i].length; clearInterval(timer); text.textContent = lines[i]; box.classList.add('ready'); return; }
      if (++i < lines.length) return line();
      removeEventListener('keydown', advance); box.removeEventListener('pointerdown', advance); box.hidden = true; resolve();
    };
    addEventListener('keydown', advance); box.addEventListener('pointerdown', advance);
    line();
  });
}

const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const CHEF_REPLIES = ["Sounds good, I'll be back in a couple of minutes!", 'Coming right up!', "You won't regret this.", 'Say no more. Give me a minute!', 'One masterpiece, on its way.'];
export const chefReply = () => pick(CHEF_REPLIES);

const ORDERS = {
  steak: ['A steak. Medium rare. Buttered, salted, seared — perfection or nothing.', "Bring me your finest steak. I'll know if you rush it."],
  ramen: ['Tonkotsu ramen. Rich broth, fresh onions, a perfect egg.', "Ramen. And I mean REAL ramen. Don't disappoint me."],
  pancakes: ['Pancakes. Fluffy, golden, with butter and syrup.', "A stack of pancakes. Simple? Then it'd better be flawless."],
};
export function criticLines(name, dish) {
  return [`Ah, the chef! I am ${name}. Perhaps you've heard of me.`, pick(['I have eaten at every restaurant in this city.', 'My reviews have closed better kitchens than this.', "Let's see what this place is made of."]), pick(ORDERS[dish])];
}

const VERDICTS = {
  'A+': ['...', 'This is... magnificent. I may cry.', 'Five stars. Employee of the month!'],
  A: ['Mm. Mmm!', 'Excellent work. Truly. Good job!'],
  B: ['Not bad at all.', 'A few rough edges, but nice!'],
  C: ['Hm.', "It's... food. Meh."],
  D: ['...', 'What did I just eat?', 'Bro...'],
};
export const verdictLines = (letter) => VERDICTS[letter];
