// Send to my store (Grocery 10, p13): the open list of one store as plain text, in shelf order. No prices, names or other household data leave the device.
import { sectionOrder, sectionFor } from './shop.js';

export const sendStores = (items) => { const n = {}; for (const x of items) if (!x.done) n[x.s] = (n[x.s] || 0) + 1; return Object.entries(n).sort((a, b) => b[1] - a[1]).map(([name, left]) => ({ name, left })); };
export function sendGroups({ items, settings, products = [], store }) {
  const open = items.filter((x) => !x.done && x.s === store);
  return sectionOrder(settings, store).map((section) => ({ section, lines: open.filter((x) => sectionFor(x, products) === section).map((x) => ({ name: x.n + (x.memo ? ' (' + x.memo + ')' : ''), qty: x.rem || x.q })) })).filter((g) => g.lines.length);
}
export const lineText = (l) => (l.qty > 1 ? l.qty + ' × ' : '') + l.name;
export function listText({ store, when = '', groups }) {
  return [store + (when ? ' · ' + when : ''), ...groups.map((g) => '\n' + g.section + '\n' + g.lines.map((l) => '- ' + lineText(l)).join('\n'))].join('\n');
}
