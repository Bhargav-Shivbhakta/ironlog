// Allergen tags on catalogue items, so Diet and the lists can check them (CEO 2026-12-17, "Allergies").
// A product carries: allergens [ids it contains], mayContain [ids it may contain], allergenSource: 'label' | 'barcode' | 'manual' (a person typed it)
// | 'typical' (a starter-list guess for the type of food, never a label) | absent (= "allergens unknown").
// The app NEVER says a food is free of an allergen. The best answer is "No match in the tags. Check the label."
export const ALLERGENS = [
  // the US nine
  ['milk', 'Milk', 'us'], ['eggs', 'Eggs', 'us'], ['fish', 'Fish', 'us'], ['shellfish', 'Crustacean shellfish', 'us'], ['tree-nuts', 'Tree nuts', 'us'],
  ['peanuts', 'Peanuts', 'us'], ['wheat', 'Wheat', 'us'], ['soy', 'Soy', 'us'], ['sesame', 'Sesame', 'us'],
  // the EU / UK 14 add these
  ['celery', 'Celery', 'eu'], ['mustard', 'Mustard', 'eu'], ['lupin', 'Lupin', 'eu'], ['molluscs', 'Molluscs', 'eu'], ['sulphites', 'Sulphites', 'eu'], ['gluten', 'Cereals with gluten', 'eu'],
  // animal allergies
  ['red-meat', 'Red meat (alpha-gal)', 'animal'], ['poultry', 'Poultry', 'animal'],
  // specific fish
  ['salmon', 'Salmon', 'fish'], ['tuna', 'Tuna', 'fish'], ['cod', 'Cod', 'fish'], ['haddock', 'Haddock', 'fish'], ['trout', 'Trout', 'fish'], ['anchovy', 'Anchovy', 'fish'],
  // specific tree nuts
  ['almond', 'Almond', 'nut'], ['brazil-nut', 'Brazil nut', 'nut'], ['cashew', 'Cashew', 'nut'], ['hazelnut', 'Hazelnut', 'nut'], ['macadamia', 'Macadamia', 'nut'],
  ['pecan', 'Pecan', 'nut'], ['pine-nut', 'Pine nut', 'nut'], ['pistachio', 'Pistachio', 'nut'], ['walnut', 'Walnut', 'nut'],
].map(([id, label, group]) => Object.freeze({ id, label, group }));
export const ALLERGEN_IDS = ALLERGENS.map((a) => a.id);
export const allergenLabel = (id) => (ALLERGENS.find((a) => a.id === id) || { label: id }).label;
export const REGIONS = Object.freeze({ US: ALLERGENS.filter((a) => a.group === 'us').map((a) => a.id), EU: ALLERGENS.filter((a) => a.group === 'us' || a.group === 'eu').map((a) => a.id) });
// a specific item stands inside a wider one: a person allergic to "fish" reacts to salmon; one allergic to salmon is warned by plain "fish" (unspecified)
const PARENT = { ...Object.fromEntries(ALLERGENS.filter((a) => a.group === 'fish').map((a) => [a.id, 'fish'])), ...Object.fromEntries(ALLERGENS.filter((a) => a.group === 'nut').map((a) => [a.id, 'tree-nuts'])), wheat: 'gluten' };
const family = (id) => { const out = [id]; for (let p = PARENT[id]; p; p = PARENT[p]) out.push(p); return out; };
// does a tag list touch an allergen? (the same one, a wider one that could include it, or a narrower one inside it)
export const touches = (tags, id) => (tags || []).some((t) => t === id || family(t).includes(id) || family(id).includes(t));

export const STRENGTH = ['allergy', 'intolerance', 'dislike'];
// people allergies: [{allergen, strength}] (a bare id means allergy)
export const normalizeAllergies = (list) => (list || []).map((a) => (typeof a === 'string' ? { allergen: a, strength: 'allergy' } : { allergen: a.allergen || a.id, strength: STRENGTH.includes(a.strength) ? a.strength : 'allergy' })).filter((a) => a.allergen);

