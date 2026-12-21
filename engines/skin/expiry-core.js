// expiry.js: the part that first-paint code needs, kept in its own file so a first paint does not carry the rest of the module (the original re-exports it).
import { daysBetween } from './civil.js';
export const REMIND_DAYS = 30;
export function addMonths(date, n) {
  const [y, m, d] = date.split('-').map(Number), t = (y * 12 + (m - 1)) + n, ny = Math.floor(t / 12), nm = (t % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate(), dd = Math.min(d, last);
  return ny + '-' + String(nm).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
}
export function endDate(p) {
  const a = p.opened && p.paoMonths ? addMonths(p.opened, p.paoMonths) : null, b = p.bestBefore || null;
  return a && b ? (a < b ? a : b) : a || b || null;
}
export function status(p, today, remind = REMIND_DAYS) {
  const end = endDate(p); if (!end) return { state: 'unknown', end: null };
  const left = daysBetween(today, end);
  if (left < 0) return { state: 'expired', end, left, label: 'Expired' };
  const state = left <= remind ? 'soon' : 'ok';
  if (left <= 60) return { state, end, left, label: left === 0 ? 'Ends today' : left + ' day' + (left === 1 ? '' : 's') + ' left' };
  const months = Math.round(left / 30.4); return { state, end, left, label: months + ' month' + (months === 1 ? '' : 's') + ' left' };
}
export const shelfOrder = (products, today) => products.slice().sort((a, b) => { const x = status(a, today), y = status(b, today), rank = (s) => (s.state === 'expired' ? 0 : s.state === 'soon' ? 1 : s.state === 'ok' ? 2 : 3); return rank(x) - rank(y) || (x.left ?? 1e9) - (y.left ?? 1e9) || a.name.localeCompare(b.name); });

