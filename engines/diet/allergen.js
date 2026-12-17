// The allergen check before logging, and the allergy list. Pure. Wording is DRAFT (legal review pending, C 2.5, mockup design/diet-setup.html "allergen check a to e").
// Rules: an Allergy is red for "contains", "may contain" AND "unknown" (restaurant dish, photo, no label). An Intolerance is amber (contains, may contain).
// A Dislike never raises a card; it only steers the plan. The safe choice is the primary button; "Log anyway" is always possible and always second.
// We never say a food is free of an allergen: the only "none" answer is "nothing found on what we know", with the source shown.
export const ALLERGENS = Object.freeze([
  { key: 'milk', label: 'Milk', group: 'declared' }, { key: 'eggs', label: 'Eggs', group: 'declared' }, { key: 'fish', label: 'Fish', group: 'declared' },
  { key: 'crustaceans', label: 'Crustacean shellfish', group: 'declared' }, { key: 'molluscs', label: 'Molluscs', group: 'declared' },
  { key: 'treenuts', label: 'Tree nuts', group: 'declared', parts: ['Almond', 'Cashew', 'Walnut', 'Pistachio', 'Hazelnut', 'Pecan', 'Macadamia', 'Brazil nut', 'Pine nut'] },
  { key: 'peanuts', label: 'Peanuts', group: 'declared' }, { key: 'wheat', label: 'Wheat and gluten cereals', group: 'declared' }, { key: 'soy', label: 'Soy', group: 'declared' },
  { key: 'sesame', label: 'Sesame', group: 'declared' }, { key: 'celery', label: 'Celery', group: 'declared' }, { key: 'mustard', label: 'Mustard', group: 'declared' },
  { key: 'lupin', label: 'Lupin', group: 'declared' }, { key: 'sulphites', label: 'Sulphites', group: 'declared' },
  { key: 'redmeat', label: 'Red meat (beef, pork, lamb, goat)', group: 'animal' }, { key: 'poultry', label: 'Chicken and poultry', group: 'animal' },
]);
export const STRENGTHS = Object.freeze(['allergy', 'intolerance', 'dislike']);
export const SOURCES = Object.freeze({ label: 'From the package label', recipe: 'From the recipe ingredients. Check the label.', restaurant: 'Restaurant dish, no label', photo: 'Estimated from your photo', estimate: 'AI estimate. Check it if you can.', manual: 'Typed by you. Check the label.' });
// dishes that often carry an allergen when there is no label (generic cooking knowledge, never a promise)
export const DISH_HINTS = Object.freeze([['pad thai', 'peanuts'], ['satay', 'peanuts'], ['pesto', 'treenuts'], ['tempura', 'wheat'], ['paella', 'crustaceans'], ['ramen', 'wheat'], ['hummus', 'sesame'], ['tahini', 'sesame']]);
const label = (k) => { const a = ALLERGENS.find((x) => x.key === k); return a ? a.label : k; };
const lower = (k) => label(k).toLowerCase();

// profile = {answered: bool, items: [{key, strength}]}. The question is required: until it is answered nothing is planned or logged as "safe".
export const emptyAllergies = () => ({ answered: false, none: false, items: [], share: true });   // share: household members may see this list (decision 2026-12-17), default yes
export const sharesAllergies = (a) => !a || a.share !== false;
export function setAllergy(a, key, strength) {
  const items = a.items.filter((x) => x.key !== key); if (strength) items.push({ key, strength });
  return { ...a, answered: items.length > 0 || a.none, none: items.length ? false : a.none, items };
}
export const setNone = (a, on) => ({ ...a, answered: !!on || a.items.length > 0, none: !!on, items: on ? [] : a.items });
export const hasAnswered = (a) => !!(a && (a.none || (a.items && a.items.length)));
export const strengthOf = (a, key) => { const x = ((a && a.items) || []).find((i) => i.key === key); return x ? x.strength : null; };
export const countDeclared = (a) => ((a && a.items) || []).length;

