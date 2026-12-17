// Golden: start-date override, hidden exercises, warm-up ticks, units per exercise, tile order and Period-mode set equal the live code (made-up data).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadLive, haveLive, LIVE_FILE } from './live.js';
import * as P from '../planmeta.js';
import { rng } from './fixtures.js';
import { addDays } from '../../time/civil.js';

const opt = { skip: !haveLive };
let n = 0; const same = (a, b, m) => { n++; assert.deepEqual(JSON.parse(JSON.stringify(a ?? null)), JSON.parse(JSON.stringify(b ?? null)), m); };
const NOW = Date.parse('2026-06-15T12:00:00');
class FixedDate extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const TODAY = '2026-06-15';
const clone = (o) => JSON.parse(JSON.stringify(o));
const src = haveLive ? fs.readFileSync(LIVE_FILE, 'utf8') : '';

const ORIG_PHASES = {
  program: { startDate: '2026-01-05', endDate: '2026-06-28' }, name: 'Alex', brand: { b2: 'Alex' }, tagline: '', heroText: 'Plan 5 Jan 2026 → 28 Jun 2026. Stay steady.',
  phases: [{ n: 1, name: 'Base', start: '2026-01-05', end: '2026-02-15' }, { n: 2, name: 'Build', start: '2026-02-16', end: '2026-06-28' }],
};
const ORIG_PLAIN = { program: { startDate: '2026-03-01', endDate: '2026-12-20' }, name: 'Sam', brand: { b2: 'Sam' }, tagline: '', heroEyebrow: '' };

test('golden start-date override: program, phases, hero text, tagline and brand shift together (TRN-030/221)', opt, () => {
  const r = rng(5);
  for (const orig of [ORIG_PHASES, ORIG_PLAIN]) {
    const prof = clone(orig); const O = { p1: clone(orig) }, PR = { p1: prof };
    const L = loadLive(['daysBetween', 'addDaysStr', 'fmtHuman', 'applyStartDateOverride'], { ORIGINAL_PROGRAM: O, PROFILES: PR });
    for (let i = 0; i < 60; i++) {
      const start = addDays('2025-07-01', Math.floor(r() * 700));
      const mine = P.shiftProgram(orig, start, { heroText: prof.heroText, name: prof.name });
      L.applyStartDateOverride('p1', start);
      same([mine.startDate, mine.endDate], [prof.program.startDate, prof.program.endDate], start);
      if (orig.phases) { same(mine.phases, prof.phases); same(mine.heroText, prof.heroText); } else same(mine.heroEyebrow, prof.heroEyebrow);
      same([mine.tagline, mine.brandB2], [prof.tagline, prof.brand.b2]);
    }
  }
  const L2 = loadLive(['fmtHuman']); for (const k of ['2026-01-05', '2027-12-31', '2026-06-09']) same(P.fmtHuman(k), L2.fmtHuman(k));
  same(P.startOverrideDate({ date: '2026-05-01' }), '2026-05-01'); same(P.startOverrideDate(null), null); same(P.startOverrideDate({}), null);
});

