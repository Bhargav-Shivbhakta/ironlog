// Windowed reads (adapters/index.js WINDOWED) must give the same cards as reading every record ever, on 5 years of made-up data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../../../data/store/store.js';
import { createMemoryServer, createMemoryBackend } from '../../../data/store/memory-backend.js';
import { createBus } from '../../../core/bus/bus.js';
import { gen, load } from '../../../tools/perf/sample/gen.js';
import { loadRecords, buildData, READS } from '../adapters/index.js';
import { kindInfo } from '../../../data/kinds.js';
import { createStandard } from '../index.js';

const TODAY = '2026-12-17';
async function device() {
  const server = createMemoryServer({ clock: () => 1 }), backend = createMemoryBackend({ server, clock: () => 1 }), bus = createBus({ strict: false }); let n = 0;
  const store = createStore({ backend, bus, ids: () => 'i' + ++n }); store.plug({ session: () => ({ uid: 'alex', hid: 'home' }), permit: () => false });
  await load(store, Object.values(gen).flatMap((g) => g(TODAY))); return store;
}
async function everything(store) {                                  // the old behaviour: dated kinds in the 120-day window, every other kind whole
  const from = '2026-08-19', DATED = new Set(['workouts', 'checkins', 'diary', 'water', 'choreLog', 'skinCheckins', 'skinDone']), out = {};
  for (const kind of READS) { const info = kindInfo(kind), where = DATED.has(kind) ? [['date', '>=', from]] : [], rows = [];
    if (info.scope === 'U' || info.scope === 'UH') rows.push(...await store.query(kind, where));
    if (info.scope === 'H' || info.scope === 'UH') rows.push(...await store.query(kind, where, { owner: null }));
    out[kind] = rows; }
  return out;
}
test('windowed reads read far fewer records and give the same cards as reading everything', async () => {
  const store = await device(), ctx = { today: TODAY, me: 'alex', partner: 'sam', dateOf: () => null };
  const win = await loadRecords(store, TODAY), all = await everything(store);
  const count = (r) => Object.values(r).reduce((s, v) => s + v.length, 0);
  assert.ok(count(win) < count(all) / 2, `windowed ${count(win)} vs all ${count(all)}`);
  assert.ok(count(win) < 6000, 'one Insights run reads under 6,000 records after 5 years: ' + count(win));
  const engine = createStandard(), run = (rec) => engine.run(buildData(rec, ctx), { today: TODAY, viewer: 'alex', owner: 'alex', household: true });
  const a = run(win), b = run(all), core = (x) => JSON.stringify({ ...x, basis: null, why: null, visual: null, dataNote: null });
  assert.deepEqual(a.filter((x, i) => core(x) !== core(b[i])).map((x) => x.id), [], 'headline, support, action and outcome are the same');
  // Known, deliberate: the "From N ... in W weeks" basis (and the Why? numbers) of the four cards below now count the window, not every record since the first.
  assert.deepEqual(a.filter((x, i) => JSON.stringify(x) !== JSON.stringify(b[i])).map((x) => x.id).filter((id) => !['X6', 'X9', 'O1', 'K2'].includes(id)), [], 'no other card changes at all');
});
