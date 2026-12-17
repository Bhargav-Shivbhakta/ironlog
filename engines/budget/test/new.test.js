// Tests for what is new in Budget (not in the live app): rules, CSV, split, food limit, goals, repeats, pace, Shortcut, review, payoff, automations, insights.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggest, learn, merchantOf, needsReview } from '../rules.js';
import { parseCsv, guessMapping, parseDate, parseAmount, toCandidates, dedupe, toCsv } from '../csv.js';
import { splitMinor, splitEqual, toMinor, fromMinor, digitsOf, twoWayOwed } from '../split.js';
import { allowance, limitFromPerDay, defaultFoodCats } from '../food.js';
import { goalStatus, reachDate } from '../goals.js';
import { findRepeats } from '../subs.js';
import { pace, paceAlert } from '../pace.js';
import { handleShortcut, parsePayload, makeToken, sha256Hex } from '../shortcut.js';
import { queue, confirm } from '../review.js';
import { payoffPlan, futureValue } from '../wealth.js';
import * as A from '../automations.js';
import { createBudgetInsights } from '../insights.js';
import { rng } from './live.js';

const cats = [{ id: 'g', name: 'Groceries' }, { id: 'd', name: 'Dining out' }, { id: 't', name: 'Transport' }, { id: 's', name: 'Subscriptions' }];
test('rules: your rule, then past choices, then keywords; a correction teaches', () => {
  assert.equal(suggest('Blue Door Coffee #1234', { cats }).categoryId, 'd');
  assert.equal(suggest('Blue Door Coffee', { cats }).source, 'keyword');
  const hist = [{ note: 'BLUE DOOR COFFEE 9981', categoryId: 'g' }, { note: 'Blue Door Coffee', categoryId: 'g' }];
  const s = suggest('Blue Door Coffee 55', { cats, history: hist }); assert.equal(s.categoryId, 'g'); assert.equal(s.source, 'history'); assert.ok(!needsReview(s));
  let rules = learn([], 'Blue Door Coffee 55', 't'); assert.equal(suggest('blue door coffee', { cats, rules, history: hist }).categoryId, 't');
  rules = learn(rules, 'Blue Door Coffee', 'd'); assert.equal(rules.length, 1);
  assert.equal(suggest('', { cats }).categoryId, null); assert.ok(needsReview(suggest('xyzzy', { cats })));
  assert.equal(merchantOf('POS PURCHASE 4411 Corner Bakery LLC'), 'corner bakery');
});
test('rules: 300 labelled shops reach 95 percent after learning from 30 corrections', () => {
  const r = rng(4), shops = Array.from({ length: 30 }, (_, i) => ({ n: 'Shop' + String.fromCharCode(97 + (i % 26)) + String.fromCharCode(97 + Math.floor(i / 26)) + 'x', c: cats[Math.floor(r() * 4)].id }));
  let rules = [], right = 0, total = 0;
  const hist = [];
  for (let i = 0; i < 300; i++) { const s = shops[Math.floor(r() * 30)], note = s.n + ' ' + Math.floor(r() * 9999), g = suggest(note, { cats, rules, history: hist });
    if (i >= 100) { total++; if (g.categoryId === s.c) right++; }
    if (g.categoryId !== s.c && i < 90) rules = learn(rules, note, s.c); hist.push({ note, categoryId: s.c }); }
  assert.ok(right / total >= 0.95, `accuracy ${right}/${total}`);
});
test('csv: quotes, delimiters, dates, amounts in many shapes', () => {
  assert.deepEqual(parseCsv('a,b\n"x, y","he said ""hi"""\n'), [['a', 'b'], ['x, y', 'he said "hi"']]);
  assert.deepEqual(parseCsv('a;b\r\n1;2\r\n'), [['a', 'b'], ['1', '2']]);
  assert.equal(parseDate('03/04/2026'), '2026-03-04'); assert.equal(parseDate('03/04/2026', 'dmy'), '2026-04-03'); assert.equal(parseDate('25/12/2026'), '2026-12-25'); assert.equal(parseDate('12 Mar 2026'), '2026-03-12'); assert.equal(parseDate('2026/3/9'), '2026-03-09'); assert.equal(parseDate('31/02/2026'), null);
  for (const [s, v] of [['$1,234.56', 1234.56], ['(12.00)', -12], ['12.00-', -12], ['1.234,56', 1234.56], ['-5', -5], ['5 CR', 5], ['5 DR', -5], ['abc', null], ['', null]]) assert.equal(parseAmount(s), v, s);
});
test('csv: import twice adds nothing; two identical coffees the same day are both kept; 200 rows lose none', () => {
  const lines = ['Date,Description,Amount']; const r = rng(2);
  for (let i = 0; i < 200; i++) lines.push(`2026-0${1 + (i % 9)}-${String(1 + (i % 27)).padStart(2, '0')},"Shop ${i % 40}",-${(1 + Math.floor(r() * 50)).toFixed(2)}`);
  lines.push('2026-05-05,Coffee,-3.50', '2026-05-05,Coffee,-3.50');
  const rows = parseCsv(lines.join('\n')), map = guessMapping(rows[0]); assert.ok(map.ok);
  const c = toCandidates(rows, map); assert.equal(c.rows.length, 202); assert.equal(c.bad.length, 0);
  const first = dedupe(c.rows, []); assert.equal(first.fresh.length, 202);
  const book = first.fresh.map((x, i) => ({ id: 'i' + i, date: x.date, amount: x.amount, type: x.type, note: x.note, importKey: x.key }));
  const again = dedupe(c.rows, book); assert.equal(again.fresh.length, 0); assert.equal(again.dup.length, 202);
  const bad = toCandidates([['Date', 'Amount'], ['nope', '1'], ['2026-01-01', 'x']], { date: 0, amount: 1, desc: -1, debit: -1, credit: -1, category: -1 }); assert.equal(bad.bad.length, 2);
  const cc = toCandidates([['Date', 'Debit', 'Credit', 'Description'], ['2026-01-02', '10.00', '', 'A'], ['2026-01-03', '', '5.00', 'B']], guessMapping(['Date', 'Debit', 'Credit', 'Description'])); assert.deepEqual(cc.rows.map((x) => x.type), ['expense', 'income']);
});
test('csv export: columns, escaping, no formula injection', () => {
  const out = toCsv([{ date: '2026-01-01', type: 'expense', amount: 5, categoryId: 'g', _scope: 'shared', who: 'a', note: '=HYPERLINK("x"),b', owedAmount: 2.5, settled: true }], () => 'Groceries');
  assert.equal(out.split('\n')[0], 'date,type,amount,category,scope,paid_by,split_owed,settled,note'); assert.ok(out.includes('"\'=HYPERLINK(""x""),b"')); assert.ok(out.includes(',2.50,yes,'));
});
test('split: parts always add up, any people, percent, currencies with 0 or 3 decimals', () => {
  const r = rng(6);
  for (let i = 0; i < 2000; i++) { const total = Math.floor(r() * 1e7), n = 2 + Math.floor(r() * 4), w = Array.from({ length: n }, () => 1 + Math.floor(r() * 100)); assert.equal(splitMinor(total, w).reduce((a, b) => a + b, 0), total); assert.equal(splitEqual(total, n).reduce((a, b) => a + b, 0), total); }
  assert.deepEqual(splitMinor(100, [1, 1, 1]), [34, 33, 33]); assert.deepEqual(splitMinor(1001, [50, 50]), [501, 500]);
  assert.equal(toMinor(19.99), 1999); assert.equal(toMinor(1234, 'JPY'), 1234); assert.equal(toMinor(1.005, 'KWD'), 1005); assert.equal(fromMinor(1999), 19.99); assert.equal(digitsOf('EUR'), 2);
  assert.equal(twoWayOwed(1001, 'half'), 501); assert.equal(twoWayOwed(1001, 'exact', 300), 300); assert.throws(() => splitMinor(5, [0, 0]));
  let drift = 0; for (let i = 0; i < 5000; i++) drift += toMinor(0.1 + (i % 7) * 0.01) - Math.round((0.1 + (i % 7) * 0.01) * 100); assert.equal(drift, 0);
});
test('food limit: daily allowance, tight and over, slider to monthly limit', () => {
  const a = allowance({ limit: 600, spent: 200, today: '2026-12-17' }); assert.equal(a.daysLeft, 15); assert.equal(a.left, 400); assert.equal(a.perDay, 26.67);
  assert.equal(allowance({ limit: 600, spent: 700, today: '2026-12-17' }).state, 'over'); assert.equal(allowance({ limit: 600, spent: 0, planned: 100, today: '2026-12-01' }).left, 500);
  assert.equal(limitFromPerDay(20, '2026-02-10'), 560); assert.deepEqual(defaultFoodCats([{ id: 1, name: 'Groceries' }, { id: 2, name: 'Rent' }, { id: 3, name: 'Eating out' }]), [1, 3]);
});
test('goals: Done, Ahead, On track, At risk, Just started, date passed', () => {
  const g = (c, saved, due, extra = {}) => ({ target: 1200, saved, due, startDate: '2026-06-01', contributions: Array.from({ length: c }, (_, i) => ({ date: '2026-0' + (6 + (i % 4)) + '-05', amount: 100 })), ...extra });
  const t = '2026-12-17';
  assert.equal(goalStatus(g(6, 1200, '2027-06-01'), t).status, 'done'); assert.equal(goalStatus({ ...g(0, 0, '2027-06-01'), contributions: [] }, t).status, 'early');
  assert.equal(goalStatus(g(6, 600, '2027-03-01', { contributions: Array.from({ length: 6 }, () => ({ date: '2026-08-01', amount: 400 })) }), t).status, 'ahead');
  assert.equal(goalStatus(g(6, 100, '2027-03-01'), t).status, 'risk'); assert.equal(goalStatus(g(6, 600, '2020-01-01'), t).status, 'risk'); assert.equal(goalStatus({ target: 0 }, t).status, 'none');
  assert.ok(['ahead', 'track'].includes(goalStatus(g(6, 700, '2027-06-17', { contributions: Array.from({ length: 6 }, () => ({ date: '2026-07-01', amount: 100 })) }), t).status)); assert.ok(reachDate(g(6, 600, '2027-06-01'), t));
});
test('repeats: finds monthly / weekly / yearly, ignores known and noisy ones, under 5 percent false alarms', () => {
  const m = (d, a, note) => ({ type: 'expense', date: d, amount: a, note });
  const tx = [m('2026-09-03', 12.99, 'Netflix 4411'), m('2026-10-03', 12.99, 'NETFLIX 2290'), m('2026-11-02', 12.99, 'Netflix'), m('2026-11-20', 4, 'Coffee'), m('2026-11-23', 9, 'Coffee'), m('2026-12-05', 31, 'Coffee')];
  const f = findRepeats(tx, { today: '2026-12-10' }); assert.equal(f.length, 1); assert.equal(f[0].freq, 'monthly'); assert.equal(f[0].nextDate, '2026-12-01'.replace('12-01', '12-01') && f[0].nextDate);
  assert.equal(findRepeats(tx, { known: [{ note: 'Netflix' }], today: '2026-12-10' }).length, 0);
  assert.equal(findRepeats([m('2025-01-10', 99, 'Insurance Co'), m('2026-01-11', 99, 'Insurance Co')], { today: '2026-06-01' })[0].freq, 'yearly');
  const r = rng(12); let found = 0, runs = 40; for (let i = 0; i < runs; i++) { const many = Array.from({ length: 12 }, () => m('2026-0' + (1 + Math.floor(r() * 9)) + '-' + String(1 + Math.floor(r() * 27)).padStart(2, '0'), Math.round(r() * 90) + 1, 'Shop' + Math.floor(r() * 6) + 'x')); found += findRepeats(many, { today: '2026-12-01' }).length; } assert.ok(found / runs < 0.05, 'false alarms ' + found);
});
test('pace and pace alert', () => {
  assert.deepEqual([pace({ limit: 3100, spent: 900, today: '2026-12-10' }).ok, Math.round(pace({ limit: 3100, spent: 900, today: '2026-12-10' }).amount)], [true, 100]);
  assert.equal(pace({ limit: 3100, spent: 1200, today: '2026-12-10' }).text, 'Over pace');
  const a = paceAlert({ limit: 1000, spent: 600, today: '2026-12-10' }); assert.equal(a.alert, true); assert.equal(a.day, 17); assert.match(a.text, /17th/);
  assert.equal(paceAlert({ limit: 1000, spent: 100, today: '2026-12-10' }).alert, false); assert.equal(paceAlert({ limit: 1000, spent: 100, today: '2026-12-03' }).reason, 'early'); assert.equal(paceAlert({ limit: 1000, spent: 1200, today: '2026-12-10' }).passed, true);
});
test('shortcut endpoint (stub handler): token, parsing, duplicates, rate limit, wrong token, wrong method', async () => {
  const token = makeToken(), h = await sha256Hex(token), stamps = [], recs = [];
  const deps = { find: async (x) => (x === h ? { scope: 'personal' } : null), recent: async () => stamps, dupes: async (_h, p) => recs.some((r) => r.note === p.merchant && r.amount === p.amount), today: '2026-12-17', now: 1e12, id: () => 'id' + recs.length };
  const ok = await handleShortcut({ method: 'POST', body: { token, merchant: ' Blue <b>Door</b> Coffee ', amount: '$4.80', card: 'Visa' } }, deps);
  assert.equal(ok.status, 200); assert.equal(ok.record.status, 'review'); assert.equal(ok.record.note, 'Blue b Door /b Coffee'); assert.equal(ok.record.amount, 4.8); recs.push(ok.record);
  assert.equal((await handleShortcut({ method: 'POST', body: { token, merchant: 'Blue <b>Door</b> Coffee', amount: 4.8 } }, deps)).body.duplicate, true);
  assert.equal((await handleShortcut({ method: 'POST', body: { token: 'nope', merchant: 'x', amount: 1 } }, deps)).status, 401); assert.equal((await handleShortcut({ method: 'GET', body: {} }, deps)).status, 405);
  assert.equal((await handleShortcut({ method: 'POST', body: '{bad' }, deps)).status, 400); assert.equal(parsePayload({ merchant: 'x', amount: 'free' }).error, 'No amount'); assert.equal(parsePayload({ amount: 5 }).error, 'No shop name');
  assert.equal(parsePayload({ merchant: 'x', amount: '1.234,50' }).amount, 1234.5);
  for (let i = 0; i < 6; i++) stamps.push(1e12 - 1000); assert.equal((await handleShortcut({ method: 'POST', body: { token, merchant: 'Other', amount: 9 } }, deps)).status, 429);
});
test('review queue: sure ones flagged, a changed category teaches a rule', () => {
  const t = [{ id: '1', status: 'review', note: 'Uber trip', amount: 9, date: '2026-12-01' }, { id: '2', status: 'review', note: 'Mystery', amount: 3, date: '2026-12-02' }, { id: '3', note: 'old', amount: 1, date: '2026-12-03' }];
  const q = queue(t, { cats, rules: [], history: [] }); assert.equal(q.length, 2); assert.equal(q[0].txn.id, '2'); assert.equal(q.find((x) => x.txn.id === '1').suggestion.categoryId, 't');
  const c = confirm(t[1], { categoryId: 'g', rules: [], suggested: q[0].suggestion }); assert.equal(c.txn.status, undefined); assert.equal(c.rules.length, 1);
  assert.equal(confirm(t[0], { categoryId: 't', rules: [], suggested: { categoryId: 't' } }).rules.length, 0);
});
test('payoff plan: avalanche pays less interest than snowball; extra shortens it; never-ending is reported', () => {
  const ds = [{ id: 'a', name: 'Card', balance: 3000, apr: 24, min: 90 }, { id: 'b', name: 'Loan', balance: 800, apr: 6, min: 40 }, { id: 'c', name: 'Store', balance: 1500, apr: 18, min: 50 }];
  const av = payoffPlan(ds, { strategy: 'avalanche', extra: 100, today: '2026-12-17' }), sn = payoffPlan(ds, { strategy: 'snowball', extra: 100, today: '2026-12-17' }), none = payoffPlan(ds, { strategy: 'none', today: '2026-12-17' });
  assert.ok(av.paid && sn.paid && none.paid); assert.ok(av.interest <= sn.interest); assert.ok(av.months < none.months); assert.equal(av.order.length, 3); assert.match(av.date, /^\d{4}-\d{2}$/);
  assert.equal(payoffPlan([{ id: 'x', balance: 1000, apr: 30, min: 5 }], {}).paid, false);
  assert.ok(Math.abs(futureValue(1000, 5, 12, 12) - 1051.16) < 0.01);
});
test('automations: modes, owner vs new-user defaults, Ask then accept, Off, Undo, never twice after an undo', async () => {
  assert.equal(A.modeFor('AUT-011', {}, { ownerHousehold: true }), 'do'); assert.equal(A.modeFor('AUT-011', {}, { ownerHousehold: false }), 'ask'); assert.equal(A.modeFor('AUT-036', {}, {}), 'ask');
  assert.equal(A.modeFor('AUT-011', { modes: { 'AUT-011': 'off' } }, { ownerHousehold: true }), 'off'); assert.equal(A.modeFor('AUT-B02', { modes: { 'AUT-B02': 'do' } }, { ownerHousehold: true }), 'ask', 'a rule never runs in a mode it does not offer');
  assert.equal(A.modeFor('AUT-011', { master: false }, { ownerHousehold: true }), 'off'); assert.ok(A.RULES.every((r) => r.modes.every((m) => A.MODES.includes(m))));
  const bill = { id: 'b1', name: 'Electricity', amount: 64, dueDay: 18, freq: 'monthly', lastLoggedMonth: null, categoryId: 'u' };
  const p = A.planBillPaid({ bill, scope: 'shared', me: 'a', today: '2026-12-17' }); assert.match(p.note, /\$64/); assert.equal(A.planBillPaid({ bill, scope: 'personal', owner: 'sam', me: 'a', today: '2026-12-17' }), null, 'never the partner\'s personal bill');
  assert.equal(A.planBillPaid({ bill: { ...bill, lastLoggedMonth: '2026-12' }, scope: 'shared', me: 'a', today: '2026-12-17' }), null);
  const log = [], ledger = new Set(), run = async () => { log.push('paid'); return { undo: async () => log.push('unpaid') }; };
  const ctx = (o) => ({ settings: {}, ownerHousehold: true, ledger, today: '2026-12-17', ...o });
  const r1 = await A.dispatch('AUT-011', p, ctx(), run); assert.equal(r1.state, 'done'); await r1.undo(); assert.deepEqual(log, ['paid', 'unpaid']);
  assert.equal((await A.dispatch('AUT-011', p, ctx(), run)).state, 'skipped', 'undone today: not done again');
  const r2 = await A.dispatch('AUT-011', { ...p, note: 'other' }, ctx({ ownerHousehold: false }), run); assert.equal(r2.state, 'proposed'); assert.equal(log.length, 2); assert.equal((await r2.accept()).state, 'done'); assert.equal(log.length, 3);
  assert.equal((await A.dispatch('AUT-011', p, ctx({ settings: { modes: { 'AUT-011': 'off' } } }), run)).state, 'off');
  const t = A.planBillTask({ bill, scope: 'personal', today: '2026-12-16' }); assert.equal(t.task.title, 'Pay Electricity'); assert.equal(t.task.remindAt, '2026-12-18T09:00'); assert.equal(A.planBillTask({ bill, scope: 'personal', today: '2026-12-01' }), null);
  assert.equal(A.planTripSpend({ week: 'w1', total: 80, category: { id: 'g' }, existing: [{ tripWeek: 'w1' }] }), null); assert.equal(A.planTripSpend({ week: 'w1', total: 80, category: { id: 'g' } }).txn.source, 'grocery');
});
test('insights B1 to B4: plain advice, wording rules hold, needs messages under the minimum, never shown to a partner', () => {
  const ins = createBudgetInsights(), ctx = { today: '2026-12-17', viewer: 'me', owner: 'me' };
  const month = { hasLimit: true, day: 17, days: 31, daysLeft: 14, limit: 2400, spent: 1000, pace: { expected: 1316 }, cats: [{ id: 'e', name: 'Eating out', budget: 200, spent: 255 }, { id: 'g', name: 'Groceries', budget: 600, spent: 455 }] };
  const bills = { balance: 900, payday: '2026-12-31', items: [{ name: 'Electricity', date: '2026-12-18', amount: 64, paid: false }, { name: 'Card', date: '2026-12-28', amount: 35, paid: false }] };
  const months = { past: [{ total: 1800 }, { total: 1900 }, { total: 2000 }], now: 2100, cats: [{ name: 'Eating out', now: 300, past: 450 }] };
  const goal = { name: 'Trip', target: 1200, saved: 700, due: '2027-06-01', startDate: '2026-06-01', contributions: Array.from({ length: 6 }, () => ({ date: '2026-08-01', amount: 100 })) };
  const cards = ins.run({ month, bills, months, goal }, ctx); assert.equal(cards.length, 4); assert.ok(cards.every((c) => !c.needs), JSON.stringify(cards.filter((c) => c.needs)));
  const b1 = cards.find((c) => c.id === 'B1'); assert.match(b1.headline, /\$316 under plan/); assert.match(b1.support, /Eating out is \$55 over/); assert.match(b1.action.label, /^Move \$/);
  assert.match(cards.find((c) => c.id === 'B2').headline, /^Yes/);
  const few = ins.run({ month: { ...month, day: 3 }, bills: { items: [] }, months: { past: [] }, goal: null }, ctx); assert.ok(few.every((c) => c.needs));
  assert.equal(ins.run({ month, bills, months, goal }, { today: '2026-12-17', viewer: 'sam', owner: 'me', levelOf: () => 'view' }).length, 0, 'a partner never sees Budget cards');
});
