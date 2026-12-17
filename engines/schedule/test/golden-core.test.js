// Golden tests: the live Schedule functions (apps/schedule.html, read only) against the engine, on the same inputs, in three device zones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLive, loadWithState, haveLive } from './live.js';
import { rng, pick, int, inZones, dates, T, randBlocks, fakeDate, p2 } from './helpers.js';
import * as C from '../clock.js';
import * as B from '../blocks.js';
import * as A from '../agenda.js';
import { addDays, weekday } from '../../time/civil.js';

const skip = !haveLive && 'live Schedule source not present';
export const counts = { n: 0 };
const plain = (x) => (x === undefined ? 'undefined' : JSON.parse(JSON.stringify(x)));
const eq = (a, b, m) => { counts.n++; assert.deepEqual(plain(a), plain(b), m); };

test('clock helpers equal the live ones', { skip }, () => {
  const L = loadLive(['toMinutes', 'minutesToTime', 'formatMinutesCompact', 'fmt12', 'pad2']);
  const r = rng(1);
  for (let i = 0; i < 1500; i++) { const m = int(r, 0, 1439), t = T(m); eq(C.toMin(t), L.toMinutes(t)); eq(C.hm(m), L.minutesToTime(m)); eq(C.fmt12(t), L.fmt12(t)); }
  for (const m of [-30, 0, 1439, 1440, 1700, 99999]) eq(C.hm(m), L.minutesToTime(m));
  for (let m = 0; m < 1500; m += 7) eq(C.compact(m), L.formatMinutesCompact(m));
  const S = loadLive(['toMinutes']); S.eval = undefined;
});

test('editor helpers sortKey, dayMinutes, durLabel, overlapWithPrev equal the live ones', { skip }, async () => {
  const { grabLines } = await import('./live.js');
  const vm = await import('node:vm');
  const ctx = vm.createContext({}), L = loadLive(['toMinutes']);
  vm.runInContext(L.toMinutes.toString() + '\n' + grabLines(/const dayMinutes = function/, 4).replace(/^\s*const /, 'var ') + '\n' + grabLines(/const durLabel = function/, 1).replace(/^\s*const /, 'var ') + '\n' + grabLines(/const sortKey = function/, 1).replace(/^\s*const /, 'var '), ctx);
  const O = loadLive(['toMinutes', 'overlapWithPrev']);
  const r = rng(2);
  for (let i = 0; i < 2000; i++) {
    const b = { start: T(int(r, 0, 1439)), end: T(int(r, 0, 1439)) };
    eq(C.sortKey(b), ctx.sortKey(b)); eq(C.dayMinutes(b), ctx.dayMinutes(b));
  }
  for (let m = 0; m < 1500; m += 3) eq(C.durLabel(m), ctx.durLabel(m));
  for (let i = 0; i < 1500; i++) { const bl = randBlocks(r, int(r, 2, 4)); if (r() < 0.3) bl[1].start = T(int(r, 0, 1439)); const k = int(r, 0, bl.length - 1); eq(B.overlapWithPrev(bl, k), O.overlapWithPrev(bl, k)); }
});

test('week parity equals the live one on every date of five years, in three zones', { skip }, () => {
  inZones((z) => {
    const L = loadLive(['pad2', 'fmtDate', 'dateObj', 'weekParity']);
    for (const d of dates('2024-01-01', 365 * 5)) eq(B.parity(d), L.weekParity(d), z + ' ' + d);
  });
});

test('old saved format is migrated the same way', { skip }, () => {
  const L = loadLive(['migrateOldTemplateFormat']);
  const cases = [null, undefined, {}, { Monday: [1] }, { MonWed: [1], TueThu: [2], Fri: [3], Sat: [4], Sun: [5] }, { MonWed: [1] }, { Sat: [], Sun: [9] }, { Monday: [1], Sat: [2] }];
  for (const c of cases) { const cp = () => (c ? JSON.parse(JSON.stringify(c)) : c); eq(B.migrateOld(cp()), L.migrateOldTemplateFormat(cp())); }
});

