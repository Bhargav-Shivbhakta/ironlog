// "Needs you": bills overdue / due today / due within 3 days, shared money to settle, debt payments soon, CDs maturing.
// Ported from apps/budget.html renderTodayQueue (the list, not the HTML). `names` maps a person key to a display name.
import { fmtMoney } from './core.js';
import { scoped, L } from './month.js';
import { status, daysAway, isMonthly } from './bills.js';
import { sharedBalance } from './shared.js';
import { debtsDueSoon, accountsMaturingSoon } from './wealth.js';

export function needsYou(book, today, { me, partner, names = {} } = {}) {
  const items = [], nm = (k) => names[k] || k, f = (v) => fmtMoney(v);
  scoped(book, 'bills').forEach((b) => {
    const st = status(b, today), tag = b._scope === 'shared' ? ' · Shared bill' : '', ref = { scope: b._scope, id: b.id };
    if (st === 'overdue') items.push({ kind: 'bill', level: 'urgent', title: b.name + ' is overdue — pay it now', sub: f(b.amount) + tag + ' — ' + (isMonthly(b) ? 'due day ' + b.dueDay : 'was due ' + b.nextDue), action: 'Log payment', ref });
    else if (st === 'today') items.push({ kind: 'bill', level: 'notice', title: b.name + ' is due today', sub: f(b.amount) + tag, action: 'Log payment', ref });
    else if (st === 'upcoming' && daysAway(b, today) <= 3) { const n = daysAway(b, today); items.push({ kind: 'bill', level: 'info', title: b.name + ' is due in ' + n + ' day' + (n === 1 ? '' : 's'), sub: f(b.amount) + tag, action: 'Log payment', ref }); }
  });
  const bal = sharedBalance(L(book, 'shared', 'transactions'), me);
  if (bal !== 0) { const ower = bal > 0 ? partner : me, owed = bal > 0 ? me : partner; items.push({ kind: 'shared', level: 'info', title: nm(ower) + ' owes ' + nm(owed) + ' ' + f(Math.abs(bal)), sub: 'From shared expenses not yet settled.', action: 'Resolve' }); }
  debtsDueSoon(book, 5, today).forEach((d) => items.push({ kind: 'debt', level: 'notice', title: d.name + ' payment due soon', sub: (d.min ? f(d.min) + ' minimum · ' : '') + 'due day ' + d.dueDay, action: 'View', ref: { scope: d._scope, id: d.id } }));
  accountsMaturingSoon(book, 30, today).forEach((a) => items.push({ kind: 'maturity', level: 'info', title: a.name + ' matures soon', sub: 'Matures ' + a.maturity + ' — renew, move it, or fund a goal.', action: 'Open', ref: { scope: a._scope, id: a.id } }));
  return items;
}
