'use strict';
// The old Grocery plan setting becomes cycles, copy-only, and gives every week the same lines as before. Made-up data only.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');
const { loadCycles, convertCycles, loadGrocery } = require('./convert-grocery');
const lines = () => import(pathToFileURL(path.join(__dirname, '..', '..', 'engines', 'grocery', 'lines.js')).href);

const OLD = { startDate: '2026-12-12', activeWeek: 3, weeklyBudget: 90, cycleLength: 4, cycle: { 1: [{ p: 'rice', q: 1 }], 3: [{ p: 'oats', q: 2 }, { p: 'eggs', q: 1 }] }, everyWeek: [{ p: 'eggs', q: 1 }, { p: 'milk', q: 2 }] };
const products = ['rice', 'oats', 'eggs', 'milk'].map((id) => ({ id, price: 2 }));

test('the old plan becomes cycles; the old fields are left as they were', async () => {
  const C = await loadCycles(), before = JSON.stringify(OLD), out = convertCycles(OLD, C);
  assert.equal(JSON.stringify(OLD), before, 'the input is not changed');
  for (const k of Object.keys(OLD)) assert.deepEqual(out[k], OLD[k]);
  assert.deepEqual(out.cycles.map((c) => [c.id, c.every, c.start]), [['week-1', 4, '2026-12-12'], ['week-3', 4, '2026-12-26'], ['every-week', 1, '2026-12-12']]);
  assert.deepEqual(convertCycles(out, C).cycles, out.cycles, 'running it twice changes nothing');
});
test('every week of two years gets the same lines from the cycles as from the old plan', async () => {
  const C = await loadCycles(), L = await lines(), out = convertCycles(OLD, C);
  for (let w = 1; w <= 104; w++) {
    const L0 = await import(pathToFileURL(path.join(__dirname, '..', '..', 'engines', 'grocery', 'cycle.js')).href); L0.setCycleLength(OLD.cycleLength);
    const old = L.weekFromCycle(w, OLD.cycle, OLD.everyWeek, products), now = C.weekFromCycles(w, out.cycles, OLD.startDate, products).map(({ cycle, ...x }) => x);
    assert.deepEqual(now, old, 'week ' + w);
  }
});
test('the one-time import writes the cycles beside the old setting', async () => {
  const E = await loadGrocery();
  const imp = E.fromLegacy({ startDate: '2026-12-12', products: [], weeks: {} }, null, { schedule: OLD.cycle, everyWeek: OLD.everyWeek });
  const s = E.toRecords(imp).find((r) => r.kind === 'settings').data;
  assert.ok(Array.isArray(s.cycles) && s.cycles.length && s.cycle && s.everyWeek);
});
