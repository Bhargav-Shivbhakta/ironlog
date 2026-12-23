// Calendar maths for Budget on date keys ("YYYY-MM-DD"), never on the device clock: every function gets `today`.
// Same results as the live app's Date-based code (golden tests), but a day is a calendar day in any time zone.
import { addDays, daysBetween, pad as pad2 } from '../time/civil.js';

export { pad2 };
export const dim = (y, m1) => new Date(Date.UTC(y, m1, 0)).getUTCDate();              // days in month, m1 = 1..12 (any overflow rolls)
export const keyOf = (y, m1, d) => `${String(y).padStart(4, '0')}-${pad2(m1)}-${pad2(d)}`;
export const fromUTC = (t) => keyOf(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
export const ymAdd = (y, m0, k) => { const t = m0 + k; return [y + Math.floor(t / 12), ((t % 12) + 12) % 12]; };
export const monthKey = (d) => (d || '').slice(0, 7);
// The budget month (Settings › Budget › Month starts on, LAUNCH must-have): spending, limits, pace and reviews count from day START of a month to the day
// before START of the next. START 1 is the calendar month (the default, as before). A month that starts on day 2..15 is named for the month it starts in,
// one that starts on 16..28 for the month it ends in (most of its days). Bills, repeats and net worth stay on calendar months (their due days are dates).
let START = 1;
export const setMonthStart = (d) => { START = Math.min(28, Math.max(1, Math.round(+d) || 1)); return START; };
export const monthStart = () => START;
const kAdd = (k, n) => { const [y, m] = ymAdd(+k.slice(0, 4), +k.slice(5, 7) - 1, n); return `${String(y).padStart(4, '0')}-${pad2(m + 1)}`; };
export const spendKey = (d) => { if (!d) return ''; const k = d.slice(0, 7); if (START === 1) return k; const startK = +d.slice(8, 10) >= START ? k : kAdd(k, -1); return START <= 15 ? startK : kAdd(startK, 1); };
// the first and last day of the budget month named `key`, and its length
export function spendRange(key) {
  if (START === 1) { const y = +key.slice(0, 4), m = +key.slice(5, 7); return { from: key + '-01', to: keyOf(y, m, dim(y, m)), days: dim(y, m) }; }
  const sk = START <= 15 ? key : kAdd(key, -1), from = sk + '-' + pad2(START), nk = kAdd(sk, 1), to = addDays(nk + '-' + pad2(START), -1);
  return { from, to, days: daysBetween(from, to) + 1 };
}
// where today sits in its budget month: {key, day (1..), days, from, to}
export const spendPos = (today) => { const key = spendKey(today), r = spendRange(key); return { key, ...r, day: daysBetween(r.from, today) + 1 }; };
export const endOfMonth = (today) => { const y = +today.slice(0, 4), m = +today.slice(5, 7); return keyOf(y, m, dim(y, m)); };
export const addDaysStr = (s, n) => addDays(s, n);
export const dateOk = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !Number.isNaN(Date.parse(s + 'T00:00:00Z'));

// k-th date of a repeating item: weekly / biweekly by days, monthly / yearly by months (short months use their last day)
export function recurDate(start, freq, k) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(start || ''); if (!m) return null;
  const y = +m[1], mo = +m[2] - 1, d = +m[3];
  if (freq === 'weekly' || freq === 'biweekly') return fromUTC(new Date(Date.UTC(y, mo, d + k * (freq === 'weekly' ? 7 : 14))));
  const [ty, tmo] = ymAdd(y, mo, k * (freq === 'yearly' ? 12 : 1));
  return keyOf(ty, tmo + 1, Math.min(d, dim(ty, tmo + 1)));
}
export function recurNext(r) {
  const d = recurDate(r.startDate, r.freq, r.nextIndex || 0);
  if (!d) return null;
  if (r.endDate && d > r.endDate) return null;
  return d;
}
// date `months` after `dateStr`, on `day` (clamped to the month's length): bills every 3, 6 or 12 months
export function billStepDate(dateStr, months, day) {
  const m = /^(\d{4})-(\d{2})-/.exec(dateStr); const [y, mo] = ymAdd(+m[1], +m[2] - 1, months);
  return keyOf(y, mo + 1, Math.min(day, dim(y, mo + 1)));
}
// every date of the monthly "due day" between from and to (inclusive), the day clamped to short months
export function datesByDueDay(day, from, to) {
  const out = []; let y = +from.slice(0, 4), m = +from.slice(5, 7) - 1;
  for (let g = 0; g < 40; g++) {
    const d = keyOf(y, m + 1, Math.min(Number(day), dim(y, m + 1)));
    if (d > to) break; if (d >= from) out.push(d);
    m++; if (m > 11) { m = 0; y++; }
  }
  return out;
}
export function incomeDates(n, from, to) {
  const out = []; if (!n.nextDate) return out;
  const f = n.frequency;
  if (f === 'One-time') { if (n.nextDate >= from && n.nextDate <= to) out.push(n.nextDate); return out; }
  if (f === 'Monthly') { const day = +n.nextDate.slice(8); for (let k = 0; k < 400; k++) { const d = billStepDate(n.nextDate, k, day); if (d > to) break; if (d >= from) out.push(d); } return out; }
  const step = f === 'Weekly' ? 7 : f === 'Biweekly' ? 14 : 0; if (!step) return out;
  let d = n.nextDate; for (let g = 0; g < 2000 && d < from; g++) d = addDays(d, step);
  for (let g = 0; g < 400 && d <= to; g++) { out.push(d); d = addDays(d, step); }
  return out;
}
// How many times a payment on `dueDay` falls in the next `days` days (no due day: one per 30 days)
export function occurrencesByDueDay(dueDay, days, today) {
  if (!dueDay) return Math.floor(days / 30);
  const cutoff = addDays(today, days);
  let y = +today.slice(0, 4), m = +today.slice(5, 7) - 1;
  const at = (yy, mm) => { const [ay, am] = ymAdd(yy, mm, 0); return keyOf(ay, am + 1, Math.min(dueDay, dim(ay, am + 1))); };
  let cursor = at(y, m); if (cursor < today) { m++; cursor = at(y, m); }
  let count = 0;
  while (cursor <= cutoff) { count++; m++; cursor = at(y, m); }
  return count;
}
// How many times an income source pays in the next `days` days
export function occurrencesWithin(nextDateStr, frequency, days, today) {
  if (!nextDateStr || !dateOk(nextDateStr)) return 0;
  const cutoff = addDays(today, days);
  if (frequency === 'One-time') return (nextDateStr >= today && nextDateStr <= cutoff) ? 1 : 0;
  const stepDays = frequency === 'Weekly' ? 7 : frequency === 'Biweekly' ? 14 : null;
  let count = 0;
  if (frequency === 'Monthly') {
    const y0 = +nextDateStr.slice(0, 4), m0 = +nextDateStr.slice(5, 7) - 1, day0 = +nextDateStr.slice(8);
    const at = (k) => { const [y, m] = ymAdd(y0, m0, k); return keyOf(y, m + 1, Math.min(day0, dim(y, m + 1))); };
    let k = 0; while (at(k) < today) k++;
    while (at(k) <= cutoff) { count++; k++; }
    return count;
  }
  if (!stepDays) return 0;
  let d = nextDateStr; while (d < today) d = addDays(d, stepDays);
  while (d <= cutoff) { count++; d = addDays(d, stepDays); }
  return count;
}
// next time a monthly due day comes round (this month or next), and days until it
export function nextDueDay(dueDay, today) {
  const y = +today.slice(0, 4), m = +today.slice(5, 7) - 1;
  const at = (yy, mm) => { const [ay, am] = ymAdd(yy, mm, 0); return keyOf(ay, am + 1, Math.min(Number(dueDay), dim(ay, am + 1))); };
  let next = at(y, m); if (next < today) next = at(y, m + 1);
  return { date: next, in: daysBetween(today, next) };
}
export { addDays, daysBetween };
