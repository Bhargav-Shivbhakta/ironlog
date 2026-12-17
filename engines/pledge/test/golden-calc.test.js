// Golden: the Pledge maths equals the live apps/pledge.html on random pledges, every day, in three device time zones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLive, haveLive, fakeDate, localKey } from './live.js';
import { calc, isDue, dueToday, pend, plen, weekBlocks, weekTicks, inWindow } from '../core.js';
import { rng, randomPledge } from './fixtures.js';

const opt = { skip: !haveLive };
export let checks = 0;
const same = (a, b, m) => { checks++; assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); };
const NAMES = ['p2', 'today', 'addDays', 'dow', 'between', 'plen', 'pend', 'weekBlocks', 'weekTicks', 'calc', 'inWindow', 'isDue', 'dueToday'];

for (const tz of ['UTC', 'Pacific/Auckland', 'America/Los_Angeles']) {
  test(`golden calc, isDue, dueToday, weeks: 60 pledges x 24 days [${tz}]`, opt, () => {
    process.env.TZ = tz;
    const r = rng(7); let n = 0;
    for (let i = 0; i < 24; i++) {
      const ms = new Date(2026, 0, 3 + i * 17, i % 2 ? 0 : 23, i % 2 ? 5 : 55).getTime(), T = localKey(ms);
      const L = loadLive(NAMES, { Date: fakeDate(ms) });
      assert.equal(L.today(), T);
      for (let k = 0; k < 60; k++) {
        const p = randomPledge(r, T); n++;
        same(calc(p, T), L.calc(p), 'calc ' + JSON.stringify(p) + ' ' + T);
        same(pend(p), L.pend(p)); same(plen(p), L.plen(p)); same(weekBlocks(p), L.weekBlocks(p));
        for (const w of weekBlocks(p)) same(weekTicks(p, w), L.weekTicks(p, w));
        for (let d = -3; d < 40; d += 3) { const day = L.addDays(p.start, d); same(isDue(p, day), L.isDue(p, day), 'isDue'); same(inWindow(p, day), L.inWindow(p, day)); }
        for (const day of [T, L.addDays(T, 1), L.addDays(T, -1)]) same(dueToday(p, day), L.dueToday(p, day), 'dueToday ' + JSON.stringify(p) + day);
      }
    }
    assert.ok(n === 1440);
  });
}
test('rest days and pauses change nothing when unused, and shift the end when used', () => {
  const p = { start: '2026-03-02', length: 14, days: [0, 1, 2, 3, 4, 5, 6], misses: 1, log: {}, mode: 'days' };
  assert.equal(pend(p), '2026-03-15');
  assert.equal(pend({ ...p, pauses: [{ from: '2026-03-05', to: '2026-03-07' }] }), '2026-03-18');
  assert.equal(calc({ ...p, rest: { '2026-03-03': 1 } }, '2026-03-10').totalDue, 13);
});
