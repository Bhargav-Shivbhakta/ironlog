// Chaos: two devices tick the same pledge at random, going offline and online, 1000 operations. No tick may be lost.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { device, mk } from './helpers.js';
import { rng } from './fixtures.js';
import { addDays } from '../core.js';

test('1000 random ticks and unticks on two devices, with offline gaps: the final log is exactly what the last action per day said', async () => {
  const r = rng(7), a = device({ uid: 'ann' }), b = device({ uid: 'ann', server: a.server, state: { date: '2026-12-14', min: 700 } });
  await a.engine.load(); const { id } = await a.engine.add(mk({ start: '2026-11-01', length: 60, misses: 60 })); await b.engine.load();
  const days = Array.from({ length: 40 }, (_, i) => addDays('2026-11-01', i)).filter((x) => x <= '2026-12-14'), want = {}, last = {};
  // each day belongs to one device (the person ticks on one phone at a time); the other device must never undo it by writing a stale copy
  for (let i = 0; i < 1000; i++) {
    const dev = i % 2 ? a : b, day = days[Math.floor(r() * days.length)], mine = days.indexOf(day) % 2 === (dev === a ? 1 : 0); if (!mine) continue;
    if (r() < 0.05) await dev.backend.setOnline(false); if (r() < 0.2) await dev.backend.setOnline(true);
    const res = await dev.engine.tick(id, day, { force: true }); if (res.error) continue; want[day] = res.on ? 1 : 0; last[day] = dev;
  }
  await a.backend.setOnline(true); await b.backend.setOnline(true); await a.engine.load(); await b.engine.load();
  const expect = Object.keys(want).filter((d) => want[d]).sort(); for (const dv of [a, b]) assert.deepEqual(Object.keys(dv.engine.raw(id).log || {}).sort(), expect);
});
test('a refused write puts the old copy back and says so; the tick is not shown as done', async () => {
  const d = device(); await d.engine.load(); const a = await d.engine.add(mk()); d.store.update = async () => { throw Object.assign(new Error('no'), { code: 'permission-denied' }); };
  const t = await d.engine.tick(a.id); assert.ok(t.error); assert.equal((d.engine.raw(a.id).log || {})['2026-12-14'], undefined);
});
