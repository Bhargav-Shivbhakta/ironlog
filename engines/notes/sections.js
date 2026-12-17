// Auto-sort into sections (N-05): a list marked "shopping" groups its items by shelf section in store order. Rules first and free (our word table), then what YOU corrected
// (remembered, so the second time it is right), then the AI for what is still unknown (a proposal, never silent). Every miss is fixable in one tap.
import { DEFAULT_SECTIONS } from './config.js';
import { PHRASES, wordSection } from './aisles.js';

const UNITS = /\b(\d+([.,]\d+)?\s?(kg|g|gm|mg|l|lt|ltr|ml|oz|lb|lbs|pcs?|pack|packs|pkt|bottle|bottles|box|boxes|tin|tins|can|cans|dozen|doz|bunch|bunches|bag|bags|x))\b|\bx\s?\d+\b|^\d+\s|\b\d+\b/gi;
const FRESH = new Set(['thyme', 'rosemary', 'oregano', 'sage', 'basil', 'parsley', 'mint', 'dill', 'chive', 'chives', 'tarragon', 'coriander', 'cilantro', 'bay']);
// "2 kg basmati rice (large)" -> "basmati rice"
export const clean = (t) => String(t || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(UNITS, ' ').replace(/[^a-z\u00c0-\u024f\s-]/g, ' ').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
const singular = (w) => (w.length > 3 && /ies$/.test(w) ? w.slice(0, -3) + 'y' : w.length > 4 && /(ches|shes|sses|xes|oes)$/.test(w) ? w.slice(0, -2) : w.length > 3 && /s$/.test(w) && !/ss$/.test(w) ? w.slice(0, -1) : w);
// the learned corrections are keyed by the cleaned text of the item
export function sectionOf(text, learned = {}) {
  const c = clean(text); if (!c) return { section: 'Other', how: 'none' };
  if (learned[c]) return { section: learned[c], how: 'learned' };
  const raw = c.split(' '), words = raw.map(singular);
  if (raw.includes('frozen')) return { section: 'Frozen', how: 'rule' };                       // "frozen peas", "frozen berries": the shelf is the freezer
  if (raw.some((w) => /^(tinned|canned|tin|jarred|dried)$/.test(w))) return { section: 'Pantry', how: 'rule' };
  if (raw.includes('fresh') && raw.some((w) => FRESH.has(w))) return { section: 'Produce', how: 'rule' };
  for (let n = Math.min(3, words.length); n >= 2; n--) for (let i = 0; i + n <= words.length; i++) for (const p of [words.slice(i, i + n).join(' '), raw.slice(i, i + n).join(' ')]) if (PHRASES[p]) return { section: PHRASES[p], how: 'rule' };
  // the last word is usually the thing ("basmati rice", "wholemeal bread"); look there first, then the others from the end
  for (let i = raw.length - 1; i >= 0; i--) for (const v of [raw[i], words[i], raw[i].replace(/ies$/, 'ie')]) { const s = wordSection(v); if (s) return { section: s, how: 'rule' }; }
  const last = words[words.length - 1]; if (learned['~' + last]) return { section: learned['~' + last], how: 'learned' };
  return { section: 'Other', how: 'unknown' };
}
export const learnFrom = (learned, text, section) => { const c = clean(text); if (!c) return learned; const out = { ...learned, [c]: section }; const last = c.split(' ').pop(); if (c.split(' ').length > 1 && last.length > 2 && !wordSection(singular(last))) out['~' + last] = section; return out; };
// sort the items of a list by section; returns [{section, items[]}] in the list's store order; items keep their own order inside a section
export function group(items, order = DEFAULT_SECTIONS, learned = {}) {
  const ord = [...new Set([...order, 'Other'])], by = new Map();
  for (const it of items) { const s = it.section || sectionOf(it.t, learned).section; if (!by.has(s)) by.set(s, []); by.get(s).push(it); }
  const keys = [...by.keys()].sort((a, b) => { const ia = ord.indexOf(a), ib = ord.indexOf(b); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.localeCompare(b); });
  return keys.map((section) => ({ section, items: by.get(section) }));
}
// which items would change section if we ran the rules now (for the "Sort" button and the new-item write)
export const assignSections = (items, learned = {}) => items.filter((i) => !i.section).map((i) => ({ id: i.id, ...sectionOf(i.t, learned) }));
// the order you walk the shop: from the order of first ticks on past trips (average position), as Grocery does
export function learnOrder(trips, ticks, keep = 6) { const order = []; for (const t of ticks.slice().sort((a, b) => a.ts - b.ts)) if (!order.includes(t.section)) order.push(t.section); return order.length ? trips.concat([order]).slice(-keep) : trips; }
export function orderFor(trips, base = DEFAULT_SECTIONS) {
  if (!trips || !trips.length) return base.slice(); const score = {}, seen = {};
  for (const t of trips) t.forEach((s, i) => { score[s] = (score[s] || 0) + i / Math.max(1, t.length - 1); seen[s] = (seen[s] || 0) + 1; });
  const learned = Object.keys(score).sort((a, b) => score[a] / seen[a] - score[b] / seen[b] || base.indexOf(a) - base.indexOf(b)); return learned.concat(base.filter((s) => !learned.includes(s)));
}
