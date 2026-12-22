// A week's shopping lines: quantities, status, cost, buying, rollover, the trip record.
// Ported from apps/grocery.html (ensureWeek, openQty, remaining, lineStatus, plannedCost, actualCost, updateLine, logPurchase, unbuyLine,
// addToWeek, applyRollover, finishTrip, resetWeekLines, itemName, itemStore, itemCategory). Pure: every function takes plain records and returns new ones.
// A line has the live fields: id, productId|null, name?, store?, category?, plannedQty, purchasedQty, unitPrice, actualPrice, carriedQty, dismissedQty, source, note?, substituteName?
import { num, round, pantryStatus, pantryFull } from './units.js';
import { cycleWeek, weekLabel } from './cycle.js';

export const openQty = (x) => Math.max(0, x.plannedQty - (x.carriedQty || 0) - (x.dismissedQty || 0));
export const remaining = (x) => Math.max(0, openQty(x) - (x.purchasedQty || 0));
export function lineStatus(x) {
  if ((x.carriedQty || 0) > 0 && !remaining(x)) return ['Moved', 'moved'];
  if (x.purchasedQty >= openQty(x) && openQty(x) > 0) return ['Purchased', 'done'];
  if (x.purchasedQty > 0) return ['Partial', 'partial'];
  return ['Planned', ''];
}
export const isBought = (x) => openQty(x) > 0 && x.purchasedQty >= openQty(x);
const prod = (products, id) => (id ? (products instanceof Map ? products.get(id) : products.find((p) => p.id === id)) : undefined);
export const itemName = (x, products) => (x.productId && prod(products, x.productId)?.name) || x.name || 'Removed product';
export const itemStore = (x, products) => x.atStore || (x.productId && prod(products, x.productId)?.store) || x.store || 'Other';   // atStore: moved for this trip, or the cycle's store
export const itemCategory = (x, products) => { const p = x.productId ? prod(products, x.productId) : null; return p ? (p.category || 'food') : (x.category || 'food'); };
export const plannedCost = (lines, products) => lines.reduce((s, x) => s + openQty(x) * (x.unitPrice || prod(products, x.productId)?.price || 0), 0);
export const actualCost = (lines) => lines.reduce((s, x) => s + (x.purchasedQty || 0) * (x.actualPrice ?? x.unitPrice ?? 0), 0);
export const originalCost = (lines) => lines.reduce((s, x) => s + x.plannedQty * (x.unitPrice || 0), 0);

// A new week from the cycle: the cycle's week plus the every-week items. schedule: {1:[{p,q}]...}, everyWeek: [{p,q}]
export function weekFromCycle(w, schedule, everyWeek, products) {
  const base = ((schedule || {})[cycleWeek(w)] || []).concat(everyWeek || []);
  return base.map((x, i) => ({ id: 'line-' + w + '-' + x.p + '-' + i, week: w, productId: x.p, plannedQty: x.q, purchasedQty: 0, unitPrice: prod(products, x.p)?.price || 0, actualPrice: null, carriedQty: 0, dismissedQty: 0, source: 'schedule' }));
}
export const newLine = (o) => ({ purchasedQty: 0, actualPrice: null, carriedQty: 0, dismissedQty: 0, unitPrice: 0, ...o });

// Editing one number on a line. Returns {line, logPurchase}: logPurchase = the pantry and purchase log must be updated.
export function editLine(x, k, v) {
  v = ['substituteName', 'memo', 'photo'].includes(k) ? String(v ?? '') : k === 'urgent' ? !!v : num(v); const n = { ...x };
  if (k === 'plannedQty') { n.plannedQty = v; n.purchasedQty = Math.min(n.purchasedQty, v); }
  else if (k === 'actualPrice' && !(n.purchasedQty > 0)) { n.unitPrice = v; n.actualPrice = null; }
  else n[k] = v;
  if (k === 'purchasedQty' && v > 0 && n.actualPrice == null) n.actualPrice = n.unitPrice;
  return { line: n, logPurchase: k === 'purchasedQty' || (k === 'plannedQty' && n.purchasedQty > 0) || (k === 'actualPrice' && n.purchasedQty > 0) };
}
// the tick: everything open is bought, or back to none
export const toggleBought = (x) => (x.purchasedQty >= openQty(x) ? 0 : openQty(x));

