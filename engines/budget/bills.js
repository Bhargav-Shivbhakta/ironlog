// Bills: status, days away, paying and un-paying, and the records they make. Ported from apps/budget.html and assets/budget-widget.js.
// All functions are pure: they get `today` and return new objects (the caller saves them).
import { BILL_MONTHS } from './core.js';
import { pad2, dim, monthKey, billStepDate, occurrencesByDueDay, daysBetween, addDays } from './dates.js';

export const isMonthly = (b) => !b.freq || b.freq === 'monthly' || !b.nextDue;
export const dueDayNow = (b, today) => Math.min(Number(b.dueDay) || 1, dim(+today.slice(0, 4), +today.slice(5, 7)));
export const dueDate = (b, today) => (isMonthly(b) ? today.slice(0, 8) + pad2(dueDayNow(b, today)) : b.nextDue);
export const daysAway = (b, today) => daysBetween(today, dueDate(b, today));

// 'paid' | 'overdue' | 'today' | 'upcoming'
export function status(b, today) {
  if (!isMonthly(b)) { const n = daysAway(b, today); return n < 0 ? 'overdue' : n === 0 ? 'today' : 'upcoming'; }
  const day = +today.slice(8), due = dueDayNow(b, today);
  if (b.lastLoggedMonth === monthKey(today)) return 'paid';
  if (day > due) return 'overdue';
  if (day === due) return 'today';
  return 'upcoming';
}
export function statusLabel(st, b, today) {
  if (st === 'paid') return 'Paid this month';
  if (st === 'overdue') return 'Overdue';
  if (st === 'today') return 'Due today';
  const n = daysAway(b, today);
  if (!isMonthly(b) && n > 45) return 'Due ' + b.nextDue;
  return 'Due in ' + n + ' day' + (n === 1 ? '' : 's');
}
// how many times a bill falls due in the next `days` days (forecast)
export function occurrences(b, days, today) {
  if (isMonthly(b)) return occurrencesByDueDay(b.dueDay, days, today);
  const cutoff = addDays(today, days); let n = 0, d = b.nextDue; const step = BILL_MONTHS[b.freq] || 12, day = Number(b.dueDay) || +b.nextDue.slice(8);
  for (let g = 0; g < 40 && d <= cutoff; g++) { n++; d = billStepDate(d, step, day); }
  return n;
}
// Mark paid: a monthly bill remembers the month; any other moves its next due date on one cycle (and past today if paid very late).
// Returns {bill, prev}: the changed copy and what to put back to undo it.
export function markPaid(b, today) {
  const prev = { lastLoggedMonth: b.lastLoggedMonth, nextDue: b.nextDue }, nb = { ...b };
  if (isMonthly(b)) nb.lastLoggedMonth = monthKey(today);
  else {
    const step = BILL_MONTHS[b.freq] || 12, day = Number(b.dueDay) || +b.nextDue.slice(8);
    nb.nextDue = billStepDate(b.nextDue, step, day);
    for (let g = 0; g < 40 && nb.nextDue <= today; g++) nb.nextDue = billStepDate(nb.nextDue, step, day);
  }
  return { bill: nb, prev };
}
export function unmarkPaid(b, prev) {
  const nb = { ...b, lastLoggedMonth: prev.lastLoggedMonth, nextDue: prev.nextDue };
  if (prev.lastLoggedMonth === undefined) delete nb.lastLoggedMonth;
  if (prev.nextDue === undefined) delete nb.nextDue;
  return nb;
}
// The expense a bill payment makes (the widget's Pay, "Log payment", and AUT-011). A shared bill is split 50/50 with `who` as the payer.
export function paymentTxn(b, { shared, who, today, id, now }) {
  const amt = Number(b.amount) || 0;
  return { id, amount: amt, type: 'expense', categoryId: b.categoryId, who: shared ? who : null, date: today, note: b.name, createdAt: now,
    splitMethod: shared ? 'half' : null, owedAmount: shared ? Math.round(amt / 2 * 100) / 100 : null, settled: shared ? false : undefined };
}
// the bill record a form makes (submitBillForm): monthly takes a due day, the others a next due date
export function buildBill(f, { id }) {
  const name = (f.name || '').trim(); let dueDay = parseInt(f.dueDay, 10); const freq = f.freq || 'monthly';
  if (!name) return { error: 'Name this bill' };
  if (freq === 'monthly') { if (!dueDay || dueDay < 1 || dueDay > 31) return { error: 'Due day should be 1–31' }; }
  else { if (!f.nextDue) return { error: 'Pick the next due date' }; dueDay = parseInt(f.nextDue.slice(8), 10); }
  if (!f.categoryId) return { error: 'Choose a category for this bill' };
  const amount = parseFloat(f.amount);
  return { bill: { id, name, amount: amount || 0, categoryId: f.categoryId, dueDay, freq, nextDue: freq === 'monthly' ? null : f.nextDue, auto: !!f.auto, lastLoggedMonth: null } };
}
// Un-pay: a monthly bill forgets the month; any other goes back one cycle (its next due date as before it was paid).
export function unpayOne(b) {
  if (isMonthly(b)) return { ...b, lastLoggedMonth: null };
  const step = BILL_MONTHS[b.freq] || 12, day = Number(b.dueDay) || +b.nextDue.slice(8);
  return { ...b, nextDue: billStepDate(b.nextDue, -step, day) };
}
