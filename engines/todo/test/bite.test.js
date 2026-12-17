// The golden tests must fail when the code is wrong: each comparator is run against a deliberately broken function and has to report differences.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { haveLive } from './live.js';
import { compareParse, repeatCompare, viewCompare } from './golden.js';
import { parse } from '../parse.js';
import { nextDue } from '../repeat.js';
import { showDue, score } from '../logic.js';
import { addDays } from '../dates.js';

const skip = { skip: !haveLive };
test('break 1: a parser that puts every day one day late is caught', skip, () => {
  const r = compareParse((t, c) => { const o = parse(t, c); if (o.due) o.due = addDays(o.due, 1); return o; }); assert.ok(r.bad.length > 1000, String(r.bad.length));
});
test('break 2: a monthly repeat that does not clamp the month end is caught', skip, () => {
  const r = repeatCompare((d, rep, f) => { if (rep === 'monthly') { const [y, m, dd] = d.split('-').map(Number); const t = new Date(Date.UTC(y, m, dd)); return t.toISOString().slice(0, 10); } return nextDue(d, rep, f); }); assert.ok(r.bad.length > 0, 'monthly overflow must differ');
});
test('break 3: showDue that ignores the start date, and a score without priority, are caught', skip, () => {
  assert.ok(viewCompare((t, today, S) => showDue({ ...t, startDate: null }, today, S)).bad.length > 0);
  assert.ok(viewCompare(showDue, (it, all, today) => score({ ...it, t: { ...it.t, priority: 0 } }, all, today)).bad.length > 0);
});
test('break 4: a parser that forgets the priority words is caught', skip, () => {
  assert.ok(compareParse((t, c) => { const o = parse(t, c); o.pri = 0; return o; }, undefined, ['UTC'], [[2026, 12, 14, 9, 40]]).bad.length > 10);
});
test('the real functions pass the same comparators', skip, () => {
  assert.equal(compareParse(parse).bad.length, 0); assert.equal(repeatCompare().bad.length, 0); assert.equal(viewCompare().bad.length, 0);
});
