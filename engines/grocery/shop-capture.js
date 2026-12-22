// Quick capture (Grocery 10, p4 and p5): text from typing, a pasted list, speech or a photo becomes rows to check. Nothing is added until the person says so;
// then one action, one Undo. Every row runs the allergen check for the whole household.
import { parseItems } from './addtext.js';
import { checkForPeople, ALLERGENS } from './allergens.js';
import { pantryStatus, pantryFull } from './units.js';
import { remaining } from './lines.js';

const COUNT = '(?:packs?|packets?|cans?|tins?|bags?|bottles?|jars?|boxes|box|loaf|loaves|tubs?|cartons?|bunch(?:es)?|heads?|rolls?|dozen|x)';
const MEASURE = '(?:kg|g|grams?|lbs?|pounds?|oz|ounces?|ml|l|litres?|liters?|gal|gallons?|cups?|tbsp|tsp|tablespoons?|teaspoons?|pinch|cloves?|slices?|sprigs?)';
const AMOUNT = '(\\d+\\s*\\/\\s*\\d+|\\d+(?:[.,]\\d+)?|½|¼|¾)';

// one written line -> {name, qty (how many to buy), note (the amount as written, when it is a measure)}; null for a heading or an empty line
function oneLine(raw) {
  let s = String(raw).replace(/^\s*(?:[-*•·–]|\[[ xX]?\]|☐|☑|\d{1,2}[.)](?=\s))\s*/, '').replace(/\s+/g, ' ').trim();
  if (!s || /:$/.test(s) || /^https?:\/\/\S+$/i.test(s) || !/[a-z\u00c0-\uffff]/i.test(s)) return null;
  let note = '', m;
  if ((m = new RegExp('^' + AMOUNT + '\\s*(' + MEASURE + ')\\.?\\s+(?:of\\s+)?(.+)$', 'i').exec(s))) { note = m[1] + ' ' + m[2]; s = m[3]; }
  else if ((m = new RegExp('^(\\d+)\\s*(' + COUNT + ')\\s+(?:of\\s+)?(.+)$', 'i').exec(s))) { if (!/^x$/i.test(m[2])) note = m[2].toLowerCase(); s = m[1] + ' ' + m[3]; }
  else if ((m = new RegExp('^(.+?)[,\\s]+' + AMOUNT + '\\s*(' + MEASURE + ')$', 'i').exec(s))) { note = m[2] + ' ' + m[3]; s = m[1]; }
  else if ((m = /^(?:½|¼|¾|\d+\s*\/\s*\d+)\s+(.+)$/.exec(s))) s = m[1];
  const it = parseItems(s)[0];
  return it ? { name: it.name.slice(0, 80), qty: it.qty, note } : null;
}
// a pasted or typed block: one item a line; a single line may also hold several, split by commas or "and"
export function parseList(text) {
  const out = [];
  for (const line of String(text || '').slice(0, 6000).split(/\r?\n/)) {
    const parts = /^\s*(?:[-*•·]|\[|\d{1,2}[.)]\s)/.test(line) ? [line] : line.split(/[,;]| and (?=[a-z0-9])/i);
    for (const p of parts) { const it = oneLine(p); if (it) out.push(it); }
    if (out.length >= 100) break;
  }
  return out.slice(0, 100);
}

// a published recipe's ingredient lines, as things to buy: "(400 g) tomatoes, chopped" is tomatoes
export const recipeItems = (lines) => parseList((lines || []).map((l) => '- ' + String(l).replace(/\([^)]*\)/g, ' ').split(',')[0].trim()).join('\n'));

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\u00c0-\uffff ]+/g, ' ').replace(/\s+/g, ' ').trim();
const single = (s) => s.replace(/(ies)\b/g, 'y').replace(/(oes)\b/g, 'o').replace(/([^s])s\b/g, '$1');
export function candidates(name, products) {
  const q = single(norm(name)); if (!q) return [];
  const exact = products.filter((p) => single(norm(p.name)) === q); if (exact.length) return exact.slice(0, 1);
  const words = products.filter((p) => (' ' + single(norm(p.name)) + ' ').includes(' ' + q + ' '));
  return (words.length ? words : q.length >= 3 ? products.filter((p) => single(norm(p.name)).startsWith(q)) : []).slice(0, 4);
}
// a new item has no label to read: only a name that says an allergen is flagged
function nameHits(name, people) {
  const n = ' ' + single(norm(name)) + ' ';
  return (people || []).flatMap((m) => (m.allergies || []).map((a) => ALLERGENS.find((x) => x.id === (typeof a === 'string' ? a : a.allergen)))
    .filter((t) => t && n.includes(' ' + single(norm(t.label)).replace(/ *\(.*/, ''))).map((t) => t.label + ' · ' + m.name));
}
export function judge(row, product, { pantry = {}, people = [], lines = [] }) {
  let warn = null, have = false, onList = false;
  if (product) {
    if ((product.category || 'food') === 'food' && people.length) {
      const c = checkForPeople(product, people);
      if (c.level === 'stop' || c.level === 'avoid' || c.level === 'flag') { const bad = c.people.filter((p) => ['stop', 'avoid', 'flag'].includes(p.level)), hit = bad.filter((p) => p.hits.length);
        warn = hit.length ? hit.map((p) => p.hits[0].label + ' · ' + p.name).join(', ') : 'Allergens unknown · ' + bad.map((p) => p.name).join(' and '); }
    }
    const inv = pantry[product.id];
    if (inv && inv.onHand > 0) { const s = pantryStatus(inv.onHand, pantryFull(inv.onHand, product.purchaseQty || 1)); have = s === 'full' || s === '75'; }
    onList = lines.some((x) => x.pid === product.id && x.rem > 0);
  } else { const hit = nameHits(row.name, people); if (hit.length) warn = 'Check the label: ' + hit.join(', '); }
  return { warn, have, onList, picked: !warn && !have && !onList };
}
// items -> rows the person checks. lines: the model's items (what is on the list now).
export function planCapture(items, { products = [], pantry = {}, people = [], lines = [] } = {}) {
  return items.map((it, i) => {
    const found = candidates(it.name, products), p = found[0] || null;
    const row = { i, asked: it.name, name: p ? p.name : it.name, qty: it.qty, note: it.note || '', productId: p ? p.id : null, choices: found.length > 1 ? found.map((x) => ({ id: x.id, name: x.name })) : [] };
    return { ...row, ...judge(row, p, { pantry, people, lines }) };
  });
}
export function pickChoice(row, productId, ctx) {
  const p = ctx.products.find((x) => x.id === productId); if (!p) return row;
  const next = { ...row, productId: p.id, name: p.name };
  return { ...next, ...judge(next, p, ctx) };
}
export async function addCapture(g, rows, { store = null, week = null } = {}) {
  const chosen = rows.filter((r) => r.picked); if (!chosen.length) return { error: 'Nothing is ticked' };
  const w = week || (await g.settings()).activeWeek;
  return g.journal.group('add items', async () => {
    let n = 0; const stamp = 'custom-' + g.now().toString(36) + Math.floor(g.rand() * 1e5).toString(36) + '-';
    for (const [i, r] of chosen.entries()) { const x = await g.addLine({ id: stamp + i, week: w, qty: r.qty, ...(r.productId ? { productId: r.productId } : { name: r.name, store: store || 'Other' }) }); if (!x.error) n++; }
    return { msg: 'Added ' + n + (n === 1 ? ' item' : ' items'), canUndo: true };
  });
}
