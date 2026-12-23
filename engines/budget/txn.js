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
  let base = { amount, type, categoryId: f.categoryId, who: scope === 'shared' ? f.who : null, note, splitMethod, owedAmount };
  // more than two people: f.shares = {memberId: amount each bears}; they must add up to the total. owedAmount stays "what the others owe the payer" so the two-person rules still read it.
  if (sharedExp && f.shares) {
    const sh = {}, ids = Object.keys(f.shares); let sum = 0; ids.forEach((k) => { const v = Math.round((parseFloat(f.shares[k]) || 0) * 100) / 100; sh[k] = v; sum += v; });
    if (!ids.length || Math.abs(sum - amount) > 0.005) return { error: 'The shares must add up to the total' };
    if (!(f.who in sh)) sh[f.who] = 0;
    base = { ...base, splitMethod: 'shares', shares: sh, owedAmount: Math.round((amount - sh[f.who]) * 100) / 100 };
  }
  if (repeat !== 'none') return { scope, series: newSeries(base, { id, freq: repeat, startDate: date, endDate: repeatEnd, nextIndex: 0, now }) };
  const extra = {};
  if (f.parts) { const sp = splitParts(f.parts, amount); if (sp.error) return sp; if (sp.parts) { base.categoryId = sp.top; extra.parts = sp.parts; } }
  ['tripWeek', 'source', 'status', 'importKey', 'lines', 'splitPct', 'receipt', 'fx'].forEach((k) => { if (f[k] !== undefined) extra[k] = f[k]; });
  return { scope, txn: { id, ...base, date, createdAt: now, settled: sharedExp ? false : undefined, ...extra } };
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
// rating gap 2: one amount split across categories. parts = [{categoryId, amount}]; empty rows dropped, the same category merged;
// fewer than two parts left = no split. They must add up to the total. top = the biggest part (kept as the transaction's categoryId).
export function splitParts(parts, amount) {
  const by = new Map();
  for (const p of parts || []) { const a = Math.round((parseFloat(p && p.amount) || 0) * 100) / 100; if (!p || !p.categoryId || a <= 0) continue; by.set(p.categoryId, Math.round(((by.get(p.categoryId) || 0) + a) * 100) / 100); }
  const out = [...by].map(([categoryId, a]) => ({ categoryId, amount: a })); if (out.length < 2) return { parts: null };
  const sum = out.reduce((s, p) => s + p.amount, 0); if (Math.abs(sum - amount) > 0.005) return { error: 'The parts must add up to the total' };
  return { parts: out, top: out.reduce((b, p) => (p.amount > b.amount ? p : b)).categoryId };
}
export function applyEdit(t, f, { today }) {
  const r = buildTxn({ ...f, repeat: 'none' }, { today, id: t.id, now: t.createdAt });
  if (r.error) return r;
  const out = { ...t, ...r.txn, id: t.id, createdAt: t.createdAt }; if (!r.txn.shares) delete out.shares; if (f.splitPct === undefined && !('splitPct' in r.txn)) delete out.splitPct;
  if (!f.fx) delete out.fx;
  // a split stays only while the total and the category it shows under are unchanged; a new split replaces it; parts: null removes it
  if (f.parts === null || (f.parts === undefined && t.parts && (Math.abs((Number(out.amount) || 0) - (Number(t.amount) || 0)) > 0.005 || (f.categoryId && f.categoryId !== t.categoryId)))) delete out.parts;
  if (!(r.scope === 'shared' && out.type === 'expense') || t.settled === undefined) delete out.settled; else out.settled = t.settled;
  return { txn: out, scope: r.scope };
}
