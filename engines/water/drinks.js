// Drink types. A drink is logged by its volume; `sip.ml` stays the water that counts (volume x the type's "counts as" %), so totals, the plan and the streak are unchanged.
// Caffeine (mg) and energy (kcal) are typical values per 100 ml, shown as "about": brands differ. The person can add own drinks with their own numbers.
const D = (id, name, pct, caf, kcal, ml) => Object.freeze({ id, name, pct, caf, kcal, ml });
export const BUILTIN = Object.freeze([
  D('water', 'Water', 100, 0, 0, 250), D('sparkling', 'Sparkling water', 100, 0, 0, 250), D('coffee', 'Coffee', 80, 40, 1, 200), D('tea', 'Black tea', 90, 20, 1, 250),
  D('green', 'Green tea', 90, 12, 1, 250), D('herbal', 'Herbal tea', 100, 0, 1, 250), D('espresso', 'Espresso', 60, 210, 9, 30), D('latte', 'Latte or cappuccino', 90, 25, 45, 250),
  D('iced', 'Iced coffee', 80, 30, 25, 300), D('matcha', 'Matcha', 90, 60, 3, 200), D('milk', 'Milk', 100, 0, 60, 250), D('oat', 'Plant milk', 100, 0, 45, 250),
  D('choc', 'Hot chocolate', 90, 2, 75, 250), D('juice', 'Juice', 90, 0, 45, 200), D('smoothie', 'Smoothie', 80, 0, 60, 300), D('soda', 'Soft drink', 90, 0, 42, 330),
  D('cola', 'Cola', 90, 10, 42, 330), D('diet', 'Diet cola', 90, 12, 0, 330), D('sports', 'Sports drink', 100, 0, 25, 500), D('energy', 'Energy drink', 80, 32, 45, 250),
  D('coconut', 'Coconut water', 100, 0, 19, 330), D('kombucha', 'Kombucha', 90, 6, 17, 330), D('broth', 'Soup or broth', 80, 0, 15, 250), D('beer', 'Beer', 50, 0, 43, 330), D('wine', 'Wine', 20, 0, 83, 150),
]);
export const OWN_MAX = 30;
const num = (v, lo, hi, dflt = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : dflt; };
export const cleanDrink = (d) => { const name = String((d && d.name) || '').trim().slice(0, 30); if (!name) return null; return { id: String(d.id || ''), name, pct: num(d.pct, 0, 100, 100), caf: num(d.caf, 0, 500), kcal: num(d.kcal, 0, 500), ml: num(d.ml, 10, 2000, 250) }; };
export const drinksOf = (w) => [...BUILTIN, ...((w && w.drinks) || [])];
export const drinkById = (w, id) => drinksOf(w).find((d) => d.id === id) || BUILTIN[0];
// what is stored on the sip for `vol` ml of a drink (nothing extra for plain water)
export function sipFields(drink, vol) {
  if (!drink || drink.id === 'water') return {};
  const o = { drink: drink.id, name: drink.name, vol: Math.round(vol) }, caf = Math.round(drink.caf * vol / 100), kcal = Math.round(drink.kcal * vol / 100);
  if (caf) o.caf = caf; if (kcal) o.kcal = kcal; return o;
}
export const countedMl = (drink, vol) => Math.round(vol * (drink ? drink.pct : 100) / 100);
export { extrasOf } from './totals.js';
// the one-tap drinks: the ones logged most in the last 30 days, then coffee and tea
export function quickDrinks(w, days, n = 3) {
  const count = new Map(); for (const d of days) for (const s of (w.sips && w.sips[d]) || []) if (s.drink) count.set(s.drink, (count.get(s.drink) || 0) + 1);
  const ids = [...[...count].sort((a, b) => b[1] - a[1]).map((x) => x[0]), 'coffee', 'tea'], all = drinksOf(w);
  return [...new Set(ids)].map((id) => all.find((d) => d.id === id)).filter(Boolean).slice(0, n);
}
