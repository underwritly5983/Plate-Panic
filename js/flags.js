// Small SVG flags: Windows can't draw flag emoji (they show as letters), so we draw them ourselves.
const R = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const FLAGS = {
  US: Array.from({ length: 13 }, (_, i) => R(0, i * 20 / 13, 30, 20 / 13 + 0.05, i % 2 ? '#fff' : '#b22234')).join('') + R(0, 0, 13, 20 * 7 / 13, '#3c3b6e'),
  MX: R(0, 0, 10, 20, '#006847') + R(10, 0, 10, 20, '#fff') + R(20, 0, 10, 20, '#ce1126') + '<circle cx="15" cy="10" r="2.6" fill="#8b5a2b"/>',
  JP: R(0, 0, 30, 20, '#fff') + '<circle cx="15" cy="10" r="6" fill="#bc002d"/>',
  FR: R(0, 0, 10, 20, '#0055a4') + R(10, 0, 10, 20, '#fff') + R(20, 0, 10, 20, '#ef4135'),
  IT: R(0, 0, 10, 20, '#009246') + R(10, 0, 10, 20, '#fff') + R(20, 0, 10, 20, '#ce2b37'),
  IN: R(0, 0, 30, 6.7, '#ff9933') + R(0, 6.7, 30, 6.6, '#fff') + R(0, 13.3, 30, 6.7, '#138808') + '<circle cx="15" cy="10" r="2.6" fill="none" stroke="#000080" stroke-width="0.8"/>',
  KR: R(0, 0, 30, 20, '#fff') + '<path d="M10 10a5 5 0 0 1 10 0z" fill="#cd2e3a"/><path d="M10 10a5 5 0 0 0 10 0z" fill="#0047a0"/>' + [[5, 4, 35], [25, 4, -35], [5, 16, -35], [25, 16, 35]].map(([x, y, a]) => `<rect x="${x - 2.5}" y="${y - 1.2}" width="5" height="2.4" fill="#000" transform="rotate(${a} ${x} ${y})"/>`).join(''),
  GR: Array.from({ length: 9 }, (_, i) => R(0, i * 20 / 9, 30, 20 / 9 + 0.05, i % 2 ? '#fff' : '#0d5eaf')).join('') + R(0, 0, 11.1, 11.1, '#0d5eaf') + R(4.45, 0, 2.2, 11.1, '#fff') + R(0, 4.45, 11.1, 2.2, '#fff'),
  BR: R(0, 0, 30, 20, '#009c3b') + '<path d="M15 2.5 27 10 15 17.5 3 10z" fill="#ffdf00"/><circle cx="15" cy="10" r="4.4" fill="#002776"/>',
};
// '🇺🇸' → 'US'
export const flagCode = (emoji) => [...emoji].map((c) => String.fromCharCode(c.codePointAt(0) - 0x1f1e6 + 65)).join('');
export function flagEl(emoji, title = '') {
  const span = document.createElement('span'); span.className = 'flag'; span.title = title;
  span.innerHTML = `<svg viewBox="0 0 30 20" width="27" height="18" aria-hidden="true">${FLAGS[flagCode(emoji)] ?? ''}</svg>`; // static markup only
  return span;
}