test('golden hidden exercises: hidden / visible, load pruning (TRN-081)', opt, async () => {
  const r = rng(8), ids = ['a1', 'a2', 'b3', 'b4'], days = ['Monday', 'Thursday'], dates = ['2026-06-14', '2026-06-15', '2026-06-16'];
  for (let i = 0; i < 80; i++) {
    const rem = { perm: {}, once: {} };
    for (const d of days) if (r() < .6) rem.perm[d] = ids.filter(() => r() < .4);
    for (const dt of dates) if (r() < .6) rem.once[dt] = days.flatMap((d) => ids.filter(() => r() < .3).map((id) => ({ day: d, id })));
    const L = loadLive(['exerciseHiddenFor', 'visibleExercises'], { exerciseRemovals: rem });
    const list = ids.map((id) => ({ id, name: id }));
    for (const d of days) for (const dt of dates) {
      for (const id of ids) same(P.hiddenFor(rem, id, d, dt), L.exerciseHiddenFor(id, d, dt));
      same(P.visibleExercises(rem, list, d, dt), L.visibleExercises(list, d, dt)); same(P.visibleExercises(rem, null, d, dt), L.visibleExercises(null, d, dt));
    }
  }
  // load: a missing / odd doc, and "once" entries older than 120 days are dropped
  for (const v of [null, {}, { perm: { Monday: ['a1'] } }, { once: { '2026-01-01': [{ day: 'Monday', id: 'a1' }], '2026-02-16': [], '2026-02-15': [], '2026-06-01': [{ day: 'x', id: 'y' }] }, perm: {} }]) {
    const L = loadLive(['loadExerciseRemovals'], { Date: FixedDate, exerciseRemovals: null, exerciseRemovalsDoc: () => ({ get: async () => ({ exists: !!v, data: () => v }) }) });
    await L.loadExerciseRemovals(); same(P.normalizeRemovals(v, TODAY), L.exerciseRemovals);
  }
  same(P.emptyRemovals(), { perm: {}, once: {} });
});
test('hide / restore (click handlers in the live code are inline, so these are unit tests that copy their lines; source guards below catch drift)', opt, () => {
  let rem = P.emptyRemovals();
  rem = P.removeOnce(rem, TODAY, 'Monday', 'a1'); rem = P.removeOnce(rem, TODAY, 'Monday', 'a2'); rem = P.removePerm(rem, 'Monday', 'a1'); rem = P.removePerm(rem, 'Monday', 'a1');
  same(rem, { perm: { Monday: ['a1'] }, once: { [TODAY]: [{ day: 'Monday', id: 'a1' }, { day: 'Monday', id: 'a2' }] } });
  const set = { Monday: [{ id: 'a1' }, { id: 'a2' }, { id: 'a3' }] }, hidden = P.hiddenHere(rem, set, 'Monday', TODAY);
  same(hidden.map((e) => e.id), ['a1', 'a2']); assert.equal(P.hiddenText(1), '1 exercise removed from this workout'); assert.equal(P.hiddenText(2), '2 exercises removed from this workout');
  const back = P.restoreHidden(rem, TODAY, 'Monday', ['a1', 'a2']);
  same(back, { perm: { Monday: [] }, once: { [TODAY]: [] } }); same(P.visibleExercises(back, set.Monday, 'Monday', TODAY).length, 3);
  same(rem.perm.Monday, ['a1']);   // the old state is not changed
  for (const line of ["(exerciseRemovals.once[date] = exerciseRemovals.once[date] || []).push({day:dayKey, id:id})", "if(l.indexOf(id)===-1) l.push(id)", "exerciseRemovals.perm[dayKey] = (exerciseRemovals.perm[dayKey]||[]).filter(function(x){ return x!==h.id; })", "exerciseRemovals.once[date] = exerciseRemovals.once[date].filter(function(x){ return !(x.day===dayKey && x.id===h.id); })"]) assert.ok(src.includes(line), line);
});

test('golden warm-up ticks: saved per date, empty removes, old dates pruned (TRN-082)', opt, () => {
  const r = rng(12);
  for (let i = 0; i < 100; i++) {
    const cache = {}; for (const d of ['2025-12-01', '2026-01-10', '2026-01-17', '2026-06-10', '2026-06-15']) if (r() < .6) cache[d] = { done: ['sn', 'i0'].filter(() => r() < .6) };
    const date = ['2026-06-15', '2026-06-12', '2026-01-10'][Math.floor(r() * 3)], done = ['sn', 'i0', 'i1', 'i2'].filter(() => r() < .45);
    let timer, payload; const L = loadLive(['saveWarmup', 'addDaysStr'], { warmupCache: clone(cache), _wuSaveT: null, todayStr: () => TODAY, warmupsDoc: () => ({ set: (v) => { payload = v; return Promise.resolve(); } }), setTimeout: (f) => { timer = f; return 1; }, clearTimeout() {} });
    L.saveWarmup(date, done); timer();
    const mine = P.setWarmup(cache, date, done, TODAY); same(mine, L.warmupCache); same({ byDate: mine }, payload);
  }
  same([...P.warmupDone({ x: { done: ['sn', 'i1'] } }, 'x')], ['sn', 'i1']); same([...P.warmupDone(null, 'x')], []);
});

