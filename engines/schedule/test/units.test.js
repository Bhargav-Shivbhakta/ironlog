import test from 'node:test';
import assert from 'node:assert/strict';
import * as TR from '../travel.js';
import * as BO from '../both.js';
import * as BU from '../busy.js';
import * as V from '../review.js';
import * as TL from '../timeline.js';
import * as RM from '../remind.js';
import * as IC from '../ics.js';
import * as Z from '../zones.js';
import * as RO from '../routines.js';
import * as BL from '../blocks.js';
import * as ST from '../stats.js';
import { parseTimetable } from '../parse.js';
import { memoryKv } from '../../../data/sync/kv.js';
import { rng, int } from './helpers.js';

// ---------- travel ----------
const A = { lat: 51.5, lng: -0.12 }, Bp = { lat: 51.51, lng: -0.1 };
const mk = (call, o = {}) => TR.createTravel({ call, flags: async () => ({ adapters: { mapbox: { enabled: true } } }), kv: memoryKv(), now: () => 1e9, ...o });
test('travel: a good answer is used and cached', async () => {
  let calls = 0; const t = mk(async () => { calls++; return { distanceM: 4000, durationSec: 780, estimate: false, source: 'mapbox', mode: 'driving' }; });
  const r = await t.route(A, Bp); assert.equal(r.minutes, 13); assert.equal(r.estimate, false); await t.route(A, Bp); assert.equal(calls, 1);
});
test('travel: every server error code has a plain message and a fallback', async () => {
  const codes = ['maps.off', 'feature.off', 'maps.badKey', 'maps.outOfCredit', 'maps.rateLimited', 'rate.limited', 'maps.down', 'maps.malformed', 'maps.noRoute', 'maps.badRequest', 'input.invalid', 'quota.exceeded', 'call.inFlight', 'auth.required', 'appcheck.required', 'server.error', 'weird.code'];
  for (const c of codes) {
    const t = mk(async () => { throw Object.assign(new Error(c), { details: { code: c } }); }); const r = await t.route(A, Bp), x = TR.explain(c);
    assert.ok(x.message.length > 10 && !/undefined|\[object/.test(x.message), c);
    if (x.fallback === 'manual') { assert.equal(r.needs, 'minutes', c); assert.equal(r.minutes, null); } else { assert.equal(r.estimate, true, c); assert.ok(r.minutes >= 1, c); assert.ok(r.note, c); }
  }
});
test('travel: off until the key exists, off by the person, cap per day, bad points', async () => {
  let calls = 0; const call = async () => { calls++; return { distanceM: 1, durationSec: 60, estimate: false, source: 'mapbox' }; };
  const nokey = mk(call, { flags: async () => ({ adapters: { mapbox: { enabled: false } } }) }); const r = await nokey.route(A, Bp); assert.equal(r.estimate, true); assert.match(r.note, /not set up/); assert.equal(calls, 0);
  const off = mk(call, { enabled: () => false }); assert.match((await off.route(A, Bp)).note, /off/); assert.equal(calls, 0);
  assert.deepEqual(await mk(null).available(), { on: false, why: 'no-server' });
  const capped = mk(call, { dayCap: 2 }); for (let i = 0; i < 4; i++) await capped.route({ lat: 51 + i * 0.1, lng: 0 }, Bp); assert.equal(calls, 2); assert.match((await capped.route({ lat: 52.5, lng: 0 }, Bp)).note, /Enough lookups/);
  assert.equal((await mk(call).route({ lat: 99, lng: 0 }, Bp)).needs, 'minutes');
  const bad = mk(async () => ({ nonsense: true })); assert.equal((await bad.route(A, Bp)).estimate, true);
});
test('travel: places, the estimate, and the travel block', async () => {
  const places = [{ name: 'Home', lat: 51.5, lng: -0.12 }, { name: 'Smile Dental', lat: 51.51, lng: -0.1 }, { name: 'Broken', lat: 'x' }];
  const t = mk(null); assert.equal((await t.resolve('smile dental, main street', places)).place.name, 'Smile Dental'); assert.equal((await t.resolve('Nowhere', places)).needs, 'place');
  assert.equal((await mk(null, { geocode: async () => ({ lat: 1, lng: 2 }) }).resolve('Nowhere', places)).place.lat, 1);
  const e = TR.estimate(A, Bp, 'walking'); assert.ok(e.durationSec > 0 && e.estimate);
  const b = TR.travelBlock({ id: 'e1', title: 'Dentist', location: 'Smile Dental', start: '15:00', date: '2026-12-22' }, 20); assert.deepEqual([b.start, b.end, b.minutes], ['14:35', '15:00', 20]);
  assert.equal(TR.travelBlock({ title: 'x', start: null }, 20), null); assert.equal(TR.returnBlock({ title: 'x', end: '16:00', date: 'd' }, 20).end, '16:20');
});
// ---------- both ----------
test('find a time for both: three slots, both free, reasons', () => {
  const a = { '2026-12-17': [{ start: 540, end: 1020 }] }, b = { '2026-12-17': [{ start: 600, end: 1080 }], '2026-12-18': [{ start: 720, end: 780 }] };
  const s = BO.findBoth(a, b, { from: '2026-12-17', minutes: 60, prefer: 'evening', now: { date: '2026-12-17', minutes: 600 } });
  assert.equal(s.length, 3); assert.ok(new Set(s.map((x) => x.date)).size === 3);
  for (const x of s) { assert.ok(x.reasons.includes('You are both free')); for (const m of [a, b]) for (const w of m[x.date] || []) assert.ok(!(x.start < w.end && x.end > w.start)); }
  assert.deepEqual(BO.findBoth({}, {}, { from: '2026-12-17', days: 1, minutes: 900, dayStart: 420, dayEnd: 600 }), []);
  assert.equal(BO.findBoth({ '2026-12-17': [{ start: 0, end: 1440 }] }, {}, { from: '2026-12-17', days: 1 }).length, 0);
  const r = rng(5); for (let i = 0; i < 100; i++) { const mkb = () => ({ '2026-12-17': Array.from({ length: int(r, 0, 5) }, () => { const st = int(r, 360, 1200); return { start: st, end: st + int(r, 15, 180) }; }) }); const x = mkb(), y = mkb(); for (const sl of BO.findBoth(x, y, { from: '2026-12-17', days: 3, minutes: 45 })) for (const m of [x, y]) for (const w of m[sl.date] || []) assert.ok(!(sl.start < w.end && sl.end > w.start)); }
  const ev = BO.sharedEvent(s[0], { title: ' ', attendees: ['a', 'b'], createdBy: 'a' }); assert.equal(ev.title, 'Time together'); assert.equal(ev.shared, true); assert.deepEqual(ev.attendees, ['a', 'b']);
});
// ---------- busy-only sharing ----------
test('busy only: no titles, merged, private items hidden, higher level wins, pause', () => {
  const items = [{ date: 'd', start: '09:00', end: '10:00', title: 'Secret therapy', kind: 'event', private: true, cat: 'event' }, { date: 'd', start: '10:00', end: '11:00', title: 'Work', kind: 'block', cat: 'work', notes: 'n' }, { date: 'd', start: '23:00', end: '07:00', title: 'Sleep', cat: 'sleep' }, { date: 'd', start: '12:00', end: '12:30', title: 'Free', cat: 'free' }];
  const busy = BU.viewAs('busy', items); assert.deepEqual(busy.map((x) => [x.start, x.end, x.title]), [['09:00', '11:00', 'Busy']]);
  const view = BU.viewAs('view', items); assert.equal(view.find((x) => x.start === '09:00').title, 'Busy'); assert.equal(view.find((x) => x.start === '10:00').title, 'Work'); assert.ok(!('notes' in view.find((x) => x.start === '10:00')));
  assert.equal(BU.viewAs('none', items).length, 0); assert.equal(BU.viewAs('edit', items).length, 4);
  assert.equal(BU.best('busy', 'view'), 'view'); assert.equal(BU.best('none', 'none'), 'none');
  assert.equal(BU.effectiveLevel('view', 2000, 1000), 'none'); assert.equal(BU.effectiveLevel('view', 2000, 3000), 'view');
  assert.match(BU.sentence('Sam', 'busy', items), /no titles/); assert.equal(BU.canJoinGroup([1, 2, 3, 4]), true); assert.equal(BU.canJoinGroup([1, 2, 3, 4, 5]), false);
  assert.equal(BU.canAdd('coach'), true); assert.equal(BU.canAdd('viewer'), false); assert.equal(BU.removableByOwner(BU.stampCoach({ id: 'x' }, { uid: 'c', name: 'Coach' })), true); assert.equal(BU.removableByOwner({ id: 'y' }), false);
  const g = BU.groupItems([{ cat: 'study', title: 'a' }, { cat: 'study', private: true }, { cat: 'work' }], 'study'); assert.equal(g.length, 1);
});
// ---------- reviews ----------
const it = (id, title, s, e, cat, o = {}) => ({ id, title, start: s, end: e, cat, done: false, movable: true, type: 'block', ...o });
test('morning, evening and weekly cards say it in plain words', () => {
  const m = V.morning([it('1', 'Gym', 450, 510, 'training'), it('2', 'Work', 540, 1020, 'work'), it('3', 'Dinner', 1170, 1215, 'meal'), it('4', 'Tidy', 1080, 1110, 'chore')], { fit: { count: 2, at: 1080 } });
  assert.equal(m.text, 'Your day: Gym 07:30, Work 09:00\u201317:00, Dinner 19:30. Two chores fit at 18:00. Looks right?');
  assert.equal(V.morning([], {}), null);
  const e = V.evening([...Array.from({ length: 7 }, (_, i) => it('d' + i, 'B' + i, 100 + i * 10, 105 + i * 10, 'work', { done: true })), it('x', 'Gym', 1000, 1050, 'training'), it('y', 'Walk', 1100, 1130, 'training')]);
  assert.equal(e.text, 'Evening: 7 of 9 done. Move 2 to tomorrow or let them go?'); assert.deepEqual(e.move, ['x', 'y']);
  assert.match(V.evening([it('a', 'A', 1, 2, 'work', { done: true })]).text, /all 1 done/);
  const day = (d, done) => ({ date: d, items: [it('g', 'Gym', 450, 510, 'training', { done }), it('w', 'Work', 540, 1020, 'work', { done: true })] });
  const w = V.weekly([day('1', false), day('2', false), day('3', false), day('4', true)], (k) => ({ label: k })); assert.equal(w.suggestion.kind, 'slip'); assert.match(w.suggestion.text, /Gym slipped 3 times, usually at 07:30/); assert.equal(w.enough, true);
  assert.equal(V.weekly([day('1', true), day('2', true), day('3', true)]).suggestion.kind, 'keep');
  assert.equal(V.rankCards([{ id: 'weekly' }, { id: 'morning' }, { id: 'replan' }, null]).map((c) => c.id).join(), 'replan,morning');
  assert.equal(V.dueNow('morning', 400, 1), true); assert.equal(V.dueNow('evening', 400, 1), false); assert.equal(V.dueNow('weekly', 1100, 0), true); assert.equal(V.dueNow('weekly', 1100, 3), false);
});
// ---------- timeline and drag ----------
test('drag maths: snap to 5, clamp, resize, overlap warning, nearest free, chips, hold to lift', () => {
  assert.deepEqual(TL.move({ start: 421, end: 451 }, 33), { start: 455, end: 485 }); assert.deepEqual(TL.move({ start: 10, end: 70 }, -200), { start: 0, end: 60 }); assert.deepEqual(TL.move({ start: 1400, end: 1430 }, 100), { start: 1410, end: 1440 });
  assert.deepEqual(TL.resize({ start: 500, end: 560 }, 'end', 13), { start: 500, end: 575 }); assert.deepEqual(TL.resize({ start: 500, end: 560 }, 'end', -100), { start: 500, end: 505 }); assert.deepEqual(TL.resize({ start: 500, end: 560 }, 'start', 100), { start: 555, end: 560 });
  for (let i = 0; i < 300; i++) { const r = rng(i), s = int(r, 0, 1300), x = TL.move({ start: s, end: s + int(r, 5, 120) }, int(r, -400, 400)); assert.equal(x.start % 5, 0); assert.ok(x.start >= 0 && x.end <= 1440); }
  const items = [{ id: 'a', start: 480, end: 540, title: 'Work' }, { id: 'b', start: 540, end: 600, title: 'Gym' }, { id: 'g', start: 0, end: 5, title: 'ghost', ghost: true }];
  assert.deepEqual(TL.overlapping({ start: 530, end: 560 }, items, 'x'), ['Work', 'Gym']); assert.deepEqual(TL.overlapping({ start: 480, end: 540 }, items, 'a'), []); assert.equal(TL.warning([]), null); assert.match(TL.warning(['A', 'B', 'C']), /A and B and 1 more/);
  assert.equal(TL.nearestFree({ id: 'n', start: 500, end: 530 }, items), 450); assert.equal(TL.nearestFree({ id: 'n', start: 0, end: 2000 }, [], { hi: 1000 }), null);
  const lanes = TL.lanes([{ id: 'a', start: 0, end: 60 }, { id: 'b', start: 30, end: 90 }, { id: 'c', start: 100, end: 120 }]); assert.deepEqual(lanes.map((x) => [x.lane, x.lanes]), [[0, 2], [1, 2], [0, 1]]);
  assert.ok(TL.chipChoices(500, 560).every((c) => c.end - c.start === 60)); assert.equal(TL.liftsOnHold(400, 3), true); assert.equal(TL.liftsOnHold(100, 3), false); assert.equal(TL.liftsOnHold(500, 30), false);
});
// ---------- reminders, countdown, steps, plan my week, ics ----------
test('reminders, countdown, timed steps and plan my week', () => {
  const items = [{ id: 'a', title: 'Gym', start: 450, cat: 'training', type: 'block' }, { id: 'b', title: 'Sleep', start: 1380, cat: 'sleep', type: 'block' }, { id: 'c', title: 'Dentist', start: 900, cat: 'event', type: 'event' }, { id: 'd', title: 'Early', start: 200, cat: 'work', type: 'block' }, { id: 'e', title: 'Done', start: 800, cat: 'work', type: 'block', done: true }];
  const p = RM.plan('2026-12-14', items, { now: 0 }); assert.deepEqual(p.map((x) => [x.id, x.at]), [['a', 420], ['c', 885]]); assert.equal(RM.plan('d', items, { now: 430 }).length, 1);
  assert.equal(p[0].key, 'sch_2026-12-14_a');
  const b = { start: '09:00', end: '10:00' }; assert.equal(RM.countdown(b, 570).pct, 0.5); assert.equal(RM.countdown(b, 570).text, '30 min left'); assert.equal(RM.countdown(b, 500).state, 'upcoming'); assert.equal(RM.countdown(b, 700).state, 'over');
  const steps = [{ title: 'Cleanse', minutes: 2 }, { title: 'Serum', minutes: 1 }]; assert.equal(RM.stepAt(steps, 2.5).index, 1); assert.equal(RM.stepAt(steps, 5).step, null); assert.equal(RM.stepsTotal(steps), 3);
  const free = () => [{ start: 480, end: 600 }, { start: 1080, end: 1200 }], w = RM.planWeek('2026-12-14', [{ title: 'Run', minutes: 45, perWeek: 3, category: 'training' }, { title: 'Read', minutes: 30, perWeek: 9 }], free);
  assert.equal(w.blocks.filter((x) => x.title === 'Run').length, 3); assert.equal(new Set(w.blocks.filter((x) => x.title === 'Run').map((x) => x.date)).size, 3); assert.equal(w.unplaced.length, 1); assert.equal(w.unplaced[0].title, 'Read');
  for (const d of new Set(w.blocks.map((x) => x.date))) { const bl = w.blocks.filter((x) => x.date === d).sort((x, y) => x.start - y.start); for (let i = 1; i < bl.length; i++) assert.ok(bl[i].start >= bl[i - 1].end); }
});
test('ics and the backup file', () => {
  const t = IC.toIcs([{ id: 'e1', date: '2026-12-15', title: 'Dentist; Dr, Lee', start: '15:00', end: '15:45', location: 'Main St', repeat: { type: 'weekly', until: '2027-01-31' } }, { id: 'e2', date: '2026-12-16', title: 'All day' }]);
  assert.match(t, /BEGIN:VCALENDAR/); assert.match(t, /SUMMARY:Dentist\\; Dr\\, Lee/); assert.match(t, /DTSTART:20261215T150000/); assert.match(t, /RRULE:FREQ=WEEKLY;UNTIL=20270131T235959/); assert.match(t, /DTSTART;VALUE=DATE:20261216/); assert.ok(t.split('\r\n').every((l) => l.length <= 75));
  const j = IC.toJson({ routines: { Monday: [] }, events: [{ id: 1 }], categories: {}, ticks: [] }); assert.equal(IC.fromJson(j).ok, true); assert.equal(IC.fromJson('nope').error, 'That file is not a Schedule backup.'); assert.ok(IC.fromJson(JSON.stringify({ app: 'other', version: 1 })).error);
});
// ---------- time zones and DST ----------
test('DST and time zones: spring and autumn in two zones, and a flight across zones', () => {
  assert.equal(Z.elapsed('2026-03-08', '01:30', '03:30', 'America/New_York'), 60);       // spring forward in New York
  assert.equal(Z.elapsed('2026-11-01', '00:30', '02:30', 'America/New_York'), 180);      // autumn: the 01:00 hour happens twice
  assert.equal(Z.elapsed('2026-03-29', '00:30', '02:30', 'Europe/London'), 60);          // spring forward in London
  assert.equal(Z.elapsed('2026-10-25', '00:30', '02:30', 'Europe/London'), 180);
  assert.equal(Z.elapsed('2026-06-10', '22:00', '06:00', 'Europe/London'), 480);          // overnight
  assert.equal(Z.exists('2026-03-08', '02:30', 'America/New_York'), false); assert.deepEqual(Z.normalise('2026-03-08', '02:30', 'America/New_York'), { date: '2026-03-08', time: '03:30' });
  assert.deepEqual(Z.inZone('2026-12-15', '18:00', 'Europe/London', 'America/Los_Angeles'), { date: '2026-12-15', time: '10:00' });
  assert.deepEqual(Z.inZone('2026-12-15', '23:30', 'America/Los_Angeles', 'Asia/Kolkata'), { date: '2026-12-16', time: '13:00' });
  assert.deepEqual(Z.inZone('2026-03-08', '12:00', 'America/New_York', 'Europe/London'), { date: '2026-03-08', time: '16:00' });
  assert.deepEqual(Z.inZone('d', 't', null, 'x'), { date: 'd', time: 't' });
});
// ---------- routines, shapes, copy, stats ----------
test('routines: starters are valid and general, suggestions need 3 of 4 weeks, copy, day shape', () => {
  for (const s of RO.STARTERS) { const r = RO.starter(s.id); for (const d of BL.WEEK_ORDER) { const bl = r.days[d]; assert.ok(bl.length > 0); assert.equal(BL.validateWeek({ [d]: bl }), null); assert.equal(new Set(bl.map((b) => b.id)).size, bl.length); } }
  const entries = ['2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14'].map((d) => ({ date: d, title: 'Gym', start: d === '2026-12-07' ? '17:40' : '17:30', end: '18:30' })).concat([{ date: '2026-12-01', title: 'Dentist', start: '15:00', end: '16:00' }]);
  const sg = RO.suggest(entries, '2026-12-15'); assert.equal(sg.length, 1); assert.deepEqual([sg[0].weekday, sg[0].start, sg[0].end, sg[0].evidence], ['Monday', '17:30', '18:30', 'On 4 of the last 4 Mondays']);
  assert.equal(RO.suggest(entries.slice(0, 2), '2026-12-15').length, 0);
  const wk = { Monday: [{ id: 'a', start: '09:00', end: '10:00', activity: 'X' }], Tuesday: [] }, c = RO.copyDay(wk, 'Monday', ['Tuesday', 'Monday']); assert.equal(c.Tuesday.length, 1); assert.notEqual(c.Tuesday[0].id, 'a'); assert.equal(c.Monday[0].id, 'a');
  assert.deepEqual(RO.dayShape([{ start: '07:00', end: '08:00' }, { start: '21:00', end: '22:30' }]), { wake: 390, sleep: 1350, from: 'first and last block' }); assert.equal(RO.dayShape([]), null); assert.deepEqual(RO.dayShape([{ start: '23:00', end: '06:30', activity: 'Sleep' }, { start: '08:00', end: '09:00' }]), { wake: 390, sleep: 1380, from: 'sleep block' });
  assert.deepEqual(RO.dayBounds(null), { dayStart: 300, dayEnd: 1320 });
  const tt = parseTimetable('Mon 9:00-10:30 Maths\ntuesday 2-3pm Lab\nnonsense line\nFri 13:00 to 14:00 Art'); assert.equal(tt.blocks.length, 3); assert.deepEqual(tt.blocks[1], { day: 'Tuesday', start: '14:00', end: '15:00', activity: 'Lab' }); assert.deepEqual(tt.unread, ['nonsense line']);
});
test('blocks: validation, normalising, ids, legacy ticks', () => {
  assert.equal(BL.validateWeek({ Monday: [{ activity: 'A', start: '09:00', end: '09:00' }] }).day, 'Monday'); assert.equal(BL.validateWeek({ Monday: [{ activity: '', start: '', end: '' }] }), null);
  const n = BL.normaliseDay([{ activity: ' B ', start: '10:00', end: '11:00' }, { activity: '', start: '08:00', end: '09:00' }, { activity: 'A', start: '02:00', end: '03:00' }, { activity: 'C', start: '10:00', end: '10:30' }]); assert.deepEqual(n.blocks.map((b) => b.activity), ['B', 'C', 'A']); assert.deepEqual(n.map, { 0: 0, 3: 1, 2: 2 });
  const ids = BL.withIds([{ start: '09:00', activity: 'Gym' }, { start: '09:00', activity: 'Gym' }]); assert.notEqual(ids[0].id, ids[1].id);
  const lt = BL.legacyTicks({ '2026-12-14:0': true, '2026-12-14:1': false, '2026-12-14:9': true, 'junk': true }, () => [{ id: 'x' }]); assert.deepEqual(lt.ticks, [{ date: '2026-12-14', blockId: 'x', done: true, source: 'manual' }]); assert.deepEqual(lt.unmapped.sort(), ['2026-12-14:9', 'junk']);
  assert.deepEqual(ST.categoryMinutes({ Monday: [{ start: '09:00', end: '10:00', activity: 'Work' }, { start: '22:00', end: '06:00', activity: 'Sleep' }] }, (a) => a.toLowerCase()), [['sleep', 480], ['work', 60]]);
});
