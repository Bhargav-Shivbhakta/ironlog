// The Training peek draws today's first screen from the last state the full widget drew (peek-snap.js), without the reads: that state must draw exactly what the
// full widget draws (S, M, L in three looks; Wide and Tall), a state from another day is never used, a past day opened is never kept, and reading it writes nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createBus } from '../../core/bus/bus.js';
import { memoryKv } from '../../data/sync/kv.js';
import { createDevTraining } from './dev.js';
import { viewOf } from './model-view.js';
import { widgetBody as core, headTools } from './widget-views-core.js';
import * as wide from './widget-views-wide.js';
import { readSnap, snapSaver, SNAP_KEY } from './peek-snap.js';

const TODAY = '2026-12-17', wait = () => new Promise((r) => setTimeout(r, 30));
const mk = (S, now) => ({ get state() { return S; }, ...viewOf(() => S, { now }) });
const bodies = (S, now) => ['S', 'M', 'L'].flatMap((s) => ['precision', 'almanac', 'daylight'].map((l) => core(mk(S, now), s, l, null))).concat(['S', 'L', 'W'].map((z) => headTools(mk(S, now), z)), wide.bodyWT(mk(S, now), 'W'), wide.bodyWT(mk(S, now), 'T'));
async function make() {
  const t = Date.parse(TODAY + 'T18:00:00Z'), kv = memoryKv(); let cur = TODAY;
  const d = await createDevTraining({ bus: createBus({ strict: false }), kv, today: () => cur, now: () => t }); await d.model.load();
  return { ...d, kv, now: () => t, day: (x) => { cur = x; } };
}

test('the kept state draws what the full widget draws, before and mid-session', async () => {
  const x = await make(), save = snapSaver(x.kv, () => TODAY, 1);
  save(x.model.state); await wait(); const S = await readSnap(x.kv, TODAY);
  assert.ok(S && S.ex.length === 5); assert.deepEqual(bodies(S, x.now), bodies(x.model.state, x.now));
  await x.model.act.tick('0|0'); await x.model.act.tick('0|1'); save(x.model.state); await wait();
  const S2 = await readSnap(x.kv, TODAY); assert.ok(S2.rest.on, 'the running rest comes back'); assert.equal(S2.ex[0].sets.filter((s) => s.d).length, 2);
  assert.deepEqual(bodies(S2, x.now), bodies(x.model.state, x.now));
});
test('the model keeps it after each draw; another day, another shape or a past day is never used', async () => {
  const x = await make(); x.model.keepSnap(); await new Promise((r) => setTimeout(r, 450));
  assert.equal((await x.kv.get(SNAP_KEY)).date, TODAY);
  assert.equal(await readSnap(x.kv, '2026-12-18'), null, 'tomorrow reads as before');
  await x.kv.set(SNAP_KEY, { v: 0, date: TODAY, S: x.model.state }); assert.equal(await readSnap(x.kv, TODAY), null, 'an older shape is ignored');
  await x.kv.set(SNAP_KEY, null); const save = snapSaver(x.kv, () => '2026-12-18', 1); save(x.model.state); await wait();
  assert.equal(await x.kv.get(SNAP_KEY), null, 'a day that is not today is not kept');
  save({ ...x.model.state, date: '2026-12-18', past: true }); await wait(); assert.equal(await x.kv.get(SNAP_KEY), null, 'a past day is not kept');
  assert.equal(await readSnap(null, TODAY), null); assert.equal(await readSnap({ get: async () => { throw new Error('x'); } }, TODAY), null);
});
test('reading it writes nothing, and the first paint loads no reads when it is there', async () => {
  const w = []; const kv = { get: async () => null, set: async (...a) => w.push(a) }; await readSnap(kv, TODAY); assert.deepEqual(w, []);
  const src = fs.readFileSync(new URL('./peek.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /^import .*(model-read|engines\/training\/read|profile)\.js/m, 'the reads load only without a kept state');
  assert.match(src, /import\('\.\/peek-read\.js'\)/);
});
