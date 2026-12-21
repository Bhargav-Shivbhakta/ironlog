// nutrition.js: the part that first-paint code needs, kept in its own file so a first paint does not carry the rest of the module (the original re-exports it).
export const NUM = ['calories', 'protein', 'carbs', 'fat', 'fiber', 'satFat', 'sugar', 'sodium', 'calcium', 'iron', 'potassium', 'vitaminD'];
export const zero = () => { const o = {}; for (const k of NUM) o[k] = 0; return o; };
export const findFood = (S, id) => (S.foods || []).find((f) => f.id === id);

export const MASS = { g: 1, oz: 28.3495 }, LIQUID = { ml: 1, cup: 236.588, tbsp: 14.787, tsp: 4.929 }, COUNTS = ['piece', 'serving', 'scoop'];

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
export function nutrients(S, it) {
  const f = findFood(S, it.foodId); if (!f) return zero();
  const factor = toBasisQty(f, it.qty, it.unit) / f.basis, n = zero();
  for (const k of NUM) n[k] = (f[k] || 0) * factor;
  return n;
}
export const sum = (S, items) => (items || []).reduce((a, x) => { const n = nutrients(S, x); for (const k of NUM) a[k] += n[k]; return a; }, zero());
export const scaled = (n, f) => { const o = {}; for (const k of Object.keys(n || {})) o[k] = n[k] * f; return o; };
export const add = (list) => list.reduce((a, n) => { for (const k of NUM) a[k] += (n && n[k]) || 0; return a; }, zero());

