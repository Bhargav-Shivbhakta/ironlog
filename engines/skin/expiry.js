// Opening date, period after opening and the end date; reminders 30 days before. Dates are civil keys, no clock here.
import { daysBetween, addDays } from './civil.js';

export const REMIND_DAYS = 30;
// add whole months to a civil date, clamping the day (Jan 31 + 1 month = Feb 28)
export function addMonths(date, n) {
  const [y, m, d] = date.split('-').map(Number), t = (y * 12 + (m - 1)) + n, ny = Math.floor(t / 12), nm = (t % 12) + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate(), dd = Math.min(d, last);
  return ny + '-' + String(nm).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
}
// p = {opened?: date, paoMonths?: n, bestBefore?: date}. The product ends at the earlier of opened + pao and the printed date.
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
export const remindOn = (p, remind = REMIND_DAYS) => { const e = endDate(p); return e ? addDays(e, -remind) : null; };
// the opening date is set the first time a step using the product is ticked
export const openOnFirstUse = (p, date) => (p.opened ? p : { ...p, opened: date });
// products that need a reminder today (the day itself, and every day until it ends if it was missed)
export const dueReminders = (products, today, remind = REMIND_DAYS) => products.filter((p) => { const s = status(p, today, remind); return (s.state === 'soon' || s.state === 'expired') && !(p.expiryDismissed && p.expiryDismissed >= (s.end || '')); });
// the shelf order: expired first, then soonest end, then the rest by name
export const shelfOrder = (products, today) => products.slice().sort((a, b) => { const x = status(a, today), y = status(b, today), rank = (s) => (s.state === 'expired' ? 0 : s.state === 'soon' ? 1 : s.state === 'ok' ? 2 : 3); return rank(x) - rank(y) || (x.left ?? 1e9) - (y.left ?? 1e9) || a.name.localeCompare(b.name); });
