// Golden part 2: the numbers on each screen, the transaction record, the list filter, "Needs you", the tax estimate and the repeat / auto-pay log equal the live app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveWith, haveLive, setZone, ZONES, rng, fakeDom, loadLive } from './live.js';
import { randomBook, TODAYS } from './fixtures.js';
import * as D from '../dates.js';
import * as M from '../month.js';
import * as W from '../wealth.js';
import * as T from '../tax.js';
import * as TX from '../txn.js';
import * as R from '../recurring.js';
import * as Q from '../queue.js';
import * as S from '../shared.js';
import { fmtMoney, seedCategories, CATEGORY_COLORS, DEFAULT_PERSONAL_CATEGORIES, DEFAULT_SHARED_CATEGORIES, INCOME_CATS, BILL_MONTHS, RECUR_LABEL } from '../core.js';

const opt = { skip: !haveLive };
let n = 0; process.on('exit', () => console.log('# golden comparisons (screens):', n));
const same = (a, b, m) => n++ && 0 || assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m);
const unesc = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const grab = (html, cls) => [...html.matchAll(new RegExp(`class="${cls}">(.*?)</div>`, 'g'))].map((m) => m[1]);
const withDom = (book, today, me, names, dom, extra = {}) => liveWith(book, today, me, { ...dom, lucide: undefined, window: {}, confirm: () => true, renderRecurring() {}, renderTodaySnapshot() {}, renderTodayUpcoming() {}, showTab() {}, toast() {}, ...extra }, names);

