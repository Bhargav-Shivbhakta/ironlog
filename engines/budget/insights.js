// Budget insight cards B1 to B4 (analytics-ten.md §3.3) on the shared Insights engine. Advice first in plain words, numbers behind "Why?".
// Thresholds live in RULES here (the Insights config.js is another folder). Budget cards are never shown to a partner (privacy: never).
import { createInsights } from '../insights/index.js';
import { goalStatus } from './goals.js';
import { daysBetween } from './dates.js';
import { fmtMoney } from './core.js';

export const RULES = { plan: { minDay: 7 }, usual: { minMonths: 3 }, goal: { minContrib: 2 } };
const $ = (v) => fmtMoney(Math.round(v), { locale: 'en-US' }).replace(/\.00$/, '');
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
const money = (v) => '$' + Math.round(Math.abs(v)).toLocaleString('en-US');
const priv = { partner: 'never' };

export const B1 = { id: 'B1', app: 'budget', topic: 'This month', question: 'Am I on plan this month?', inputs: [{ key: 'month', kinds: ['transactions', 'budgetCategories'] }], privacy: priv,
  measure(d, ctx) { const m = d.month; if (!m || !m.hasLimit) return { needs: 'Set a monthly budget' }; if (m.day < RULES.plan.minDay) return { needs: plural(RULES.plan.minDay - m.day, 'more day', 'more days') + ' of the month' };
    const diff = Math.round(m.pace.expected - m.spent), over = m.cats.filter((c) => c.spent > c.budget).sort((a, b) => (b.spent - b.budget) - (a.spent - a.budget))[0], under = m.cats.filter((c) => c.spent < c.budget).sort((a, b) => (b.budget - b.spent) - (a.budget - a.spent))[0];
    return { diff, daysLeft: m.daysLeft, over, under, n: m.day, m }; },
  outcomes: [
    { id: 'on', when: (f) => Math.abs(f.diff) <= Math.max(10, f.m.limit * 0.02), headline: (f) => `You are on plan, with ${plural(f.daysLeft, 'day', 'days')} left.`, support: 'Spending matches the month so far.', action: { id: 'budget.month', label: 'See the month' } },
    { id: 'under', when: (f) => f.diff > 0, headline: (f) => `You are ${money(f.diff)} under plan, ${f.daysLeft} days left.`, support: (f) => (f.over && f.under ? `${f.over.name} is ${money(f.over.spent - f.over.budget)} over; ${f.under.name} is ${money(f.under.budget - f.under.spent)} under.` : 'Keep going like this.'), action: (f) => (f.over && f.under ? { id: 'budget.move', label: `Move ${money(Math.min(40, f.under.budget - f.under.spent))} to ${f.over.name}`.slice(0, 32), params: { from: f.under.id, to: f.over.id } } : { id: 'budget.month', label: 'See the month' }) },
    { id: 'over', when: () => true, headline: (f) => `You are ${money(f.diff)} over plan, ${f.daysLeft} days left.`, support: (f) => (f.over ? `${f.over.name} is ${money(f.over.spent - f.over.budget)} over its limit.` : 'Slow down a little.'), action: (f) => (f.over && f.under ? { id: 'budget.move', label: `Move ${money(Math.min(40, f.under.budget - f.under.spent))} to ${f.over.name}`.slice(0, 32), params: { from: f.under.id, to: f.over.id } } : { id: 'budget.month', label: 'See the month' }) },
  ],
  why: (f) => ({ numbers: [{ label: 'Spent so far', value: money(f.m.spent), app: 'budget' }, { label: 'Plan for today', value: money(f.m.pace.expected), app: 'budget' }], tables: [{ title: 'Categories', cols: ['Category', 'Spent', 'Limit'], rows: f.m.cats.map((c) => [c.name, money(c.spent), money(c.budget)]) }], summary: `Day ${f.m.day} of ${f.m.days}. Plan so far is the limit times the days passed.`, note: '' }),
  basis: (f) => `From ${plural(f.n, 'day', 'days')} of this month.` };

export const B2 = { id: 'B2', app: 'budget', topic: 'Bills', question: 'Will I make my bills before payday?', inputs: [{ key: 'bills', kinds: ['bills', 'incomeSources'] }], privacy: priv,
  measure(d, ctx) { const x = d.bills; if (!x || !x.items || !x.items.length) return { needs: 'Add a bill' }; if (!x.payday) return { needs: 'Add your pay' };
    const before = x.items.filter((i) => !i.paid && i.date <= x.payday), due = before.reduce((s, i) => s + i.amount, 0), free = Math.round(x.balance - due);
    return { due, free, count: before.length, list: before, payday: x.payday, n: x.items.length }; },
  outcomes: [
    { id: 'yes', when: (f) => f.free >= 0, headline: (f) => `Yes. ${money(f.due)} of bills before payday; ${money(f.free)} free.`, support: (f) => (f.count ? `${plural(f.count, 'bill', 'bills')} still to pay.` : 'Nothing left to pay.'), action: (f) => (f.count ? { id: 'budget.needs', label: 'Mark paid' } : { id: 'budget.month', label: 'See the month' }) },
    { id: 'no', when: () => true, headline: (f) => `Short by ${money(-f.free)} before payday.`, support: (f) => `${money(f.due)} of bills are due first.`, action: { id: 'budget.needs', label: 'See the bills' } },
  ],
  why: (f) => ({ numbers: [{ label: 'Bills before payday', value: money(f.due), app: 'budget' }], tables: [{ title: 'Due before payday', cols: ['Bill', 'Date', 'Amount'], rows: f.list.map((i) => [i.name, i.date, money(i.amount)]) }], summary: 'Your balance minus unpaid bills due before the next pay.', note: '' }),
  basis: (f) => `From ${plural(f.n, 'bill', 'bills')}.` };

