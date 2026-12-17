// The pantry: ONE record per product (DUP-7). Ported from apps/grocery.html (pantryAssumeFull, pantryChange, predictUsage, predictedNeeds, addLowStockToWeek)
// and assets/waterpantry.js. onHand is the only stored number; the status is always worked out from it (statusOf).
// A move is {productId, delta (+ bought, - used), reason: meal|water|skin|manual|trip|waste, sourceKind, sourceId, date}.
import { addDays } from '../time/civil.js';
import { num, round, pantryStatus, pantryFull, statusOf } from './units.js';
import { remaining } from './lines.js';
export { statusOf };

export const KEEP_DAYS = 60;           // moves are kept 60 days (DATA-MODEL pantryMoves)
export const WINDOW_DAYS = 5;          // the use rate looks at the last 5 days

// "Not counted · I have it": one full package
export const assumeFull = (p) => ({ status: 'full', onHand: p.purchaseQty || 1, location: p.store, expiry: '', lastPurchased: null });
// The person types a new amount, location or use-by date. Returns {inv, used}: used > 0 when the amount went down (a use is logged).
export function edit(inv, p, key, value) {
  const next = { ...(inv || {}) }, before = key === 'onHand' ? next.onHand || 0 : null;
  next[key] = key === 'onHand' ? num(value) : value;
  let used = 0;
  if (key === 'onHand') { const n = num(value); next.status = pantryStatus(n, pantryFull(n, p ? p.purchaseQty || 1 : 1)); if (before != null && n < before) used = before - n; }
  return { inv: next, used: used > 0 ? round(used, 3) : 0 };
}
// A use that must not take stock below zero: the delta that really happens
export const clampMove = (inv, delta) => Math.max(-((inv && inv.onHand) || 0), delta);

// How fast a product is used: the drops of the last 5 days. moves: pantryMoves (negative delta = used).
export function predictUsage(moves, productId, onHand, today) {
  const cutoff = addDays(today, -WINDOW_DAYS);
  const used = moves.filter((e) => e.productId === productId && e.delta < 0 && e.date >= cutoff).reduce((s, e) => s - e.delta, 0);
  if (used <= 0) return null;
  const dailyRate = used / WINDOW_DAYS, daysLeft = (onHand || 0) / dailyRate;
  return { dailyRate, daysLeft, runoutDate: addDays(today, Math.floor(daysLeft)) };
}
// Products heading for empty before the next trip that are not already on this week's list with something left to buy
export function predictedNeeds({ products, pantry, moves, weekLines, boundary, today }) {
  return products.map((p) => {
    const pred = predictUsage(moves, p.id, ((pantry[p.id] || {}).onHand) || 0, today);
    if (!pred || pred.runoutDate > boundary) return null;
    if (weekLines.some((x) => x.productId === p.id && remaining(x) > 0)) return null;
    return { product: p, pred };
  }).filter(Boolean).sort((a, b) => a.pred.daysLeft - b.pred.daysLeft);
}
// Low or finished products (only the ones the person counts) that are not on the list. filter: category filter from the screen.
export function lowStock({ products, pantry, weekLines, filter = () => true }) {
  return products.filter(filter).filter((p) => {
    const inv = pantry[p.id], st = inv ? pantryStatus(inv.onHand || 0, pantryFull(inv.onHand || 0, p.purchaseQty || 1)) : 'finished';
    return inv && (st === 'low' || st === 'finished') && !weekLines.some((x) => x.productId === p.id && remaining(x) > 0);
  });
}
// A line the engine adds for a product (predicted, low stock, plan, skin): one package
export const autoLine = (p, week, source, id) => ({ id, week, productId: p.id, plannedQty: 1, purchasedQty: 0, unitPrice: p.price, actualPrice: null, carriedQty: 0, dismissedQty: 0, source });
// Water drunk takes from a bottled-water product (assets/waterpantry.js): ml -> the product's purchase unit
export function waterUse(p, ml) { const per = p.purchaseUnit === 'ml' ? 1 : p.purchaseUnit === 'l' ? 1000 : null; return per ? ml / per : null; }
// the pantry as the screen lists it: tracked or not, with status and forecast
export function rows({ products, pantry, moves, boundary, today, filter = () => true }) {
  return products.filter(filter).map((p) => {
    const tracked = !!pantry[p.id], x = pantry[p.id] || { onHand: 0, location: p.store, expiry: '' };
    const full = pantryFull(x.onHand || 0, p.purchaseQty || 1), st = pantryStatus(x.onHand || 0, full), pred = predictUsage(moves, p.id, x.onHand || 0, today);
    return { product: p, inv: x, tracked, full, status: st, pred, willRunOut: !!(pred && pred.runoutDate <= boundary) };
  });
}
