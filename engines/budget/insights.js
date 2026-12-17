// Budget insight cards B1 to B4: ONE source, engines/insights/defs/budget.js (decision b). Budget only turns its own book into the data those cards read,
// with the Insights engine's own adapters (engines/insights/adapters/home.js), so the Home screen and the Budget sheet show the same cards.
import { createInsights } from '../insights/index.js';
import { BUDGET, B1, B2, B3, B4 } from '../insights/defs/budget.js';
import { budgetInput, billsInput, monthInput, savingInput } from '../insights/adapters/home.js';

export { B1, B2, B3, B4 };
export const DEFS = BUDGET;
export const createBudgetInsights = (opts) => createInsights(BUDGET, opts);
// book = {personal:{transactions, categories, bills, accounts, income}, shared:{same}} (engines/budget/month.js)
export function dataFromBook(book, today) {
  const all = (k) => [].concat((book.personal || {})[k] || [], (book.shared || {})[k] || []);
  const txns = all('transactions'), accounts = all('accounts');
  return { budget: budgetInput(txns, all('categories'), today), bills: billsInput(all('bills'), all('income').concat(all('incomeSources')), accounts, today), month: monthInput(txns, today), saving: savingInput(accounts, today) };
}
