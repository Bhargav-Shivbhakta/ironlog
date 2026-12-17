// Golden: nightly record, reactions, due notes, weekly key, review fields and the programme shift equal the live code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCore, loadApp, haveLive, rng } from './live.js';
import { trackSave, concerning, dueIn, dueText, weekKey, REACTIONS, CONCERNING } from '../tracking.js';
import { layout, shiftMap, shiftDates, offsetOf, phaseFor, reviewFields, allScaleMetrics } from '../programme.js';
import { addDays, daysBetween } from '../civil.js';

const opt = { skip: !haveLive };
let n = 0; const same = (a, b, m) => { n++; assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); };
const ZONES = ['UTC', 'America/Los_Angeles', 'Pacific/Auckland'];

test('golden tracking: trackSave, concerning, dueIn and the due sentence equal the live code', opt, () => {
  const C = loadCore(), r = rng(2);
  for (let i = 0; i < 300; i++) {
    const date = '2026-11-' + String(1 + Math.floor(r() * 28)).padStart(2, '0'), prev = r() < 0.5 ? { dryness: '3', overall: 'same', observation: 'x', reactions: ['Redness'], savedAt: 'old' } : null;
    const vals = r() < 0.7 ? { dryness: Math.floor(r() * 11), comfort: r() < 0.5 ? 7 : '4' } : {}, overall = ['', 'better', 'same', 'worse'][Math.floor(r() * 4)], reacts = REACTIONS.filter(() => r() < 0.3), obs = r() < 0.5 ? null : r() < 0.5 ? '' : 'note ' + i;
    const la = prev ? { [date]: { ...prev } } : {}, lb = prev ? { [date]: { ...prev } } : {};
    const a = trackSave(la, date, vals, overall, reacts, obs, 'T'), b = C.trackSave(lb, date, vals, overall, reacts, obs); b.savedAt = 'T'; lb[date].savedAt = 'T';
    same(a, b, 'record'); same(la, lb, 'log'); same(concerning(reacts), C.concerning(reacts), 'concerning');
  }
  same(CONCERNING, C.CONCERNING, 'concerning list');
  for (const z of ZONES) {
    process.env.TZ = z; const C2 = loadCore();
    for (const arr of [[], [{ date: '2026-12-01' }], [{ date: '2026-11-01' }, { date: '2026-12-10' }]]) for (const interval of [7, 14, 28]) for (const today of ['2026-12-10', '2026-12-11', '2026-12-17', '2026-12-24', '2027-01-30']) {
      same(dueIn(arr, interval, today), C2.dueIn(arr, interval, today), 'dueIn');
      const L = loadApp(['daysSince', 'lastEntry', 'dueNote'], { todayStr: () => today }); same(dueText(arr, interval, 'weight', today), L.dueNote(arr, interval, 'weight'), 'dueNote ' + today);
    }
  }
  console.log('tracking golden comparisons', n);
});
test('golden tracking: the weekly review key equals the live weekStartFor, in 3 zones', opt, () => {
  for (const z of ZONES) { process.env.TZ = z; const L = loadApp(['pad2', 'addDays', 'weekdayOf', 'weekStartFor']); for (let i = 0; i < 400; i++) { const d = addDays('2026-09-01', i); same(weekKey(d), L.weekStartFor(d), z + ' ' + d); } }
});
test('golden programme: shifting the start moves ranges, plan dates and review dates exactly as the live calendar does', opt, () => {
  for (const z of ZONES) {
    process.env.TZ = z; const C = loadCore(), T = C.calendar(C.TEMPLATE_START);
    const phases = T.months.map((m) => ({ key: m.key, name: m.name, objective: m.objective, days: daysBetween(m.range[0], m.range[1]) + 1, fields: C.trackFields(m.key) }));
    for (const start of ['2026-10-01', '2026-10-02', '2026-09-15', '2026-12-31', '2027-03-01', '2026-06-30']) {
      const live = C.calendar(start), mine = layout(start, phases), off = offsetOf(C.TEMPLATE_START, start);
      same(mine.map((p) => [p.from, p.to]), live.months.map((m) => m.range), 'ranges ' + start);
      same(mine.map((p) => p.reviewOn), live.reviews, 'reviews ' + start);
      same(shiftMap(T.plan, off), live.plan, 'plan ' + start); same(shiftDates(T.reviews, off), live.reviews, 'review shift');
      for (let i = -5; i < 170; i += 3) { const d = addDays(start, i), m = C.monthFor(start, d), p = phaseFor(mine, d); same(p && p.key, m && m.key, 'monthFor ' + d); if (m) same(reviewFields(p), C.trackFields(m.key).filter((f) => f.type === 'scale').map((f) => f.label), 'review fields'); }
    }
    const L = loadApp(['allTrackingMetrics'], { SKIN_TRACKING_FIELDS: Object.fromEntries(T.months.map((m) => [m.key, C.trackFields(m.key)])) });
    same(allScaleMetrics(layout('2026-10-01', phases)), L.allTrackingMetrics(), 'all metrics');
  }
  console.log('programme golden comparisons', n);
});
