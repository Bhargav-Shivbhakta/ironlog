// Units, rounding and stock status. Ported from apps/grocery.html (UNIT_TO_BASE, UNIT_BASE_KIND, baseKindOf, pantryStatus, pantryFull, num, round).
export const UNIT_BASE = { g: 1, kg: 1000, oz: 28.3495, lb: 453.592, ml: 1, l: 1000, gallon: 3785.41, piece: 1 };
export const UNIT_KIND = { g: 'g', kg: 'g', oz: 'g', lb: 'g', ml: 'ml', l: 'ml', gallon: 'ml', piece: 'piece' };
export const PURCHASE_UNITS = ['g', 'kg', 'oz', 'lb', 'ml', 'l', 'gallon', 'piece'];
export const baseKindOf = (u) => UNIT_KIND[u] || 'g';
export const num = (v) => Math.max(0, Number(v) || 0);
export const round = (n, d = 1) => Number(Number(n || 0).toFixed(d));
export const money = (n) => (Number(n || 0) < 0 ? '-$' : '$') + Math.abs(Number(n || 0)).toFixed(2);

// full / 75 / half / 25 / low / finished from how much is left of a full package
export function pantryStatus(onHand, fullQty) {
  const ratio = fullQty > 0 ? Math.max(0, onHand || 0) / fullQty : 0;
  if (ratio <= 0) return 'finished'; if (ratio <= 0.15) return 'low'; if (ratio <= 0.4) return '25'; if (ratio <= 0.65) return 'half'; if (ratio <= 0.9) return '75'; return 'full';
}
// the size of "full": at least one package, rounded up to whole packages
export function pantryFull(onHand, pkgQty) { pkgQty = pkgQty || 1; return Math.max(pkgQty, Math.ceil(Math.max(0, onHand || 0) / pkgQty) * pkgQty); }
export const STATUS_LABEL = { full: 'Full', 75: '75%', half: 'Half', 25: '25%', low: 'Low', finished: 'Finished' };
// the status of a pantry record for a product; always worked out from onHand (the one number that is stored)
export const statusOf = (inv, p) => { const on = (inv && inv.onHand) || 0; return pantryStatus(on, pantryFull(on, (p && p.purchaseQty) || 1)); };
// Diet quantity -> the product's purchase unit (null when the units cannot be compared)
export function toPurchase(unit, qty, p) {
  if (!p) return null;
  const kind = UNIT_KIND[p.purchaseUnit]; let base = null;
  if (p.servingUnit === unit) base = qty * (p.servingSize || 1); else if (UNIT_BASE[unit] != null && UNIT_KIND[unit] === kind) base = qty * UNIT_BASE[unit];
  if (base == null) return null;
  const per = UNIT_BASE[p.purchaseUnit]; return per == null ? null : base / per;
}
