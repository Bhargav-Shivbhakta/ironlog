// The pantry side of the day: which planned meals need something Grocery has run low on, and what is on the shopping list. Reads Grocery's state ({products, inventory,
// weeks, activeWeek}, from the inventory port), so it is not part of the Today peek: the full widget adds it (features/diet/model.js).
import { pantryCheck } from './grocery.js';

// v: the day from read.js dayView; groc: Grocery's state or null -> {groc, lows, needed, onList}
export function pantryView(S, v, groc) {
  const pc = groc ? pantryCheck(S, v.sorted, groc) : {}, onList = (pid) => { const w = groc && groc.weeks && groc.weeks[groc.activeWeek]; return !!(w && w.items.some((i) => i.productId === pid && (i.purchasedQty || 0) < (i.plannedQty || 1))); };
  const needed = []; for (const r of v.sorted) for (const b of pc[r.key] || []) { const p = (groc.products || []).find((x) => x.name === b.name); if (p && !needed.some((x) => x.pid === p.id)) needed.push({ pid: p.id, name: p.name, status: b.status, slot: r.slot, listed: onList(p.id) }); }
  const lows = groc ? (groc.products || []).filter((p) => groc.inventory[p.id] && ['finished', 'low'].includes(groc.inventory[p.id].status)).map((p) => ({ pid: p.id, name: p.name, status: groc.inventory[p.id].status, onHand: groc.inventory[p.id].onHand, unit: p.purchaseUnit, listed: onList(p.id), need: needed.find((x) => x.pid === p.id) })) : [];
  return { groc, lows, needed, onList };
}
