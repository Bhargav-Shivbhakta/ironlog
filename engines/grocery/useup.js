// E.useUp: what to use first, meal ideas from it (allergens checked: hit, not known, or none found; never "safe"), the freezer as a place. E.lunch: the school-lunch week.
import { PLACES, placeOf } from './places.js';
import { checkForPeople } from './allergens.js';
import { matchItem } from './addtext.js';
import { addDays, weekday } from '../time/civil.js';

export const FREEZE_DAYS = 90;
export function ideasFrom(recipes, soon, { products, people = [], limit = 8 }) {
  const want = new Map(soon.map((x) => [x.product.id, x])), byId = new Map(products.map((p) => [p.id, p]));
  return recipes.map((r) => {
    const linked = (r.items || []).map((it) => (it.productId && byId.get(it.productId)) || matchItem({ name: it.name, qty: 1 }, products).product || null);
    const uses = linked.filter((p) => p && want.has(p.id)); if (!uses.length) return null;
    const checks = people.length ? linked.map((p) => checkForPeople(p, people)) : [];
    const hit = checks.flatMap((c) => c.people.filter((x) => x.hits.length && x.level !== 'clear').map((x) => x.hits[0].label + ' · ' + x.name));
    // 'none' only when every ingredient has label data and nothing matched: an ingredient without data is never read as fine
    const allergens = !people.length ? 'unchecked' : hit.length ? 'hit' : checks.every((c) => c.level === 'clear') ? 'none' : 'unknown';
    return { recipeId: r.id, name: r.name, minutes: r.minutes || null, uses: [...new Set(uses.map((p) => p.name))], allergens, warn: hit[0] || null, soonest: Math.min(...uses.map((p) => want.get(p.id).daysLeft)) };
  }).filter(Boolean).sort((a, b) => Number(a.allergens === 'hit') - Number(b.allergens === 'hit') || a.soonest - b.soonest || b.uses.length - a.uses.length).slice(0, limit);
}
export function createUseUp(E) {
  const { journal, today } = E;
  const change = async (pid, patch, msg) => { const p = await E.product(pid); if (!p) return { error: 'No such product' }; const t = journal.tx('pantry'); await t.put('pantry', pid, { productId: pid, ...patch }); return t.done(msg(p.name)); };
  const U = {
    first: async (days = 3) => { const pantry = await E.pantryMap(); return (await E.useFirst(days)).map((x) => ({ ...x, place: placeOf(x.product, pantry[x.product.id]) })).filter((x) => x.place !== 'Freezer' || x.daysLeft <= days); },
    ideas: async (recipes, { days = 3, people = [] } = {}) => ideasFrom(recipes, await U.first(days), { products: await E.products(), people }),
    freeze: (pid) => change(pid, { location: 'Freezer', frozenOn: today(), expiry: addDays(today(), FREEZE_DAYS), expiryEstimated: true }, (n) => n + ' is in the freezer'),
    place: (pid, place) => (PLACES.includes(place) ? change(pid, { location: place }, (n) => n + ' is kept in the ' + place.toLowerCase()) : Promise.resolve({ error: 'Not a place' })),
  };
  return U;
}
export function createLunch(E) {
  const { journal, today } = E;
  const read = async () => { const l = (await E.settings()).lunch || {}; return { kids: l.kids || [], days: l.days || {} }; };
  const write = async (next, msg) => { const t = journal.tx('lunch'); await t.put('settings', 'grocery', { lunch: next }); return t.done(msg); };
  return {
    get: read,
    set: async (day, ids) => { const l = await read(); if (!(day >= 1 && day <= 5)) return { error: 'Monday to Friday' }; return write({ ...l, days: { ...l.days, [day]: [...new Set(ids)] } }, 'Lunchbox saved'); },
    setKids: async (names) => { const l = await read(); return write({ ...l, kids: names.map((n) => String(n).trim().slice(0, 30)).filter(Boolean).slice(0, 8) }, 'Lunchbox saved'); },
    // one meal per school day in the next 7 days: one serving of each thing per child
    meals: async (from = today()) => {
      const l = await read(), products = await E.products(), n = l.kids.length || 1, out = [];
      for (let i = 0; i < 7; i++) { const date = addDays(from, i), d = weekday(date); const ids = d >= 1 && d <= 5 ? l.days[d] || [] : []; if (!ids.length) continue;
        out.push({ date, slot: 'Lunchbox', recipeId: 'lunch-' + d, name: 'Lunchbox', source: 'lunchbox', items: ids.map((id) => products.find((p) => p.id === id)).filter(Boolean).map((p) => ({ productId: p.id, name: p.name, qty: n * (p.servingSize || 1), unit: p.servingUnit || p.purchaseUnit })).map((x) => ({ ...x, qty: x.unit === (products.find((p) => p.id === x.productId) || {}).servingUnit ? n : x.qty })) }); }
      return out;
    },
  };
}
