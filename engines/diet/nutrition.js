// Food maths. Port of assets/diet-core.js (zero, toBasisQty, nutrients, sum, scaled, add) and apps/diet.html (unitsFor).
// Pure: every function takes the foods it needs. Nothing here reads the store or the clock.
export const NUM = ['calories', 'protein', 'carbs', 'fat', 'fiber', 'satFat', 'sugar', 'sodium', 'calcium', 'iron', 'potassium', 'vitaminD'];
export const round = (n, d = 1) => Number(Number(n).toFixed(d));

export const zero = () => { const o = {}; for (const k of NUM) o[k] = 0; return o; };
export const findFood = (S, id) => (S.foods || []).find((f) => f.id === id);

const MASS = { g: 1, oz: 28.3495 }, LIQUID = { ml: 1, cup: 236.588, tbsp: 14.787, tsp: 4.929 }, COUNTS = ['piece', 'serving', 'scoop'];

// How much of food f (in its own basis unit) is qty of `unit`. 0 when the units cannot be bridged (no density / piece weight).
export function toBasisQty(f, qty, unit) {
  qty = Number(qty) || 0;
  if (unit === f.unit) return qty;
  let grams = null, ml = null;
  if (MASS[unit]) grams = qty * MASS[unit];
  if (LIQUID[unit]) ml = qty * LIQUID[unit];
  if (COUNTS.includes(unit) && f.pieceG) grams = qty * f.pieceG;
  if (grams === null && ml !== null && f.density) grams = ml * f.density;
  if (ml === null && grams !== null && f.density) ml = grams / f.density;
  if (MASS[f.unit] && grams !== null) return grams / MASS[f.unit];
  if (LIQUID[f.unit] && ml !== null) return ml / LIQUID[f.unit];
  if (COUNTS.includes(f.unit) && grams !== null && f.pieceG) return grams / f.pieceG;
  return 0;
}
// The units a food can be entered in (apps/diet.html unitsFor).
export function unitsFor(f) {
  const mass = ['g', 'oz'], liquid = ['ml', 'cup', 'tbsp', 'tsp'], count = ['piece', 'serving', 'scoop'];
  const u = mass.includes(f.unit) ? mass.slice() : liquid.includes(f.unit) ? liquid.slice() : [f.unit];
  if (f.density) u.push(...mass, ...liquid);
  if (f.pieceG) u.push(...mass, ...count);
  return [...new Set(u)];
}
export function nutrients(S, it) {
  const f = findFood(S, it.foodId); if (!f) return zero();
  const factor = toBasisQty(f, it.qty, it.unit) / f.basis, n = zero();
  for (const k of NUM) n[k] = (f[k] || 0) * factor;
  return n;
}
export const sum = (S, items) => (items || []).reduce((a, x) => { const n = nutrients(S, x); for (const k of NUM) a[k] += n[k]; return a; }, zero());
export const scaled = (n, f) => { const o = {}; for (const k of Object.keys(n || {})) o[k] = n[k] * f; return o; };
export const add = (list) => list.reduce((a, n) => { for (const k of NUM) a[k] += (n && n[k]) || 0; return a; }, zero());
