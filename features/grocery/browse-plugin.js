// Browse and tap to add (design/review/grocery): a grid of the things most homes buy, with the kit's icons, and this household's own products first.
// A tap puts it on this week's list, a second tap takes it off again. One Undo each time.
import { ic, esc, sec, blockBtn } from './html.js';

export const SHELVES = [
  ['Fruit and veg', [['Apples', 'apple'], ['Avocados', 'avocado'], ['Carrots', 'carrot'], ['Peppers', 'pepper'], ['Mushrooms', 'mushroom'], ['Salad leaves', 'leaf'], ['Onions', 'seedling'], ['Potatoes', 'plant']]],
  ['Dairy and eggs', [['Milk', 'bottle'], ['Eggs', 'egg'], ['Yoghurt', 'bowl-spoon'], ['Cheese', 'square']]],
  ['Bread and pantry', [['Bread', 'baguette'], ['Rice', 'grain'], ['Pasta', 'bowl-chopsticks'], ['Flour', 'package'], ['Tinned tomatoes', 'soup'], ['Biscuits', 'cake']]],
  ['Meat, fish and frozen', [['Chicken', 'meat'], ['Fish', 'fish'], ['Pizza', 'pizza'], ['Burger buns', 'burger']]],
  ['Drinks', [['Water', 'droplet'], ['Juice', 'flask'], ['Coffee', 'flame'], ['Tea', 'leaf']]],
  ['Home', [['Washing-up liquid', 'spray-can'], ['Toilet paper', 'disc'], ['Laundry liquid', 'droplet'], ['Bin bags', 'trash-2'], ['Light bulbs', 'lightbulb'], ['Batteries', 'zap']]],
];
const ICON = { food: 'apple', household: 'spray-can', skin: 'flower' };
const openLine = (m, name) => (m.D.items || []).find((x) => !x.done && String(x.n).toLowerCase() === name.toLowerCase());
const tile = (m, name, icon) => `<button type="button" class="g-tile" data-act="g.tile|${esc(name)}" aria-pressed="${!!openLine(m, name)}">${ic(openLine(m, name) ? 'check' : icon)}<span>${esc(name)}</span></button>`;
const grid = (tiles) => `<div class="g-tiles">${tiles.join('')}</div>`;

export function browseSheet(m, X) {
  const mine = X.mine || [], seen = new Set(mine.map((p) => p.name.toLowerCase()));
  return { t: 'Browse', sub: 'Tap to add to ' + m.D.cur.label.toLowerCase(), b: (mine.length ? sec('You buy', grid(mine.map((p) => tile(m, p.name, ICON[p.category || 'food'] || 'package')))) : '') +
    SHELVES.map(([h, items]) => { const t = items.filter(([n]) => !seen.has(n.toLowerCase())).map(([n, i]) => tile(m, n, i)); return t.length ? sec(h, grid(t)) : ''; }).join(''), f: blockBtn('sheet.close', 'Done', 'btn--neutral') };
}
export default {
  sheets: { browse: browseSheet }, large: ['browse'],
  more: [['g.browse', 'layers', 'Browse and add', 'Tap a picture to add it']],
  prep: { browse: async (m, X) => { X.mine = await m.g.recents(12); if (typeof document !== 'undefined') style(); } },
  actions: (api) => ({
    'g.browse': () => api.show('browse'),
    'g.tile': async (name) => {
      const { m } = api, on = openLine(m, name), home = SHELVES.find(([h]) => h === 'Home')[1].some(([n]) => n === name);
      const r = on ? await m.g.removeLine(on.id) : await m.g.lineApi.add({ name, category: home ? 'household' : 'food' });
      await api.done(r);
    },
  }),
};
function style() {
  const rel = 'features/grocery/browse.css', built = window.__assets && window.__assets[rel];
  const url = built ? new URL(built, new URL('../../', import.meta.url)).href : new URL('./browse.css', import.meta.url).href;
  if (document.querySelector(`link[href="${url}"]`)) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = url; document.head.append(l);
}
