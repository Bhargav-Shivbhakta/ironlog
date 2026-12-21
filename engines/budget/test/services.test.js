// Outside services on the client against a fake server adapter: bank (Plaid, TrueLayer, GoCardless), receipts, AI. Every error is a plain sentence.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServices, ERRORS, plain, safeCall } from '../services/index.js';
import { providerFor, describe, fromSync, CONSENT_TEXT } from '../services/bank.js';
import { checkPhoto, cleanReceipt } from '../services/receipts.js';
import { factsOk, templateRecap } from '../services/ai.js';

const today = () => '2026-12-17';
const mk = (handlers, link = async () => ({ publicToken: 'pt', institution: { name: 'Test Bank' } })) => { const calls = []; const call = async (n, b) => { calls.push([n, b]); const h = handlers[n]; if (!h) throw Object.assign(new Error('no handler'), { code: 'x' }); return h(b); };
  return { calls, svc: createServices({ call, openLink: link, today, now: () => 1e12, ids: () => 'rx' }) }; };
const acc = [{ id: 'a1', name: 'Everyday', type: 'Checking', mask: '1234', balance: 1840, currency: 'USD' }];

test('every error code has a plain message, no codes or jargon on screen', () => {
  for (const [c, e] of Object.entries(ERRORS)) { assert.ok(e.message.length > 10 && e.message.length < 100, c); assert.ok(!/error|exception|undefined|null|code|http|\d{3}/i.test(e.message + (e.fallback || '')), c + ': ' + e.message); }
  assert.equal(plain('made-up').code, 'unknown');
});
test('safeCall: server errors, thrown network errors and junk all come back as {ok:false} with a plain message', async () => {
  assert.equal((await safeCall(async () => ({ ok: false, error: { code: 'rate-limited' } }), 'x', {})).error.code, 'rate-limited');
  assert.equal((await safeCall(async () => { throw new Error('Failed to fetch'); }, 'x', {})).error.code, 'network');
  assert.equal((await safeCall(async () => { throw Object.assign(new Error('x'), { code: 'functions/unauthenticated' }); }, 'x', {})).error.code, 'unauthenticated');
  assert.equal((await safeCall(async () => 5, 'x', {})).error.code, 'unknown');
});
test('bank: regions pick the provider; connect runs link token, provider window, exchange; consent text says we cannot move money', async () => {
  assert.deepEqual(['US', 'CA', 'GB', 'DE'].map(providerFor), ['plaid', 'plaid', 'truelayer', 'gocardless']); assert.equal(providerFor('ZZ'), null);
  for (const p of Object.values(CONSENT_TEXT)) assert.match(p, /cannot move money/);
  const { svc, calls } = mk({ 'bank.linkToken': () => ({ ok: true, linkToken: 'lt', state: 's1' }), 'bank.exchange': (b) => ({ ok: true, connectionId: 'c1', institution: { name: 'Test Bank' }, accounts: acc, consentExpiresAt: '2027-03-01T00:00:00Z' }) });
  const r = await svc.bank.connect({ region: 'US' }); assert.ok(r.ok); assert.equal(r.provider, 'plaid'); assert.equal(r.accounts.length, 1); assert.deepEqual(calls.map((c) => c[0]), ['bank.linkToken', 'bank.exchange']); assert.equal(calls[1][1].publicToken, 'pt'); assert.equal(calls[1][1].state, 's1');
  assert.equal((await svc.bank.connect({ region: 'ZZ' })).error.code, 'not-supported');
});
test('bank: closing the window, a broken link, no accounts shared, server down, off: each says what happened', async () => {
  const h = { 'bank.linkToken': () => ({ ok: true, linkToken: 'lt' }), 'bank.exchange': () => ({ ok: true, connectionId: 'c', accounts: [] }) };
  assert.equal((await mk(h, async () => ({ cancelled: true })).svc.bank.connect({ region: 'GB' })).error.code, 'cancelled');
  assert.equal((await mk(h, async () => { throw new Error('x'); }).svc.bank.connect({ region: 'GB' })).error.code, 'invalid-link');
  assert.equal((await mk(h).svc.bank.connect({ region: 'EU' })).error.code, 'no-accounts');
  assert.equal((await mk({ 'bank.linkToken': () => ({ ok: false, error: { code: 'off' } }) }).svc.bank.connect({ region: 'US' })).error.code, 'off');
  assert.equal((await mk({ 'bank.linkToken': () => { throw new Error('Failed to fetch'); } }).svc.bank.connect({ region: 'US' })).error.code, 'network');
  assert.equal((await mk({ 'bank.linkToken': () => ({ ok: false, error: { code: 'institution-down' } }) }).svc.bank.connect({ region: 'US' })).error.fallback.includes('import'), true);
});
test('bank: account picker needs one account; sync turns bank rows into review items, posted replaces pending, removed, nothing doubled', async () => {
  const { svc } = mk({ 'bank.setAccounts': () => ({ ok: true }), 'bank.sync': () => ({ ok: true, cursor: 'c2', added: [{ id: 'b1', accountId: 'a1', date: '2026-12-16', amount: -4.8, merchant: 'Blue Door Coffee', pending: true }, { id: 'b2', accountId: 'a1', date: '2026-12-15', amount: 2100, name: 'Pay' }], modified: [], removed: [], balances: [{ accountId: 'a1', balance: 1800 }] }) });
  assert.equal((await svc.bank.pickAccounts('c1', [])).error.code, 'no-accounts'); assert.ok((await svc.bank.pickAccounts('c1', ['a1'])).ok);
  const s = await svc.bank.sync({ id: 'c1' }, { accountMap: { a1: 'budgetAcct' } }); assert.equal(s.add.length, 2); assert.deepEqual(s.add.map((x) => [x.type, x.status, x.pending]), [['expense', 'review', true], ['income', 'review', false]]); assert.equal(s.add[0].accountId, 'budgetAcct'); assert.equal(s.cursor, 'c2');
  const have = [{ id: 'T1', bankId: 'b1', amount: 4.8, date: '2026-12-16' }, { id: 'T9', bankId: 'gone' }];
  const again = fromSync({ added: [{ id: 'b1', accountId: 'a1', date: '2026-12-16', amount: -4.8, merchant: 'x' }], removed: ['gone'], modified: [{ id: 'b3', pendingId: 'b1', date: '2026-12-17', amount: -4.85, accountId: 'a1' }] }, have, {}, { now: 1 });
  assert.equal(again.add.length, 0, 'the same row twice adds nothing'); assert.deepEqual(again.remove, ['T9']); assert.equal(again.update.find((u) => u.patch.bankId === 'b3').id, 'T1');
});
test('bank: status lines for ok, expiring, needs sign-in, consent over; reconnect and disconnect', async () => {
  assert.equal(describe({ id: 'c' }, '2026-12-17').state, 'ok'); assert.match(describe({ consentExpiresAt: '2026-12-20' }, '2026-12-17').text, /ends in 3 days/); assert.equal(describe({ consentExpiresAt: '2026-12-18' }, '2026-12-17').text, 'Permission ends in 1 day');
  assert.equal(describe({ consentExpiresAt: '2026-12-10' }, '2026-12-17').state, 'needs-reauth'); assert.equal(describe({ error: 'login-required' }, '2026-12-17').action, 'reconnect'); assert.equal(describe({ error: 'provider-down' }, '2026-12-17').state, 'error'); assert.equal(describe({ syncing: true }, '2026-12-17').text, 'Syncing…');
  const { svc, calls } = mk({ 'bank.reauthToken': () => ({ ok: true, linkToken: 'u' }), 'bank.reauthDone': () => ({ ok: true }), 'bank.disconnect': () => ({ ok: true }) }, async (o) => ({ code: 'cd', mode: o.mode }));
  assert.ok((await svc.bank.reauth({ id: 'c1', provider: 'plaid' })).ok); assert.ok((await svc.bank.disconnect({ id: 'c1' }, { deleteData: true })).ok); assert.equal(calls[2][1].deleteData, true);
});
test('toggles stay off and disabled until the server has a key', async () => {
  const off = mk({ 'bank.config': () => ({ ok: true, enabled: false }), 'receipts.config': () => ({ ok: false, error: { code: 'off' } }), 'ai.config': () => ({ ok: true, recap: false, ask: false }) });
  const t = await off.svc.toggles({ bank: true }); assert.ok(t.every((x) => x.disabled && !x.on && x.why)); assert.equal(t.length, 7);
  const on = mk({ 'bank.config': () => ({ ok: true, enabled: true, connections: [] }), 'receipts.config': () => ({ ok: true, enabled: true }), 'ai.config': () => ({ ok: true, recap: true, ask: false }) });
  assert.deepEqual((await on.svc.toggles({ bank: true, aiRecap: true, aiAsk: true })).map((x) => [x.id, x.on, x.disabled]), [['bank', true, false], ['receipts', false, false], ['attach', false, true], ['aiRecap', true, false], ['aiAsk', false, true], ['advisor', false, true], ['assistant', false, true]]);
});
test('receipts: photo checks, a good read becomes one review expense with lines, bad reads say so, totals that disagree warn', async () => {
  assert.equal(checkPhoto({ type: 'image/gif', size: 1 }).code, 'bad-type'); assert.equal(checkPhoto({ type: 'image/jpeg', size: 9e6 }).code, 'too-large'); assert.equal(checkPhoto({ type: 'image/HEIC', size: 5 }), null);
  const rec = { store: 'Corner Market', date: '2026-12-16', total: 23.5, currency: 'USD', lines: [{ name: 'Milk', amount: 3.5 }, { name: 'Bread', amount: 20 }], confidence: 0.9 };
  const { svc } = mk({ 'receipts.read': () => ({ ok: true, receipt: rec }) }); const r = await svc.receipts.read({ type: 'image/jpeg', size: 100, base64: 'AA' }, { currency: 'USD' });
  assert.ok(r.ok); assert.deepEqual([r.txn.status, r.txn.source, r.txn.amount, r.txn.lines.length], ['review', 'receipt', 23.5, 2]); assert.deepEqual(r.warnings, []);
  assert.equal(cleanReceipt({ ...rec, lines: [{ name: 'Milk', amount: 3 }] }, { today: '2026-12-17' }).warnings.length, 1); assert.match(cleanReceipt({ ...rec, date: 'tomorrow' }, { today: '2026-12-17' }).warnings[0], /today is used/);
  assert.equal(cleanReceipt({ total: 0 }, { today: '2026-12-17' }).error.code, 'unreadable'); assert.equal((await mk({ 'receipts.read': () => ({ ok: false, error: { code: 'ai-cap' } }) }).svc.receipts.read({ type: 'image/png', size: 1, base64: 'x' })).error.fallback.includes('Type the total'), true);
});
test('AI: words are used only if every number is ours; otherwise the plain template; ask answers carry "not advice"', async () => {
  const facts = { spent: 1000, plannedToDate: 1316, diff: 316, topCategory: { name: 'Groceries', amount: 455 }, billsDue: { count: 2, amount: 99 } };
  assert.ok(factsOk('You spent 1,000, 316 under plan.', facts)); assert.ok(!factsOk('You spent 1,111.', facts)); assert.match(templateRecap(facts), /\$316.00 under plan/);
  const good = mk({ 'ai.recap': () => ({ ok: true, text: 'A calm week: you spent $1,000, with Groceries the biggest at $455.' }), 'ai.ask': () => ({ ok: true, text: 'Yes, about $1,000 is spare.' }) });
  assert.equal((await good.svc.ai.recap(facts)).ai, true); assert.equal((await good.svc.ai.ask('trip?', facts)).note, 'This is an estimate, not financial advice.');
  const bad = mk({ 'ai.recap': () => ({ ok: true, text: 'You spent $7,777.' }), 'ai.ask': () => ({ ok: true, text: 'You can spend $7,777.' }) });
  const r = await bad.svc.ai.recap(facts); assert.equal(r.ai, false); assert.match(r.text, /under plan/); assert.equal((await bad.svc.ai.ask('x', facts)).ok, false);
  const down = await mk({ 'ai.recap': () => ({ ok: false, error: { code: 'ai-cap' } }) }).svc.ai.recap(facts); assert.equal(down.ai, false); assert.match(down.note, /allowance/);
});
