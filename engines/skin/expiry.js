// Opening date, period after opening and the end date; reminders 30 days before. Dates are civil keys, no clock here.
import { daysBetween, addDays } from './civil.js';
import { REMIND_DAYS, addMonths, endDate, status, shelfOrder } from './expiry-core.js';
export { REMIND_DAYS, addMonths, endDate, status, shelfOrder } from './expiry-core.js';

// add whole months to a civil date, clamping the day (Jan 31 + 1 month = Feb 28)
// p = {opened?: date, paoMonths?: n, bestBefore?: date}. The product ends at the earlier of opened + pao and the printed date.
export const remindOn = (p, remind = REMIND_DAYS) => { const e = endDate(p); return e ? addDays(e, -remind) : null; };
// the opening date is set the first time a step using the product is ticked
export const openOnFirstUse = (p, date) => (p.opened ? p : { ...p, opened: date });
// products that need a reminder today (the day itself, and every day until it ends if it was missed)
export const dueReminders = (products, today, remind = REMIND_DAYS) => products.filter((p) => { const s = status(p, today, remind); return (s.state === 'soon' || s.state === 'expired') && !(p.expiryDismissed && p.expiryDismissed >= (s.end || '')); });
// the shelf order: expired first, then soonest end, then the rest by name