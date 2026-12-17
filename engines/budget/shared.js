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
