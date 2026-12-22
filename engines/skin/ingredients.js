// Ingredient lists compared, on the device. Dupes: how much of one list is found in another, earlier ingredients counting more (lists run from most to least).
// Reaction memory: a product the person marked as one their skin reacted to; a new product that shares its ingredients or its class is pointed out.
// Facts about the lists only: no rating, no "safe", no claim that two products act the same.
const COMMON = new Set(['aqua', 'water', 'aqua/water', 'water/aqua', 'eau', 'aqua (water)', 'water (aqua)', 'glycerin', 'glycerine', 'butylene glycol', 'propanediol', 'phenoxyethanol', 'ethylhexylglycerin', 'xanthan gum', 'carbomer', 'disodium edta', 'sodium hydroxide', 'citric acid']);
const shortDay = (k) => { const [, m, d] = String(k || '').split('-').map(Number); return m ? d + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1] : k; };
const norm = (x) => String(x).toLowerCase().replace(/\s+/g, ' ').trim();
const weights = (list) => { const m = new Map(); (list || []).map(norm).filter((x) => x && x !== 'aqua' && x !== 'water').forEach((x, i) => { if (!m.has(x)) m.set(x, 1 / Math.sqrt(i + 1)); }); return m; };
export function similarity(a, b) {
  const x = weights(a), y = weights(b); if (x.size < 3 || y.size < 3) return 0;
  let both = 0, all = 0; for (const k of new Set([...x.keys(), ...y.keys()])) { const p = x.get(k) || 0, q = y.get(k) || 0; both += Math.min(p, q); all += Math.max(p, q); }
  return Math.round(both / all * 100);
}
export const shared = (a, b) => { const y = new Set((b || []).map(norm)); return (a || []).map(norm).filter((x) => y.has(x)); };
// candidates most like `product`, at least `min` percent; cheapest shown first only when both prices are known and equal matches
export function dupes(product, candidates, { min = 35, n = 5 } = {}) {
  return (candidates || []).filter((c) => c && c !== product && norm(c.name) !== norm(product.name) && (!c.id || c.id !== product.id))
    .map((c) => ({ ...c, match: similarity(product.ingredients, c.ingredients), same: shared(product.ingredients, c.ingredients).filter((x) => !COMMON.has(x)).slice(0, 4) }))
    .filter((c) => c.match >= min).sort((a, b) => b.match - a.match || (a.price ?? Infinity) - (b.price ?? Infinity)).slice(0, n);
}
export const REACTIONS = Object.freeze(['Burning', 'Redness', 'Peeling', 'Itching', 'Breakout']);
// -> warnings for `product` from the ones that caused a reaction; classesOf = clash.js
export function reactionWarnings(product, products, { classesOf = null, table = null } = {}) {
  const out = [], mine = classesOf && table ? classesOf(product, table) : [];
  for (const p of products || []) {
    if (!p.reaction || !(p.reaction.what || []).length || p.id === product.id) continue;
    const ing = shared(product.ingredients, p.ingredients).filter((x) => !COMMON.has(x)), cls = classesOf && table ? classesOf(p, table).filter((c) => c !== 'rx' && mine.includes(c)) : [];
    if (!ing.length && !cls.length) continue;
    const what = cls.length ? cls.map((c) => (table.classes[c] || {}).label || c).join(', ') : ing.slice(0, 3).join(', ');
    out.push({ level: 'reacted', with: p.id, name: p.name, say: `Your skin reacted to ${p.name}`, why: `Both have: ${what}. You noted ${p.reaction.what.join(', ').toLowerCase()} on ${shortDay(p.reaction.date)}.` });
  }
  return out;
}
// ingredients people often look for, found in the printed list
const NOTABLE = [['Fragrance', /\b(parfum|fragrance|perfume)\b/], ['Essential oil', /\b(lavandula|citrus|eucalyptus|mentha|melaleuca|rosmarinus)\b.*\boil\b/], ['Drying alcohol', /^(alcohol|alcohol denat\.?|sd alcohol.*|ethanol)$/], ['Fragrance allergen', /\b(limonene|linalool|citral|geraniol|eugenol|coumarin|citronellol|farnesol)\b/]];
export const notable = (ingredients) => NOTABLE.map(([label, re]) => ({ label, found: (ingredients || []).map(norm).filter((x) => re.test(x)) })).filter((x) => x.found.length);
