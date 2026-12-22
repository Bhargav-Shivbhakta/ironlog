// Substitutions: swap one product on the list for another, with no allergen found for anyone in the household (from the labels we have) and kind to the budget. Pure.
// Safe = the allergen check is "clear" for every person AND the data is listed (a label, a barcode or what the person entered); a guess or no data is never offered
// to a person with an allergy (checkProduct says "stop"), and "clear" never means "free of": the sheet always says check the label.
import { checkForPeople } from './allergens.js';
import { sectionOf } from './aisle.js';
import { round } from './units.js';

const words = (s) => String(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
// line: {productId, qty, unitPrice}; budgetLeft: weekly budget minus what is planned (can be negative); recent: Set of product ids bought before
export function substitutes({ product, qty = 1, products, people = [], budgetLeft = Infinity, recent = new Set(), onList = new Set(), limit = 4 }) {
  if (!product) return [];
  const mine = new Set(words(product.name)), sec = sectionOf(product.category || 'food'), cur = qty * (product.price || 0);
  return products.filter((p) => p.id !== product.id && (p.category || 'food') === (product.category || 'food') && !onList.has(p.id)).map((p) => {
    const check = people.length ? checkForPeople(p, people) : { level: 'clear', people: [] }, shared = words(p.name).filter((w) => mine.has(w)).length;
    const score = shared * 3 + (p.section && p.section === product.section ? 2 : 0) + (p.store === product.store ? 1 : 0) + (recent.has(p.id) ? 1 : 0), cost = qty * (p.price || 0), delta = round(cost - cur, 2);
    return { product: p, safe: check.level === 'clear', level: check.level, check, shared, score, delta, cheaper: delta < 0, fits: delta <= budgetLeft, sameKind: shared > 0 || (!!p.section && p.section === product.section) };
  }).filter((x) => x.safe && x.sameKind).sort((a, b) => (b.cheaper - a.cheaper) || (b.fits - a.fits) || (b.score - a.score) || a.delta - b.delta).slice(0, limit)
    .map((x) => ({ ...x, reason: x.cheaper ? 'Costs less' : x.fits ? 'Same price range' : 'Over budget' }));
}
