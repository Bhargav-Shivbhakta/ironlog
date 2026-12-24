// Rating 2026-12-23, Grocery gap 3 (Paprika, AnyList): Cook keeps the screen on, and "You need in total" reads in the units you cook in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { convertQty } from '../../engines/grocery/units.js';
import { createWake } from './wake.js';
import { cookSheet } from './sheets-b.js';
import { createDevGrocery } from './dev.js';

const c = (q, u, s) => { const r = convertQty(q, u, s); return r.qty + ' ' + r.unit; };
test('units: metric and US both ways; pieces and "as written" stay', () => {
  assert.equal(c(150, 'g', 'us'), '5.25 oz'); assert.equal(c(500, 'g', 'us'), '1.1 lb'); assert.equal(c(1, 'kg', 'us'), '2.2 lb');
  assert.equal(c(240, 'ml', 'us'), '1 cups'); assert.equal(c(30, 'ml', 'us'), '2 tbsp'); assert.equal(c(5, 'ml', 'us'), '1 tsp');
  assert.equal(c(8, 'oz', 'metric'), '225 g'); assert.equal(c(2.5, 'lb', 'metric'), '1.15 kg'); assert.equal(c(2, 'cups', 'metric'), '475 ml'); assert.equal(c(1, 'tbsp', 'metric'), '15 ml');
  assert.equal(c(90, 'g dry', 'us'), '3.25 oz dry'); assert.equal(c(2, 'piece', 'us'), '2 piece'); assert.equal(c(3, 'cloves', 'metric'), '3 cloves'); assert.equal(c(150, 'g', 'recipe'), '150 g');
});
test('the Cook sheet: a Units choice above the totals, amounts converted, the screen state in the subtitle', async () => {
  const { cook } = await createDevGrocery({ today: () => '2026-12-14', hour: () => 12 }), C = await cook.model(), T = C.totals.find((x) => /^(g|ml)( dry)?$/.test(x.unit));
  assert.ok(T, 'a lunch with a weighed ingredient'); const want = convertQty(T.qty, T.unit, 'us');
  const sh = cookSheet({}, { cook: C, units: 'us', awake: 'Screen stays on' });
  assert.match(sh.b, /role="radiogroup" aria-label="Units"/); assert.match(sh.b, /aria-checked="true" data-act="c\.units\|us"/); assert.ok(sh.b.includes(String(Math.round(want.qty * 10) / 10) + ' ' + want.unit), 'converted');
  assert.match(sh.sub, / · Screen stays on$/); assert.ok(cookSheet({}, { cook: C }).b.includes(String(Math.round(T.qty * 10) / 10) + ' ' + T.unit), 'as written by default');
});
test('wake: asks once, says so, lets go on close, asks again when the page comes back', async () => {
  const ev = {}, doc = { visibilityState: 'visible', addEventListener: (k, f) => { ev[k] = f; } }; let asked = 0, released = 0;
  const nav = { wakeLock: { request: async () => { asked++; return { release: async () => { released++; }, addEventListener() {} }; } } };
  const w = createWake(nav, doc), said = []; await w.on((t) => said.push(t)); await w.on(); assert.equal(asked, 1); assert.deepEqual(said, ['Screen stays on']); assert.equal(w.held, true);
  await w.off(); assert.equal(released, 1); assert.equal(w.held, false); ev.visibilitychange(); assert.equal(asked, 1, 'closed: not asked again');
  await w.on(); assert.equal(asked, 2); const none = createWake({}, doc), s2 = []; await none.on((t) => s2.push(t)); assert.deepEqual(s2, [''], 'no wake lock here: nothing claimed');
});
