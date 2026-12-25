// Golden tests: the live Calendar functions (apps/calendar.html, read only) against the engine, on the same inputs, in three device zones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLive, loadWithState, haveLive, extract } from './live.js';
import { rng, pick, int, inZones, dates, T, p2 } from './helpers.js';
import { liveOccursOn } from '../repeat.js';
import { clashes, freeFrom } from '../conflicts.js';
import fs from 'node:fs';
import vm from 'node:vm';
import * as O from '../occasions.js';
import * as D from '../dates.js';
import * as SRC from '../sources.js';
import { addDays } from '../../time/civil.js';

const skip = !haveLive && 'live Calendar source not present';
export const counts = { n: 0 };
const plain = (x) => (x === undefined ? 'undefined' : JSON.parse(JSON.stringify(x)));
const eq = (a, b, m) => { counts.n++; assert.deepEqual(plain(a), plain(b), m); };
const WN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

test('eventOccursOn: the old repeat rules give the same days (3 zones, 600 events x 120 days)', { skip }, () => {
  inZones(() => {
    const L = loadLive(['weekdayOf', 'eventOccursOn']), r = rng(7);
    for (let i = 0; i < 600; i++) {
      const start = addDays('2025-12-20', int(r, 0, 500)), rep = pick(r, [undefined, null, { type: 'daily' }, { type: 'weekly' }, { type: 'monthly' }, { type: 'yearly' }, { type: 'weekly', until: addDays(start, int(r, 0, 60)) }]);
      const ev = pick(r, [{ recurring: false, date: start }, { recurring: true, startDate: start, repeat: rep }, { recurring: true, startDate: start, repeat: rep, weekday: int(r, 0, 6) }, { recurring: true, repeat: rep }, { kind: 'task', date: start }]);
      for (const d of dates(addDays(start, -3), 40)) eq(liveOccursOn(ev, d), L.eventOccursOn(ev, d), JSON.stringify([ev, d]));
    }
    for (const s of ['2024-01-31', '2024-02-29', '2023-03-31', '2026-01-30']) for (const d of dates(s, 400)) for (const type of ['monthly', 'yearly']) { const ev = { recurring: true, startDate: s, repeat: { type } }; eq(liveOccursOn(ev, d), L.eventOccursOn(ev, d)); }
  });
});

test('findScheduleConflicts: same clashes (events and routine blocks)', { skip }, () => {
  const r = rng(11), toMin = (t) => { const p = t.split(':').map(Number); return p[0] * 60 + p[1]; };
  for (let i = 0; i < 400; i++) {
    const date = addDays('2026-12-01', int(r, 0, 40)), mk = (n) => Array.from({ length: n }, (_, k) => { const s = int(r, 6, 20) * 60 + int(r, 0, 3) * 15; return { id: 'e' + k + i, title: 'E' + k, date, time: T(s), endTime: pick(r, ['', T(s + int(r, 1, 6) * 30), T(s - 30)]), recurring: false }; });
    const evs = mk(int(r, 0, 5)), blocks = Array.from({ length: int(r, 0, 4) }, (_, k) => { const s = int(r, 5, 21) * 60; return { start: T(s), end: pick(r, [T(s + 60), '', T(s + 20)]), activity: 'B' + k }; });
    const wd = WN[new Date(date + 'T00:00:00Z').getUTCDay()], st = pick(r, ['', T(int(r, 5, 22) * 60 + int(r, 0, 3) * 15)]), en = pick(r, ['', st && T(Math.min(1439, toMin(st || '00:00') + int(r, 0, 5) * 30))]), ex = pick(r, [null, 'e0' + i]);
    const L = loadWithState(['weekdayOf', 'toMinutes', 'eventOccursOn', 'findScheduleConflicts'], { nativeEvents: { Bhargav: evs } }, { WEEKDAY_NAMES: WN, window: { scheduleTemplates: { Bhargav: { [wd]: blocks } } } });
    const live = L.findScheduleConflicts('Bhargav', date, st, en, ex), mine = clashes(st, en, { items: evs.map((e) => ({ id: e.id, title: e.title, time: e.time, endTime: e.endTime })), blocks, excludeId: ex, toMin });
    eq(mine, live, JSON.stringify([evs, blocks, st, en]));
  }
});

