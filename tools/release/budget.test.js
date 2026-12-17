import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { check, report } = createRequire(import.meta.url)('./budget.js');
const row = (app, kb) => ({ app, widgets: [app], view: kb * 1024, engine: 0, css: 0, total: kb * 1024, top: [] });
test('an app at or under the budget passes; over it fails unless it has a recorded debt', () => {
  const spec = { budgetKB: 8, debt: { a: 50 } };
  assert.equal(check([row('x', 7.9), row('a', 49)], spec).fail.length, 0);
  assert.deepEqual(check([row('x', 9), row('a', 51)], spec).fail.map((r) => r.app), ['x', 'a']);
});
test('the report lists every app that is over, with the amount', () => {
  const rows = [row('a', 20)], v = check(rows, { budgetKB: 8, debt: {} });
  const out = report(rows, v);
  assert.match(out, /\| a \|/); assert.match(out, /FAIL a/);
});
