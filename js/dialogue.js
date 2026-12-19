// Visual-novel dialogue bar with talking blips. All user text goes through textContent.
import { blip } from './audio.js';

const $ = (id) => document.getElementById(id);
const SCENE_BAR = { blossom: 'pink', autumn: 'wood', japanese: 'paper', urban: 'midnight', rural: 'wood' };
export const barClass = (style, scene) => 'bar-' + (style === 'scene' ? SCENE_BAR[scene] ?? 'pink' : style);

// voice: { pitch, vowel, wave } — a short vowel blip every couple of letters, Undertale-style
export function say(speaker, lines, barCls, voice = null) {
  const box = $('dialogue'), text = $('dlgText');
  box.className = barCls; box.hidden = false; $('dlgName').textContent = speaker;
  return new Promise((resolve) => {
    let i = 0, shown = 0, timer = null;
    const line = () => {
      const full = lines[i]; shown = 0; box.classList.remove('ready');
      clearInterval(timer);
      timer = setInterval(() => { shown++; text.textContent = full.slice(0, shown); if (voice && shown % 2 === 0 && /[\p{L}\p{N}]/u.test(full[shown - 1])) blip(voice); if (shown >= full.length) { clearInterval(timer); box.classList.add('ready'); } }, 1000 / 35);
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
  burger: ['A smash burger. Crispy edges, melted cheese, nothing fancy.', 'One burger. Double patty. Make it drip.'],
  tacos: ['Tacos al pastor. Pineapple, onion, cilantro, lime.', 'Three tacos. If the tortillas are cold, I leave.'],
  carbonara: ['Carbonara. No cream. If I see cream, we are finished.', 'Spaghetti carbonara, the Roman way.'],
  omelette: ['An omelette. Smooth, pale, barely set inside. Baveuse.', 'Omelette aux fines herbes. No browning. Not one spot.'],
  souvlaki: ['Souvlaki. Charred, juicy, with proper tzatziki.', 'Pork souvlaki with pita. Opa, as they say.'],
  butterchicken: ['Butter chicken. Silky, smoky, with warm naan.', 'Murgh makhani. Show me you respect the spices.'],
  bulgogi: ['Bulgogi. Paper-thin, caramelised, with all the banchan.', 'Beef bulgogi. Sweet, smoky, never chewy.'],
  picanha: ['Picanha. The fat cap crisp, the inside pink.', 'Carve me picanha. Against the grain, if you know what that means.'],
  maki: ['Salmon maki. Tight roll, clean cuts, seasoned rice.', 'Maki. Six pieces, all the same. I will measure.'],
  bisque: ['Lobster bisque. Velvet. Deep. Worth the price.', 'The bisque. If it is not the best I have had, do not bother.'],
};
export function criticLines(critic, restaurantName, dish) {
  return [`Ah, the chef of ${restaurantName}! I am ${critic.name}.`, critic.expects, pick(['I have eaten at every restaurant in this city.', 'My reviews have closed better kitchens than this.', "Let's see what this place is made of."]), pick(ORDERS[dish])];
}

const VERDICTS = {
  'A+': ['...', 'This is... magnificent. I may cry.', 'Five stars. Employee of the month!'],
  A: ['Mm. Mmm!', 'Excellent work. Truly. Good job!'],
  B: ['Not bad at all.', 'A few rough edges, but nice!'],
  C: ['Hm.', "It's... food. Meh."],
  D: ['...', 'What did I just eat?', 'Bro...'],
};
export const verdictLines = (letter) => VERDICTS[letter];