// item: {name, allergens?: [key], mayContain?: [key], source?: 'label'|'recipe'|'restaurant'|'photo'|'estimate'|'manual'}
// An item whose `allergens` is missing, or whose source is restaurant / photo / estimate, has UNKNOWN allergens.
export const isUnknown = (it) => !Array.isArray(it.allergens) || ['restaurant', 'photo', 'estimate'].includes(it.source);
export function checkItem(a, it) {
  const mine = ((a && a.items) || []).filter((x) => x.strength !== 'dislike'), out = [];
  if (!mine.length) return { name: it.name, findings: [], unknown: isUnknown(it), source: it.source || 'manual' };
  const has = new Set(it.allergens || []), may = new Set(it.mayContain || []);
  for (const x of mine) {
    if (has.has(x.key)) out.push({ type: 'contains', key: x.key, strength: x.strength });
    else if (may.has(x.key)) out.push({ type: 'may', key: x.key, strength: x.strength });
  }
  return { name: it.name, findings: out, unknown: isUnknown(it), source: it.source || 'manual', unknownFor: mine };
}
const NOUN = { eggs: 'egg', crustaceans: 'shellfish', molluscs: 'mollusc', treenuts: 'tree nut', peanuts: 'peanut', sulphites: 'sulphite', redmeat: 'red meat' };
const sentence = (f) => {
  const noun = NOUN[f.key] || lower(f.key), word = f.strength === 'allergy' ? 'allergy' : 'intolerance', art = /^[aeiou]/.test(noun) ? 'an' : 'a';
  return { bold: (f.type === 'contains' ? 'Contains ' : 'May contain ') + lower(f.key) + '.', rest: `You marked ${art} ${noun} ${word}.` };
};
// items: what is about to be logged (one or several foods). Returns the card the sheet draws, or {level:'none'}.
export function allergenCheck(a, items) {
  const checks = items.map((it) => checkItem(a, it)), lines = [];
  let level = 'none', hint = null;
  const raise = (l) => { if (l === 'red' || (l === 'amber' && level === 'none')) level = l; };
  for (const c of checks) {
    for (const f of c.findings) { const s = sentence(f); lines.push({ ...s, level: f.strength === 'allergy' ? 'red' : 'amber', item: c.name, key: f.key, type: f.type }); raise(f.strength === 'allergy' ? 'red' : 'amber'); }
    const mineStrong = (c.unknownFor || []).some((x) => x.strength === 'allergy'), mineSoft = (c.unknownFor || []).length > 0;
    if (c.unknown && mineSoft && !c.findings.length) {
      const photo = c.source === 'photo', rest = c.source === 'restaurant' || c.source === 'estimate';
      lines.push({ bold: photo ? "We can't see allergens in a photo." : 'Allergens unknown.', rest: photo ? 'Check before you eat.' : 'Ask the staff before you eat.', level: mineStrong ? 'red' : 'amber', item: c.name, type: 'unknown' });
      raise(mineStrong ? 'red' : 'amber');
      if (rest) { const d = DISH_HINTS.find(([w]) => c.name.toLowerCase().includes(w)); if (d && (c.unknownFor || []).some((x) => x.key === d[1])) hint = `${c.name} often has ${lower(d[1])}.`; }
    }
  }
  const first = checks[0] || { source: 'manual' }, photo = checks.some((c) => c.source === 'photo' && c.unknown && lines.length);
  return { level, lines, hint, source: SOURCES[first.source] || SOURCES.manual, sourceKey: first.source, product: (items[0] && items[0].name) || '',
    primary: photo ? 'Add ingredients' : 'Find something else', secondary: 'Log anyway', blocksPlan: level === 'red' };
}
// The meal plan never uses a food or recipe that contains or may contain an allergy or intolerance. Dislikes are avoided when possible.
export function conflictsOf(a, ingredientsOrRecipe) {
  const items = ingredientsOrRecipe.items || [ingredientsOrRecipe], hits = [];
  for (const it of items) for (const f of checkItem(a, it).findings) if (!hits.some((h) => h.key === f.key)) hits.push({ key: f.key, strength: f.strength, type: f.type });
  return hits;
}
export const isSafe = (a, x) => conflictsOf(a, x).length === 0;
export const swapNote = (hits) => 'Swapped: contains ' + hits.map((h) => lower(h.key)).join(' and ');
