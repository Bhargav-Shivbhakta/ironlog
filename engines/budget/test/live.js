// Pull live functions out of gym/index.html (read only) and run them in a sandbox, so golden tests compare against the real code.
import fs from 'node:fs';
import vm from 'node:vm';

export const LIVE_FILE = new URL('../../../apps/budget.html', import.meta.url);
export const haveLive = fs.existsSync(LIVE_FILE);

const prevSig = (src, i) => { let j = i - 1; while (j >= 0 && /\s/.test(src[j])) j--; return j >= 0 ? src[j] : ';'; };
// index of the end of a balanced block starting at the first `open` at or after `from`; skips strings, comments
function endOfBlock(src, from, open = '{', close = '}') {
  let i = src.indexOf(open, from), depth = 0;
  for (; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (c === '/' && n === '/') { i = src.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === '/' && n === '*') { i = src.indexOf('*/', i) + 1; continue; }
    if (c === '/' && (/[(,=:[!&|?{};]/.test(prevSig(src, i)) || /\breturn\s*$/.test(src.slice(Math.max(0, i - 8), i)))) { for (i++; i < src.length && src[i] !== '/'; i++) { if (src[i] === '\\') i++; else if (src[i] === '[') { for (i++; src[i] !== ']'; i++) if (src[i] === '\\') i++; } } continue; }
    if (c === "'" || c === '"' || c === '`') { const q = c; for (i++; i < src.length && src[i] !== q; i++) if (src[i] === '\\') i++; continue; }
    if (c === open) depth++;
    else if (c === close && --depth === 0) return i + 1;
  }
  throw new Error('unbalanced');
}
export function extract(src, name) {
  const re = new RegExp(`(?:^|\\n)[ \\t]*((?:async )?function ${name}\\s*\\(|const ${name}\\s*=)`);
  const m = re.exec(src); if (!m) throw new Error('live source not found: ' + name);
  const start = m.index + m[0].length - m[1].length;
  if (m[1].startsWith('const')) { const open = src.indexOf('=', start); const ch = src.slice(open + 1).trimStart()[0]; if (ch !== '[' && ch !== '{') return src.slice(start, src.indexOf(';', open) + 1); const b = ch === '[' ? ['[', ']'] : ['{', '}']; const e = endOfBlock(src, open, b[0], b[1]); return src.slice(start, src.indexOf(';', e) + 1); }
  return src.slice(start, endOfBlock(src, start));
}
// names: functions/consts to load, in order. env: extra globals (stubs).
export function loadLive(names, env = {}, file = LIVE_FILE) {
  const src = fs.readFileSync(file, 'utf8'), ctx = vm.createContext({ console, Math, JSON, Set, Date, Object, Array, String, Number, isFinite, parseFloat, parseInt, Promise, ...env });
  const code = names.map((n) => extract(src, n)).join('\n');
  vm.runInContext(code + '\n;globalThis.__names=' + JSON.stringify(names) + ';' + names.map((n) => `globalThis.${n}=${n};`).join(''), ctx);
  return ctx;
}

// ---- Budget helpers ----
// A Date whose "now" is fixed (the live code asks the device clock for today); every other use is the real Date.
export function fixedDate(ms) {
  const Real = Date;
  function D(...a) { return a.length ? new Real(...a) : new Real(ms); }
  D.prototype = Real.prototype; D.now = () => ms; D.UTC = Real.UTC; D.parse = Real.parse;
  return D;
}
// noon on `today` in the process zone (set TZ first)
export const noonOf = (today) => { const [y, m, d] = today.split('-').map(Number); return new Date(y, m - 1, d, 12, 0, 0).getTime(); };
export function setZone(tz) { process.env.TZ = tz; }
export const ZONES = ['America/Los_Angeles', 'UTC', 'Pacific/Auckland'];
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// a DOM stand-in good enough for the live render functions: elements remember innerHTML and values
export function fakeDom(values = {}, actives = {}) {
  const els = {}; const el = (id) => (els[id] = els[id] || { id, innerHTML: '', textContent: '', value: values[id] ?? '', checked: false, style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, querySelectorAll: () => [], querySelector: () => null, addEventListener() {}, setAttribute() {}, hidden: false, open: false });
  const document = { getElementById: el, querySelectorAll: () => [], querySelector: (s) => (actives[s] ? { dataset: actives[s] } : null), createElement: () => el('x' + Math.random()) };
  return { document, els };
}
export const LIVE_NAMES = ['pad2', 'todayStr', 'monthKey', 'thisMonthKey', 'ordinal', 'recurDate', 'recurNext', 'recurSummary', 'billStepDate', 'billIsMonthly', 'billDueDayNow', 'billDueDate', 'billDaysAway', 'billStatus', 'billStatusLabel',
  'billOccurrences', 'occurrencesByDueDay', 'occurrencesWithin', 'datesByDueDay', 'incomeDates', 'ymd', 'addDaysStr', 'endOfMonthStr', 'upcomingEvents', 'moneySnapshot', 'accountIncluded', 'computeForecast', 'monthSpend', 'monthIncome',
  'categorySpendThisMonth', 'myShareOf', 'monthMyShareShared', 'sharedExpensesWithOwed', 'sharedBalance', 'debtsDueSoon', 'accountsMaturingSoon', 'bracketTax', 'ltcgTax', 'childTaxCredit', 'computeTaxReturn', 'allDebts', 'allAccounts', 'allIncome',
  'recurFor', 'txnsFor', 'billsFor', 'fmtMoney', 'escapeHtml'];
export const LIVE_CONSTS = ['BILL_MONTHS', 'BILL_FREQ_LABEL', 'RECUR_LABEL', 'TAX_RATES', 'TAX_TABLES', 'CATEGORY_COLORS', 'DEFAULT_PERSONAL_CATEGORIES', 'DEFAULT_SHARED_CATEGORIES', 'INCOME_CATS'];
// a sandbox with the live Budget code, its state set from a book, the clock fixed to noon of `today` in the current process zone
export function liveWith(book, today, me, extra = {}, names = LIVE_NAMES) {
  const g = (sc, k) => (book[sc] && book[sc][k]) || [];
  const env = { Date: fixedDate(noonOf(today)), activeProfile: me, budgetPrefs: book.prefs || { acct: {} }, catName: (sc, id) => 'cat:' + sc + ':' + id, uid: (() => { let n = 0; return () => 'u' + ++n; })(),
    personalTransactions: g('personal', 'transactions'), sharedTransactions: g('shared', 'transactions'), personalCategories: g('personal', 'categories'), sharedCategories: g('shared', 'categories'),
    personalBills: g('personal', 'bills'), sharedBills: g('shared', 'bills'), personalDebts: g('personal', 'debts'), sharedDebts: g('shared', 'debts'), personalAccounts: g('personal', 'accounts'), sharedAccounts: g('shared', 'accounts'),
    personalInvestments: g('personal', 'investments'), sharedInvestments: g('shared', 'investments'), personalIncome: g('personal', 'income'), sharedIncome: g('shared', 'income'), personalRecurring: g('personal', 'recurring'), sharedRecurring: g('shared', 'recurring'),
    personalIncomeCats: null, sharedIncomeCats: null, ...extra };
  const ctx = loadLive(names, env);
  // the live consts are loaded as separate statements
  const src = fs.readFileSync(LIVE_FILE, 'utf8'); const consts = LIVE_CONSTS.map((n) => extract(src, n)).join('\n');
  vm.runInContext(consts + ';' + LIVE_CONSTS.map((n) => `globalThis.${n}=${n};`).join(''), ctx);
  return ctx;
}
