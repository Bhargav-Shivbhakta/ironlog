// Step order by product type (rating gap 5). Made-up routines.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layerOrder } from '../layer.js';

const st = (id, kind) => ({ id, name: id, kind });
test('known kinds go in the usual order; unknown kinds keep their place; ties keep the person’s order', () => {
  const o = layerOrder([st('spf', 'sunscreen'), st('moist', 'moisturiser'), st('c', 'cleanser'), st('x', 'gua sha'), st('s1', 'serum'), st('s2', 'serum')]);
  assert.deepEqual(o.order, ['c', 's1', 's2', 'x', 'moist', 'spf']); assert.equal(o.changed, true);
  assert.deepEqual(o.moved, ['c', 's1', 's2', 'moist', 'spf']);
  const same = layerOrder([st('c', 'cleanser'), st('t', 'toner'), st('m', 'moisturiser'), st('spf', 'sunscreen')]); assert.equal(same.changed, false); assert.deepEqual(same.moved, []);
  assert.deepEqual(layerOrder([]).order, []); assert.equal(layerOrder([st('a', 'gua sha'), st('b', '')]).changed, false);
  assert.deepEqual(layerOrder([st('b', 'Balm'), st('o', 'OIL')]).order, ['o', 'b']);       // kinds in any case
});
test('the engine puts one routine in order with one change, and Undo puts it back', async () => {
  const { createBus } = await import('../../../core/bus/bus.js'), { createDevSkin } = await import('../../../features/skin/dev.js');
  const fs = await import('node:fs'), ref = JSON.parse(fs.readFileSync(new URL('../../../reference/skin-clash.json', import.meta.url), 'utf8'));
  const d = await createDevSkin({ bus: createBus({ strict: false }), today: () => '2026-12-13', ref, ing: true }), E = d.engine;
  const before = (await E.plan()).routines.find((r) => r.id === 'morning').steps.map((s) => s.id);
  assert.equal(E.layerOf('morning').changed, true); assert.equal(E.layerOf('night').changed, false);
  assert.equal(await E.orderSteps('morning'), true); const after = (await E.plan()).routines.find((r) => r.id === 'morning').steps.map((s) => s.id);
  assert.ok(after.indexOf('morning-vitc') < after.indexOf('morning-moist')); assert.equal(E.layerOf('morning').changed, false); assert.equal(await E.orderSteps('morning'), false);
  await E.undo(); assert.deepEqual((await E.plan()).routines.find((r) => r.id === 'morning').steps.map((s) => s.id), before);
});
