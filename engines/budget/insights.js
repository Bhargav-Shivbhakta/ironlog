// Budget insight cards B1 to B4: ONE source, engines/insights/defs/budget.js (decision b). Budget only turns its own book into the data those cards read,
// with the Insights engine's own adapters (engines/insights/adapters/home.js), so the Home screen and the Budget sheet show the same cards.
import { createInsights } from '../insights/index.js';
import { BUDGET, B1, B2, B3, B4 } from '../insights/defs/budget.js';
import { budgetInput, billsInput, monthInput, savingInput } from '../insights/adapters/home.js';
import { myShareOf, accountIncluded } from './month.js';
import { ACCOUNT_TYPES } from './core.js';

export { B1, B2, B3, B4 };
export const DEFS = BUDGET;
export const createBudgetInsights = (opts) => createInsights(BUDGET, opts);
// book = {personal:{transactions, categories, bills, accounts, income}, shared:{same}, prefs} (engines/budget/month.js)
// opt = {me, goals}: with `me` a shared expense counts as your part only (the same "spent" as the widget); goals are the Goals from the settings record.
export function dataFromBook(book, today, { me = null, goals = [] } = {}) {
  const all = (k) => [].concat((book.personal || {})[k] || [], (book.shared || {})[k] || []);
  const mine = (t, scope) => (scope === 'shared' && me && t.type === 'expense' ? { ...t, amount: myShareOf(t, me) } : t);
  const txns = [].concat(((book.personal || {}).transactions || []).map((t) => mine(t, 'personal')), ((book.shared || {}).transactions || []).map((t) => mine(t, 'shared')));
  const cats = all('categories').concat(all('incomeCats').map((c) => ({ ...c, kind: 'income' }))), names = {}; cats.forEach((c) => { names[c.id] = c.name; });
  const known = (a) => ACCOUNT_TYPES.includes(a.type) || !!(book.prefs && book.prefs.acct && book.prefs.acct[a.id] !== undefined);          // an account Budget made says if it counts; a bare record from elsewhere keeps the old rule
  const accounts = all('accounts').map((a) => (known(a) ? { ...a, include: accountIncluded(a, book.prefs) } : a));
  return { budget: budgetInput(txns, all('categories'), today), bills: billsInput(all('bills'), all('income').concat(all('incomeSources')), accounts, today), month: monthInput(txns, today, names), saving: savingInput(accounts, today, goals) };
}
