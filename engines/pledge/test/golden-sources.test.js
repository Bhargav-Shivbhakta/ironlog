// Golden: every source ticks the same days as the live `sourceDone` (apps/pledge.html) on the same made-up person, in three device time zones.
// The live code reads Firestore documents; the new code reads store records. Both are made from one world (fixtures.js), so equal output means equal rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadLive, haveLive, fakeDate, localKey } from './live.js';
import { evaluate, TYPES, SRC, srcText, sourceDefaults } from '../sources.js';
import { loadFacts, needsOf } from '../readers.js';
import { NEEDS } from '../sources.js';
import { rng, randomWorld, toRecords, fakeStore, liveDb, GOAL, shift } from './fixtures.js';

const opt = { skip: !haveLive };
export let checks = 0;
const OWNER = 'Ana', CFG = [
  { type: 'schedule', name: 'walk' }, { type: 'schedule', name: 'Read' }, { type: 'daypct', pct: 50 }, { type: 'daypct', pct: 100 }, { type: 'morning', before: '08:00' }, { type: 'morning', before: '06:00' },
  { type: 'gym' }, { type: 'cardio' }, { type: 'volume' }, { type: 'weigh' }, { type: 'pace' }, { type: 'weightgoal', dir: 'down', target: 74.5 }, { type: 'weightgoal', dir: 'up', target: 75 },
  { type: 'steps', min: 8000 }, { type: 'diet' }, { type: 'protein' }, { type: 'calories' }, { type: 'skin' }, { type: 'skinfull' }, { type: 'chore', id: 'c2', name: 'Bins' }, { type: 'chore', id: 'zz', name: 'Dishes' },
  { type: 'chores_all' }, { type: 'todo' }, { type: 'todon', n: 3 }, { type: 'water' }, { type: 'watern', litres: 1 }, { type: 'overall', pct: 60 },
];
const NAMES = ['p2', 'today', 'addDays', 'dow', 'between', 'DOW', 'readJson', 'gymData', 'sourceDone', 'planPath', 'planExpected'];
for (const tz of ['UTC', 'Pacific/Auckland', 'America/Los_Angeles']) {
  test(`golden sources: ${CFG.length} source settings x 6 worlds [${tz}]`, opt, async () => {
    process.env.TZ = tz; let ran = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const r = rng(seed * 31), ms = new Date(2026, 5, 10 + seed * 11, seed % 2 ? 0 : 23, 30).getTime(), T = localKey(ms), w = randomWorld(r, T), db = liveDb(w, OWNER), rec = toRecords(w, T), store = fakeStore(rec);
      const plan = { [OWNER]: GOAL };
      const L = loadLive(NAMES, { Date: fakeDate(ms), uref: db.uref, firebase: { firestore: { FieldPath: { documentId: () => 'id' } } }, PLAN_GOALS: plan, window: {}, user: {} });
      for (const start of [shift(T, -9), shift(T, -30)]) {
        const needs = new Set(); CFG.forEach((c) => NEEDS[c.type].forEach((n) => needs.add(n)));
        const ports = { blocksOn: async (d) => { const FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']; return (w.tpl[FULL[new Date(d + 'T12:00:00').getDay()]] || []).map((b, i) => ({ name: b.activity || b.title, start: b.start, done: !!w.tlog[d + ':' + i] })); }, waterGoalMl: () => 2500, me: OWNER };
        const facts = await loadFacts({ store, ports, today: T }, needs, start);
        for (const s of CFG) {
          const p = { owner: OWNER, start, src: JSON.parse(JSON.stringify(s)) }, liveSet = [...(await L.sourceDone(p, {}))].sort(), got = evaluate(s, facts, { start, today: T, goal: GOAL, dietGoal: () => ({ kcal: w.goals.calories, protein: w.goals.protein }) });
          assert.deepEqual([...got.dates].sort(), liveSet, `${s.type} ${JSON.stringify(s)} start ${start} seed ${seed}`); checks++; ran++;
          if (s.type === 'weightgoal') assert.equal(JSON.stringify(got.meta), JSON.stringify(p.meta));
        }
      }
    }
    assert.equal(ran, CFG.length * 12);
  });
}
test('every live source type is in the catalogue, with the live labels where they are not reworded', () => {
  const live = ['schedule', 'daypct', 'morning', 'gym', 'cardio', 'volume', 'weigh', 'pace', 'weightgoal', 'steps', 'diet', 'protein', 'calories', 'skin', 'skinfull', 'chore', 'chores_all', 'todo', 'todon', 'water', 'watern', 'overall'];
  for (const t of live) { assert.ok(SRC[t], t); assert.ok(NEEDS[t], t); }
  assert.equal(TYPES.length, live.length + 4);                                      // sleep, focus, github, strava
  assert.equal(srcText({ type: 'steps', min: 12000 }), 'Steps · 12,000+'); assert.deepEqual(sourceDefaults('watern'), { type: 'watern', litres: 3 });
});
test('needsOf collects what the active linked pledges need', () => { assert.deepEqual([...needsOf([{ kind: 'linked', src: { type: 'steps' } }, { kind: 'own' }, { kind: 'linked', src: { type: 'water' } }])].sort(), ['gym', 'water']); });
