// Settle up for shared payments (budget-ten #23): who pays whom with the fewest payments, and a link that opens the payment app with the amount filled in.
// Nothing is ever paid or marked settled by a link: the person pays in the other app, comes back, and taps "I paid" (one Undo).
const r2 = (v) => Math.round(v * 100) / 100;
// balances = [{member, amount}] from the viewer's side (positive: they owe me, negative: I owe them). The payments that involve you: [{from, to, amount}].
// (What two other people owe each other is theirs to settle from their own screen.)
export const transfers = (balances, me) => balances.filter((b) => Math.abs(b.amount) > 0.004).map((b) => (b.amount < 0 ? { from: me, to: b.member, amount: r2(-b.amount) } : { from: b.member, to: me, amount: r2(b.amount) }));
export const PROVIDERS = [{ id: 'venmo', name: 'Venmo', hint: 'username' }, { id: 'paypal', name: 'PayPal', hint: 'PayPal.me name' }, { id: 'cashapp', name: 'Cash App', hint: '$cashtag' }, { id: 'copy', name: 'Copy the amount', hint: '' }];
export const cleanHandle = (id, v) => { v = String(v || '').trim().replace(/^@/, '').replace(/^\$/, ''); return /^[A-Za-z0-9._-]{2,40}$/.test(v) ? v : ''; };
const enc = encodeURIComponent;
// the link for one payment, or null when that person has no handle for the provider. Only https links: they open the app on a phone that has it, else the site.
export function payLink(provider, handle, amount, note = 'Budget settle-up', currency = 'USD') {
  const h = cleanHandle(provider, handle), a = r2(amount); if (!h || !(a > 0)) return null;
  if (provider === 'venmo') return `https://venmo.com/${enc(h)}?txn=pay&amount=${a.toFixed(2)}&note=${enc(note)}`;
  if (provider === 'paypal') return `https://www.paypal.me/${enc(h)}/${a.toFixed(2)}${enc(currency)}`;
  if (provider === 'cashapp') return `https://cash.app/$${enc(h)}/${a.toFixed(2)}`;
  return null;
}
export const copyText = (toName, amount, fmt, note = '') => `Pay ${toName} ${fmt(amount)}${note ? ' for ' + note : ''}`;
// which providers the person to pay has a handle for, and the first link
export function options(handles = {}, amount, note, currency) { return PROVIDERS.filter((p) => p.id !== 'copy').map((p) => ({ id: p.id, name: p.name, url: payLink(p.id, handles[p.id], amount, note, currency) })).filter((o) => o.url); }
// the unsettled shared expenses that are only between you and `member` (so "I paid Sam" settles exactly those). Returns {ids, whole}: whole = they are ALL of what you owe or are owed with that person
export function pairIds(txns, me, member) {
  const ids = []; let other = 0;
  txns.filter((t) => t.type === 'expense' && t.who && t.owedAmount > 0 && !t.settled).forEach((t) => {
    const people = new Set([t.who]); if (t.shares) Object.entries(t.shares).forEach(([k, v]) => { if (Number(v) > 0) people.add(k); }); else people.add(t.who === me ? member : me);
    const only = [...people].every((p) => p === me || p === member); if (people.has(member) && people.has(me) && only) ids.push(t.id); else if (people.has(me) && people.has(member)) other++;
  });
  return { ids, whole: other === 0 };
}