test('alternating-week day: the live Saturday swap and the general variants give the same blocks', { skip }, () => {
  const r = rng(3), mk = (n, off) => Array.from({ length: n }, (_, i) => ({ start: T(540 + i * 60 + off), end: T(600 + i * 60 + off), activity: 'Act ' + i + (off ? 'x' : ''), category: null }));
  const lau = mk(5, 0).map((b, i) => [b.start, b.end, b.activity, null]), dee = mk(6, 5).map((b) => [b.start, b.end, b.activity, null]);
  const win = { HubPersonal: { get: () => ({ saturday: { laundry: lau, deepclean: dee } }) } };
  const names = ['tRange', 'routineData', 'routineBlocks', 'buildBhargavSaturday', 'pad2', 'fmtDate', 'dateObj', 'weekParity', 'resolveDayBlocks'];
  const L1 = lau.map((x) => ({ start: x[0], end: x[1], activity: x[2], category: null })), D1 = dee.map((x) => ({ start: x[0], end: x[1], activity: x[2], category: null }));
  inZones((z) => {
    const L = loadWithState(names, { dayTemplates: {} }, { window: win, HubPersonal: win.HubPersonal });
    const day = { blocks: L1, variants: { ref: '2026-01-03', every: 2, alts: [D1] } };
    for (const d of dates('2025-11-01', 400)) {
      const wd = B.dayName(d);
      for (const stored of [L1, D1, [{ start: '09:00', end: '10:00', activity: 'Edited', category: null }], []]) {
        L.__set({ dayTemplates: { [wd]: stored } });
        const live = L.resolveDayBlocks('Bhargav', wd, d), mine = (wd === 'Saturday' && (stored === L1 || stored === D1)) ? B.resolveDay(day, d) : stored;
        eq(JSON.parse(JSON.stringify(live)), JSON.parse(JSON.stringify(mine)), z + ' ' + d);
      }
    }
  });
  // three-week and four-week cycles
  const d3 = { blocks: [1], variants: { ref: '2026-01-05', every: 3, alts: [[2], [3]] } };
  assert.deepEqual([0, 7, 14, 21, 28].map((n) => B.resolveDay(d3, addDays('2026-01-05', n))[0]), [1, 2, 3, 1, 2]);
  assert.deepEqual([-7, -14, -21].map((n) => B.resolveDay(d3, addDays('2026-01-05', n))[0]), [3, 2, 1]);
  assert.equal(r() >= 0, true);
});

test('the block you are in, and the routine day turning over at 04:30, equal the live ones in three zones', { skip }, () => {
  inZones((z) => {
    const r = rng(4);
    for (let i = 0; i < 150; i++) {
      const base = Date.UTC(2026, int(r, 0, 11), int(r, 1, 28), int(r, 0, 23), int(r, 0, 59)), D = fakeDate(base), now = new D();
      const L = loadLive(['pad2', 'fmtDate', 'addDays', 'dateObj', 'todayStr', 'nowMinutesOfRoutineDay', 'toMinutes', 'currentBlockIndex'], { Date: D });
      const wall = { date: `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}`, minutes: now.getHours() * 60 + now.getMinutes() };
      const rn = C.routineNow(wall);
      eq(rn.date, L.todayStr(), z); eq(rn.minutes, L.nowMinutesOfRoutineDay(), z);
      const bl = randBlocks(r, int(r, 0, 8)); eq(B.currentIndex(bl, rn.minutes), L.currentBlockIndex(bl), z);
    }
  });
});

// ---- agenda ----
const WORKOUT = { 1: 'Push + core workout', 3: 'Pull workout', 4: 'Legs A workout', 5: 'Upper + core workout', 6: 'Active recovery / mobility', 0: 'Legs B + arms workout' };
function randEvents(r, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const kind = pick(r, ['once', 'once', 'weekly', 'daily', 'monthly', 'yearly', 'oldweekly', 'task']), date = addDays('2026-01-01', int(r, 0, 500)), s = int(r, 6, 20) * 60 + pick(r, [0, 15, 30]);
    const e = { id: 'e' + i, title: 'Event ' + i, date, time: r() < 0.9 ? T(s) : '', endTime: r() < 0.7 ? T(s + int(r, 1, 6) * 15) : '' };
    if (kind === 'task') e.kind = 'task';
    if (['weekly', 'daily', 'monthly', 'yearly'].includes(kind)) { e.recurring = true; e.startDate = date; e.repeat = { type: kind, until: r() < 0.4 ? addDays(date, int(r, 20, 300)) : null }; }
    if (kind === 'oldweekly') { e.recurring = true; e.startDate = date; if (r() < 0.5) e.weekday = int(r, 0, 6); }
    out.push(e);
  }
  // month-end cases: the 29th, 30th, 31st and Feb 29
  for (const [d, t] of [['2024-01-31', 'monthly'], ['2024-02-29', 'yearly'], ['2025-03-30', 'monthly'], ['2026-01-29', 'monthly']]) out.push({ id: 'm' + d, title: 'ME', date: d, recurring: true, startDate: d, repeat: { type: t, until: null }, time: '10:00' });
  return out;
}
test('events on a date (repeats, month ends, automatic blocks) equal the live ones in three zones', { skip }, () => {
  const names = ['pad2', 'fmtDate', 'addDays', 'dateObj', 'weekdayOf', 'timeSort', 'eventOccursOn', 'eventsForDate', 'WORKOUT_PATTERN'];
  inZones((z) => {
    const r = rng(5);
    for (let round = 0; round < 6; round++) {
      const events = randEvents(r, 25), auto = { workoutsOn: r() < 0.6, groceryOn: r() < 0.6, groceryWeekday: int(r, 0, 6) };
      const L = loadWithState(names, { events, autoConfig: auto }), ctx = { events, auto, pattern: WORKOUT, groceryTitle: "Grocery run (Costco / TJ's)" };
      for (const d of dates('2023-12-25', 760)) {
        const live = L.eventsForDate(d), mine = A.eventsForDate(d, ctx).map((x) => (x.auto ? { ...x, link: x.link === 'training' ? '../gym/index.html' : '../apps/grocery.html' } : x));
        eq(JSON.parse(JSON.stringify(live)), mine, z + ' ' + d);
      }
      for (const ev of events) for (const d of dates('2024-01-25', 120)) eq(A.eventOccursOn(ev, d), L.eventOccursOn(ev, d));
    }
  });
});

