// Food maths. Port of assets/diet-core.js (zero, toBasisQty, nutrients, sum, scaled, add) and apps/diet.html (unitsFor).
// Pure: every function takes the foods it needs. Nothing here reads the store or the clock.
import { NUM, zero, findFood, MASS, LIQUID, COUNTS, toBasisQty, nutrients, sum, scaled, add } from './nutrition-core.js';
export { NUM, zero, findFood, toBasisQty, nutrients, sum, scaled, add } from './nutrition-core.js';
export const round = (n, d = 1) => Number(Number(n).toFixed(d));

// How much of food f (in its own basis unit) is qty of `unit`. 0 when the units cannot be bridged (no density / piece weight).
// The units a food can be entered in (apps/diet.html unitsFor).
export function unitsFor(f) {
  const mass = ['g', 'oz'], liquid = ['ml', 'cup', 'tbsp', 'tsp'], count = ['piece', 'serving', 'scoop'];
  const u = mass.includes(f.unit) ? mass.slice() : liquid.includes(f.unit) ? liquid.slice() : [f.unit];
  if (f.density) u.push(...mass, ...liquid);
  if (f.pieceG) u.push(...mass, ...count);
  return [...new Set(u)];
}