test('golden constants and defaults: colours, default categories, income categories, repeat labels, bill months', opt, () => {
  const L = liveWith({}, '2026-06-15', 'Bhargav');
  same(CATEGORY_COLORS, L.CATEGORY_COLORS); same(DEFAULT_PERSONAL_CATEGORIES, L.DEFAULT_PERSONAL_CATEGORIES); same(DEFAULT_SHARED_CATEGORIES, L.DEFAULT_SHARED_CATEGORIES);
  same(INCOME_CATS, L.INCOME_CATS); same(RECUR_LABEL, L.RECUR_LABEL); same(BILL_MONTHS, L.BILL_MONTHS);
  let k = 0; same(seedCategories(DEFAULT_PERSONAL_CATEGORIES, () => 'x' + ++k), Array.from({ length: 10 }, (_, i) => ({ id: 'x' + (i + 1), name: DEFAULT_PERSONAL_CATEGORIES[i], budget: 0, color: CATEGORY_COLORS[i % 10] })));
});
test('golden money text: fmtMoney on many numbers', opt, () => {
  const L = liveWith({}, '2026-06-15', 'Bhargav'), r = rng(5);
  const vals = [0, 0.004, -0.004, 0.005, -0.005, 1, -1, 1234.5, -1234.567, 1e6, 99.995, -99.995, 0.1 + 0.2, null, undefined, NaN, '12.5', 'abc'];
  for (let i = 0; i < 400; i++) vals.push((r() - 0.5) * Math.pow(10, Math.floor(r() * 8)));
  for (const v of vals) same(fmtMoney(v), L.fmtMoney(v), String(v));
});
test('golden tax estimate: 4 filing statuses x many incomes (brackets, gains, self-employment, child credit)', opt, () => {
  const L = liveWith({}, '2026-06-15', 'Bhargav'), r = rng(31); let n = 0;
  same(T.TAX_TABLES, L.TAX_TABLES); same(T.TAX_RATES, L.TAX_RATES);
  for (const filing of Object.keys(T.TAX_TABLES)) for (let i = 0; i < 400; i++) {
    const g = (p) => (r() < p ? 0 : Math.round(r() * Math.pow(10, 3 + Math.floor(r() * 3.5))));
    const f = { year: 2025, filing, wages: g(0.1), freelance: g(0.6), interest: g(0.5), dividends: g(0.6), gains: g(0.6), itemized: g(0.7), dependents: Math.floor(r() * 4), otherCredits: g(0.8), stateRate: Math.round(r() * 100) / 10, withheld: g(0.3) };
    same(T.computeTaxReturn(f), L.computeTaxReturn(f)); n++;
  }
  for (const x of [0, 1, 11925, 11926, 48475, 626350, 1e7]) for (const t of Object.values(T.TAX_TABLES)) { same(T.bracketTax(x, t.brackets), L.bracketTax(x, t.brackets)); same(T.ltcgTax(x, 5000, t.ltcg), L.ltcgTax(x, 5000, t.ltcg)); same(T.childTaxCredit(x * 5, 2, t), L.childTaxCredit(x * 5, 2, t)); }
  assert.ok(n === 1600);
});
test('golden Overview stats, charts, accounts, investments, debts: the same numbers and order the live screens draw', opt, () => {
  setZone('UTC');
  for (const today of TODAYS.slice(0, 8)) for (let seed = 31; seed <= 36; seed++) {
    const book = randomBook(seed, today), me = seed % 2 ? 'Bhargav' : 'Anusha', dom = fakeDom();
    const L = withDom(book, today, me, [...liveNames(), 'renderOverviewStats', 'renderCategoryChart', 'renderTrendChart', 'renderAccountsStats', 'renderInvestments', 'renderDebt', 'catName2', 'monthLabel'].filter((x) => x !== 'catName2'), dom);
    const ov = M.overviewStats(book, today, me); L.renderOverviewStats();
    const v = grab(dom.els['overview-stats'].innerHTML, 'sc-value');
    same(v, [fmtMoney(ov.totalSpent), ov.totalBudget > 0 ? fmtMoney(ov.totalBudget) : '<small>Not set</small>', ov.totalBudget > 0 ? fmtMoney(ov.remaining) : '<small>—</small>', fmtMoney(ov.sharedSpent)], 'overview ' + today);
    // category chart: names (in order) and values
    L.renderCategoryChart(); const html = dom.els['overview-chart-category'].innerHTML, rows = M.categoryChart(book, today);
    same([...html.matchAll(/chart-bar-label">(.*?)<\/div>/g)].map((m) => unesc(m[1])), rows.map((r) => r.name)); same([...html.matchAll(/chart-bar-value">(.*?)<\/div>/g)].map((m) => m[1]), rows.map((r) => fmtMoney(r.amount).replace('.00', '')));
    L.renderTrendChart(); same([...dom.els['overview-chart-trend'].innerHTML.matchAll(/chart-bar-value">(.*?)<\/div>/g)].map((m) => m[1]), M.trend(book, today, me).map((t) => fmtMoney(t.total).replace('.00', '')), 'trend');
    // accounts
    const a = W.accountStats(book); L.renderAccountsStats();
    same(grab(dom.els['accounts-stats'].innerHTML, 'sc-value'), [a.total, a.liquid, a.interest, a.netWorth].map((x) => fmtMoney(x)), 'accounts ' + today);
    const inv = W.investmentStats(book); L.renderInvestments();
    same(grab(dom.els['investments-stats'].innerHTML, 'sc-value'), [fmtMoney(inv.basis), fmtMoney(inv.value), fmtMoney(inv.ret), inv.pct.toFixed(1) + '%'], 'investments');
    const dr = W.debtRows(book); L.renderDebt(); const dh = dom.els['debt-list'].innerHTML;
    if (dr.count) { same([...dh.matchAll(/bill-title">(.*?)(?: <span|<\/div>)/g)].map((m) => m[1]), dr.rows.map((d) => d.name)); same([...dh.matchAll(/~(\d+) mo at min/g)].map((m) => +m[1]), dr.rows.filter((d) => d.months).map((d) => d.months)); same(grab(dh, 'sc-value')[0], fmtMoney(dr.total)); }
    else assert.ok(/No debts tracked/.test(dh));
    for (const sc of ['personal', 'shared']) for (const c of book[sc].categories) { const p = M.catProgress(c, book[sc].transactions, today); same(p.spent, L.categorySpendThisMonth(sc, c.id)); }
  }
});
function liveNames() { return ['pad2', 'todayStr', 'monthKey', 'thisMonthKey', 'monthSpend', 'monthIncome', 'categorySpendThisMonth', 'myShareOf', 'monthMyShareShared', 'fmtMoney', 'escapeHtml', 'allDebts', 'allAccounts', 'allInvestments', 'allIncome', 'allTxns', 'catsFor', 'txnsFor', 'catColor', 'findCat', 'incomeCatsFor', 'catName', 'billsFor']; }
test('golden "Needs you" list: titles, notes, actions', opt, () => {
  for (const tz of ZONES) { setZone(tz);
    for (const today of TODAYS) for (let seed = 41; seed <= 46; seed++) {
      const book = randomBook(seed, today), dom = fakeDom(); const L = withDom(book, today, 'Bhargav', [...liveNames(), 'sharedExpensesWithOwed', 'sharedBalance', 'debtsDueSoon', 'accountsMaturingSoon', 'billIsMonthly', 'billDueDayNow', 'billDueDate', 'billDaysAway', 'billStatus', 'ymd', 'billStepDate', 'renderTodayQueue'].filter((x, i, a) => a.indexOf(x) === i && !['catName'].includes(x) || false), dom, { catName: () => 'x', fmtMoney: undefined });
      L.renderTodayQueue(); const html = dom.els['today-queue'].innerHTML;
      const mine = Q.needsYou(book, today, { me: 'Bhargav', partner: 'Anusha' });
      if (!mine.length) { assert.ok(/Nothing needs you/.test(html)); continue; }
      same([...html.matchAll(/queue-title">(.*?)<\/div>/g)].map((m) => unesc(m[1])), mine.map((i) => i.title), 'titles ' + today); same([...html.matchAll(/queue-sub">(.*?)<\/div>/g)].map((m) => unesc(m[1])), mine.map((i) => i.sub));
      same([...html.matchAll(/class="button secondary"[^>]*>(.*?)<\/button>/g)].map((m) => m[1]), mine.map((i) => i.action));
    }
  }
});
test('golden the transaction the Add form makes (single, shared split, repeat series, validation messages)', opt, () => {
  setZone('UTC'); const r = rng(77); let ran = 0;
  for (let i = 0; i < 400; i++) {
    const today = TODAYS[i % TODAYS.length], scope = r() < 0.5 ? 'personal' : 'shared', type = r() < 0.8 ? 'expense' : 'income';
    const f = { amount: ['12.5', '0', '', 'abc', '99.99', '1000', '7.005', '-3'][Math.floor(r() * 8)], scope, type, categoryId: 'c1', who: scope === 'shared' ? 'Anusha' : '', date: r() < 0.7 ? D.addDays(today, -Math.floor(r() * 9)) : '', note: ['  ', ' lunch ', 'x'][Math.floor(r() * 3)], split: r() < 0.5 ? 'half' : 'exact', owed: ['', '3.25', 'x'][Math.floor(r() * 3)], repeat: r() < 0.7 ? 'none' : ['weekly', 'monthly', 'yearly'][Math.floor(r() * 3)], repeatEnd: r() < 0.5 ? '' : D.addDays(today, Math.floor(r() * 20) - 10) };
    const ids = { 'txn-amount': f.amount, 'txn-category': f.categoryId, 'txn-who': f.who, 'txn-date': f.date, 'txn-note': f.note, 'txn-owed': f.owed, 'txn-repeat': f.repeat, 'txn-repeat-end': f.repeatEnd };
    const toasts = [], dom = fakeDom(ids, { '#txn-scope-toggle button.active': { scope }, '#txn-type-toggle button.active': { type }, '#txn-split-toggle button.active': { split: f.split } });
    const book = { personal: {}, shared: {} };
    const L = withDom(book, today, 'Bhargav', ['pad2', 'todayStr', 'submitTxnForm', 'txnsFor', 'recurFor', 'recurNext', 'recurDate', 'currentTxnScope', 'currentTxnType', 'currentTxnSplit'], dom,
      { editingTxnId: null, editingTxnScope: null, editingRecurId: null, editingRecurScope: null, pendingBillPay: null, saveTxns: async () => {}, saveRecurring: async () => {}, materializeRecurring: async () => 0, markBillPaid: async () => {}, resetTxnForm() {}, renderRecurring() {}, renderOverview() {}, renderTransactions() {}, toast: (m) => toasts.push(m), uid: () => 'ID' });
    return_run(L, () => L.submitTxnForm()).then(() => {});
    const mineR = TX.buildTxn(f, { today, id: 'ID', now: Date.parse(new Date(...[...today.split('-').map(Number)].map((v, j) => (j === 1 ? v - 1 : v)), 12).toISOString()) });
    ran++; pending.push({ L, toasts, mineR, scope, f, today });
  }
  assert.equal(ran, 400);
});
const pending = [];
function return_run(L, fn) { return Promise.resolve().then(fn); }
test('golden (2) the Add form results', opt, async () => {
  await new Promise((r) => setTimeout(r, 50)); let n = 0;
  for (const { L, toasts, mineR, scope, today } of pending) {
    n++;
    if (mineR.error) { same(toasts[0], mineR.error); continue; }
    const live = mineR.series ? (scope === 'personal' ? L.personalRecurring : L.sharedRecurring)[0] : (scope === 'personal' ? L.personalTransactions : L.sharedTransactions)[0];
    const mine = mineR.series || mineR.txn; delete live.createdAt; const m = { ...mine }; delete m.createdAt;
    same(m, live, 'record ' + today);
  }
  assert.ok(n >= 400);
});
test('golden repeating items and auto-pay bills: what gets logged, which dates move on, how many', opt, async () => {
  for (const tz of ZONES) { setZone(tz);
    for (const today of TODAYS) for (let seed = 51; seed <= 58; seed++) {
      const book = randomBook(seed, today), copy = JSON.parse(JSON.stringify(book)), liveBook = JSON.parse(JSON.stringify(book));
      const L = liveWith(liveBook, today, 'Bhargav', { saveTxns: async () => {}, saveRecurring: async () => {}, saveBills: async () => {}, uid: (() => { let k = 0; return () => 'u' + ++k; })() }, ['pad2', 'todayStr', 'monthKey', 'thisMonthKey', 'recurDate', 'recurNext', 'billStepDate', 'billIsMonthly', 'billDueDayNow', 'txnsFor', 'recurFor', 'billsFor', 'materializeRecurring']);
      const made = await L.materializeRecurring();
      let k = 0; const mine = R.materialize(copy, { today, who: 'Bhargav', uid: () => 'u' + ++k, now: Date.now() });
      same(mine.made, made, 'made ' + today);
      for (const sc of ['personal', 'shared']) {
        const live = (a) => JSON.parse(JSON.stringify(a)), k2 = (s) => s.map((t) => ({ ...t, createdAt: 0 }));
        same(k2(mine[sc].txns), k2(live(sc === 'personal' ? L.personalTransactions : L.sharedTransactions)), 'txns ' + sc);
        same(mine[sc].recurring, live(sc === 'personal' ? L.personalRecurring : L.sharedRecurring), 'recurring'); same(mine[sc].bills, live(sc === 'personal' ? L.personalBills : L.sharedBills), 'bills');
      }
    }
  }
});
test('golden list filter and order for the Transactions tab', opt, () => {
  setZone('UTC'); const r = rng(8);
  for (let seed = 61; seed <= 70; seed++) {
    const today = '2026-12-17', book = randomBook(seed, today), cats = (sc, id) => { const c = (book[sc].categories || []).find((x) => x.id === id); return c ? c.name : 'Uncategorized'; };
    for (const scope of ['all', 'personal', 'shared']) for (const q of ['', 'lunch', 'COFFEE', 'groc', 'zzz']) for (const cat of ['', book.personal.categories[0].id]) {
      const dom = fakeDom({ 'txn-filter-scope': scope, 'txn-filter-category': cat, 'txn-search': q });
      const L = withDom(book, today, 'Bhargav', ['renderTransactions', 'escapeHtml', 'fmtMoney'], dom, { catName: cats, otherProfile: (p) => (p === 'Bhargav' ? 'Anusha' : 'Bhargav') });
      L.renderTransactions(); const ids = [...dom.els['transactions-list'].innerHTML.matchAll(/data-txnwrap="([^"]+)"/g)].map((m) => m[1]);
      same(ids, TX.listTxns(book, { scope, category: cat, q }).map((t) => t._scope + ':' + t.id), `${scope}/${q}/${cat}`);
    }
  }
});
test('golden settle one / settle all / unsettle on shared expenses', opt, async () => {
  for (let seed = 71; seed <= 80; seed++) {
    const book = randomBook(seed, '2026-12-17'), live = JSON.parse(JSON.stringify(book)), saved = [];
    const L = liveWith(live, '2026-12-17', 'Bhargav', { saveTxns: async () => saved.push(1), renderShared() {}, renderTodayQueue() {}, toast() {} }, ['sharedExpensesWithOwed', 'settleTxn', 'settleAllShared']);
    const id = book.shared.transactions[3].id; await L.settleTxn(id); const one = S.settle(book.shared.transactions, [id]);
    same(one.txns, L.sharedTransactions, 'settle one');
    await L.settleAllShared(); const all = S.settle(one.txns, null); same(all.txns, L.sharedTransactions, 'settle all');
    same(S.unsettle(all.txns, all.changed).filter((t) => all.changed.includes(t.id)).every((t) => t.settled === false), true);
  }
});
