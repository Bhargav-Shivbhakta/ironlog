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
// One transaction split across categories (rating gap 2): t.parts = [{categoryId, amount}] adding up to t.amount; t.categoryId stays the
// biggest part so every older reader still sees one category. catParts gives the parts (or the one category); inCat the amount in one category.
export const catParts = (t) => (Array.isArray(t.parts) && t.parts.length > 1 ? t.parts : [{ categoryId: t.categoryId, amount: Number(t.amount) || 0 }]);
export const inCat = (t, catId) => (Array.isArray(t.parts) && t.parts.length > 1 ? t.parts.reduce((s, p) => s + (p.categoryId === catId ? Number(p.amount) || 0 : 0), 0) : t.categoryId === catId ? Number(t.amount) || 0 : 0);
export const hasCat = (t, catId) => t.categoryId === catId || (Array.isArray(t.parts) && t.parts.some((p) => p.categoryId === catId));
// ---- currency (one per household; formatting everywhere goes through here) ----
// CURRENCIES: the choices on the Currency screen. `locale` only decides grouping and where the symbol goes; the words stay English.
export const CURRENCIES = [['USD', 'US dollar', 'en-US'], ['EUR', 'Euro', 'en-IE'], ['GBP', 'British pound', 'en-GB'], ['CAD', 'Canadian dollar', 'en-CA'], ['AUD', 'Australian dollar', 'en-AU'], ['NZD', 'New Zealand dollar', 'en-NZ'], ['INR', 'Indian rupee', 'en-IN'],
  ['JPY', 'Japanese yen', 'en-US'], ['CHF', 'Swiss franc', 'en-US'], ['SEK', 'Swedish krona', 'en-US'], ['NOK', 'Norwegian krone', 'en-US'], ['DKK', 'Danish krone', 'en-US'], ['MXN', 'Mexican peso', 'en-US'], ['BRL', 'Brazilian real', 'en-US'], ['ZAR', 'South African rand', 'en-US'], ['SGD', 'Singapore dollar', 'en-US'], ['AED', 'UAE dirham', 'en-US']];
const REGION_CUR = { US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', NZ: 'NZD', IN: 'INR', JP: 'JPY', CH: 'CHF', SE: 'SEK', NO: 'NOK', DK: 'DKK', MX: 'MXN', BR: 'BRL', ZA: 'ZAR', SG: 'SGD', AE: 'AED', IE: 'EUR', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', BE: 'EUR', AT: 'EUR', PT: 'EUR', FI: 'EUR' };
// a suggestion from a language tag ("en-GB" -> GBP); null when the region says nothing. It is shown, never saved for you.
export const guessCurrency = (tag) => REGION_CUR[String(tag || '').split(/[-_]/)[1] ? String(tag).split(/[-_]/)[1].toUpperCase() : ''] || null;
const localeOf = (code) => (CURRENCIES.find((c) => c[0] === code) || [])[2] || 'en-US';
// how the quick-add field is named for a screen reader ("Amount in euros")
const CUR_WORDS = { USD: 'dollars', EUR: 'euros', GBP: 'pounds', CAD: 'Canadian dollars', AUD: 'Australian dollars', NZD: 'New Zealand dollars', INR: 'rupees', JPY: 'yen', CHF: 'Swiss francs', SEK: 'Swedish kronor', NOK: 'Norwegian kroner', DKK: 'Danish kroner', MXN: 'Mexican pesos', BRL: 'reais', ZAR: 'rand', SGD: 'Singapore dollars', AED: 'dirhams' };
export const currencyWords = (code = CUR.code) => CUR_WORDS[code] || code;
let CUR = { code: 'USD', locale: 'en-US' };
export const currencyCode = () => CUR.code;
export function setCurrency(code) { const c = String(code || 'USD').toUpperCase(); if (!/^[A-Z]{3}$/.test(c)) return CUR; try { new Intl.NumberFormat('en-US', { style: 'currency', currency: c }); } catch { return CUR; } CUR = { code: c, locale: localeOf(c) }; return CUR; }
// the symbol and the number of decimals of the current currency
export const currencyInfo = (code = CUR.code, locale = localeOf(code)) => { const nf = new Intl.NumberFormat(locale, { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' }); return { code, locale, sym: (nf.formatToParts(1).find((p) => p.type === 'currency') || { value: code }).value, digits: nf.resolvedOptions().maximumFractionDigits }; };
// "$1,234.50", a true minus sign for negatives that do not round to zero (as the live fmtMoney); the symbol, grouping and decimals follow the currency.
// round: whole units (no decimals) for the big numbers.
export function fmtMoney(n, { locale, currency, round = false } = {}) {
  n = Number(n) || 0; const code = currency || CUR.code, loc = locale || (currency ? localeOf(currency) : CUR.locale);
  const nf = new Intl.NumberFormat(loc, { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol' });
  const digits = round ? 0 : nf.resolvedOptions().maximumFractionDigits, f = Math.pow(10, digits), a = Math.round(Math.abs(n) * f) / f;
  const parts = new Intl.NumberFormat(loc, { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(a);
  return (n < 0 && a > 0 ? '\u2212' : '') + parts;
}
export const monthLabel = (key, locale = 'en-US') => { const [y, m] = key.split('-'); return new Date(Date.UTC(+y, +m - 1, 1)).toLocaleDateString(locale, { month: 'short', timeZone: 'UTC' }); };
export const seedCategories = (names, uid) => names.map((name, i) => ({ id: uid(), name, budget: 0, color: CATEGORY_COLORS[i % CATEGORY_COLORS.length] }));
