// Golden: completion, streak, best streak, days complete and the heat map equal the live app on the live plan, many start dates, 3 device zones, random logs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCore, loadApp, haveLive, rng } from './live.js';
import { completion, streak, bestStreak, completeDays, heat, scanRange } from '../progress.js';
import { addDays } from '../civil.js';

const opt = { skip: !haveLive };
let n = 0; const same = (a, b, m) => { n++; assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); };
const ZONES = ['UTC', 'America/Los_Angeles', 'Pacific/Auckland'], STARTS = ['2026-10-01', '2026-10-09', '2026-09-20', '2026-12-30', '2027-01-03'];
const PROFILES = ['Bhargav', 'Anusha'];   // the live app's two fixed profiles: used only as inputs to the oracle

function randomLog(C, profile, start, r, from, to, rate) {
  const log = {};
  for (let d = from; d <= to; d = addDays(d, 1)) { const keys = C.requiredKeys(profile, d, start) || []; const full = r() < rate; for (const k of keys) if (full || r() < 0.5) log[k] = true; }
  return log;
}
test('golden progress: completion, streak, best streak, complete days, heat equal the live code', opt, () => {
  for (const tz of ZONES) {
    process.env.TZ = tz; const C = loadCore();
    for (const profile of PROFILES) for (const start of STARTS) {
      const r = rng(start.length * 7 + profile.length + tz.length), keysFor = (d) => C.requiredKeys(profile, d, start);
      for (const rate of [0.3, 0.8, 0.95, 1]) {
        const log = randomLog(C, profile, start, r, addDays(start, -3), addDays(start, 160), rate);
        for (let i = -3; i < 165; i += 7) {
          const today = addDays(start, i);
          same(completion(keysFor, today, log), C.completion(profile, today, start, log), `completion ${profile} ${start} ${today}`);
          same(streak(keysFor, log, today), C.streak(profile, start, log, today), `streak ${today}`);
          const cal = C.calendar(start), from = profile === 'Anusha' ? addDays(today, -90) : cal.months[0].range[0], to = profile === 'Anusha' ? today : cal.months[cal.months.length - 1].range[1];
          const rg = scanRange(from, to, today); same(rg, C.scanRange(profile, start, today), 'scanRange');
          same(bestStreak(keysFor, log, rg), C.bestStreak(profile, start, log, today), 'best'); same(completeDays(keysFor, log, rg), C.completeDays(profile, start, log, today), 'complete days');
          same(heat(keysFor, log, today, 56), C.heat(profile, start, log, today, 56), 'heat 56');
        }
      }
    }
  }
  console.log('progress golden comparisons', n);
});
test('golden progress: the live page versions (routineCompletion, calculateStreak, completedDaysCount) equal the engine', opt, () => {
  process.env.TZ = 'UTC'; const C = loadCore(); let m = 0;
  for (const profile of PROFILES) for (const start of ['2026-10-01', '2026-10-14']) {
    const r = rng(11), log = randomLog(C, profile, start, r, '2026-09-20', '2027-03-10', 0.85), cal = C.calendar(start), keysFor = (d) => C.requiredKeys(profile, d, start);
    for (const today of ['2026-10-05', '2026-11-20', '2026-12-31', '2027-02-14']) {
      const L = loadApp(['pad2', 'addDays', 'weekdayOf', 'daysBetween', 'SKIN_QTY', 'SKIN_AM_ROUTINE', 'SKIN_TREATMENTS', 'skinBodyStepsFor', 'ANUSHA_MORNING', 'ANUSHA_NIGHT', 'stepKey', 'bhargavRequiredStepKeysFor', 'anushaRequiredStepKeysFor', 'requiredStepKeysFor', 'routineCompletion', 'calculateStreak', 'statsScanRange', 'completedDaysCount'],
        { todayStr: () => today, SKIN_DATE_PLAN: cal.plan, SKIN_MONTHS: cal.months, stepLog: log, activeProfile: profile });
      same(L.routineCompletion(today), completion(keysFor, today, log), 'page completion'); same(L.calculateStreak(), streak(keysFor, log, today), 'page streak');
      same(L.completedDaysCount(), completeDays(keysFor, log, scanRange(...(profile === 'Anusha' ? [addDays(today, -90), today] : [cal.months[0].range[0], cal.months[cal.months.length - 1].range[1]]), today)), 'page days'); m += 3;
    }
  }
  console.log('page golden comparisons', m);
});
