import { splitEqual } from './split.js';
// Shared money between two people (the household): who owes whom, settling. Ported from apps/budget.html (sharedBalance, settleTxn, settleAllShared).
// The live app has the two names written in; here `me` is whoever is looking and the sign is "positive = the other person owes me".
export const expensesWithOwed = (txns) => txns.filter((t) => t.type === 'expense' && t.who && t.owedAmount > 0);
export function sharedBalance(txns, me) {
  let bal = 0;
  expensesWithOwed(txns).filter((t) => !t.settled).forEach((t) => { bal += (t.who === me ? 1 : -1) * t.owedAmount; });
  return Math.round(bal * 100) / 100;
}
export const unsettled = (txns) => expensesWithOwed(txns).filter((t) => !t.settled);
// settle one or all; returns the ids changed (so Undo can put exactly those back) and the new list
export function settle(txns, ids) {
  const set = ids ? new Set(ids) : null, changed = [];
  const out = txns.map((t) => {
    const hit = set ? set.has(t.id) : (t.type === 'expense' && t.who && t.owedAmount > 0);
    if (!hit || t.settled) return t;
    changed.push(t.id); return { ...t, settled: true };
  });
  return { txns: out, changed };
}
export const unsettle = (txns, ids) => txns.map((t) => (ids.indexOf(t.id) >= 0 ? { ...t, settled: false } : t));
export const settledList = (txns) => expensesWithOwed(txns).filter((t) => t.settled);
// the line the widget shows: "Sam owes you $12", "You owe Sam $12" or "All settled with Sam"
export function oweText(bal, partnerName, fmt) {
  return bal > 0 ? `${partnerName} owes you ${fmt(bal)}` : bal < 0 ? `You owe ${partnerName} ${fmt(-bal)}` : `All settled with ${partnerName}`;
}
// Several people: what each other member owes me (positive) or I owe them (negative), from the unsettled shared expenses.
// A record with `shares` ({member: part}) is exact; an older two-person record (owedAmount) counts for the one other member.
export function memberBalances(txns, me, members) {
  const out = {}; members.forEach((m) => { if (m !== me) out[m] = 0; });
  unsettled(txns).forEach((t) => {
    const parts = t.shares || (() => { const o = {}, other = members.find((m) => m !== t.who); if (other) { o[other] = Number(t.owedAmount) || 0; o[t.who] = (Number(t.amount) || 0) - o[other]; } return o; })();
    if (t.who === me) { for (const k of Object.keys(parts)) if (k !== me && k in out) out[k] += Number(parts[k]) || 0; }
    else if (me in parts && t.who in out) out[t.who] -= Number(parts[me]) || 0;
  });
  return Object.keys(out).map((k) => ({ member: k, amount: Math.round(out[k] * 100) / 100 }));
}
export const equalShares = (amount, members, cur) => { const mn = (a) => Math.round(a * 100); const parts = splitEqual(mn(amount), members.length), o = {}; members.forEach((m, i) => { o[m] = parts[i] / 100; }); return o; };