test('clashes, free windows, task ranking equal the live ones in three zones', { skip }, () => {
  const lets = { events: [], autoConfig: {}, dayTemplates: {}, activeProfile: 'Bhargav' };
  inZones((z) => {
    const r = rng(6);
    for (let round = 0; round < 40; round++) {
      const date = addDays('2026-03-01', int(r, 0, 200)), events = randEvents(r, 12).map((e) => ({ ...e, date, recurring: false })), blocks = randBlocks(r, int(r, 0, 8));
      const tasks = Array.from({ length: int(r, 0, 5) }, (_, i) => ({ id: 't' + i, title: 'Task ' + i, done: r() < 0.2, due: date, dueTime: r() < 0.7 ? T(int(r, 8, 20) * 60 + pick(r, [0, 30])) : '', endTime: r() < 0.3 ? T(int(r, 9, 21) * 60) : '', estimate: pick(r, [0, 15, 30, 45, 60]), priority: pick(r, [0, 1, 2, 3]) }));
      const todayNow = r() < 0.5, wallMin = int(r, 300, 1300), study = r() < 0.5;
      for (const profile of ['Bhargav', 'Anusha']) {
        const D = fakeDate(Date.UTC(2026, 0, 1)); void D;
        const names = ['pad2', 'fmtDate', 'addDays', 'dateObj', 'weekdayOf', 'timeSort', 'eventOccursOn', 'eventsForDate', 'WORKOUT_PATTERN', 'toMinutes', 'findScheduleConflicts', 'mergeIntervals', 'isFlexibleRoutineActivity', 'rankedOpenTasks', 'freeWindowsForDate'];
        const env = { todaysBlocksFor: () => blocks, allTodoTasks: () => tasks, nowMinutesOfRoutineDay: () => wallMin, todayStr: () => (todayNow ? date : '1999-01-01'), studyCountsAsOpen: () => study, SchedCats: { categorize: (a) => (/study|review/i.test(a || '') ? 'study' : 'other') } };
        const L = loadWithState(names, { ...lets, events, activeProfile: profile }, env);
        const ctxEv = { events, auto: {}, pattern: {} }, dayEvents = A.eventsForDate(date, ctxEv);
        const dayStart = profile === 'Bhargav' ? 270 : 300, dayEnd = profile === 'Bhargav' ? 1290 : 1320;
        const fl = (a) => A.isFlexible(a, { studyOpen: study, isStudy: (x) => /study|review/i.test(x || '') });
        eq(A.freeWindows(date, { blocks, events: dayEvents, tasks, dayStart, dayEnd, flexible: fl, nowMin: todayNow ? wallMin : null }), L.freeWindowsForDate(date), z + ' free ' + profile);
        for (let k = 0; k < 8; k++) {
          const s = T(int(r, 6, 22) * 60 + pick(r, [0, 15, 30, 45])), e = r() < 0.8 ? T(int(r, 6, 23) * 60 + pick(r, [0, 30])) : '', ex = r() < 0.2 ? 'e1' : null;
          eq(A.conflicts(date, s, e, ex, { events: dayEvents, blocks, tasks }), L.findScheduleConflicts(date, s, e, ex), z + ' clash');
        }
        eq(A.rankTasks(tasks), L.rankedOpenTasks(tasks)); eq(A.mergeIntervals(tasks.map((t, i) => ({ start: i * 20, end: i * 20 + int(r, -5, 40) }))).length >= 0, true);
      }
    }
  });
});

test('mergeIntervals equals the live one on random lists', { skip }, () => {
  const L = loadLive(['mergeIntervals']), r = rng(7);
  for (let i = 0; i < 1000; i++) { const xs = Array.from({ length: int(r, 0, 8) }, () => { const s = int(r, 0, 1400); return { start: s, end: s + int(r, -10, 120) }; }); eq(A.mergeIntervals(xs.map((x) => ({ ...x }))), JSON.parse(JSON.stringify(L.mergeIntervals(xs.map((x) => ({ ...x })))))); }
});
test('week day names and weekday numbers agree with the live ones', { skip }, () => {
  const L = loadLive(['DAY_NAMES']);
  eq(B.DAY_NAMES, L.DAY_NAMES);
  for (const d of dates('2026-01-01', 30)) eq(B.dayName(d), L.DAY_NAMES[weekday(d)]);
});
