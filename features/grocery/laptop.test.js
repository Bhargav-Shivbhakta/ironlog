// The laptop pages' wiring and list logic without a browser: every page has a route, a phone sheet that belongs to a page is handed to it, a phone is left alone,
// lines group by store and aisle, and the pantry filters and sorts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROUTES } from '../../core/router/routes.js';
import { LAP_PAGES, hookLaptop } from './laptop-hook.js';
import { takeOver } from './pages.js';
import { grouped, storeTotals, weekdayDate } from './laptop-util.js';
import { visibleRows } from './laptop-pantry.js';

test('every laptop page has its route in the Grocery door', () => {
  for (const n of LAP_PAGES) assert.equal(ROUTES['grocery-' + n] && ROUTES['grocery-' + n].door, 'grocery', n);
});

test('on a phone nothing is claimed and routes go to the widget', async () => {
  const seen = []; globalThis.window = { innerWidth: 390, addEventListener() {} }; globalThis.document = {};
  const w = hookLaptop({ route: async (r) => { seen.push(r.name); } }, {});
  assert.equal(await takeOver('list'), false); assert.equal(await takeOver('staples'), false);
  await w.route({ name: 'grocery-list' }); assert.deepEqual(seen, ['grocery-list']);
  delete globalThis.window; delete globalThis.document;
});

test('on a laptop, sheets that are not pages stay sheets', async () => {
  globalThis.window = { innerWidth: 1440, addEventListener() {} }; globalThis.document = {};
  hookLaptop({ route: async () => {} }, {});
  for (const n of ['item', 'scan', 'receipt', 'product', 'kroger', 'links', 'quickadd', 'weight']) assert.equal(await takeOver(n), false, n);
  delete globalThis.window; delete globalThis.document;
});

const item = (id, s, c, o = {}) => ({ id, s, c, p: 2, q: 1, b: 0, pp: null, done: false, ...o });
test('lines group by store, then by the aisle order, with a total per store', async () => {
  const D = { wk: 1, stores: ['A', 'B'], order: ['Dairy', 'Produce'], items: [item('1', 'B', 'Produce'), item('2', 'A', 'Produce', { q: 2 }), item('3', 'A', 'Dairy', { done: true, b: 1, pp: 3 })] };
  const g = await grouped({ D, g: {} });
  assert.deepEqual(g.map((s) => [s.store, s.sections.map((c) => c.section)]), [['A', ['Dairy', 'Produce']], ['B', ['Produce']]]);
  assert.deepEqual(storeTotals(g[0]), { n: 2, total: 7 });
});

test('the pantry table filters by place and words and sorts by use-by, soonest first', () => {
  const row = (id, name, location, expiry, tracked = true) => ({ product: { id, name, category: 'food' }, inv: { location, expiry, onHand: 1 }, tracked, status: 'full', pred: null });
  const m = { D: { rows: [row('a', 'Milk', 'Fridge', '2026-12-30'), row('b', 'Yoghurt', 'Fridge', '2026-12-22'), row('c', 'Rice', 'Pantry shelf', ''), row('d', 'Honey', 'Cupboard', '', false)] } };
  const st = { pa: { place: 'All', cat: 'all', sort: 'useby', q: '', only: {} } }, ctx = { m, st, today: () => '2026-12-21' }, names = () => visibleRows(ctx).map((r) => r.product.name);
  assert.equal(weekdayDate('2026-12-21'), 'Mon 21 Dec');
  assert.deepEqual(names(), ['Yoghurt', 'Milk', 'Honey', 'Rice']);
  st.pa.place = 'Fridge'; st.pa.q = 'mil'; assert.deepEqual(names(), ['Milk']);
  st.pa.place = 'All'; st.pa.q = ''; st.pa.only = { un: true }; assert.deepEqual(names(), ['Honey']);
});
