// Budget constants and the small shared helpers (money text, defaults, tab labels). Ported from apps/budget.html; see test/golden-core.test.js.
export const CATEGORY_COLORS = ['#AD7B20', '#2A78D6', '#A8517A', '#2F7C5A', '#B8493F', '#7A5817', '#5C8A6E', '#4A5ED6', '#C9922E', '#B25C78'];
export const DEFAULT_PERSONAL_CATEGORIES = ['Rent / Mortgage', 'Utilities', 'Groceries', 'Dining out', 'Transport', 'Subscriptions', 'Fun', 'Shopping', 'Health', 'Misc'];
export const DEFAULT_SHARED_CATEGORIES = ['Rent / Mortgage', 'Utilities', 'Shared groceries', 'Household', 'Shared subscriptions', 'Misc'];
export const INCOME_CATS = [
  { id: 'inc-paycheck', name: 'Paycheck', color: '#2E7D5B' }, { id: 'inc-freelance', name: 'Freelance', color: '#3F6FA3' },
  { id: 'inc-interest', name: 'Interest & dividends', color: '#7C5C9E' }, { id: 'inc-refund', name: 'Refund', color: '#B07D1E' },
  { id: 'inc-gift', name: 'Gift', color: '#A8517A' }, { id: 'inc-other', name: 'Other income', color: '#7A7A72' }];
export const RECUR_LABEL = { weekly: 'Every week', biweekly: 'Every 2 weeks', monthly: 'Every month', yearly: 'Every year' };
export const BILL_MONTHS = { monthly: 1, quarterly: 3, semiannual: 6, yearly: 12 };
export const BILL_FREQ_LABEL = { monthly: 'Every month', quarterly: 'Every 3 months', semiannual: 'Every 6 months', yearly: 'Every year' };
export const OV_SECTIONS = [['snapshot', 'Money snapshot (left to spend)'], ['accounts', 'Your accounts'], ['budgets', 'Budgets and categories'], ['charts', 'Spending charts']];
export const ACCOUNT_TYPES = ['Checking', 'Savings', 'HYSA', 'CD', 'Credit card', 'Loan', 'Investment'];
export const INCLUDED_BY_DEFAULT = ['Checking', 'Savings', 'HYSA'];

export const ordinal = (n) => { const v = n % 100; return n + ((v >= 11 && v <= 13) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th')); };
export const num = (v) => Number(v) || 0;
export const round2 = (v) => Math.round(v * 100) / 100;
// "$1,234.50", a true minus sign for negatives that do not round to zero (as the live fmtMoney); the symbol follows the currency code
export function fmtMoney(n, { locale = 'en-US', currency = 'USD' } = {}) {
  n = Number(n) || 0;
  const nf = new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'narrowSymbol' });
  const parts = nf.formatToParts(Math.abs(n));
  const sym = (parts.find((p) => p.type === 'currency') || { value: '$' }).value;
  const digits = nf.resolvedOptions().maximumFractionDigits;
  const body = Math.abs(n).toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return (n < 0 && Math.round(Math.abs(n) * 100) > 0 ? '\u2212' : '') + sym + body;
}
export const monthLabel = (key, locale = 'en-US') => { const [y, m] = key.split('-'); return new Date(Date.UTC(+y, +m - 1, 1)).toLocaleDateString(locale, { month: 'short', timeZone: 'UTC' }); };
export const seedCategories = (names, uid) => names.map((name, i) => ({ id: uid(), name, budget: 0, color: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }));
