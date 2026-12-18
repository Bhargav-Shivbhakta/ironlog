// What eating a meal uses up, per food, and giving it back (Diet's own pantry list). Pure; nothing here reads the store.
import { findFood, toBasisQty } from './nutrition.js';
import { servingsFor } from './recipes-core.js';

// What eating items uses up, per food, in the food's own unit.
export function consumptionFor(S, items, factor) {
  factor = factor == null ? 1 : factor;
  const map = {};
  for (const it of items || []) { const f = findFood(S, it.foodId); if (!f) continue; map[f.id] = (map[f.id] || 0) + toBasisQty(f, it.qty, it.unit) * factor; }
  return Object.keys(map).map((k) => ({ foodId: k, qty: map[k] }));
}
export function mergeConsumption(groups) {
  const m = {};
  groups.reduce((a, b) => a.concat(b), []).forEach((x) => { m[x.foodId] = (m[x.foodId] || 0) + x.qty; });
  return Object.keys(m).map((k) => ({ foodId: k, qty: m[k] }));
}
export const consumptionOfRecipes = (S, rs, pid) => mergeConsumption(rs.map((r) => consumptionFor(S, r.items, 1 / servingsFor(S, r, pid))));
// Eating (dir -1) or un-eating (+1) takes from / gives back to Diet's own pantry list; foods linked to Grocery are Grocery's to track.
export function applyConsumption(S, list, dir) {
  for (const c of list || []) {
    const f = findFood(S, c.foodId); if (f && f.groceryProductId) continue;
    const p = (S.pantry || []).find((x) => x.foodId === c.foodId);
    if (p) p.qty = Math.max(0, p.qty + dir * c.qty);
  }
}
