// Tests for rc-fresh.js: node --test tools/check/rc-fresh.test.js
const { test } = require('node:test'), assert = require('node:assert/strict');
const F = require('./rc-fresh');
const ok = (o = {}) => Object.assign({ id: 'a', value: 1, source: 'https://example.org', lastVerified: '2026-12-01', reviewEvery: 30, owner: 'Legal and compliance lead', verified: true }, o);
const run = (entries, today) => F.analyse({ t: { entries } }, today);
const levels = r => r.rows.map(x => x[2]);

test('inside the interval: nothing', () => { assert.deepEqual(run([ok()], '2026-12-31').rows, []); });
test('exactly on the due day is still fine; the day after is a WARN', () => {
  assert.deepEqual(run([ok()], '2026-12-31').rows, []);
  assert.deepEqual(levels(run([ok()], '2027-01-01')), ['WARN']);
});
test('past 2x the interval is a FAIL (the WARN is replaced, not doubled)', () => {
  assert.deepEqual(levels(run([ok()], '2027-01-30')), ['WARN']);          // 60 days = exactly 2x
  assert.deepEqual(levels(run([ok()], '2027-01-31')), ['FAIL']);          // 61 days
});
test('unverified: WARN always, clock runs from firstSeen, no lastVerified', () => {
  const u = ok({ verified: false, lastVerified: null, firstSeen: '2026-12-17' });
  assert.deepEqual(levels(run([u], '2026-12-18')), ['WARN']);
  assert.deepEqual(levels(run([u], '2027-01-20')), ['WARN', 'WARN']);     // unverified + past due
  assert.deepEqual(levels(run([u], '2027-03-01')), ['WARN', 'FAIL']);
});
test('schema problems FAIL: missing source, owner, bad interval, bad date, future date, duplicate id, unverified with a date', () => {
  for (const bad of [{ source: '' }, { owner: '' }, { reviewEvery: 0 }, { reviewEvery: 1.5 }, { lastVerified: '12/01/2026' }, { lastVerified: '2027-02-01' },
    { verified: 'yes' }, { verified: false, lastVerified: '2026-12-01', firstSeen: '2026-12-01' }]) {
    assert.ok(levels(run([ok(bad)], '2026-12-10')).includes('FAIL'), JSON.stringify(bad));
  }
  const noValue = ok(); delete noValue.value; assert.ok(levels(run([noValue], '2026-12-10')).includes('FAIL'));
  assert.ok(levels(run([ok(), ok()], '2026-12-10')).includes('FAIL'));
});
test('a file without entries fails', () => { assert.deepEqual(levels(F.analyse({ t: {} }, '2026-12-10')), ['FAIL']); });
test('the real reference/ files have no schema problem today', () => {
  const r = F.run({ today: '2026-12-18' }); assert.notEqual(r.status, 'FAIL', r.rows.filter(x => x[2] === 'FAIL').map(x => x.join(' ')).join('\n'));
  assert.ok(r.summary.includes('0 invalid'), r.summary);
});
