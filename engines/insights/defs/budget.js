// Budget insights B1 to B4 (analytics-ten.md §3.3). Money is never shared with a partner (sharing model). No chart: B1's pace is a number pair.
import { RULES } from '../config.js';
import { plural, nm } from '../wording.js';
import { pace } from '../../budget/pace.js';

const R = RULES.budget, money = (n) => Math.round(n).toLocaleString('en-US');
const act = (id, label, params) => ({ id, label, params: params || {} });

// data.budget = {limit, spent, categories:[{name, limit, spent}]}   (this month, plan so far in `limit`)
export const B1 = {
  id: 'B1', app: 'budget', topic: 'This month', question: 'Am I on plan this month?',
  inputs: [{ key: 'budget', kinds: ['transactions', 'budgetCategories'] }], privacy: { partner: 'never' }, min: R,
  measure(data, ctx) {
    const b = data.budget;
    if (!b || !(b.limit > 0)) return { needs: 'A monthly plan' };
    const day = +ctx.today.slice(8);
    if (day < R.minDay) return { needs: plural(R.minDay - day, 'more day into the month', 'more days into the month') };
    const p = pace({ limit: b.limit, spent: b.spent, today: ctx.today }), cats = (b.categories || []).map((c) => Object.assign({ over: c.spent - c.limit * day / p.days }, c));
    const worst = cats.slice().sort((a, c) => c.over - a.over)[0] || null, best = cats.slice().sort((a, c) => a.over - c.over)[0] || null;
    return { p, amount: Math.round(p.amount), worst, best, cats, n: day };
  },
  outcomes: [
    { id: 'under', when: (f) => f.p.under, headline: 'You are on plan this month.', support: 'Spending is behind the pace you set.', action: (f) => (f.worst && f.worst.over > 0 ? act('budget.move', 'Move ' + Math.round(Math.min(f.amount, f.worst.over)) + ' to ' + nm(f.worst.name), { to: nm(f.worst.name) }) : act('budget.open', 'Open your budget')) },
    { id: 'over', when: () => true, headline: 'Spending is ahead of plan.', support: 'A small move now keeps the month on track.', action: (f) => (f.best ? act('budget.move', 'Move ' + Math.round(Math.min(f.amount, Math.max(0, -f.best.over))) + ' from ' + nm(f.best.name), { from: f.best.name }) : act('budget.open', 'Open your budget')) },
  ],
  why: (f) => ({ numbers: [{ label: f.p.under ? 'Under plan' : 'Over plan', value: money(f.amount), note: f.p.daysLeft + ' days left', app: 'budget' }],
    tables: [{ title: 'By category', cols: ['Category', 'Spent', 'Plan so far'], rows: f.cats.map((c) => [c.name, money(c.spent), money(c.spent - c.over)]) }], note: 'Plan so far is the monthly plan up to today.' }),
  basis: (f) => 'From ' + f.n + ' days of this month.',
};
// data.bills = {items:[{name, amount, due}], free}   (due before the next payday)
export const B2 = {
  id: 'B2', app: 'budget', topic: 'Bills', question: 'Will I make rent and bills before payday?',
  inputs: [{ key: 'bills', kinds: ['bills', 'recurring', 'incomeSources'] }], privacy: { partner: 'never' }, min: {},
  measure(data) {
    const b = data.bills; if (!b || !b.items || !b.items.length) return { needs: 'A bill or recurring payment' };
    const due = b.items.reduce((s, x) => s + x.amount, 0);
    return { items: b.items, due, free: b.free, ok: b.free >= 0, n: b.items.length };
  },
  outcomes: [
    { id: 'covered', when: (f) => f.ok, headline: 'Your bills are covered.', support: 'You have money to spare before payday.', action: act('budget.markPaid', 'Mark paid') },
    { id: 'tight', when: () => true, headline: 'Money is tight before payday.', support: 'Your bills come to more than you have.', action: act('budget.openBills', 'See your bills') },
  ],
  why: (f) => ({ numbers: [{ label: 'Bills due', value: money(f.due), app: 'budget' }, { label: 'Free', value: money(f.free), app: 'budget' }],
    tables: [{ title: 'Due before payday', cols: ['Bill', 'Amount', 'Due'], rows: f.items.map((x) => [x.name, money(x.amount), x.due]) }], note: '' }),
  basis: (f) => 'From ' + plural(f.n, 'bill', 'bills') + '.',
};
// data.month = {thisMonth, usual (average of the last 3 full months), months, top:{name, change}}
export const B3 = {
  id: 'B3', app: 'budget', topic: 'Usual', question: 'Is this month normal?',
  inputs: [{ key: 'month', kinds: ['transactions'] }], privacy: { partner: 'never' }, min: R,
  measure(data) {
    const m = data.month; if (!m || !(m.months >= 0)) return { needs: 'Three full months of spending' };
    if (m.months < R.minMonths) return { needs: plural(R.minMonths - m.months, 'more full month', 'more full months') };
    return { m, change: (m.thisMonth - m.usual) / m.usual, n: m.months };
  },
  outcomes: [
    { id: 'normal', when: (f) => Math.abs(f.change) <= R.usualBand, headline: 'This is a normal month.', support: 'Spending is close to your usual.', action: act('budget.reviewSubs', 'Review subscriptions') },
    { id: 'high', when: (f) => f.change > 0, headline: 'Spending is higher than usual.', support: (f) => (f.m.top ? nm(f.m.top.name, 20) + ' is the main reason.' : 'A few things cost more.'), action: act('budget.reviewSubs', 'Review subscriptions') },
    { id: 'low', when: () => true, headline: 'A lighter month than usual.', support: 'You spent less than you normally do.', action: act('budget.open', 'Open your budget') },
  ],
  why: (f) => ({ numbers: [{ label: 'This month', value: money(f.m.thisMonth), app: 'budget' }, { label: 'Your usual', value: money(f.m.usual), app: 'budget' }],
    tables: [{ title: 'This month against your usual', cols: ['', 'Spent'], rows: [['This month', money(f.m.thisMonth)], ['Your usual', money(f.m.usual)]] }], note: '' }),
  basis: (f) => 'From ' + f.n + ' full months.',
};
// data.saving = {saved, goal, perMonth, months, plannedByNow}
export const B4 = {
  id: 'B4', app: 'budget', topic: 'Saving', question: 'Am I saving what I planned?',
  inputs: [{ key: 'saving', kinds: ['accounts', 'transactions'] }], privacy: { partner: 'never' }, min: R,
  measure(data) {
    const s = data.saving; if (!s || !(s.goal > 0)) return { needs: 'A savings goal' };
    if (s.months < R.minSavingMonths) return { needs: plural(R.minSavingMonths - s.months, 'more month of saving', 'more months of saving') };
    return { s, ahead: s.saved >= s.plannedByNow, n: s.months };
  },
  outcomes: [
    { id: 'ahead', when: (f) => f.ahead, headline: 'Your savings are ahead of plan.', support: 'Keep going at the same pace.', action: act('budget.addSaving', 'Add 50 this month', { amount: 50 }) },
    { id: 'behind', when: () => true, headline: 'Savings are a little behind.', support: 'A small top-up gets you back on track.', action: act('budget.addSaving', 'Add 50 this month', { amount: 50 }) },
  ],
  why: (f) => ({ numbers: [{ label: 'Saved', value: money(f.s.saved), app: 'budget' }, { label: 'Goal', value: money(f.s.goal), app: 'budget' }],
    tables: [{ title: 'Saving progress', cols: ['', 'Amount'], rows: [['Saved', money(f.s.saved)], ['Planned by now', money(f.s.plannedByNow)], ['Goal', money(f.s.goal)]] }], note: '' }),
  basis: (f) => 'From ' + f.n + ' months.',
};
export const BUDGET = [B1, B2, B3, B4];