test('reminders: hitsDate, days in a month, the day line and the banner match', { skip }, () => {
  const L = loadLive(['reminderHitsDate', 'reminderDaysInMonth', 'categoryName', 'reminderEventsFor', 'pad2'], {}), r = rng(3);
  for (let m = 1; m <= 12; m++) eq(O.daysInMonth(m), L.reminderDaysInMonth(m));
  eq(O.daysInMonth(13), L.reminderDaysInMonth(13));
  for (let i = 0; i < 800; i++) {
    const m = int(r, 1, 12), d = int(r, 1, O.daysInMonth(m)), rem = { month: p2(m), day: p2(d) }, date = addDays('2023-01-01', int(r, 0, 2500));
    eq(O.hitsDate(rem, date), L.reminderHitsDate(rem, date), JSON.stringify([rem, date]));
    eq(O.hitsDate({ month: m, day: d }, date), L.reminderHitsDate(rem, date));
  }
  for (const y of [2023, 2024, 2025, 2028, 1900, 2000, 2100]) eq(O.hitsDate({ month: 2, day: 29 }, y + '-02-28'), L.reminderHitsDate({ month: '02', day: '29' }, y + '-02-28'), 'leap ' + y);
});

test('reminder titles and the banner words equal the live ones (emoji aside)', { skip }, () => {
  const cats = O.DEFAULT_CATEGORIES.concat([{ id: 'x', name: 'Appointment' }]);
  const L = loadWithState(['categoryName', 'categoryIcon', 'reminderEventsFor', 'reminderHitsDate'], { reminders: [], reminderCategories: cats }, { escapeHtml: (s) => s });
  const rs = [{ id: 'a', name: 'Jo', month: '12', day: '19', categoryId: 'cat-birthday' }, { id: 'b', name: 'Robin', month: '12', day: '19', categoryId: 'cat-anniversary' }, { id: 'c', name: 'Visa', month: '12', day: '19', categoryId: 'x' }, { id: 'd', name: 'Z', month: '12', day: '19', categoryId: 'gone' }];
  L.__set({ reminders: rs });
  const live = L.reminderEventsFor('2026-12-19').map((e) => e.title.replace(/\s*[\u{1F300}-\u{1FAFF}\u2600-\u27BF]+\s*$/u, ''));
  eq(rs.map((r) => O.liveTitle({ ...r }, cats)), live);
  eq(L.reminderEventsFor('2026-12-18'), []);
});

test('chores due: the same day for every kind of chore (3 zones)', { skip }, async () => {
  const kinds = ['daily', 'everyNDays', 'specificDays', 'asNeeded', 'weird'];
  for (const z of ['UTC', 'Asia/Kolkata', 'America/Los_Angeles']) {
    const r = rng(5); const chores = Array.from({ length: 80 }, (_, i) => { const k = pick(r, kinds); return { id: 'c' + i, name: 'Chore ' + i, freqType: k, freqDays: int(r, 1, 20), days: [pick(r, WN), pick(r, WN)], lastCompleted: pick(r, [null, addDays('2026-12-01', int(r, -20, 16))]), dueOverride: pick(r, [null, null, '2026-12-30']) }; });
    process.env.TZ = z;
    const got = [], todayStr = () => '2026-12-17';
    const L = loadLive(['loadChoresEvents', 'addDays', 'pad2'], { jdoc: () => ({ get: async () => ({ exists: true, data: () => ({ json: JSON.stringify(chores) }) }) }), currentUser: { uid: 'u' }, todayStr, WEEKDAY_NAMES: WN, addEvent: (d, title, src, c, p, t, l) => got.push([d, title]) });
    await L.loadChoresEvents();
    // the due day itself matches live; where it is SHOWN differs on purpose (CEO 2026-12-24: late on today, moved on its new day; tested in features/integration/chores-links.test.js)
    const mine = chores.map((c) => [SRC.choreDue(c, '2026-12-17'), c.name]).filter((x) => x[0]);
    eq(mine, got); delete process.env.TZ;
  }
});

