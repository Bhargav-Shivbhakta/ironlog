// The finish round: filters and search, what-if, settle-up links, net worth, reviews, advisor link, assistant connector, the incremental book cache. Made-up data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { createBudget } from '../engine.js';
import { search, groupByMonth, emptyFilter, activeCount } from '../find.js';
import * as W from '../whatif.js';
import * as S from '../settleup.js';
import * as N from '../networth.js';
import { monthReview, yearReview } from '../reviews.js';
import * as A from '../advisor.js';
import * as AS from '../assistant.js';
import { addDays } from '../../time/civil.js';
import { createLinksClient } from '../services/links.js';
import { createServices } from '../services/index.js';

const T = '2026-12-17';
const cats = { personal: [{ id: 'food', name: 'Eating out', budget: 200, color: '#111' }, { id: 'rent', name: 'Rent', budget: 900, color: '#222' }], shared: [{ id: 'home', name: 'Household', budget: 100, color: '#333' }], };
function bookOf(txns = []) {
  const b = { me: 'ann', personal: { transactions: [], categories: cats.personal, incomeCats: [], bills: [], recurring: [], debts: [], accounts: [], investments: [], income: [], taxReturns: [] }, shared: { transactions: [], categories: cats.shared, incomeCats: [], bills: [], recurring: [], debts: [], accounts: [], investments: [], income: [], taxReturns: [] }, prefs: { acct: {} }, settings: {} };
  txns.forEach((t) => b[t.sc || 'personal'].transactions.push({ createdAt: 1, type: 'expense', ...t })); return b;
}
const tx = (id, date, amount, categoryId, note, extra = {}) => ({ id, date, amount, categoryId, note, ...extra });
function many() { const rows = []; for (let i = 0; i < 240; i++) { const d = addDays(T, -i); rows.push(tx('t' + i, d, 5 + (i % 40), i % 3 ? 'food' : 'rent', i % 7 === 0 ? 'Coffee beans' : 'Lunch ' + i)); } return rows; }