// What buying does to the pantry. oldQty = what this line had already put in stock. inv = the pantry record or undefined.
// Returns {purchase: {qty, unitPrice, date}|null (null = take the purchase out of the log), inv: next record, delta: change in stock}
export function buyEffect({ line, product, inv, oldQty = 0, today }) {
  const purchase = line.purchasedQty > 0 ? { qty: line.purchasedQty, unitPrice: line.actualPrice ?? line.unitPrice, date: today } : null;
  if (!line.productId) return { purchase, inv: null, delta: 0 };
  const cur = inv || {}, per = product ? product.purchaseQty || 1 : 1, before = cur.onHand || 0;
  const onHand = Math.max(0, before + (line.purchasedQty - oldQty) * per);
  const next = { ...cur, status: pantryStatus(onHand, pantryFull(onHand, per)), lastPurchased: line.purchasedQty > 0 ? today : cur.lastPurchased, onHand: round(onHand, 2) };
  return { purchase, inv: next, delta: round(next.onHand - before, 3) };
}
// Taking a bought line back out of stock (removing the line, resetting the week)
export function unbuyEffect({ line, product, inv }) {
  if (!((line.purchasedQty || 0) > 0 && line.productId && inv)) return { inv: null, delta: 0 };
  const per = product ? product.purchaseQty || 1 : 1, before = inv.onHand || 0, onHand = Math.max(0, before - line.purchasedQty * per);
  const next = { ...inv, onHand: round(onHand, 2), status: pantryStatus(onHand, pantryFull(onHand, per)) };
  return { inv: next, delta: round(next.onHand - before, 3) };
}

// ---- rollover ----
// A line that moves to another week. Same product from an earlier rollover to that week: quantities add.
export function rolledLine(x, qty, w, fromWeek, products, existing) {
  const match = existing.find((i) => i.productId && i.productId === x.productId && i.source === 'rollover');
  if (match) return { merge: { id: match.id, plannedQty: match.plannedQty + qty } };
  return { add: newLine({ id: 'roll-' + w + '-' + x.id, week: w, productId: x.productId, name: x.name, store: itemStore(x, products), plannedQty: qty, unitPrice: x.unitPrice, source: 'rollover', note: 'From ' + weekLabel(fromWeek) }) };
}
// decisions: [{id, move: bool, qty, to}] for the lines listed in the remainder review. completing: unticked leftovers are dropped.
// Returns {updates: [{id, carriedQty?, dismissedQty?}], moves: [{line, qty, to}], moved: [{name, qty, to}]}
export function planRollover(lines, decisions, completing, products) {
  const updates = [], moves = [], moved = [];
  for (const d of decisions) {
    const x = lines.find((i) => i.id === d.id); if (!x) continue; const rem = remaining(x);
    if (d.move) { const q = Math.min(rem, num(d.qty)); if (q > 0) { updates.push({ id: x.id, carriedQty: (x.carriedQty || 0) + q }); moves.push({ line: x, qty: q, to: +d.to }); moved.push({ name: itemName(x, products), qty: q, to: +d.to }); } }
    else if (completing) updates.push({ id: x.id, dismissedQty: (x.dismissedQty || 0) + rem });
  }
  return { updates, moves, moved };
}
export const historyLine = (x, products) => ({ name: itemName(x, products), planned: x.plannedQty, purchased: x.purchasedQty, moved: x.carriedQty || 0, notCarried: x.dismissedQty || 0, sub: x.substituteName || null });
export const tripRecord = ({ week, lines, products, date, moved }) => ({ week, completed: true, date, planned: originalCost(lines), actual: actualCost(lines), lines: lines.map((x) => historyLine(x, products)), moved });
// Reset a week's lines to unstarted (purchased, price, moved and dropped back to 0)
export const resetLine = (x) => ({ ...x, purchasedQty: 0, actualPrice: null, carriedQty: 0, dismissedQty: 0 });
// A deleted product leaves its lines as plain items with the same name
export const detachLine = (x, p) => ({ ...x, name: p.name, store: p.store, category: p.category || 'food', productId: null });

// ---- reads ----
export const byStore = (lines, products) => { const stores = [...new Set(lines.map((x) => itemStore(x, products)))]; return stores.map((s) => [s, lines.filter((x) => itemStore(x, products) === s)]); };
export const weekStats = (lines) => { const b = lines.filter(isBought).length; return { n: lines.length, bought: b, left: lines.length - b, spent: actualCost(lines), planned: originalCost(lines), units: lines.reduce((s, x) => s + remaining(x), 0) }; };

// A week that was made before the cycle changed gets the newly scheduled items (never a completed week). Returns the lines to add.
export function backfillLines(w, week, schedule, lines, products) {
  if (week.completed) return [];
  return ((schedule || {})[cycleWeek(w)] || []).filter((x) => !lines.some((l) => l.productId === x.p)).map((x) => newLine({ id: 'line-' + w + '-' + x.p + '-fill', week: w, productId: x.p, plannedQty: x.q, unitPrice: prod(products, x.p)?.price || 0, source: 'schedule' }));
}