export const B3 = { id: 'B3', app: 'budget', topic: 'Spending', question: 'Is this month normal?', inputs: [{ key: 'months', kinds: ['transactions'] }], privacy: priv,
  measure(d) { const m = d.months; if (!m || m.past.length < RULES.usual.minMonths) return { needs: plural(RULES.usual.minMonths - (m ? m.past.length : 0), 'more full month', 'more full months') };
    const usual = m.past.reduce((s, x) => s + x.total, 0) / m.past.length, now = m.now, diff = Math.round(now - usual); let top = null;
    (m.cats || []).forEach((c) => { const u = c.past / m.past.length, dd = c.now - u; if (!top || dd > top.d) top = { name: c.name, d: dd }; });
    return { diff, usual, now, top, n: m.past.length }; },
  outcomes: [
    { id: 'normal', when: (f) => Math.abs(f.diff) <= Math.max(20, f.usual * 0.05), headline: 'This month looks like your usual.', support: 'Spending is close to your recent months.', action: { id: 'budget.month', label: 'See the month' } },
    { id: 'up', when: (f) => f.diff > 0, headline: (f) => `About ${money(f.diff)} above your usual.`, support: (f) => (f.top ? `Mostly ${f.top.name}.` : 'Spread over several things.'), action: { id: 'budget.subs', label: 'Review subscriptions' } },
    { id: 'down', when: () => true, headline: (f) => `About ${money(f.diff)} below your usual.`, support: 'A lighter month than your recent ones.', action: { id: 'budget.month', label: 'See the month' } },
  ],
  why: (f) => ({ numbers: [{ label: 'This month', value: money(f.now), app: 'budget' }, { label: 'Your usual', value: money(f.usual), app: 'budget' }], tables: [], summary: 'This month so far, pro-rated, against the average of your last full months.', note: '' }),
  basis: (f) => `From ${plural(f.n, 'full month', 'full months')}.` };

export const B4 = { id: 'B4', app: 'budget', topic: 'Saving', question: 'Am I saving what I planned?', inputs: [{ key: 'goal', kinds: ['settings'] }], privacy: priv,
  measure(d, ctx) { const g = d.goal; if (!g) return { needs: 'Add a savings goal' }; if ((g.contributions || []).length < RULES.goal.minContrib) return { needs: 'Two months of saving' };
    const s = goalStatus(g, ctx.today); return { s, g, n: g.contributions.length, monthsAhead: s.perMonth ? Math.round((s.projected - g.target) / Math.max(1, s.perMonth)) : 0 }; },
  outcomes: [
    { id: 'done', when: (f) => f.s.status === 'done', headline: 'You reached your goal.', support: (f) => f.g.name, action: { id: 'budget.goals', label: 'See goals' } },
    { id: 'ahead', when: (f) => f.s.status === 'ahead', headline: (f) => `Ahead of your ${f.g.name} goal.`, support: (f) => `About ${money(f.s.perMonth)} a month so far.`, action: { id: 'budget.goals', label: 'See goals' } },
    { id: 'track', when: (f) => f.s.status === 'track', headline: (f) => `On track for ${f.g.name}.`, support: (f) => `About ${money(f.s.perMonth)} a month.`, action: { id: 'budget.goals', label: 'See goals' } },
    { id: 'risk', when: () => true, headline: (f) => `Behind on ${f.g.name}.`, support: (f) => `It needs about ${money(f.s.needPerMonth)} a month.`, action: (f) => ({ id: 'budget.goals', label: `Add ${money(Math.max(10, f.s.needPerMonth - (f.s.perMonth || 0)))} this month`.slice(0, 32) }) },
  ],
  why: (f) => ({ numbers: [{ label: 'Saved', value: money(f.g.saved), app: 'budget' }, { label: 'Target', value: money(f.g.target), app: 'budget' }], tables: [], summary: 'Status comes from what you put in each month and the date you set.', note: '' }),
  basis: (f) => `From ${plural(f.n, 'saving', 'savings')}.` };

export const DEFS = [B1, B2, B3, B4];
export const createBudgetInsights = (opts) => createInsights(DEFS, opts);
