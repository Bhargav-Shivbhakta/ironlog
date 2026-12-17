// Shared money among 2 to 5 members: shares add up, balances per member, the two-person rule still holds for old records.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTxn } from '../txn.js';
import { memberBalances, equalShares, sharedBalance } from '../shared.js';
import { myShareOf } from '../month.js';

test('equal shares always add up (cents), exact shares are checked', () => {
  const s = equalShares(100, ['a', 'b', 'c']); assert.equal(Math.round((s.a + s.b + s.c) * 100), 10000);
  assert.match(buildTxn({ amount: 90, scope: 'shared', categoryId: 'x', who: 'a', shares: { a: 30, b: 30, c: 20 } }, { today: '2026-12-17', id: 't', now: 1 }).error, /add up/);
  const r = buildTxn({ amount: 90, scope: 'shared', categoryId: 'x', who: 'a', shares: { a: 30, b: 30, c: 30 } }, { today: '2026-12-17', id: 't', now: 1 }); assert.equal(r.txn.owedAmount, 60); assert.equal(r.txn.splitMethod, 'shares');
});
test('three people: who owes whom, my own share, settled ones drop out', () => {
  const t = (who, amount, shares, o = {}) => ({ type: 'expense', who, amount, shares, owedAmount: amount - shares[who], ...o });
  const txns = [t('a', 90, { a: 30, b: 30, c: 30 }), t('b', 60, { a: 20, b: 20, c: 20 }), t('c', 30, { a: 10, b: 10, c: 10 }, { settled: true })];
  const a = memberBalances(txns, 'a', ['a', 'b', 'c']); assert.deepEqual(a, [{ member: 'b', amount: 10 }, { member: 'c', amount: 30 }]);
  assert.deepEqual(memberBalances(txns, 'b', ['a', 'b', 'c']), [{ member: 'a', amount: -10 }, { member: 'c', amount: 20 }]);
  assert.equal(myShareOf(txns[0], 'c'), 30);
});
test('two people, old records without shares: same answer as the live rule', () => {
  const txns = [{ type: 'expense', who: 'a', amount: 80, owedAmount: 40 }, { type: 'expense', who: 'b', amount: 30, owedAmount: 15 }];
  assert.equal(memberBalances(txns, 'a', ['a', 'b'])[0].amount, sharedBalance(txns, 'a'));
});
