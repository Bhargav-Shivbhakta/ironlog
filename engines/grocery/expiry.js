// Use it first, expiry alerts and the waste log (Must #7, #14). Dates are estimates: "check the package".
import { addDays, daysBetween } from '../time/civil.js';
import { round } from './units.js';

// default shelf life in days by type of food (from the product's category or name); the person can change the date
export const SHELF_DAYS = { milk: 7, yoghurt: 10, yogurt: 10, cheese: 21, eggs: 28, bread: 5, meat: 3, chicken: 2, fish: 2, produce: 6, fruit: 7, veg: 6, frozen: 180, pantry: 365, rice: 365, oil: 365, tin: 730, water: 365, household: 730, skin: 365 };
export function shelfDays(p) {
  const n = String((p && p.name) || '').toLowerCase(), c = String((p && p.category) || '').toLowerCase();
  const key = Object.keys(SHELF_DAYS).find((k) => n.includes(k)) || (SHELF_DAYS[c] ? c : 'pantry');
  return SHELF_DAYS[key];
}
export const defaultExpiry = (p, boughtOn) => addDays(boughtOn, shelfDays(p));
// pantry items, soonest first, that run out of date within `days`
export function useFirst({ products, pantry, today, days = 3 }) {
  return products.map((p) => ({ p, inv: pantry[p.id] })).filter((x) => x.inv && x.inv.expiry && (x.inv.onHand || 0) > 0)
    .map((x) => ({ product: x.p, expiry: x.inv.expiry, daysLeft: daysBetween(today, x.inv.expiry), onHand: x.inv.onHand }))
    .filter((x) => x.daysLeft <= days).sort((a, b) => a.daysLeft - b.daysLeft);
}
// expired and not used: what to log as waste. Value = price per purchase unit x amount left.
export function expiredStock({ products, pantry, today, wasteLogged = new Set() }) {
  return products.map((p) => ({ p, inv: pantry[p.id] })).filter((x) => x.inv && x.inv.expiry && x.inv.expiry < today && (x.inv.onHand || 0) > 0 && !wasteLogged.has(x.p.id + '@' + x.inv.expiry))
    .map((x) => ({ product: x.p, expiry: x.inv.expiry, onHand: x.inv.onHand, value: round(((x.p.price || 0) / (x.p.purchaseQty || 1)) * x.inv.onHand, 2) }));
}