export const tagsOf = (p) => ({ contains: [...new Set((p && p.allergens) || [])], may: [...new Set((p && p.mayContain) || [])] });
// listed (a label or a person's own entry), typical (a guess for the type), unknown
export function dataState(p) {
  const s = p && p.allergenSource;
  return s === 'label' || s === 'barcode' || s === 'manual' ? 'listed' : s === 'typical' ? 'typical' : 'unknown';
}
export const SOURCE_TEXT = { label: 'the label', barcode: 'the barcode data (Open Food Facts)', manual: 'what you entered', typical: 'a typical-food guess', unknown: 'no source' };
// Check one product for one person.
// level: 'stop' (allergy hit, or an allergy and the data is unknown: never planned) | 'avoid' (intolerance or dislike hit) | 'flag' (intolerance and "may contain")
//        | 'unknown' (not an allergy, data unknown) | 'clear' (no match in the tags; still "check the label")
export function checkProduct(p, allergies) {
  const t = tagsOf(p), state = dataState(p), hits = [];
  for (const a of normalizeAllergies(allergies)) {
    if (touches(t.contains, a.allergen)) hits.push({ allergen: a.allergen, label: allergenLabel(a.allergen), strength: a.strength, kind: 'contains' });
    else if (touches(t.may, a.allergen)) hits.push({ allergen: a.allergen, label: allergenLabel(a.allergen), strength: a.strength, kind: 'may' });
  }
  const source = SOURCE_TEXT[p && p.allergenSource] || SOURCE_TEXT.unknown, note = 'Always check the label.';
  const allergic = normalizeAllergies(allergies).some((a) => a.strength === 'allergy');
  let level;
  const rank = (h) => (h.strength === 'allergy' ? 3 : h.strength === 'intolerance' ? (h.kind === 'contains' ? 2 : 1) : 0.5);
  const worst = hits.slice().sort((a, b) => rank(b) - rank(a))[0];
  if (worst) level = worst.strength === 'allergy' ? 'stop' : worst.strength === 'intolerance' && worst.kind === 'may' ? 'flag' : 'avoid';
  else if (state === 'unknown') level = allergic ? 'stop' : 'unknown';
  else if (state === 'typical') level = allergic ? 'stop' : 'unknown';
  else level = 'clear';
  const text = level === 'stop' ? (hits.length ? 'Contains or may contain ' + hits.map((h) => h.label.toLowerCase()).join(', ') + '.' : 'Allergens unknown. Not planned for you.')
    : level === 'avoid' || level === 'flag' ? (level === 'flag' ? 'May contain ' : 'Contains ') + hits.map((h) => h.label.toLowerCase()).join(', ') + '.'
    : level === 'unknown' ? 'Allergens unknown.' : 'No match in the tags.';
  return { level, hits, state, source, text: text + ' ' + note };
}
// The household: every member's allergies count. people: [{id, name, allergies}]. A product with no catalogue record is "unknown".
export function checkForPeople(p, people) {
  const out = (people || []).map((m) => ({ person: m.id, name: m.name, ...checkProduct(p, m.allergies) }));
  const order = ['stop', 'avoid', 'flag', 'unknown', 'clear'], worst = out.map((o) => o.level).sort((a, b) => order.indexOf(a) - order.indexOf(b))[0] || 'clear';
  return { level: worst, people: out };
}
// A shopping list (lines) checked for the household. Returns one row per line that is not clear.
export function checkList(lines, products, people, nameOf = (x) => x.name) {
  const byId = new Map(products.map((p) => [p.id, p]));
  return lines.map((x) => ({ lineId: x.id, name: nameOf(x), ...checkForPeople(x.productId ? byId.get(x.productId) : null, people) })).filter((r) => r.level !== 'clear');
}
// Open Food Facts product (v2 JSON, "product" object) -> tags. Empty tags count as "unknown" unless OFF says the ingredients are completed.
const OFF_ID = { 'en:milk': 'milk', 'en:eggs': 'eggs', 'en:fish': 'fish', 'en:crustaceans': 'shellfish', 'en:nuts': 'tree-nuts', 'en:peanuts': 'peanuts', 'en:gluten': 'gluten', 'en:soybeans': 'soy',
  'en:sesame-seeds': 'sesame', 'en:celery': 'celery', 'en:mustard': 'mustard', 'en:lupin': 'lupin', 'en:molluscs': 'molluscs', 'en:sulphur-dioxide-and-sulphites': 'sulphites', 'en:wheat': 'wheat' };
export function fromOpenFoodFacts(off) {
  if (!off || typeof off !== 'object') return { allergenSource: null, allergens: [], mayContain: [] };
  const map = (a) => [...new Set((a || []).map((t) => OFF_ID[t]).filter(Boolean))];
  const hasKey = Array.isArray(off.allergens_tags) && Array.isArray(off.traces_tags), complete = (off.states_tags || []).includes('en:ingredients-completed');
  const allergens = map(off.allergens_tags), mayContain = map(off.traces_tags);
  const listed = hasKey && (allergens.length || mayContain.length || complete);
  return { allergenSource: listed ? 'barcode' : null, allergens: listed ? allergens : [], mayContain: listed ? mayContain : [] };
}
