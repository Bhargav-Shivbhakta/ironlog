// Rating 2026-12-23, Training gap 6 (Strong's warm-up calculator): warm-up sets ramp up to the working weight, on plates you can load, and go in front of the working sets with Undo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { memoryKv } from '../../data/sync/kv.js';
import { createDevTraining } from './dev.js';
import { warmupRamp } from '../../engines/training/index.js';
import { warm } from './sheets-b.js';

const w = (r) => r.map((x) => x.weight + 'x' + x.reps).join(' ');
test('the ramp: empty bar for 10, then about 40, 60 and 80 % rounded down to plates you can load', () => {
  assert.equal(w(warmupRamp(62.5, 'kg')), '20x10 25x5 37.5x3 50x2');
  assert.equal(w(warmupRamp(100, 'kg')), '20x10 40x5 60x3 80x2');
  assert.equal(w(warmupRamp(225, 'lb')), '45x10 90x5 135x3 180x2');
  assert.equal(w(warmupRamp(25, 'kg')), '20x10', 'light: only the bar'); assert.deepEqual(warmupRamp(20, 'kg'), [], 'at the bar: nothing');
  assert.equal(w(warmupRamp(100, 'kg', { bar: 15, plates: [10, 5] })), '15x10 35x5 55x3 75x2', 'your bar and your plates (no 2.5 kg: steps of 10)');
  assert.equal(w(warmupRamp(30, 'kg', { noBar: true })), '10x5 17.5x3 22.5x2', 'dumbbells: no empty-bar set');
  assert.deepEqual(warmupRamp(0, 'kg'), []); assert.deepEqual(warmupRamp(62.5, 'kg')[1].plates.plates, [2.5]);
  for (const x of [40, 57.5, 62.5, 100, 142.5, 200]) { const r = warmupRamp(x, 'kg'); r.forEach((s, i) => { assert.ok(s.weight < x); if (i) assert.ok(s.weight > r[i - 1].weight); assert.equal(((s.weight - 20) / 2.5) % 1, 0); }); }
});
test('Add puts the ramp before the working sets; again replaces it; Undo takes it out', async () => {
  const d = await createDevTraining({ bus: createBus({ strict: false }), kv: memoryKv(), today: () => '2026-12-17', now: () => Date.parse('2026-12-17T18:00:00Z') }), m = d.model; await m.load();
  const e = m.curEx(), n = e.sets.length, work = e.sets[0].w;
  const ws = warm(m).b; assert.match(ws, /Warm-up sets for Bench press/); assert.match(ws, /20 kg × 10/); assert.match(ws, /Empty bar/); assert.match(ws, /data-act="t\.warmsets\.add"/);
  const r = await m.act.warmSets(); assert.match(r.msg, /warm-up sets added to Bench press/);
  const e2 = m.curEx(); assert.equal(e2.sets.length, n + 4); assert.deepEqual(e2.sets.slice(0, 4).map((s) => s.type), ['warmup', 'warmup', 'warmup', 'warmup']); assert.equal(e2.sets[4].w, work);
  await m.undo(); assert.equal(m.curEx().sets.length, n, 'Undo restores the sets');
  await m.act.warmSets(); await m.act.warmSets(); assert.equal(m.curEx().sets.length, n + 4, 'a second Add replaces, never doubles');
});