test('routine blocks of a weekday: same titles, order and times as the live Calendar', { skip }, () => {
  const r = rng(9);
  for (let i = 0; i < 120; i++) {
    const blocks = Array.from({ length: int(r, 0, 8) }, (_, k) => { const s = int(r, 4, 22) * 60 + int(r, 0, 3) * 15; return pick(r, [{ start: T(s), end: T(s + 45), activity: 'A' + k }, { start: T(s), title: 'T' + k }, { start: '', name: 'N' + k }, { start: T(s), end: T(s + 30), label: 'L' + k }, { start: T(s) }, 'Plain' + k]); });
    const L = loadWithState(['fmtScheduleTime', 'eventsForRecurringWeekday', 'todoTasksLinkedToBlock'], {}, { WEEKDAY_NAMES: WN, activeCalendarProfile: 'P', window: { scheduleTemplates: { P: { [WN[new Date('2026-12-14T00:00:00').getDay()]]: blocks } }, todoTasksCache: {} }, SchedCats: { categorize: () => 'k', isVisible: () => true, meta: () => ({ label: 'K', color: 'c' }) } });
    const live = L.eventsForRecurringWeekday('2026-12-14').map((e) => ({ title: e.title, time: e.time, endTime: e.endTime, displayTime: e.displayTime }));
    eq(SRC.routineBlocks(blocks), live, JSON.stringify(blocks));
  }
});

test('time words: fmtScheduleTime, displayTime, toMinutes, minutesToTime', { skip }, () => {
  const L = loadLive(['fmtScheduleTime', 'displayTime', 'toMinutes', 'minutesToTime']), r = rng(2);
  for (let i = 0; i < 1500; i++) { const m = int(r, 0, 1439), t = T(m); eq(D.fmtScheduleTime(t), L.fmtScheduleTime(t)); eq(D.displayTime(t), L.displayTime(t)); eq(D.toMin(t), L.toMinutes(t)); eq(D.fromMin(m), L.minutesToTime(m)); }
  for (const v of ['', null, '2:30 PM \u2013 3:00 PM', '4:00', 'x']) eq(D.displayTime(v), L.displayTime(v));
});

test('the day list order: timed by time, untimed after (live eventsFor)', { skip }, () => {
  const r = rng(13);
  for (let i = 0; i < 200; i++) {
    const evs = Array.from({ length: int(r, 0, 10) }, (_, k) => ({ title: 'x' + k, source: 'Todo', sortKey: pick(r, ['', T(int(r, 0, 1439))]), time: '' }));
    const L = loadLive(['eventsFor'], { eventsByDate: { d: evs }, activeFilters: new Set(['todo']), eventsForRecurringWeekday: () => [], reminderEventsFor: () => [], nativeEventsForDate: () => [] });
    const live = L.eventsFor('d').map((e) => e.title);
    const items = evs.map((e) => ({ title: e.title, t: e.sortKey ? D.toMin(e.sortKey) : null }));
    eq(SRC.orderDay(items, '2026-12-20', '2026-12-17', 0).map((e) => e.title), live);
  }
});

// The "Use {time} instead" suggestion is new with the widget, so its golden is the approved mockup's own freeFrom (design/widgets/calendar.html).
test('freeFrom: the same free start as the approved mockup (2,000 busy days)', () => {
  const src = fs.readFileSync(new URL('../../../design/widgets/calendar.html', import.meta.url), 'utf8');
  const box = vm.createContext({ S: { items: [] } });
  vm.runInContext(`function parseTime(s){var p=s.split(':');return +p[0]*60+ +p[1]}function hm(m){return Math.floor(m/60)+':'+('0'+m%60).slice(-2)}\n${extract(src, 'conflicts')}\n${extract(src, 'freeFrom')}`, box);
  const hmOf = (m) => Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
  const check = (from, len, busy) => {
    box.S.items = busy.map((b, i) => ({ id: 'b' + i, date: 'd', src: 'event', who: 'me', t: b.start, dur: b.end - b.start }));
    const theirs = vm.runInContext(`freeFrom(${JSON.stringify({ type: 'event', id: 'new', date: 'd', start: hmOf(from), dur: len })})`, box);
    eq(freeFrom(from, len, busy), theirs != null && theirs + len <= 1440 ? theirs : null, JSON.stringify([from, len, busy]));
  };
  check(930, 60, [{ start: 900, end: 970 }]);                       // free from 16:15, not 16:30
  const r = rng(23);
  for (let i = 0; i < 2000; i++) check(int(r, 0, 287) * 5, pick(r, [15, 30, 45, 60, 90, 120]), Array.from({ length: int(r, 0, 6) }, () => { const start = int(r, 72, 270) * 5; return { start, end: start + int(r, 1, 30) * 5 }; }));
  assert.equal(freeFrom(930, 60, [{ start: 900, end: 970 }]), 975);
});
