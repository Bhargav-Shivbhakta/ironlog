// Golden: the calendar maths, bills, forecast, snapshot and upcoming list equal the live app (apps/budget.html), on many inputs, in three time zones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveWith, haveLive, setZone, ZONES, rng } from './live.js';
import { randomBook, TODAYS } from './fixtures.js';
import * as D from '../dates.js';
import * as B from '../bills.js';
import * as R from '../recurring.js';
import * as M from '../month.js';
import * as W from '../wealth.js';
import { ordinal } from '../core.js';

const opt = { skip: !haveLive };
let n = 0; export const count = () => n;
process.on('exit', () => console.log('# golden comparisons (calendar):', n));
const same = (a, b, m) => { n++; assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); };

test('golden recurDate / recurNext / billStepDate / ordinal / summary: month ends, leap years, every frequency', opt, () => {
  const L = liveWith({}, '2026-06-15', 'Bhargav');
  const starts = ['2024-01-29', '2024-01-30', '2024-01-31', '2024-02-29', '2026-03-31', '2025-12-31', '2026-02-28', '2026-05-15', '2023-10-01', 'bad', ''];
  for (const s of starts) for (const f of ['weekly', 'biweekly', 'monthly', 'yearly', 'x']) for (let k = 0; k < 30; k++) same(D.recurDate(s, f, k), L.recurDate(s, f, k), `${s} ${f} ${k}`);
  for (const s of starts.slice(0, 8)) for (const f of ['weekly', 'biweekly', 'monthly', 'yearly']) for (const end of ['', '2026-01-01', '2030-01-01']) for (const ni of [0, 3, 40]) { const r = { startDate: s, freq: f, nextIndex: ni, endDate: end }; same(D.recurNext(r), L.recurNext(r)); same(R.summary(r), L.recurSummary(r)); }
  for (const s of ['2026-01-31', '2026-02-28', '2025-11-30', '2024-12-15']) for (const m of [-12, -3, -1, 0, 1, 3, 6, 12, 14]) for (const d of [1, 15, 28, 29, 30, 31]) same(D.billStepDate(s, m, d), L.billStepDate(s, m, d));
  for (let i = 0; i < 125; i++) same(ordinal(i), L.ordinal(i));
});
test('golden bill status, label, due date, days away, occurrences: 12 calendar days x 3 zones x random bills', opt, () => {
  for (const tz of ZONES) { setZone(tz);
    for (const today of TODAYS) for (let seed = 1; seed <= 6; seed++) {
      const book = randomBook(seed, today), L = liveWith(book, today, 'Bhargav');
      same(L.todayStr(), today, 'the sandbox clock reads ' + today + ' in ' + tz);
      for (const sc of ['personal', 'shared']) for (const b of book[sc].bills) {
        same(B.isMonthly(b), L.billIsMonthly(b)); same(B.dueDayNow(b, today), L.billDueDayNow(b)); same(B.dueDate(b, today), L.billDueDate(b)); same(B.daysAway(b, today), L.billDaysAway(b));
        const st = B.status(b, today); same(st, L.billStatus(b)); same(B.statusLabel(st, b, today), L.billStatusLabel(st, b));
        for (const days of [30, 90]) same(B.occurrences(b, days, today), L.billOccurrences(b, days));
      }
      for (const dd of [null, 0, 1, 15, 28, 29, 30, 31]) for (const days of [1, 30, 90, 400]) same(D.occurrencesByDueDay(dd, days, today), L.occurrencesByDueDay(dd, days));
      for (const sc of ['personal', 'shared']) for (const i of book[sc].income) for (const days of [30, 90]) same(D.occurrencesWithin(i.nextDate, i.frequency, days, today), L.occurrencesWithin(i.nextDate, i.frequency, days));
    }
  }
});
test('golden due-day dates, income dates, end of month', opt, () => {
  setZone('UTC'); const L = liveWith({}, '2026-06-15', 'Bhargav');
  for (const day of [1, 15, 28, 29, 30, 31]) for (const [f, t] of [['2026-01-01', '2026-12-31'], ['2026-02-15', '2026-03-15'], ['2025-12-20', '2027-01-10'], ['2024-01-31', '2024-06-30']]) same(D.datesByDueDay(day, f, t), L.datesByDueDay(day, f, t));
  const r = rng(9);
  for (let i = 0; i < 300; i++) { const nd = D.addDays('2026-01-01', Math.floor(r() * 400) - 100), fr = ['Monthly', 'Biweekly', 'Weekly', 'One-time', 'Never'][Math.floor(r() * 5)], f = D.addDays('2026-03-01', Math.floor(r() * 60)), t = D.addDays(f, Math.floor(r() * 120)); same(D.incomeDates({ nextDate: nd, frequency: fr }, f, t), L.incomeDates({ nextDate: nd, frequency: fr }, f, t), `${nd} ${fr}`); }
  same(D.incomeDates({ frequency: 'Monthly' }, '2026-01-01', '2026-12-31'), L.incomeDates({ frequency: 'Monthly' }, '2026-01-01', '2026-12-31'));
  for (const t of TODAYS) { const L2 = liveWith({}, t, 'Bhargav'); same(D.endOfMonth(t), L2.endOfMonthStr()); }
});
test('golden upcoming list, money snapshot ("left to spend"), forecast 30 and 90 days', opt, () => {
  for (const tz of ZONES) { setZone(tz);
    for (const today of TODAYS) for (let seed = 11; seed <= 16; seed++) {
      const book = randomBook(seed, today), L = liveWith(book, today, 'Bhargav'), cn = (sc, id) => 'cat:' + sc + ':' + id;
      const end = D.endOfMonth(today);
      same(M.upcomingEvents(book, today, end, today, cn), L.upcomingEvents(today, end), 'upcoming ' + today);
      same(M.upcomingEvents(book, D.addDays(today, 3), D.addDays(today, 60), today, cn), L.upcomingEvents(D.addDays(today, 3), D.addDays(today, 60)));
      const s = M.moneySnapshot(book, today, cn), ls = L.moneySnapshot();
      for (const k of ['bank', 'inSum', 'outSum', 'left', 'daysLeft', 'end']) same(s[k], ls[k], k + ' ' + today);
      same(s.ev, ls.ev); same(s.accts.map((a) => a.id), ls.accts.map((a) => a.id));
      for (const days of [30, 90]) same(M.computeForecast(book, days, today), L.computeForecast(days), 'forecast ' + days);
      for (const sc of ['personal', 'shared']) for (const a of book[sc].accounts) same(M.accountIncluded(a, book.prefs), L.accountIncluded(a));
    }
  }
});
test('golden debts due soon, accounts maturing soon, shared balance, month sums', opt, () => {
  for (const tz of ZONES) { setZone(tz);
    for (const today of TODAYS) for (let seed = 21; seed <= 26; seed++) {
      const book = randomBook(seed, today), L = liveWith(book, today, 'Bhargav');
      for (const w of [0, 5, 30, 45]) { same(W.debtsDueSoon(book, w, today).map((d) => d.id), L.debtsDueSoon(w).map((d) => d.id), 'debts ' + w + ' ' + today); same(W.accountsMaturingSoon(book, w, today).map((a) => a.id), L.accountsMaturingSoon(w).map((a) => a.id)); }
      const S = book.shared.transactions, key = today.slice(0, 7);
      for (const me of ['Bhargav', 'Anusha']) {
        const L2 = liveWith(book, today, me);
        const live = L2.sharedBalance(); const mine = (me === 'Bhargav' ? 1 : -1) * live;
        // the live app is written for Bhargav (positive = Anusha owes Bhargav); the engine's positive = the other person owes me
        same(Math.round((await_sb(S, me)) * 100) / 100, Math.round(mine * 100) / 100, 'sharedBalance ' + me);
        same(M.monthMyShareShared(S, key, me), L2.monthMyShareShared(key));
        for (const t of S) same(M.myShareOf(t, me), L2.myShareOf(t));
      }
      for (const sc of ['personal', 'shared']) { same(M.monthSpend(book[sc].transactions, key), L.monthSpend(book[sc].transactions, key)); same(M.monthIncome(book[sc].transactions, key), L.monthIncome(book[sc].transactions, key)); for (const c of book[sc].categories) same(M.categorySpend(book[sc].transactions, c.id, key), (L.personalTransactions, L.categorySpendThisMonth(sc, c.id))); }
    }
  }
});
import { sharedBalance } from '../shared.js';
function await_sb(S, me) { return sharedBalance(S, me); }
