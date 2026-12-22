// The two free public food databases, asked straight from the device: Open Food Facts (no key, ODbL) and USDA FoodData Central (CC0; the public
// DEMO_KEY allows 30 requests an hour and 50 a day per address, so the person may paste their own free key, kept on this device only).
// Off until the person turns "Free food databases" on. Only the words or the barcode typed are sent. Searched on a tap, never while typing
// (Open Food Facts asks for that and allows 10 searches a minute). Nothing here promises a food is free of anything: no listed data means unknown.
import { MICRO_KEYS, cleanMicros } from '../../engines/diet/micros.js';

const OFF = 'https://world.openfoodfacts.org', FDC = 'https://api.nal.usda.gov/fdc/v1';
const FIELDS = 'code,product_name,brands,serving_quantity,nutriments,allergens_tags,traces_tags,states_tags';
const num = (x) => (x === '' || x == null || !Number.isFinite(+x) || +x < 0 ? 0 : +x);
const r1 = (x) => Math.round(x * 10) / 10;
const TAG = { milk: 'milk', eggs: 'eggs', fish: 'fish', crustaceans: 'crustaceans', molluscs: 'molluscs', nuts: 'treenuts', peanuts: 'peanuts', gluten: 'wheat', wheat: 'wheat', soybeans: 'soy', 'sesame-seeds': 'sesame', celery: 'celery', mustard: 'mustard', lupin: 'lupin', 'sulphur-dioxide-and-sulphites': 'sulphites' };
const tags = (l) => [...new Set((Array.isArray(l) ? l : []).map((t) => TAG[String(t).replace(/^[a-z]{2,3}:/, '')]).filter(Boolean))];
// OFF stores vitamins and minerals in grams per 100 g
const OFF_MICRO = { transFat: ['trans-fat', 1], cholesterol: ['cholesterol', 1e3], magnesium: ['magnesium', 1e3], phosphorus: ['phosphorus', 1e3], zinc: ['zinc', 1e3], copper: ['copper', 1e3], manganese: ['manganese', 1e3], selenium: ['selenium', 1e6], iodine: ['iodine', 1e6], vitaminA: ['vitamin-a', 1e6], vitaminC: ['vitamin-c', 1e3], vitaminE: ['vitamin-e', 1e3], vitaminK: ['vitamin-k', 1e6], thiamin: ['vitamin-b1', 1e3], riboflavin: ['vitamin-b2', 1e3], niacin: ['vitamin-pp', 1e3], pantothenic: ['pantothenic-acid', 1e3], vitaminB6: ['vitamin-b6', 1e3], biotin: ['biotin', 1e6], folate: ['vitamin-b9', 1e6], vitaminB12: ['vitamin-b12', 1e6], choline: ['choline', 1e3] };
export function fromOff(p) {
  if (!p || !p.product_name) return null; const n = p.nutriments || {};
  const kcal = n['energy-kcal_100g'] != null ? num(n['energy-kcal_100g']) : n.energy_100g != null ? Math.round(num(n.energy_100g) / 4.184) : null; if (kcal == null) return null;
  const brand = String(p.brands || '').split(',')[0].trim(), micros = {};
  for (const k of MICRO_KEYS) if (OFF_MICRO[k]) micros[k] = num(n[OFF_MICRO[k][0] + '_100g']) * OFF_MICRO[k][1];
  const f = { name: [String(p.product_name), brand].filter(Boolean).join(', ').slice(0, 80), unit: 'g', basis: 100, calories: kcal, protein: num(n.proteins_100g), carbs: num(n.carbohydrates_100g), fat: num(n.fat_100g), fiber: num(n.fiber_100g), sugar: num(n.sugars_100g), satFat: num(n['saturated-fat_100g']),
    sodium: Math.round(num(n.sodium_100g) * 1000), calcium: r1(num(n.calcium_100g) * 1000), iron: r1(num(n.iron_100g) * 1000), potassium: r1(num(n.potassium_100g) * 1000), vitaminD: r1(num(n['vitamin-d_100g']) * 1e6), micros: cleanMicros(micros),
    defaultQty: num(p.serving_quantity) || 100, source: 'label', via: 'Open Food Facts', barcode: p.code ? String(p.code) : undefined };
  // an empty list on an unfinished entry is "not listed", never "none"
  const a = tags(p.allergens_tags), m = tags(p.traces_tags), done = Array.isArray(p.states_tags) && p.states_tags.includes('en:ingredients-completed');
  if (Array.isArray(p.allergens_tags) && (a.length || done)) f.allergens = a; if (m.length) f.mayContain = m;
  return f;
}
// FoodData Central nutrient numbers (values are per 100 g)
const FDC_NUM = { calories: ['208', '958', '957'], protein: ['203'], carbs: ['205'], fat: ['204'], fiber: ['291'], sugar: ['269', '269.3'], satFat: ['606'], sodium: ['307'], calcium: ['301'], iron: ['303'], potassium: ['306'], vitaminD: ['328'] };
const FDC_MICRO = { transFat: '605', cholesterol: '601', magnesium: '304', phosphorus: '305', zinc: '309', copper: '312', manganese: '315', selenium: '317', iodine: '314', vitaminA: '320', vitaminC: '401', vitaminE: '323', vitaminK: '430', thiamin: '404', riboflavin: '405', niacin: '406', pantothenic: '410', vitaminB6: '415', biotin: '416', folate: '417', vitaminB12: '418', choline: '421' };
export function fromFdc(x) {
  if (!x || !x.description) return null; const by = new Map((x.foodNutrients || []).map((n) => [String(n.nutrientNumber), num(n.value)]));
  const pick = (list) => { for (const n of list) if (by.has(n)) return by.get(n); return null; };
  if (pick(FDC_NUM.calories) == null) return null; const micros = {}; for (const k of MICRO_KEYS) if (FDC_MICRO[k]) micros[k] = by.get(FDC_MICRO[k]) || 0;
  const brand = x.brandName || x.brandOwner || '', name = String(x.description).toLowerCase().replace(/^./, (c) => c.toUpperCase());
  const f = { name: [name, brand].filter(Boolean).join(', ').slice(0, 80), unit: 'g', basis: 100, micros: cleanMicros(micros), defaultQty: x.servingSizeUnit === 'g' && num(x.servingSize) ? num(x.servingSize) : 100, source: 'label', via: 'USDA FoodData Central', barcode: x.gtinUpc ? String(x.gtinUpc) : undefined };
  for (const k of Object.keys(FDC_NUM)) f[k] = pick(FDC_NUM[k]) || 0;
  return f;      // FoodData Central lists no allergens: the food stays "unknown"
}
const fail = (code) => Object.assign(new Error(code), { code });
export function createFoodDb({ fetchFn = (...a) => fetch(...a), key = async () => '', timeoutMs = 12000, now = Date.now } = {}) {
  const cache = new Map(); let hits = [];
  async function get(url) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), timeoutMs);
    try { const r = await fetchFn(url, { signal: c.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (r.status === 429) throw fail('rate_limited'); if (r.status === 403) throw fail('key_invalid'); if (r.status === 404) return null; if (!r.ok) throw fail('upstream'); return await r.json(); }
    catch (e) { if (e && e.code && typeof e.code === 'string') throw e; throw fail(c.signal.aborted ? 'timeout' : 'offline'); } finally { clearTimeout(t); }
  }
  const limit = () => { const t = now(); hits = hits.filter((h) => t - h < 60000); if (hits.length >= 8) throw fail('rate_limited'); hits.push(t); };
  const fdcKey = async () => encodeURIComponent((await key()) || 'DEMO_KEY');
  // {items, partial}: one database being down never hides the other
  async function search(q) {
    const term = String(q || '').trim().slice(0, 60); if (term.length < 2) return { items: [], partial: false }; const k = term.toLowerCase(); if (cache.has(k)) return cache.get(k); limit();
    const [a, b] = await Promise.allSettled([
      get(`${OFF}/cgi/search.pl?search_terms=${encodeURIComponent(term)}&search_simple=1&action=process&json=1&page_size=8&app_name=HomeHub&fields=${FIELDS}`).then((d) => ((d && d.products) || []).map(fromOff).filter(Boolean)),
      fdcKey().then((key2) => get(`${FDC}/foods/search?api_key=${key2}&query=${encodeURIComponent(term)}&pageSize=8&dataType=Foundation,SR%20Legacy,Branded`)).then((d) => ((d && d.foods) || []).map(fromFdc).filter(Boolean))]);
    if (a.status === 'rejected' && b.status === 'rejected') throw a.reason;
    const usda = b.status === 'fulfilled' ? b.value : [], off = a.status === 'fulfilled' ? a.value : [], items = [];
    for (let i = 0; i < 8; i++) { if (usda[i]) items.push(usda[i]); if (off[i]) items.push(off[i]); }
    const out = { items: items.slice(0, 14), partial: a.status === 'rejected' || b.status === 'rejected' };
    if (!out.partial) cache.set(k, out); return out;
  }
  async function barcode(code) { limit(); const d = await get(`${OFF}/api/v2/product/${code}?app_name=HomeHub&fields=${FIELDS}`); const f = d && d.status !== 0 && d.product ? fromOff({ ...d.product, code }) : null; if (!f) throw fail('not_found'); return f; }
  return { search, barcode };
}
