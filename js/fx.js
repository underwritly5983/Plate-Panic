// Impact frames: a 1–2 frame inverted flash + small shake. Off = gentle scale-pop instead.
const flash = () => document.getElementById('flash');
const stage = () => document.getElementById('stage');

export function impact(flashing, popEl) {
  if (!flashing) {
    popEl?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 160 });
    return Promise.resolve(0);
  }
  const f = flash(), s = stage();
  f.classList.add('on');
  s.classList.remove('shake'); void s.offsetWidth; s.classList.add('shake');
  return new Promise((r) => setTimeout(() => { f.classList.remove('on'); r(60); }, 60));
}
