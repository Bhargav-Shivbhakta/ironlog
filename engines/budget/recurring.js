// Repeating transactions and auto-logged bills: summary text, series records, and "log everything that has come due".
// Ported from apps/budget.html (recurSummary, materializeRecurring, repeatFromTxn, submitTxnForm's series branch).
import { RECUR_LABEL, BILL_MONTHS, ordinal } from './core.js';
import { recurDate, recurNext, billStepDate, monthKey, pad2 } from './dates.js';
import { isMonthly, dueDayNow } from './bills.js';
import { weekday } from '../time/civil.js';

export { recurDate, recurNext };
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function summary(r) {
  let s = RECUR_LABEL[r.freq] || '';
  const m = /-(\d{2})$/.exec(r.startDate || '');
  if (r.freq === 'monthly' && m) s += ' on the ' + ordinal(+m[1]);
  if (r.freq === 'weekly' || r.freq === 'biweekly') s += ' on ' + WD[weekday(r.startDate)];
  if (r.freq === 'yearly' && r.startDate) s += ' on ' + r.startDate.slice(5);
  return s;
}
// the series a form or "make this repeat" creates
export const newSeries = (t, { id, freq, startDate, endDate = '', nextIndex = 0, now }) => ({ id, amount: t.amount, type: t.type, categoryId: t.categoryId, who: t.who || null, note: t.note || '',
  splitMethod: t.splitMethod || null, owedAmount: t.owedAmount == null ? null : t.owedAmount, freq, startDate, endDate, nextIndex, paused: false, createdAt: now });

// Log every occurrence that has come due (date <= today), for each scope, then the bills set to auto-log.
// book: {personal:{transactions, recurring, bills}, shared:{...}}; deps: {today, who, uid(), now}. Returns new lists and how many were logged.
export function materialize(book, { today, who, uid, now }) {
  const out = { personal: {}, shared: {}, made: 0 };
  for (const scope of ['personal', 'shared']) {
    const src = book[scope] || {}, txns = (src.transactions || []).slice(), rec = (src.recurring || []).map((r) => ({ ...r })), bills = (src.bills || []).map((b) => ({ ...b }));
    let recChanged = false, txnChanged = false, billChanged = false;
    rec.forEach((r) => {
      if (r.paused) return;
      let guard = 0;
      while (guard++ < 500) {
        const d = recurNext(r); if (!d || d > today) break;
        r.nextIndex = (r.nextIndex || 0) + 1; recChanged = true;
        if (txns.some((t) => t.recurId === r.id && t.date === d)) continue;
        const shExp = scope === 'shared' && r.type === 'expense';
        const owed = shExp ? (r.splitMethod === 'exact' ? (Number(r.owedAmount) || 0) : Math.round(Number(r.amount) / 2 * 100) / 100) : null;
        txns.unshift({ id: uid(), amount: r.amount, type: r.type, categoryId: r.categoryId, who: scope === 'shared' ? (r.who || null) : null, date: d, note: r.note || '', createdAt: now,
          splitMethod: shExp ? (r.splitMethod || 'half') : null, owedAmount: owed, settled: shExp ? false : undefined, recurId: r.id });
        txnChanged = true; out.made++;
      }
    });
    out[scope] = { recurring: rec, recChanged, txns, txnChanged, bills, billChanged };
  }
  for (const scope of ['personal', 'shared']) {
    const o = out[scope], txns = o.txns;
    o.bills.forEach((b) => {
      if (!b.auto) return;
      const add = (d) => {
        if (txns.some((t) => t.billId === b.id && t.date === d)) return;
        const sh = scope === 'shared';
        txns.unshift({ id: uid(), amount: Number(b.amount) || 0, type: 'expense', categoryId: b.categoryId, who: sh ? who : null, date: d, note: b.name, createdAt: now,
          splitMethod: sh ? 'half' : null, owedAmount: sh ? Math.round((Number(b.amount) || 0) / 2 * 100) / 100 : null, settled: sh ? false : undefined, billId: b.id });
        o.txnChanged = true; out.made++;
      };
      if (isMonthly(b)) {
        const dd = dueDayNow(b, today), mk = monthKey(today);
        if (b.lastLoggedMonth !== mk && Number(today.slice(8)) >= dd) { add(mk + '-' + pad2(dd)); b.lastLoggedMonth = mk; o.billChanged = true; }
      } else {
        const step = BILL_MONTHS[b.freq] || 12, day = Number(b.dueDay) || +b.nextDue.slice(8);
        for (let g = 0; g < 40 && b.nextDue <= today; g++) { add(b.nextDue); b.nextDue = billStepDate(b.nextDue, step, day); o.billChanged = true; }
      }
    });
  }
  return out;
}
export const pauseSeries = (r) => ({ ...r, paused: !r.paused });