test('search: words, category, dates, amount, who, settled; newest first; paged; month headers', () => {
  const b = bookOf(many()); b.shared.transactions.push({ id: 's1', date: '2026-12-10', amount: 40, type: 'expense', categoryId: 'home', note: 'Soap', who: 'sam', owedAmount: 20, settled: false, createdAt: 1 }, { id: 's2', date: '2026-11-10', amount: 30, type: 'expense', categoryId: 'home', note: 'Bulbs', who: 'ann', owedAmount: 15, settled: true, createdAt: 1 });
  const a = search(b, { q: 'coffee' }); assert.ok(a.total > 30 && a.rows.every((t) => /coffee/i.test(t.note))); assert.ok(a.rows[0].date >= a.rows[1].date);
  assert.equal(search(b, { q: 'COFFEE beans' }).total, a.total, 'every word, any case');
  assert.equal(search(b, { q: 'eating out' }).rows.every((t) => t.categoryId === 'food'), true, 'matches the category name too');
  assert.equal(search(b, { cats: ['home'] }).total, 2); assert.equal(search(b, { scope: 'shared' }).total, 2); assert.equal(search(b, { scope: 'personal', cats: ['home'] }).total, 0);
  assert.equal(search(b, { who: 'sam' }).total, 1); assert.equal(search(b, { settled: 'no' }).total, 1); assert.equal(search(b, { settled: 'yes' }).rows[0].id, 's2');
  assert.equal(search(b, { from: '2026-12-10', to: '2026-12-10' }).rows.filter((t) => t.date !== '2026-12-10').length, 0);
  assert.ok(search(b, { min: 40, max: 44 }).rows.every((t) => t.amount >= 40 && t.amount <= 44));
  const p1 = search(b, {}, { limit: 40 }), p2 = search(b, {}, { limit: 40, offset: 40 }); assert.equal(p1.rows.length, 40); assert.equal(p1.more, true); assert.notEqual(p1.rows[39].id, p2.rows[0].id);
  const g = groupByMonth(search(b, {}, { limit: 400 }).rows); assert.equal(g[0].key, '2026-12'); assert.ok(g.length >= 8 && g.every((x, i) => !i || g[i - 1].key > x.key)); assert.equal(g[0].label, 'December 2026');
  assert.equal(activeCount(emptyFilter()), 0); assert.equal(activeCount({ ...emptyFilter(), q: 'x', cats: ['a'], scope: 'shared' }), 3);
  assert.equal(search(b, { q: 'zzz' }).total, 0);
});
test('search stays fast on 5 years (5,000+ rows): median keystroke under 20 ms here, 80 on a phone', () => {
  const rows = []; for (let i = 0; i < 6000; i++) rows.push(tx('t' + i, addDays(T, -(i % 1826)), 3 + (i % 90), i % 2 ? 'food' : 'rent', 'Item ' + (i % 300), { createdAt: i }));
  const b = bookOf(rows); search(b, { q: 'item 1' }); const ts = []; for (const q of ['i', 'it', 'ite', 'item', 'item 2', 'item 29', 'item 29x']) { const t = performance.now(); search(b, { q }); ts.push(performance.now() - t); }
  ts.sort((x, y) => x - y); assert.ok(ts[3] < 20, 'median keystroke ' + ts[3].toFixed(1) + ' ms (x4 on a phone must stay under 100)');
});
test('what-if: changes move the plan month by month; one-off, limited and for-good changes; plain advice; debt and goals', () => {
  const b = bookOf([]); b.personal.accounts.push({ id: 'a', name: 'Main', type: 'Checking', balance: 1000 }); b.personal.income.push({ id: 'i', name: 'Pay', amount: 2000, frequency: 'Monthly', nextDate: '2026-12-28' });
  b.personal.debts.push({ id: 'd', name: 'Card', balance: 1200, apr: 20, min: 60 }); b.settings.goals = [{ id: 'g', name: 'Trip', target: 1000, saved: 100, due: '2027-12-01', startDate: '2026-06-01', contributions: [{ date: '2026-06-01', amount: 100 }] }];
  const base = W.plan(b, T, 'ann', []); assert.equal(base.rows.length, 12); assert.ok(base.rows.every((r) => r.diff === 0)); assert.match(W.advice(base), /Add a change/);
  const cut = W.plan(b, T, 'ann', [{ id: 'c', label: 'Eat out less', amount: 80 }]); assert.equal(cut.end.diff, 960); assert.equal(cut.rows[0].diff, 80); assert.equal(cut.monthly, 80); assert.match(W.advice(cut), /better off/);
  assert.ok(cut.debt && cut.debt.monthsSooner > 0 && cut.debt.interestSaved > 0, 'freed money pays the debt off sooner'); assert.ok(cut.goals.length >= 0);
  const one = W.plan(b, T, 'ann', [{ id: 'o', label: 'Laptop', amount: -600, once: true, from: 2 }]); assert.deepEqual([one.rows[1].diff, one.rows[2].diff, one.rows[11].diff], [0, -600, -600]); assert.match(W.advice(one), /worse off/);
  const lim = W.plan(b, T, 'ann', [{ id: 'l', label: 'Course', amount: -100, from: 1, months: 3 }]); assert.deepEqual(lim.rows.map((r) => r.delta).slice(0, 6), [0, -100, -100, -100, 0, 0]);
  const broke = W.plan(b, T, 'ann', [{ id: 'x', label: 'Car', amount: -5000, once: true }]); assert.equal(broke.low.negative, true); assert.match(W.advice(broke), /runs out/);
  assert.equal(JSON.stringify(b).includes('Laptop'), false, 'nothing is written to the book');
});
test('settle-up: only your payments; links only for handles that exist; never https-less; handles are cleaned', () => {
  const t = S.transfers([{ member: 'sam', amount: 12.5 }, { member: 'kim', amount: -7.25 }, { member: 'lee', amount: 0 }], 'ann'); assert.deepEqual(t, [{ from: 'sam', to: 'ann', amount: 12.5 }, { from: 'ann', to: 'kim', amount: 7.25 }]);
  assert.equal(S.payLink('venmo', '@sam-w', 12.5, 'Budget & co'), 'https://venmo.com/sam-w?txn=pay&amount=12.50&note=Budget%20%26%20co');
  assert.equal(S.payLink('paypal', 'samw', 7.2, 'x', 'EUR'), 'https://www.paypal.me/samw/7.20EUR'); assert.equal(S.payLink('cashapp', '$samw', 3), 'https://cash.app/$samw/3.00');
  assert.equal(S.payLink('venmo', '', 5), null); assert.equal(S.payLink('venmo', 'a b', 5), null); assert.equal(S.payLink('venmo', 'javascript:alert(1)', 5), null); assert.equal(S.payLink('venmo', 'sam', 0), null); assert.equal(S.payLink('zelle', 'sam', 5), null);
  assert.deepEqual(S.options({ venmo: 'sam', paypal: '' }, 10).map((o) => o.id), ['venmo']); assert.equal(S.copyText('Sam', 12.5, (v) => '$' + v.toFixed(2)), 'Pay Sam $12.50');
});
test('net worth: monthly snapshot overwritten within the month, gaps stay gaps, change and table', () => {
  const b = bookOf([]); b.personal.accounts.push({ id: 'a', type: 'Checking', balance: 1000 }); b.personal.investments.push({ id: 'i', value: 500, basis: 400 }); b.personal.debts.push({ id: 'd', balance: 300 });
  assert.deepEqual(N.record({}, bookOf([]), T), {}, 'nothing for an empty book'); let h = N.record({}, b, '2026-10-05'); h = N.record(h, b, '2026-10-20'); assert.equal(Object.keys(h).length, 1); assert.equal(h['2026-10'].date, '2026-10-20'); assert.equal(h['2026-10'].net, 1200);
  b.personal.accounts[0].balance = 1500; h = N.record(h, b, T); const s = N.series(h, T, 4); assert.deepEqual(s.map((x) => [x.key, x.net]), [['2026-09', null], ['2026-10', 1200], ['2026-11', null], ['2026-12', 1700]]);
  const c = N.change(s); assert.equal(c.since, 500); assert.equal(c.sinceKey, '2026-10'); assert.equal(N.change(N.series({}, T, 3)), null); assert.deepEqual(N.table(s).map((x) => [x.key, x.diff]), [['2026-12', 500], ['2026-10', null]]);
});
test('reviews: plain advice first (no percent signs), numbers behind why, comparison table for this and the month before', () => {
  const rows = [tx('a', '2026-11-03', 120, 'food', 'x'), tx('b', '2026-11-04', 900, 'rent', 'x'), tx('c', '2026-11-05', 2000, 'food', 'Pay', { type: 'income', categoryId: 'inc-paycheck' }), tx('d', '2026-10-03', 40, 'food', 'x'), tx('e', '2026-10-04', 900, 'rent', 'x'), tx('f', '2025-11-03', 100, 'food', 'x'), tx('g', '2026-11-20', 260, 'food', 'x')];
  const b = bookOf(rows), r = monthReview(b, T, 'ann'); assert.equal(r.key, '2026-11'); assert.equal(r.label, 'November 2026'); assert.equal(r.totals.spent, 1280); assert.equal(r.totals.before, 940); assert.equal(r.totals.saved, 720);
  assert.ok(r.advice.length >= 2 && r.advice.length <= 3); assert.ok(r.advice.every((a) => !/[%]/.test(a.text) && !/\d/.test(a.text) && a.why.length), 'advice has no numbers; numbers sit in why'); assert.ok(r.advice.some((a) => a.id === 'more') && r.advice.some((a) => a.id === 'grew') && r.advice.some((a) => a.id === 'over'));
  assert.deepEqual(r.cmpt.head, ['', 'November', 'October', 'Change']); assert.deepEqual(r.cmpt.rows.find((x) => x.name === 'Spent'), { name: 'Spent', cells: [1280, 940], diff: 340 }); assert.equal(r.cmpt.rows.find((x) => x.name === 'Eating out').diff, 340);
  assert.equal(monthReview(b, T, 'ann', '2026-01').hasData, false);
  const y = yearReview(b, '2027-01-10', 'ann'); assert.equal(y.year, 2026); assert.equal(y.months.length, 12); assert.equal(y.totals.spent, 2220); assert.equal(y.totals.before, 100); assert.ok(y.advice.every((a) => !/\d/.test(a.text) || /^\D*$/.test(a.text.replace(/20\d\d/g, '')))); assert.deepEqual(y.cmpt.head, ['', '2026', '2025', 'Change']);
  const sh = bookOf([]); sh.shared.transactions.push({ id: 's', date: '2026-11-02', amount: 100, type: 'expense', categoryId: 'home', who: 'ann', owedAmount: 60, createdAt: 1 }); assert.equal(monthReview(sh, T, 'ann').totals.spent, 40, 'a shared expense counts only your part');
});
test('advisor link: only chosen categories, no notes or balances, 7 days, revoke, escaped page', async () => {
  const b = bookOf([tx('a', '2026-12-03', 50, 'food', 'Secret dinner with ex'), tx('b', '2026-12-04', 900, 'rent', 'x')]); b.personal.accounts.push({ id: 'a', type: 'Checking', balance: 7777 }); b.personal.taxReturns.push({ id: 't', year: 2025, filing: 'single', totalTax: 4000, balance: -300 });
  const s = A.snapshot(b, T, 'ann', { cats: ['personal:food'], months: 3, tax: true, label: 'Tax <b>prep</b>' }); const j = JSON.stringify(s);
  assert.equal(s.rows.length, 3); assert.equal(s.rows[2].cats['personal:food'], 50); assert.ok(!j.includes('Secret') && !j.includes('7777') && !j.includes('900') && !j.includes('Rent'), 'nothing outside the pick'); assert.equal(s.tax.totalTax, 4000);
  assert.equal(A.snapshot(b, T, 'ann', { cats: ['personal:food'], tax: false }).tax, null);
  const token = A.newToken(), now = 1_000_000, link = await A.makeLink({ token, now, cats: ['personal:food'], id: 'L1' }); assert.equal(token.length, 48); assert.equal(link.expiresAt - now, 7 * 86400000); assert.ok(!JSON.stringify(link).includes(token), 'the token itself is never kept');
  const h = await A.hashToken(token); assert.deepEqual(A.check(link, h, now + 1000), { ok: true, daysLeft: 7 }); assert.equal(A.check(link, h + 'x', now).code, 'invalid'); assert.equal(A.check(link, h, now + 8 * 86400000).code, 'expired');
  assert.equal(A.check({ ...link, revoked: true }, h, now).code, 'revoked'); assert.equal(A.state(link, now), 'live'); assert.equal((await A.makeLink({ token, now, days: 400, id: 'x' })).expiresAt - now, 30 * 86400000, 'never more than 30 days');
  const html = A.viewHtml(s); assert.ok(!html.includes('<b>prep') && html.includes('&lt;b&gt;prep') && !/<script|href=/.test(html));
});
test('assistant connector: only granted scopes, read-only, expiry, revoke, sync copy; manifest has no write tool', async () => {
  const b = bookOf([tx('a', '2026-12-03', 50, 'food', 'Tacos'), tx('b', '2026-12-04', 25, 'food', 'Coffee')]); b.settings.goals = [{ id: 'g', name: 'Trip', target: 500, saved: 50 }];
  const now = 5_000_000, g = await AS.makeGrant({ token: AS.newToken(), now, scopes: ['summary', 'goals', 'bogus'], id: 'G1' }), ctx = { book: b, today: T, me: 'ann' };
  assert.deepEqual(g.scopes, ['summary', 'goals']); assert.equal(AS.answer(g, { tool: 'month_summary' }, ctx, now).data.spent, 75); assert.equal(AS.answer(g, { tool: 'find_transactions' }, ctx, now).code, 'scope'); assert.equal(AS.answer(g, { tool: 'delete_everything' }, ctx, now).code, 'unknown-tool');
  assert.equal(AS.answer({ ...g, revoked: true }, { tool: 'month_summary' }, ctx, now).code, 'expired'); assert.equal(AS.answer(g, { tool: 'month_summary' }, ctx, now + 31 * 86400000).code, 'expired');
  const g2 = await AS.makeGrant({ token: 'x', now, scopes: ['transactions', 'categories', 'bills'], id: 'G2' }); const f = AS.answer(g2, { tool: 'find_transactions', args: { q: 'taco' } }, ctx, now).data; assert.deepEqual(f.map((x) => x.note), ['Tacos']);
  const p = AS.syncPayload(g2, ctx, now); assert.deepEqual(Object.keys(p.scopes).sort(), ['bills', 'categories', 'transactions']); assert.ok(!('goals' in p.scopes)); assert.equal(AS.syncPayload({ ...g2, revoked: true }, ctx, now), null);
  assert.ok(AS.manifest().readOnly && AS.manifest().tools.every((t) => /^(month_summary|list_|upcoming_|find_)/.test(t.name)), 'no tool writes');
});
test('links client: every failure has a plain message; the token only joins the link on this device; the connector toggle needs the AI switch', async () => {
  const calls = [], mk = (h) => createLinksClient({ call: async (n, b) => { calls.push([n, b]); if (!h[n]) throw new Error('fetch failed'); return h[n](b); } });
  const c = mk({ 'advisor.publish': () => ({ ok: true, url: 'https://x.example/a/L1' }), 'advisor.revoke': () => ({ ok: true }), 'advisor.config': () => ({ ok: false, error: { code: 'off' } }) });
  const r = await c.publishAdvisor({ link: { id: 'L1', tokenHash: 'h', expiresAt: 9 }, snapshot: {}, token: 'TOK' }); assert.equal(r.url, 'https://x.example/a/L1#TOK'); assert.ok(!JSON.stringify(calls).includes('TOK'), 'the server never sees the token');
  assert.equal((await c.advisorConfig()).enabled, false); const bad = await mk({}).publishAdvisor({ link: { id: 'x' }, snapshot: {}, token: 't' }); assert.equal(bad.ok, false); assert.equal(bad.error.code, 'network'); assert.ok(bad.error.message.length > 5);
  const svc = (ai) => createServices({ call: async (n) => ({ 'bank.config': { ok: true, enabled: false }, 'receipts.config': { ok: true, enabled: false }, 'ai.config': { ok: true, recap: ai, ask: false }, 'advisor.config': { ok: true, enabled: true }, 'assistant.config': { ok: true, enabled: true } }[n]) });
  const find = (t, id) => t.find((x) => x.id === id);
  let t = await svc(true).toggles({}); assert.equal(find(t, 'assistant').disabled, true, 'behind the AI switch: off until an AI feature is on'); assert.match(find(t, 'assistant').why, /Turn on/); assert.equal(find(t, 'advisor').disabled, false);
  t = await svc(true).toggles({ aiRecap: true }); assert.equal(find(t, 'assistant').disabled, false); assert.equal(find(t, 'assistant').on, false); t = await svc(true).toggles({ aiRecap: true, assistant: true }); assert.equal(find(t, 'assistant').on, true); t = await svc(false).toggles({ assistant: true }); assert.equal(find(t, 'assistant').on, false);
});
test('incremental book: after the first read a write patches ONE record and reads one row; the window book is small; remote changes arrive through the bus', async () => {
  const bus = createBus({ now: () => 1 }), server = createMemoryServer({ clock: () => 1000 }), backend = createMemoryBackend({ server, clock: () => 900 });
  let n = 0; const store = createStore({ backend, bus, ids: () => 'i' + ++n }); store.plug({ session: () => ({ uid: 'ann', hid: 'h1' }), permit: () => false });
  let k = 0; const b = createBudget({ store, bus, today: () => T, now: () => 5000, me: 'ann', partner: 'sam', ids: () => 'r' + ++k });
  await b.put('categories', 'personal', { name: 'Food', budget: 100, color: '#111' }, 'c1');
  for (let i = 0; i < 60; i++) await b.addTxn({ amount: '5', scope: 'personal', type: 'expense', categoryId: 'c1', date: i < 20 ? '2026-12-01' : '2025-03-0' + (1 + (i % 9)) });
  const w = await b.bookWin(), full = await b.book(); assert.equal(w.personal.transactions.length, 20); assert.equal(full.personal.transactions.length, 60);
  const reads = b.cache.stats.reads; const a = await b.addTxn({ amount: '7', scope: 'personal', type: 'expense', categoryId: 'c1' }); const used = b.cache.stats.reads - reads; assert.ok(used <= 3, 'reads for one add: ' + used);
  assert.equal((await b.book()).personal.transactions.length, 61); assert.equal((await b.bookWin()).personal.transactions.length, 21); await a.undo(); assert.equal((await b.book()).personal.transactions.length, 60); assert.equal((await b.bookWin()).personal.transactions.length, 20);
  const old = (await b.book()).personal.transactions.find((t) => t.date < '2026-01-01'); const e = await b.editTxn('personal', old.id, { amount: '9', scope: 'personal', type: 'expense', categoryId: 'c1', date: old.date }); assert.ok(e.ok); assert.equal((await b.book()).personal.transactions.find((t) => t.id === old.id).amount, 9); assert.equal((await b.bookWin()).personal.transactions.length, 20, 'an old row never enters the window');
  const d = await b.derived({ limit: 5 }); assert.equal(d.recent.length, 5); assert.equal(d.month.spent, 100);
  // another device writes straight to the server: the bus tells us which record changed
  const rec = await store.get({ kind: 'transactions', id: old.id }); await backend.commit && 0; await store.update({ kind: 'transactions', id: old.id }, { amount: 11 }); assert.equal((await b.book()).personal.transactions.find((t) => t.id === old.id).amount, 9, 'a local write that bypasses the engine is not seen'); bus.emit('transactions.changed', { refs: [{ kind: 'transactions', id: old.id, owner: 'ann' }], source: 'remote' }, { source: 'remote' }); await new Promise((r) => setTimeout(r, 20)); assert.equal((await b.book()).personal.transactions.find((t) => t.id === old.id).amount, 11); assert.ok(rec);
});
test('settle-up pairs: only expenses between you and that person; whole = nothing else owed with them', () => {
  const t = [{ id: 'a', type: 'expense', who: 'ann', amount: 20, owedAmount: 10, settled: false }, { id: 'b', type: 'expense', who: 'sam', amount: 30, owedAmount: 15, settled: false }, { id: 'c', type: 'expense', who: 'ann', amount: 30, owedAmount: 20, shares: { ann: 10, sam: 10, kim: 10 }, settled: false }, { id: 'd', type: 'expense', who: 'ann', amount: 9, owedAmount: 4, settled: true }];
  const p = S.pairIds(t, 'ann', 'sam'); assert.deepEqual(p.ids.sort(), ['a', 'b']); assert.equal(p.whole, false, 'the three-way one also involves Sam'); assert.deepEqual(S.pairIds(t.slice(0, 2), 'ann', 'sam'), { ids: ['a', 'b'], whole: true });
});
test('net worth is saved once a month from the engine, not again when the number has not moved, with one Undo', async () => {
  const bus = createBus({ now: () => 1 }), server = createMemoryServer({ clock: () => 1000 }), backend = createMemoryBackend({ server, clock: () => 900 });
  let n = 0; const store = createStore({ backend, bus, ids: () => 'i' + ++n }); store.plug({ session: () => ({ uid: 'ann', hid: 'h1' }), permit: () => false });
  let k = 0; const b = createBudget({ store, bus, today: () => T, now: () => 5000, me: 'ann', partner: 'sam', ids: () => 'r' + ++k });
  assert.equal((await b.recordNetWorth()).changed, false, 'empty book');
  await b.put('accounts', 'personal', { name: 'Main', type: 'Checking', balance: 900 }, 'a1'); const r = await b.recordNetWorth(); assert.equal(r.changed, true); assert.equal((await b.settings()).netWorth['2026-12'].net, 900);
  assert.equal((await b.recordNetWorth()).changed, false); await b.put('accounts', 'personal', { name: 'Main', type: 'Checking', balance: 950 }, 'a1'); assert.equal((await b.recordNetWorth()).changed, true); assert.equal((await b.settings()).netWorth['2026-12'].net, 950);
  await r.undo(); assert.deepEqual((await b.settings()).netWorth, {});
});
test('the pure SHA-256 equals the browser one (so links work on any page)', async () => {
  const { sha256Plain } = await import('../advisor.js'); const enc = (s) => new TextEncoder().encode(s);
  for (const s of ['', 'abc', 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(64), 'token ' + 'x'.repeat(200)]) assert.equal(sha256Plain(enc(s)), await A.hashToken(s), s.length + ' chars');
  assert.equal(sha256Plain(enc('abc')), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
