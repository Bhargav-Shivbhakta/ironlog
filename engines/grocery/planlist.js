// The meal plan builds the list (AUT-033, Must #2): ingredients minus stock minus already listed, to the gram, grouped by store.
import { toPurchase, round } from './units.js';
import { remaining } from './lines.js';

// needs: [{productId, unit, qty}] (what the plan uses, in the unit Diet logs it in). Returns the lines to propose.
export function listFromPlan({ needs, products, pantry, weekLines }) {
  const byId = new Map(products.map((p) => [p.id, p])), need = {};
  for (const n of needs) { const p = byId.get(n.productId); if (!p) continue; const q = toPurchase(n.unit, n.qty, p); if (q != null && q > 0) need[p.id] = (need[p.id] || 0) + q; }
  const out = [];
  for (const [pid, q] of Object.entries(need)) {
    const p = byId.get(pid), per = p.purchaseQty || 1, have = ((pantry[pid] || {}).onHand) || 0;
    const listed = weekLines.filter((x) => x.productId === pid).reduce((s, x) => s + remaining(x), 0) * per;
    const short = q - have - listed; if (short <= 1e-9) continue;
    out.push({ productId: pid, qty: Math.ceil(round(short / per, 6)), short: round(short, 3), need: round(q, 3), have: round(have, 3), store: p.store });
  }
  return out.sort((a, b) => a.store.localeCompare(b.store) || a.productId.localeCompare(b.productId));
}
export const groupByStore = (rows) => { const m = {}; for (const r of rows) (m[r.store] = m[r.store] || []).push(r); return m; };
