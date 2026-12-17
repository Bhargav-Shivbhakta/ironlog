// Making and listing transactions. Ported from apps/budget.html (submitTxnForm, renderTransactions filters, editTxn, repeatFromTxn).
import { round2 } from './core.js';
import { newSeries } from './recurring.js';
import { L, catLookup } from './month.js';

// What the Add form turns into. f = {amount, scope:'personal'|'shared', type:'expense'|'income', categoryId, who, date, note, split:'half'|'exact', owed, repeat:'none'|weekly…, repeatEnd}
// Returns {error} or {txn} (a single one) or {series, firstDue} (a repeat). settled / split fields only for a shared expense.
export function buildTxn(f, { today, id, now }) {
  const amount = parseFloat(f.amount);
  if (!amount || amount <= 0) return { error: 'Enter an amount' };
  const scope = f.scope || 'personal', type = f.type || 'expense', date = f.date || today, note = (f.note || '').trim();
  const sharedExp = scope === 'shared' && type === 'expense', splitMethod = sharedExp ? (f.split || 'half') : null;
  const owedAmount = sharedExp ? (splitMethod === 'exact' ? (parseFloat(f.owed) || 0) : round2(amount / 2)) : null;
  const repeat = f.repeat || 'none', repeatEnd = f.repeatEnd || '';
  if (repeat !== 'none' && repeatEnd && repeatEnd < date) return { error: '"Until" is before the start date' };
  const base = { amount, type, categoryId: f.categoryId, who: scope === 'shared' ? f.who : null, note, splitMethod, owedAmount };
  if (repeat !== 'none') return { scope, series: newSeries(base, { id, freq: repeat, startDate: date, endDate: repeatEnd, nextIndex: 0, now }) };
  return { scope, txn: { id, ...base, date, createdAt: now, settled: sharedExp ? false : undefined } };
}
// the list on the Transactions tab (and the widget's Recent): filters then newest first
export function listTxns(book, { scope = 'all', category = '', q = '' } = {}) {
  const cl = catLookup(book); let rows = [];
  if (scope !== 'shared') rows = rows.concat(L(book, 'personal', 'transactions').map((t) => Object.assign({ _scope: 'personal' }, t)));
  if (scope !== 'personal') rows = rows.concat(L(book, 'shared', 'transactions').map((t) => Object.assign({ _scope: 'shared' }, t)));
  if (category) rows = rows.filter((t) => t.categoryId === category);
  const s = (q || '').trim().toLowerCase();
  if (s) rows = rows.filter((t) => (t.note || '').toLowerCase().indexOf(s) !== -1 || cl.name(t._scope, t.categoryId).toLowerCase().indexOf(s) !== -1);
  rows.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));
  return rows;
}
// an existing transaction edited from a form (keeps id and createdAt; drops "settled" if it is no longer a shared expense)
export function applyEdit(t, f, { today }) {
  const r = buildTxn({ ...f, repeat: 'none' }, { today, id: t.id, now: t.createdAt });
  if (r.error) return r;
  const out = { ...t, ...r.txn, id: t.id, createdAt: t.createdAt };
  if (!(r.scope === 'shared' && out.type === 'expense') || t.settled === undefined) delete out.settled; else out.settled = t.settled;
  return { txn: out, scope: r.scope };
}
