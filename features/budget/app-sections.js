// The Budget app's screens, as data: one spec per section (list, form, summary, extra buttons). app.js draws and routes them.
// Every section is a sheet opened from the Budget hub ("More" in the month sheet, or the widget's "…" menu); nothing here is a fixed person or plan.
import { ic, esc, btn, money } from './html.js';
import { CATEGORY_COLORS, ACCOUNT_TYPES, BILL_FREQ_LABEL, RECUR_LABEL } from '../../engines/budget/core.js';
import { status, statusLabel, dueDate, isMonthly, buildBill } from '../../engines/budget/bills.js';
import { accountStats, accountsMaturingSoon, interestPreview, investmentStats, debtRows, payoffPlan, debtsDueSoon } from '../../engines/budget/wealth.js';
import { incomeDates } from '../../engines/budget/dates.js';
import { summary as recurSummary } from '../../engines/budget/recurring.js';
import { scoped, L, accountIncluded } from '../../engines/budget/month.js';
import { findRepeats } from '../../engines/budget/subs.js';
import { goalStatus } from '../../engines/budget/goals.js';

const n = (v) => Number(v) || 0, num = (v) => (v === '' || v == null ? '' : String(v));
const $ = (m) => (v, o) => money(v, o, m.sym);
const SCOPES = [['personal', 'Mine'], ['shared', 'Shared']];
const catOpts = (b, scope) => L(b, scope, 'categories').map((c) => [c.id, c.name]);
// a field: {k, label, type: text|money|int|date|select|check, opts, ph, help, show?(f)}
export const SECTIONS = {
  categories: { title: 'Categories', icon: 'tag', kind: 'categories', add: 'Add a category', empty: 'No categories yet.',
    fields: [{ k: 'name', label: 'Name', type: 'text', ph: 'Groceries' }, { k: 'budget', label: 'Monthly budget', type: 'money', help: 'Leave empty for no limit.' }, { k: 'income', label: 'Income category', type: 'check', help: 'Money coming in, not spending.' }, { k: 'color', label: 'Colour', type: 'color' }],
    rows: (m, b) => ['personal', 'shared'].flatMap((sc) => L(b, sc, 'categories').concat(L(b, sc, 'incomeCats').map((c) => ({ ...c, income: true }))).map((c) => ({ id: c.id, scope: sc, t: c.name, sub: `${sc === 'shared' ? 'Shared' : 'Mine'}${c.income ? ' · income' : n(c.budget) ? ' · ' + $(m)(n(c.budget)) + ' a month' : ' · no limit'}`, color: c.color }))),
    toForm: (r) => ({ name: r.name, budget: num(r.budget), income: r.kind === 'income', color: r.color || CATEGORY_COLORS[0] }),
    build: (f, { b, scope }) => (!String(f.name || '').trim() ? { error: 'Name this category' } : { rec: { name: f.name.trim(), budget: f.income ? 0 : n(f.budget), color: f.color || CATEGORY_COLORS[0], kind: f.income ? 'income' : 'spending' } }) },
  bills: { title: 'Bills', icon: 'calendar-clock', kind: 'bills', add: 'Add a bill', empty: 'No recurring bills yet.',
    fields: [{ k: 'name', label: 'Name', type: 'text', ph: 'Internet' }, { k: 'amount', label: 'Amount', type: 'money' }, { k: 'freq', label: 'How often', type: 'select', opts: Object.entries(BILL_FREQ_LABEL) },
      { k: 'dueDay', label: 'Due day of the month', type: 'int', ph: '1 to 31', show: (f) => f.freq === 'monthly' }, { k: 'nextDue', label: 'Next due date', type: 'date', show: (f) => f.freq !== 'monthly' },
      { k: 'categoryId', label: 'Category', type: 'select', optsFn: (b, f) => catOpts(b, f.scope) }, { k: 'auto', label: 'Pay it automatically on its date', type: 'check' }],
    rows: (m, b, today) => scoped(b, 'bills').map((x) => { const st = status(x, today); return { id: x.id, scope: x._scope, t: x.name, sub: `${$(m)(n(x.amount))} · ${statusLabel(st, x, today)}${x._scope === 'shared' ? ' · shared' : ''}`, v: st === 'overdue' ? 'Overdue' : '' }; }),
    toForm: (r) => ({ name: r.name, amount: num(r.amount), freq: r.freq || 'monthly', dueDay: num(r.dueDay), nextDue: r.nextDue || '', categoryId: r.categoryId, auto: !!r.auto }), custom: 'bill' },
  accounts: { title: 'Accounts and CDs', icon: 'wallet', kind: 'accounts', add: 'Add an account', empty: 'No accounts yet. Add one to see money left to spend.',
    fields: [{ k: 'name', label: 'Name', type: 'text', ph: 'Everyday account' }, { k: 'type', label: 'Type', type: 'select', opts: ACCOUNT_TYPES.map((t) => [t, t]) }, { k: 'balance', label: 'Balance', type: 'money' },
      { k: 'apy', label: 'Interest rate (APY %)', type: 'int', ph: '0', show: (f) => ['Savings', 'HYSA', 'CD'].includes(f.type) }, { k: 'term', label: 'Term in months', type: 'int', show: (f) => f.type === 'CD' }, { k: 'maturity', label: 'Matures on', type: 'date', show: (f) => f.type === 'CD' },
      { k: 'compound', label: 'Compounds per year', type: 'select', opts: [['1', 'Yearly'], ['4', 'Quarterly'], ['12', 'Monthly'], ['365', 'Daily']], show: (f) => ['Savings', 'HYSA', 'CD'].includes(f.type) }],
    rows: (m, b, today) => scoped(b, 'accounts').map((a) => ({ id: a.id, scope: a._scope, t: a.name, sub: `${a.type} · ${$(m)(n(a.balance))}${a.maturity ? ' · matures ' + a.maturity : ''}`, v: accountIncluded(a, b.prefs) ? '' : 'Not counted', include: accountIncluded(a, b.prefs) })),
    toForm: (r) => ({ name: r.name, type: r.type || 'Checking', balance: num(r.balance), apy: num(r.apy), term: num(r.term), maturity: r.maturity || '', compound: String(r.compound || 12) }),
    build: (f) => (!String(f.name || '').trim() ? { error: 'Name this account' } : { rec: { name: f.name.trim(), type: f.type || 'Checking', balance: n(f.balance), apy: n(f.apy), term: n(f.term), maturity: f.maturity || '', compound: parseInt(f.compound, 10) || 12 } }),
    summary: (m, b, today) => { const s = accountStats(b), I = $(m), soon = accountsMaturingSoon(b, 30, today); return `<div class="wl"><span class="t"><b>${I(s.total)} in accounts</b><small>${I(s.liquid)} you can reach · net worth ${I(s.netWorth)}</small></span></div>${soon.length ? `<p class="wsub">${esc(soon.map((a) => a.name).join(', '))} ${soon.length > 1 ? 'mature' : 'matures'} within 30 days: renew, move it, or fund a goal.</p>` : ''}`; },
    preview: (m, f) => { const p = interestPreview({ balance: f.balance, apy: f.apy, compound: f.compound, term: f.term }); return p.has ? `After ${f.term} months: ${$(m)(p.fv)} (${$(m)(p.interest)} interest). An estimate.` : ''; } },
  investments: { title: 'Investments', icon: 'chart-column', kind: 'investments', add: 'Add a holding', empty: 'No holdings yet.',
    fields: [{ k: 'name', label: 'Name', type: 'text', ph: 'Index fund' }, { k: 'accountId', label: 'Account', type: 'select', optsFn: (b) => [['', 'No account'], ...scoped(b, 'accounts').map((a) => [a.id, a.name])] }, { k: 'basis', label: 'What you paid (cost basis)', type: 'money' }, { k: 'value', label: 'Worth now', type: 'money' }],
    rows: (m, b) => investmentStats(b).rows.map((h) => ({ id: h.id, scope: h._scope || 'personal', t: h.name, sub: `${$(m)(n(h.value))} · paid ${$(m)(n(h.basis))}`, v: (h.ret >= 0 ? '+' : '') + $(m)(h.ret, { round: 1 }) })),
    toForm: (r) => ({ name: r.name, accountId: r.accountId || '', basis: num(r.basis), value: num(r.value) }),
    build: (f) => (!String(f.name || '').trim() ? { error: 'Name this holding' } : { rec: { name: f.name.trim(), accountId: f.accountId || '', basis: n(f.basis), value: n(f.value) } }),
    summary: (m, b) => { const s = investmentStats(b), I = $(m); return `<div class="wl"><span class="t"><b>${I(s.value)} invested</b><small>${s.ret >= 0 ? 'Up' : 'Down'} ${I(Math.abs(s.ret), { round: 1 })} on ${I(s.basis)} paid. Past results do not predict the future.</small></span></div>`; } },
  income: { title: 'Income', icon: 'circle-check', kind: 'income', add: 'Add income', empty: 'No income yet. Add your pay to plan ahead.',
    fields: [{ k: 'name', label: 'Name', type: 'text', ph: 'Salary' }, { k: 'amount', label: 'Amount each time', type: 'money' }, { k: 'frequency', label: 'How often', type: 'select', opts: ['Monthly', 'Biweekly', 'Weekly', 'One-time'].map((x) => [x, x]) }, { k: 'nextDate', label: 'Next date', type: 'date' }],
    rows: (m, b, today) => scoped(b, 'income').map((i) => ({ id: i.id, scope: i._scope, t: i.name, sub: `${$(m)(n(i.amount))} · ${String(i.frequency || '').toLowerCase()} · next ${incomeDates(i, today, '9999-12-31')[0] || '—'}` })),
    toForm: (r) => ({ name: r.name, amount: num(r.amount), frequency: r.frequency || 'Monthly', nextDate: r.nextDate || '' }),
    build: (f) => (!String(f.name || '').trim() ? { error: 'Name this income' } : !f.nextDate ? { error: 'Pick the next date' } : { rec: { name: f.name.trim(), amount: n(f.amount), frequency: f.frequency || 'Monthly', nextDate: f.nextDate } }) },
  debt: { title: 'Debt', icon: 'target', kind: 'debts', add: 'Add a debt', empty: 'No debts. Nice.', custom: 'payoff',
    fields: [{ k: 'name', label: 'Name', type: 'text', ph: 'Card' }, { k: 'balance', label: 'Balance', type: 'money' }, { k: 'apr', label: 'Interest rate (APR %)', type: 'int' }, { k: 'min', label: 'Minimum payment', type: 'money' }, { k: 'dueDay', label: 'Due day of the month', type: 'int', ph: '1 to 31' }],
    rows: (m, b) => debtRows(b).rows.map((d) => ({ id: d.id, scope: d._scope || 'personal', t: d.name, sub: `${$(m)(n(d.balance))} · ${n(d.apr)}% · minimum ${$(m)(n(d.min))}${d.dueDay ? ' · due day ' + d.dueDay : ''}` })),
    toForm: (r) => ({ name: r.name, balance: num(r.balance), apr: num(r.apr), min: num(r.min), dueDay: num(r.dueDay) }),
    build: (f) => (!String(f.name || '').trim() ? { error: 'Name this debt' } : { rec: { name: f.name.trim(), balance: n(f.balance), apr: n(f.apr), min: n(f.min), dueDay: parseInt(f.dueDay, 10) || 0 } }) },
  recurring: { title: 'Repeats', icon: 'repeat', kind: 'recurring', add: null, empty: 'Nothing repeats yet. Add spending with Repeat, or see the ones Budget found.',
    fields: [], rows: (m, b, today, cl) => scoped(b, 'recurring').map((r) => ({ id: r.id, scope: r._scope, t: r.note || cl.name(r._scope, r.categoryId), sub: `${$(m)(n(r.amount))} · ${recurSummary(r)}${r.paused ? ' · paused' : ''}`, v: r.paused ? 'Paused' : '', pause: true })) },
};
export const ORDER = ['overview', 'categories', 'bills', 'recurring', 'accounts', 'investments', 'income', 'debt', 'goals', 'food', 'repeats', 'tax', 'charts', 'shared', 'receipts', 'bank', 'ai'];
export const TITLES = { overview: ['Overview', 'wallet', 'Snapshot, accounts counted, what shows'], categories: ['Categories', 'tag', 'Budgets, Mine and Shared, income too'], bills: ['Bills', 'calendar-clock', 'Add, edit, pay'], recurring: ['Repeats', 'repeat', 'Pause, resume, delete'],
  accounts: ['Accounts and CDs', 'wallet', 'Balances, interest, maturing'], investments: ['Investments', 'chart-column', 'Holdings, gain or loss'], income: ['Income', 'circle-check', 'Pay and other money in'], debt: ['Debt', 'target', 'Real payoff plan'], goals: ['Goals', 'flag', 'Saving for something'],
  food: ['Food limit', 'apple', 'Read by Diet and Grocery'], repeats: ['Repeats found', 'sparkles', 'Subscriptions in your spending'], tax: ['Tax estimate', 'calculator', 'A simple estimate, not advice'], charts: ['Insights and charts', 'sparkles', 'Plain advice, numbers behind Why?'],
  shared: ['Shared money', 'users', 'Who owes whom, settled'], receipts: ['Receipt photo', 'camera', 'Read a receipt'], bank: ['Bank connection', 'link', 'Link, pick accounts, sync'], ai: ['Recap and "Can we afford it?"', 'message-square', 'In plain words'] };
