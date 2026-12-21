// A widget with only failed / claimed / kept pledges must not say "No pledges yet".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { body, bodyOne } from './widget-views.js';

const mk = (rows) => ({ b: { today: '2026-12-20', rows }, ui: {}, rows: () => rows, row: () => null, active: () => rows.filter((r) => r.st === 'active'), finished: () => rows.filter((r) => r.st === 'kept' || r.st === 'failed'), due: () => [], kept: () => [], nextSelf: () => null, order: () => [], claimed: () => rows.filter((r) => r.st === 'claimed'), best: () => null, week: () => [], sub: () => '', people: () => [], prizeOf: () => '', srcName: () => '' });
const r = (st) => ({ id: 'a', st, p: { title: 'Walk daily', length: 14 }, c: { missed: 3, allowed: 2, streak: 0 } });

test('no pledges at all: still "No pledges yet"', () => {
  for (const f of [body, bodyOne]) assert.match(f(mk([]), 'M'), /No pledges yet/);
});
test('only claimed: shows the last result and "Start a new pledge" at every size', () => {
  for (const h of [bodyOne(mk([r('claimed')])), body(mk([r('claimed')]), 'M'), body(mk([r('claimed')]), 'L')]) {
    assert.doesNotMatch(h, /No pledges yet/); assert.match(h, /Last: claimed/); assert.match(h, /Walk daily/); assert.match(h, /Start a new pledge/);
  }
});
test('only failed: the small widget opens that pledge instead of "No pledges yet"', () => {
  const h = bodyOne(mk([r('failed')])); assert.doesNotMatch(h, /No pledges yet/); assert.match(h, /Walk daily/); assert.match(h, /ticket~a/);
  assert.doesNotMatch(body(mk([r('failed')]), 'M'), /No pledges yet/);
});
