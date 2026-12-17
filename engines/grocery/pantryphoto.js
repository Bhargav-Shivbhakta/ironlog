// A fridge / pantry photo becomes a proposal the person confirms (nothing is counted until Confirm). Pure.
import { matchProduct } from './receipts.js';
import { LEVELS } from './starter.js';
import { pantryFull, round } from './units.js';

export function planPantryPhoto(items, products) {
  return items.map((it, i) => { const m = matchProduct(it.name, products), p = m && m.product;
    return { i, name: p ? p.name : it.name, productId: p ? p.id : null, level: it.level, onHand: p ? round((p.purchaseQty || 1) * LEVELS[it.level], 2) : null, include: !!p }; });
}
export const photoSteps = (rows) => rows.filter((r) => r.include && r.productId).map((r) => ({ productId: r.productId, onHand: r.onHand }));
