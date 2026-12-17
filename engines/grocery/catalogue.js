// The product catalogue: ONE list (DUP-8). Diet's own copy (groceryProducts, productPackQty) is gone: a Diet food links with groceryProductId.
// Ported from apps/grocery.html (ensureProductDetail, saveProduct, categoryOf, MACRO_KEYS, emptyMacros). Allergen tags are new.
import { num, baseKindOf } from './units.js';
import { ALLERGEN_IDS } from './allergens.js';

export const MACRO_KEYS = [['calories', 'Calories', 'kcal'], ['protein', 'Protein', 'g'], ['carbs', 'Carbs', 'g'], ['sugar', 'Sugar', 'g'], ['fat', 'Fat', 'g'], ['satfat', 'Sat fat', 'g'],
  ['sodium', 'Sodium', 'mg'], ['calcium', 'Calcium', 'mg'], ['iron', 'Iron', 'mg'], ['potassium', 'Potassium', 'mg'], ['vitaminD', 'Vitamin D', 'mcg']];
export const emptyMacros = () => Object.fromEntries(MACRO_KEYS.map((k) => [k[0], 0]));
export const CATEGORIES = [['food', 'Food'], ['household', 'Household'], ['skin', 'Skin']];
export const categoryOf = (p) => (p && p.category) || 'food';

// Fill what an older record lacks (category, units, macros) with the defaults. defaults: {productId: {purchaseUnit, purchaseQty, servingUnit, servingSize}}
export function withDetail(p, defaults = {}, macros = {}) {
  const d = defaults[p.id] || { purchaseUnit: 'g', purchaseQty: 1, servingUnit: 'g', servingSize: 1 }, n = { ...p };
  if (!n.category) n.category = 'food';
  for (const k of ['purchaseUnit', 'purchaseQty', 'servingUnit', 'servingSize']) if (n[k] == null) n[k] = d[k];
  if (!n.macros) n.macros = { ...emptyMacros(), ...(macros[p.id] || {}) };
  else {
    n.macros = { ...n.macros }; for (const k of MACRO_KEYS) if (n.macros[k[0]] == null) n.macros[k[0]] = 0;
    if (macros[p.id] && MACRO_KEYS.every((k) => !n.macros[k[0]])) n.macros = { ...emptyMacros(), ...macros[p.id] };
  }
  return n;
}
const idList = (a) => [...new Set((a || []).filter((x) => ALLERGEN_IDS.includes(x)))];
// The product form -> a record. Returns {product} or {error}. f: the typed values (strings are fine).
export function productFromForm(id, f) {
  const macros = {}; for (const k of MACRO_KEYS) macros[k[0]] = num((f.macros || {})[k[0]]);
  const p = { id, name: String(f.name || '').trim(), store: String(f.store || '').trim(), price: num(f.price), note: String(f.note || '').trim(), link: String(f.link || '').trim(), category: f.category || 'food',
    purchaseUnit: f.purchaseUnit || 'g', purchaseQty: num(f.purchaseQty) || 1, servingUnit: String(f.servingUnit || '').trim() || baseKindOf(f.purchaseUnit || 'g'), servingSize: num(f.servingSize) || 1, macros,
    allergens: idList(f.allergens), mayContain: idList(f.mayContain), allergenSource: f.allergenSource || null };
  if (!p.name || !p.store) return { error: 'Name and store are required' };
  if (p.allergenSource == null && (p.allergens.length || p.mayContain.length)) p.allergenSource = 'manual';   // typing tags in is a person's own entry
  return { product: p };
}
export const hasMacros = (p) => !!(p.macros && Object.values(p.macros).some((v) => v > 0));
// the live catalogue's one-time clean-up: renamed ids, ids that were merged away (migrateCatalog)
export function applyIdMoves(products, renames = [], dead = []) {
  let out = products.map((p) => ({ ...p })); const moves = [];
  for (const [o, n] of renames) { const old = out.find((p) => p.id === o); if (old && !out.some((p) => p.id === n)) { old.id = n; moves.push([o, n]); } }
  out = out.filter((p) => !dead.includes(p.id));
  return { products: out, moves };
}
// products that match what is typed (name contains), best first: starts-with, then contains
export function search(products, q, limit = 6) {
  q = String(q || '').trim().toLowerCase(); if (!q) return [];
  const hit = (p) => p.name.toLowerCase(), a = products.filter((p) => hit(p).startsWith(q)), b = products.filter((p) => !hit(p).startsWith(q) && hit(p).includes(q));
  return a.concat(b).slice(0, limit);
}
