// A read receipt becomes a proposal the person confirms (Must #8): nothing changes stock, prices or Budget until Confirm. Pure.
import { round } from './units.js';

const words = (s) => String(s).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 1);
// best catalogue product for a receipt line: share of the product's words found in the text (>= 0.6), longest name wins ties
export function matchProduct(text, products) {
  const t = new Set(words(text)); let best = null, score = 0;
  for (const p of products) { const w = words(p.name); if (!w.length) continue; const s = w.filter((x) => t.has(x) || [...t].some((y) => y.startsWith(x) || x.startsWith(y))).length / w.length; if (s >= 0.6 && (s > score || (s === score && best && p.name.length > best.name.length))) { best = p; score = s; } }
  return best ? { product: best, score: round(score, 2) } : null;
}
// lines: read lines; weekLines: this week's open lines (a bought item ticks the open line of the same product). Returns the confirm sheet's rows and flags.
export function planReceipt(receipt, products, weekLines) {
  const rows = receipt.lines.map((l, i) => {
    const m = matchProduct(l.text, products), line = m ? weekLines.find((x) => x.productId === m.product.id && (x.plannedQty - (x.purchasedQty || 0)) > 0) : null, unit = l.unitPrice || (l.lineTotal && l.qty ? round(l.lineTotal / l.qty, 2) : 0);
    return { i, text: l.text, qty: l.qty, unitPrice: unit, total: round(unit * l.qty, 2), productId: m ? m.product.id : null, productName: m ? m.product.name : null, lineId: line ? line.id : null, match: m ? m.score : 0, include: true };
  });
  const sum = round(rows.reduce((s, r) => s + r.total, 0), 2), total = receipt.total, diff = total != null ? round(total - sum, 2) : null;
  return { rows, sum, total, diff, checkTotal: diff == null || Math.abs(diff) > Math.max(0.5, (total || 0) * 0.03), store: receipt.store, date: receipt.date, unmatched: rows.filter((r) => !r.productId).length };
}
// Confirm: the engine calls, in order: set the bought quantity and price on each matched open line, add unmatched lines as bought plain items. Returns the list of steps.
export function receiptSteps(plan) {
  return plan.rows.filter((r) => r.include).map((r) => (r.lineId ? { op: 'buy', lineId: r.lineId, qty: r.qty, price: r.unitPrice } : r.productId ? { op: 'addBought', productId: r.productId, qty: r.qty, price: r.unitPrice } : { op: 'addBought', name: r.text, qty: r.qty, price: r.unitPrice, store: plan.store || 'Other' }));
}