test('golden units per exercise and tile order (TRN-070/076)', opt, async () => {
  const r = rng(21), ids = ['sq', 'bp', 'row', 'curl'];
  for (let i = 0; i < 60; i++) {
    const byId = r() < .2 ? null : Object.fromEntries(ids.filter(() => r() < .5).map((id) => [id, r() < .5 ? 'kg' : 'lb'])), profUnit = r() < .5 ? 'kg' : 'lb';
    let saved; const L = loadLive(['unitForExercise', 'setUnitForExercise', 'loadExerciseUnits'], { exerciseUnitsCache: byId && clone(byId), activeProfile: { liftUnit: profUnit }, userCol: () => ({ doc: () => ({ set: async (v) => { saved = v; }, get: async () => ({ exists: !!byId, data: () => ({ byId }) }) }) }) });
    for (const id of [...ids, 'zz']) same(P.unitOf(byId, id, profUnit), L.unitForExercise(id));
    const id = ids[Math.floor(r() * 4)], u = r() < .5 ? 'kg' : 'lb'; await L.setUnitForExercise(id, u);
    same(P.withUnit(byId, id, u), L.exerciseUnitsCache); same({ byId: P.withUnit(byId, id, u) }, saved);
  }
  for (let i = 0; i < 80; i++) {
    const list = ids.filter(() => r() < .85).map((id) => ({ id })), order = r() < .2 ? null : ids.filter(() => r() < .8).sort(() => r() - .5).concat(r() < .3 ? ['gone'] : []);
    const byKey = order ? { 'regular:Monday': order } : {}, L = loadLive(['applyExerciseOrder'], { exerciseOrderCache: r() < .1 ? null : byKey });
    same(P.applyOrder(L.exerciseOrderCache && byKey, 'regular:Monday', list), L.applyExerciseOrder('regular:Monday', list));
    same(P.applyOrder(byKey, 'period:Day 1', list), loadLive(['applyExerciseOrder'], { exerciseOrderCache: byKey }).applyExerciseOrder('period:Day 1', list));
  }
  let saved; const L = loadLive(['saveExerciseOrder', 'loadExerciseOrder'], { exerciseOrderCache: { 'regular:Friday': ['a'] }, userCol: () => ({ doc: () => ({ set: async (v) => { saved = v; } }) }) });
  await L.saveExerciseOrder('regular:Monday', ['x', 'y']); same(saved, { byKey: P.withOrder({ 'regular:Friday': ['a'] }, 'regular:Monday', ['x', 'y']) });
  assert.equal(P.orderKey('regular', 'Monday'), 'regular:Monday'); assert.ok(src.includes("orderKey") && /liftMode\s*\+\s*':'\s*\+\s*(dayKey|currentLiftDay)/.test(src), 'live order key shape');
});
test('tile drag move: copies the live splice lines (inline in the pointer handler, so a unit test; source guard below)', opt, () => {
  const live = (ids, dragged, target, top) => { ids = ids.slice(); ids.splice(ids.indexOf(dragged), 1); const toIdx = ids.indexOf(target); ids.splice(top ? toIdx : toIdx + 1, 0, dragged); return ids; };
  const base = ['a', 'b', 'c', 'd'];
  for (const d of base) for (const t of base) for (const top of [true, false]) same(P.moveTile(base, d, t, top), d === t ? null : live(base, d, t, top), d + t + top);
  same(P.moveTile(base, 'a', 'zz', true), null);
  assert.ok(src.includes('ids.splice(isTopHalf?toIdx:toIdx+1, 0, draggedId);') && src.includes('if(targetId===draggedId) return;'));
});
test('golden Period-mode set and cardio note (TRN-061/084)', opt, () => {
  const prof = { periodWorkouts: { 'Day 1': [{ id: 'p1' }], 'Day 2': [] }, periodCardio: { 'Day 1': '20 min' } }, plain = { periodWorkouts: null, periodCardio: null };
  const planAt = () => ({ workouts: { Monday: [{ id: 'm1' }] } });
  for (const [p, mode] of [[prof, 'period'], [prof, 'regular'], [plain, 'regular']]) {
    const L = loadLive(['activeWorkoutSetFor'], { activeProfile: p, planAt, todayStr: () => TODAY });
    same(P.workoutSetFor(mode, p, planAt().workouts), L.activeWorkoutSetFor(mode, TODAY));
  }
  same(P.periodDays(prof), ['Day 1', 'Day 2']); same(P.periodCardioNote(prof, 'Day 1'), '20 min'); same(P.periodCardioNote(plain, 'Day 1'), ''); assert.equal(P.hasPeriodMode(prof), true); assert.equal(P.hasPeriodMode(plain), false);
  assert.ok(src.includes("'Cardio: ' + activeProfile.periodCardio[dayKey]") || src.includes('periodCardio[dayKey]'));
});
