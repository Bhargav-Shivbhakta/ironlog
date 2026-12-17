// The Grocery hand-off: what eating takes from Grocery's stock. Port of assets/diet-core.js (toPurchase, pStatus, pFull, trackUsage,
// trackGrocery, pantryCheck) and apps/diet.html (pantryStatus, pantryFull, dietQtyToPurchaseUnit, trackPantryConsumption).
// `applyJobs` is pure: it takes Grocery's state and returns the new one plus the products that just ran low. The engine
// (engine.js) passes the result to an injected `inventory` interface; this file never touches a store.
import { addDays } from '../time/civil.js';
import { findFood } from './nutrition.js';
import { recipesForMeal } from './recipes.js';

export const UNIT_BASE = { g: 1, kg: 1000, oz: 28.3495, lb: 453.592, ml: 1, l: 1000, gallon: 3785.41, piece: 1 };
export const KIND = { g: 'g', kg: 'g', oz: 'g', lb: 'g', ml: 'ml', l: 'ml', gallon: 'ml', piece: 'piece' };

export function stockStatus(onHand, full) {
  const r = full > 0 ? Math.max(0, onHand || 0) / full : 0;
  if (r <= 0) return 'finished'; if (r <= 0.15) return 'low'; if (r <= 0.4) return '25'; if (r <= 0.65) return 'half'; if (r <= 0.9) return '75'; return 'full';
}
export function fullQty(onHand, pkg) { pkg = pkg || 1; return Math.max(pkg, Math.ceil(Math.max(0, onHand || 0) / pkg) * pkg); }
// Diet quantity -> Grocery's purchase unit. The product's own serving unit is tried first; a direct unit table only when both are the same kind.
export function toPurchase(unit, qty, p) {
  if (!p) return null;
  const kind = KIND[p.purchaseUnit]; let base = null;
  if (p.servingUnit === unit) base = qty * (p.servingSize || 1); else if (UNIT_BASE[unit] != null && KIND[unit] === kind) base = qty * UNIT_BASE[unit];
  if (base == null) return null;
  const per = UNIT_BASE[p.purchaseUnit]; if (per == null) return null;
  return base / per;
}
// How often each Grocery-linked food was used (feeds "usually eaten" ordering). Changes S.
export function trackUsage(S, jobs) {
  S.pantryUsage = S.pantryUsage || {};
  for (const r of jobs || []) for (const it of r.items || []) { const f = findFood(S, it.foodId); if (f && f.groceryProductId && it.qty > 0) S.pantryUsage[f.groceryProductId] = (S.pantryUsage[f.groceryProductId] || 0) + 1; }
}
// Foods in the jobs that are not linked to a Grocery product (the page offers to link them).
export function unlinkedFoods(S, jobs) {
  const out = [];
  for (const r of jobs || []) for (const it of r.items || []) { const f = findFood(S, it.foodId); if (f && !f.groceryProductId && !out.some((x) => x.id === f.id)) out.push(f); }
  return out;
}
// grocery: Grocery state {products, inventory, stockLog}. Returns {g: new state, low: [{id, name}], skipped}. `date` stamps the stock log.
export function applyJobs(S, jobs, grocery, date, { skipOnList = false } = {}) {
  const touched = {};
  for (const r of jobs || []) for (const it of r.items || []) { const f = findFood(S, it.foodId); if (!f || !f.groceryProductId) continue; (touched[f.groceryProductId] = touched[f.groceryProductId] || []).push({ unit: it.unit, qty: it.qty }); }
  const ids = Object.keys(touched); if (!ids.length) return { g: grocery, low: [] };
  if (!grocery) return { g: grocery, low: [], skipped: true };
  const g = JSON.parse(JSON.stringify(grocery)); g.inventory = g.inventory || {}; const low = [];
  ids.forEach((pid) => {
    const p = (g.products || []).find((x) => x.id === pid); if (!p || !g.inventory[pid]) return;
    const inv = g.inventory[pid]; let used = 0, unk = false;
    touched[pid].forEach((it) => { const c = toPurchase(it.unit, it.qty, p); if (c == null) { unk = true; return; } used += c; });
    if (unk && !used) used = (p.purchaseQty || 1) * 0.15;   // could not convert at all: one conservative notch so nothing stalls
    inv.onHand = Math.max(0, (inv.onHand || 0) - used); inv.status = stockStatus(inv.onHand, fullQty(inv.onHand, p.purchaseQty || 1));
    if (used > 0) { g.stockLog = g.stockLog || []; g.stockLog.push({ pid, date, delta: Math.round(used * 1000) / 1000 }); const cut = addDays(date, -60); g.stockLog = g.stockLog.filter((e) => e.date >= cut); }
    if (inv.status === 'low' || inv.status === 'finished') {
      // the page (not the Hub) does not nag about a product that is already on this week's shopping list
      const wk = g.weeks && g.weeks[g.activeWeek], onList = skipOnList && wk && wk.items.some((i) => i.productId === pid && (i.purchasedQty || 0) < (i.plannedQty || 0));
      if (!onList) low.push({ id: pid, name: p.name });
    }
  });
  return { g, low };
}
// Is something the next planned meal needs running out? rows: dayRows().rows.
export function pantryCheck(S, rows, groc) {
  const out = {}; if (!groc || !groc.inventory) return out;
  for (const r of rows) {
    if (r.status !== 'planned' || !r.meal) continue;
    const bad = [];
    for (const rc of recipesForMeal(S, r.meal)) for (const it of rc.items || []) {
      const f = findFood(S, it.foodId); if (!f || !f.groceryProductId) continue;
      const inv = groc.inventory[f.groceryProductId]; if (!inv) continue;
      const st = inv.status;
      if (st === 'finished' || st === 'low') { const p = (groc.products || []).find((x) => x.id === f.groceryProductId), nm = (p && p.name) || f.name; if (!bad.some((b) => b.name === nm)) bad.push({ name: nm, status: st }); }
    }
    if (bad.length) out[r.key] = bad;
  }
  return out;
}
// Grocery's stock as amounts in each food's own unit ({foodId: qty}), for the meal plan. Foods not linked to a Grocery product are left out (unknown, not zero).
export function pantryStock(S, groc) {
  const out = {}; if (!groc || !groc.inventory) return out;
  for (const f of S.foods || []) {
    const p = f.groceryProductId && (groc.products || []).find((x) => x.id === f.groceryProductId), inv = p && groc.inventory[p.id]; if (!inv) continue;
    const per = UNIT_BASE[p.purchaseUnit], on = Math.max(0, inv.onHand || 0);
    if (f.unit === p.servingUnit && p.servingSize) out[f.id] = on * (per || 1) / p.servingSize;
    else if (per != null && KIND[f.unit] && KIND[f.unit] === KIND[p.purchaseUnit]) out[f.id] = on * per / UNIT_BASE[f.unit];
    else if (f.unit === p.purchaseUnit) out[f.id] = on;
  }
  return out;
}
