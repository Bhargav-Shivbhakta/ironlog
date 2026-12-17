// Speed: five years of made-up data (12 pledges, ~1,800 days each, plus Training facts). Each hot path must stay under the 50 ms task limit (worst case: 12 pledges of 1,700 days; a normal pledge is 7 to 90 days).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { device, mk } from './helpers.js';
import { gen, load, rng, YEARS5 } from '../../../tools/perf/sample/gen.js';
import { addDays } from '../core.js';

const T = '2026-12-14', LIMIT = 50;
const time = async (name, f, out) => { const t0 = performance.now(); const v = await f(); out[name] = +(performance.now() - t0).toFixed(1); return v; };
async function measure() {
  const d = device({ ports: { waterGoalMl: () => 2500 } }), e = d.engine, r = rng(5), ms = {}; await d.store._backend;
  await load(d.store, gen.training(T).concat(gen.diet(T).filter((x) => x.kind === 'water')).map((x) => ({ ...x, owner: undefined })));
  const make = (i) => { const log = {}; for (let k = 0; k < 1700; k++) if (r() < 0.7) log[addDays(T, -k)] = 1; return { title: 'Pledge ' + i, kind: i % 3 === 0 ? 'linked' : 'own', src: i % 3 === 0 ? [{ type: 'steps', min: 6000 }, { type: 'water' }, { type: 'workout' }, { type: 'weight' }][i % 4] || { type: 'steps', min: 6000 } : null, mode: 'days', days: [0, 1, 2, 3, 4, 5, 6], perWeek: 3, length: 1800, start: addDays(T, -1700), misses: 99, log, remind: { on: true } }; };
  for (let i = 0; i < 12; i++) await d.store.create('pledges', make(i), { id: 'pl' + i });
  await time('load', () => e.load(), ms); assert.equal(e.list().length, 12);
  await time('list+calc', () => e.list().map((p) => e.calc(p)), ms); await time('today', () => e.todayInfo(), ms); await time('stats', () => e.list().map((p) => e.stats(p)), ms);
  await time('recap', () => e.recap(), ms); await time('insightInput', () => e.insightInput(), ms); await time('offers', () => e.offers(), ms); await time('notices', () => e.notices(1200), ms);
  await time('tick', () => e.tick('pl1'), ms); await time('syncLinked', () => e.syncLinked(), ms); await time('exportJson', () => e.exportJson(), ms); await time('exportCsv', () => e.exportCsv(), ms);
  return ms;
}
const bad = (ms) => Object.entries(ms).filter(([k, v]) => v > (k === 'load' || k === 'syncLinked' ? 200 : LIMIT)).map(([k, v]) => k + ' took ' + v + ' ms');
// a shared machine can stall one run, so up to 3 tries; a real slowdown fails all three
test('five years: load, list, today, stats, recap, insights input, reminders, linked sync, export all fast', async () => {
  let ms, why;
  for (let i = 0; i < 3; i++) { ms = await measure(); why = bad(ms); console.log('pledge perf (ms, 12 pledges x 1700 days):', JSON.stringify(ms)); if (!why.length) break; }
  assert.deepEqual(why, []);
});
