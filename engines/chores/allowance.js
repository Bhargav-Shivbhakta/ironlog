// Allowance: a record only (OurHome, Homey). An amount per finished chore per person, what that comes to, and what has been handed over outside the app.
// No money moves and nothing is connected to a bank. Amounts are whole minor units (pence, cents, paise). Pure.
import { isCompletion } from './rules.js';
import { didIt } from './plan-lite.js';

export const toMinor = (text) => { const s = String(text == null ? '' : text).trim().replace(',', '.'); return /^\d{1,6}(\.\d{1,2})?$/.test(s) ? Math.round(+s * 100) : null; };
export const money = (minor) => (minor / 100).toFixed(2);
// set: {rates: {person: {rate, since}}, paid: [{id, who, amount, date, undone}], carried: {person: earned before the last rate change}}
export function summary(set, history, person) {
  const s = set || {}, r = (s.rates || {})[person], carried = (s.carried || {})[person] || 0;
  const done = r ? history.filter((h) => isCompletion(h) && h.date >= r.since && didIt(h, person)).length : 0;
  const earned = carried + done * (r ? r.rate : 0), paid = (s.paid || []).filter((x) => x.who === person && !x.undone).reduce((n, x) => n + x.amount, 0);
  return { rate: r ? r.rate : 0, since: r ? r.since : null, done, earned, paid, owed: earned - paid, records: (s.paid || []).filter((x) => x.who === person && !x.undone) };
}
