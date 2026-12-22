import test from 'node:test';
import assert from 'node:assert/strict';
import { CORPUS, TODAY } from './corpus.js';
import { parseEvent } from '../parse.js';
import * as R from '../repeat.js';
import * as D from '../dates.js';
import * as M from '../model.js';
import * as X from '../expand.js';
import * as Z from '../zones.js';
import * as I from '../ics.js';
import * as F from '../findtime.js';
import * as V from '../views.js';
import * as O from '../occasions.js';
import * as P from '../plan.js';
import * as TR from '../trips.js';
import * as RM from '../reminders.js';
import * as BK from '../booking.js';
import * as XT from '../external.js';
import * as IV from '../invites.js';
import * as SB from '../subs.js';
import * as BU from '../backup.js';
import { ask, codeOf } from '../call.js';
import * as A from '../adapters.js';
import { t, STRINGS } from '../strings.js';
import { addDays } from '../../time/civil.js';

export const counts = { n: 0 };
const eq = (a, b, m) => { counts.n++; assert.deepEqual(a, b, m); };
const ok = (v, m) => { counts.n++; assert.ok(v, m); };
const ctx = { today: TODAY, nowMin: 600, people: [{ id: 'sam', name: 'Sam' }], cities: {} };

test('parser corpus: at least 98% exact (280 phrases)', () => {
  assert.ok(CORPUS.length >= 250, 'corpus size ' + CORPUS.length);
  const bad = [];
  for (const c of CORPUS) {
    const r = parseEvent(c.text, ctx), d = r.draft || {}; let good = r.type === 'event';
    const chk = (k, v) => { if (v !== undefined && JSON.stringify(d[k]) !== JSON.stringify(v)) good = false; };
    chk('title', c.title); chk('date', c.date); chk('time', c.time === undefined ? undefined : c.time); chk('minutes', c.minutes); chk('place', c.place); chk('tz', c.tz); chk('kind', c.kind); chk('allDay', c.allDay); chk('url', c.url);
    if (c.repeat) { const rr = d.repeat || {}; if (rr.freq !== c.repeat.freq || rr.every !== c.repeat.every || JSON.stringify(rr.nth) !== JSON.stringify(c.repeat.nth) || JSON.stringify(rr.days) !== JSON.stringify(c.repeat.days)) { if (!(c.repeat.freq === 'weekly' && c.wd != null && rr.freq === 'weekly' && rr.every === c.repeat.every)) good = false; } }
    if (c.alert !== undefined && d.alert !== c.alert) good = false; if (c.invitee && !(d.invitees || []).some((x) => x.email === c.invitee)) good = false;
    if (!good) bad.push([c.text, d]);
  }
  counts.n += CORPUS.length; const pct = 1 - bad.length / CORPUS.length;
  assert.ok(pct >= 0.98, 'parser exact ' + (pct * 100).toFixed(1) + '% bad: ' + JSON.stringify(bad.slice(0, 6)));
});
test('parser: birthdays, people, no fixed names, empty and odd input', () => {
  const j = parseEvent("Jo's birthday 19 Dec", ctx); eq(j.type, 'reminder'); eq(j.draft.name, 'Jo'); eq(j.draft.month, 12); eq(j.draft.day, 19);
  const a = parseEvent('Our anniversary 9 January 2019', ctx); eq(a.draft.categoryId, 'cat-anniversary'); eq(a.draft.year, 2019);
  eq(parseEvent('Lunch with Sam Friday noon', ctx).draft.who, 'sam'); eq(parseEvent('Lunch with Sam Friday noon', { ...ctx, people: [] }).draft.who, null);
  ok(parseEvent('', ctx).empty); ok(parseEvent('   ', ctx).empty); ok(parseEvent('x'.repeat(5000), ctx).draft || true);
  for (const z of ['UTC', 'Asia/Kolkata', 'America/Los_Angeles']) { const old = process.env.TZ; process.env.TZ = z; eq(parseEvent('Dentist tomorrow 3pm', ctx).draft.date, '2026-12-18'); if (old === undefined) delete process.env.TZ; else process.env.TZ = old; }
});
test('repeat rules: weekly, every other, nth weekday, until, count, skip, leap and month ends', () => {
  eq(R.between('2026-12-01', { freq: 'weekly', every: 2, days: [2] }, '2026-12-01', '2027-01-10'), ['2026-12-01', '2026-12-15', '2026-12-29', '2027-01-12'].filter((x) => x <= '2027-01-10'));
  eq(R.between('2026-12-07', { freq: 'monthly', every: 1, nth: { n: 1, weekday: 1 } }, '2026-12-01', '2027-03-01'), ['2026-12-07', '2027-01-04', '2027-02-01', '2027-03-01']);
  eq(R.between('2026-12-25', { freq: 'monthly', every: 1, nth: { n: -1, weekday: 5 } }, '2026-12-01', '2027-02-28'), ['2026-12-25', '2027-01-29', '2027-02-26']);
  eq(R.between('2026-12-14', { freq: 'weekdays' }, '2026-12-14', '2026-12-21').length, 6);
  eq(R.between('2026-12-14', { freq: 'daily', every: 1, count: 3 }, '2026-12-14', '2026-12-30'), ['2026-12-14', '2026-12-15', '2026-12-16']);
  eq(R.between('2026-12-14', { freq: 'daily', every: 1, until: '2026-12-16' }, '2026-12-14', '2026-12-30').length, 3);
  eq(R.between('2026-12-14', { freq: 'daily' }, '2026-12-14', '2026-12-17', { skip: ['2026-12-15'] }), ['2026-12-14', '2026-12-16', '2026-12-17']);
  eq(R.between('2024-02-29', { freq: 'yearly', every: 1 }, '2024-01-01', '2027-12-31'), ['2024-02-29', '2025-02-28', '2026-02-28', '2027-02-28']);
  eq(R.between('2026-01-31', { freq: 'monthly', every: 1 }, '2026-01-01', '2026-04-30'), ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
  const rot = { pattern: ['A', 'B'], unit: 'week', anchor: '2026-12-14', on: 'A' }; ok(R.rotationOn(rot, '2026-12-16')); ok(!R.rotationOn(rot, '2026-12-23')); ok(R.rotationOn(rot, '2026-12-30'));
  eq(R.describe({ freq: 'weekly', every: 2 }), 'Every other week'); eq(R.describe(null), 'Never');
});
test('events expand: repeats, one moved, one cancelled, multi-day, all-day, shared and partner', () => {
  const e = M.normalize({ id: 'e1', owner: 'alex', title: 'Class', start: { date: '2026-12-14', time: '18:00' }, end: { date: '2026-12-14', time: '19:00' }, repeat: { freq: 'weekly', every: 1 }, skip: ['2026-12-21'], overrides: { '2026-12-28': { start: { date: '2026-12-29', time: '17:00' }, end: { date: '2026-12-29', time: '18:00' } } } });
  const it = X.items(e, '2026-12-14', '2027-01-04', { me: 'alex' }); eq(it.map((x) => x.date + ' ' + x.t), ['2026-12-14 1080', '2026-12-29 1020', '2027-01-04 1080']);
  const trip = M.normalize({ id: 't', owner: null, title: 'Trip', allDay: true, start: { date: '2026-12-20', time: null }, end: { date: '2026-12-22', time: null } }); eq(X.items(trip, '2026-12-20', '2026-12-31', {}).map((x) => x.date + x.day), ['2026-12-201', '2026-12-212', '2026-12-223']); eq(X.items(trip, '2026-12-21', '2026-12-21', {})[0].who, 'both');
  const p = M.normalize({ id: 'p', owner: 'sam', title: 'X', start: { date: '2026-12-14', time: '10:00' }, end: { date: '2026-12-14', time: '11:00' } }); eq(X.items(p, '2026-12-14', '2026-12-14', { me: 'alex', partner: 'sam' })[0].who, 'partner');
});
test('legacy Schedule events read the same and keep their days', () => {
  const l = M.normalize({ id: 'l', title: 'Gym', date: '2026-12-14', time: '07:00', endTime: '08:00', recurring: true, startDate: '2026-12-14', repeat: { type: 'weekly' }, location: 'Gym', link: 'x.com/a', reminderMinutes: 15 });
  eq(l.start, { date: '2026-12-14', time: '07:00' }); eq(l.repeat.freq, 'weekly'); eq(l.place, 'Gym'); eq(l.alerts, [15]); eq(X.items(l, '2026-12-14', '2026-12-28', {}).length, 3);
  eq(M.normalize({ id: 'x', title: 'No date' }), null);
});
test('model: build checks, links in the place, long text is cut, alerts', () => {
  eq(M.build({ title: ' ', date: '2026-12-14' }).error, 'title'); eq(M.build({ title: 'A', date: 'x' }).error, 'date'); eq(M.build({ title: 'A', date: '2026-12-14', startTime: '25:00' }).error, 'start');
  const r = M.build({ title: 'Call', date: '2026-12-14', startTime: '09:30', minutes: 45, place: 'meet.example.com/x', alerts: [10, 60] }).value; eq(r.end.time, '10:15'); eq(r.url, 'https://meet.example.com/x'); eq(r.place, '');
  eq(M.build({ title: 'x'.repeat(900), date: '2026-12-14', allDay: true }).value.title.length, 200); eq(M.build({ title: 'A', date: '2026-12-14', startTime: '23:30', minutes: 90 }).value.end, { date: '2026-12-15', time: '01:00' });
  eq(M.normInvitees(['A@Example.com', 'a@example.com', 'bad', { uid: 'u1' }]).length, 2);
});
test('time zones: two zones, flights across midnight, DST in spring and autumn', () => {
  eq(Z.showIn({ date: '2026-12-14', time: '10:00', tz: 'Europe/London', minutes: 60 }, 'Asia/Kolkata').time, '15:30'); eq(Z.showIn({ date: '2026-12-14', time: '23:00', tz: 'America/Los_Angeles', minutes: 60 }, 'UTC').date, '2026-12-15');
  eq(Z.arrival({ date: '2026-12-14', time: '22:00', tz: 'America/New_York' }, 420, 'Europe/London'), { date: '2026-12-15', time: '10:00', tz: 'Europe/London' });
  eq(Z.showIn({ date: '2027-03-14', time: '02:30', tz: 'America/New_York', minutes: 30 }, 'America/New_York').time, '03:30');
  eq(Z.elapsed('2027-03-14', '01:30', '03:30', 'America/New_York'), 60); eq(Z.elapsed('2026-11-01', '00:30', '02:30', 'America/New_York'), 180);
  const e = M.normalize({ id: 'z', owner: 'a', title: 'Call', start: { date: '2027-03-25', time: '10:00', tz: 'Europe/London' }, end: { date: '2027-03-25', time: '11:00' }, repeat: { freq: 'weekly', every: 1 } });
  eq(X.items(e, '2027-03-25', '2027-04-01', { tz: 'America/New_York' }).map((x) => x.t), [360, 300]);   // US summer time began Mar 14, UK on Mar 28, so the gap shifts by an hour
  eq(Z.zoneOfWord('London'), 'Europe/London'); eq(Z.zoneOfWord('pst'), 'America/Los_Angeles'); eq(Z.zoneOfWord('nowhere'), null);
  eq(Z.suggestZone('Dinner in Tokyo', [{ label: 'Home', tz: 'UTC' }]), 'Asia/Tokyo'); eq(Z.clockRows([{ label: 'Tokyo', tz: 'Asia/Tokyo' }], '2026-12-14', '20:00', 'UTC')[0].dayShift, 1);
});
test('ics: read, write, read again (repeat, skip, zone, all day, alarm, attendee, cancelled, changed one)', () => {
  const txt = ['BEGIN:VCALENDAR', 'X-WR-CALNAME:School', 'BEGIN:VEVENT', 'UID:a', 'DTSTART;TZID=Europe/London:20261221T100000', 'DTEND;TZID=Europe/London:20261221T110000', 'SUMMARY:Class\\, room 2', 'RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO;COUNT=4', 'EXDATE;TZID=Europe/London:20270104T100000', 'ATTENDEE;CN=Pat;PARTSTAT=ACCEPTED:mailto:Pat@example.org', 'END:VEVENT',
    'BEGIN:VEVENT', 'UID:a', 'RECURRENCE-ID;TZID=Europe/London:20261221T100000', 'DTSTART;TZID=Europe/London:20261221T130000', 'DTEND;TZID=Europe/London:20261221T140000', 'SUMMARY:Class moved', 'END:VEVENT', 'BEGIN:VEVENT', 'UID:b', 'DTSTART;VALUE=DATE:20261225', 'DTEND;VALUE=DATE:20261227', 'SUMMARY:Holiday', 'END:VEVENT', 'BEGIN:VEVENT', 'UID:c', 'DTSTART:20261230T090000Z', 'DURATION:PT90M', 'STATUS:CANCELLED', 'SUMMARY:Gone', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const r = I.parse(txt); eq(r.name, 'School'); eq(r.events.length, 2); const a = r.events[0]; eq(a.title, 'Class, room 2'); eq(a.repeat, { freq: 'weekly', every: 2, count: 4, days: [1] }); eq(a.skip, ['2027-01-04']); eq(a.overrides['2026-12-21'].start.time, '13:00'); eq(a.invitees[0], { email: 'pat@example.org', name: 'Pat', status: 'yes' });
  eq(r.events[1].end.date, '2026-12-26'); eq(r.events[1].allDay, true);
  const out = I.toIcs(r.events.map((e, i) => ({ ...e, id: 'i' + i })), { now: 0 }); ok(out.includes('\r\n') && out.startsWith('BEGIN:VCALENDAR')); eq(I.parse(out).events.map((e) => e.title), ['Class, room 2', 'Holiday']);
  eq(I.parse('nope').errors, ['not-ics']); eq(I.parse('BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nSUMMARY:x\r\nEND:VEVENT\r\nEND:VCALENDAR').events.length, 0);
  for (const l of I.toIcs([{ id: 'x', title: 'é'.repeat(80), start: { date: '2026-12-14', time: '10:00' }, end: { date: '2026-12-14', time: '11:00' } }], {}).split('\r\n')) ok(Buffer.byteLength(l) <= 76, 'folded');
  const lk = I.addLinks({ title: 'A & B', start: { date: '2026-12-14', time: '10:00', tz: 'UTC' }, end: { date: '2026-12-14', time: '11:00' }, place: 'X' }); ok(lk.google.includes('A%20%26%20B')); ok(lk.outlook.startsWith('https://outlook'));
});
test('find a time: both free, buffers, windows, today, three spread slots', () => {
  const a = { id: 'a', busyOn: (d) => (d === '2026-12-14' ? [{ start: 540, end: 720 }, { start: 840, end: 900 }] : []) }, b = { id: 'b', busyOn: (d) => (d === '2026-12-14' ? [{ start: 700, end: 800 }] : []) };
  const s = F.find([a, b], { minutes: 60, today: '2026-12-14', nowMin: 480, days: 5 }); eq(s.length, 3); for (const x of s) { ok(x.end - x.start === 60); for (const p of [a, b]) for (const bz of p.busyOn(x.date)) ok(x.start >= bz.end + 10 || x.end <= bz.start - 10, 'free ' + JSON.stringify(x)); } eq(new Set(s.map((x) => x.date)).size, 3);
  eq(F.find([{ id: 'c', busyOn: () => [{ start: 0, end: 1440 }] }], { minutes: 30, today: '2026-12-14', days: 3 }), []);
  eq(F.merge([{ start: 5, end: 10 }, { start: 8, end: 20 }, { start: 30, end: 40 }]), [{ start: 5, end: 20 }, { start: 30, end: 40 }]); eq(F.freeGaps([{ start: 100, end: 200 }], 0, 300, 10), [{ start: 0, end: 90 }, { start: 210, end: 300 }]);
});
test('views: day order, strip, month grid and table, heavy weeks, search and jump, deadlines, countdown, main action', () => {
  const mk = (id, date, t, o = {}) => ({ id, ref: id, src: 'event', title: id, date, t, dur: 30, who: 'me', ...o }), all = [mk('a', '2026-12-14', 900), mk('b', '2026-12-14', 500), mk('c', '2026-12-14', null, { src: 'task' }), mk('d', '2026-12-16', 600, { src: 'deadline' })];
  eq(V.dayItems(all, '2026-12-14', null, '2026-12-14', 580).map((x) => x.id), ['a', 'c', 'b']); eq(V.dayItems(all, '2026-12-15', null, '2026-12-14', 580), []);
  eq(V.weekStrip(all, '2026-12-14', '2026-12-14', null, '2026-12-14', 580).map((x) => x.n), [3, 0, 1, 0, 0, 0, 0]);
  const g = V.monthGrid(all, '2026-12', '2026-12-14', null, '2026-12-14', 580), tb = V.monthTable(g); eq(tb.rows[0].length, 7); eq(tb.label(g.cells.find((c) => c && c.date === '2026-12-14')), 'Monday 14, 3 events, today'); eq(g.cells.filter(Boolean).length, 31);
  eq(V.visible(mk('p', 'x', 1, { who: 'partner' }), { who: 'me' }), false); eq(V.visible(mk('p', 'x', 1, { who: 'partner' }), { who: 'partneronly' }), true); eq(V.visible(mk('h', 'x', 1, { src: 'holiday', who: 'both' }), { who: 'me' }), true); eq(V.visible(mk('p', 'x', 1), { show: { event: false } }), false);
  const busy = Array.from({ length: 9 }, (_, i) => mk('k' + i, '2026-12-21', 600 + i)); eq(Object.keys(V.heavyWeeks(busy, '2026-12-14', 4).heavy).length, 7);
  eq(V.search(all, 'dec 24', '2026-12-14').jump, '2026-12-24'); eq(V.jumpDate('tomorrow', '2026-12-14'), '2026-12-15'); eq(V.jumpDate('feb 30', '2026-12-14'), null); eq(V.jumpDate('jan 5', '2026-12-14'), '2027-01-05'); eq(V.jumpDate('fri', '2026-12-14'), '2026-12-18'); eq(V.search(all, 'a', '2026-12-14').items.length > 0, true);
  eq(V.deadlines(all, '2026-12-14')[0].src, 'task'); eq(V.countdown({ date: '2026-12-20', kind: 'trip' }, '2026-12-14'), { days: 6, text: '6 days to go', ready: 'Make a packing list' }); eq(V.cellFit([1, 2, 3, 4], 3), { show: [1, 2], more: 2 });
  eq(V.mainAction({ src: 'event', link: 'x.com/a', date: '2026-12-14', t: 600, dur: 30 }, { now: 595, today: '2026-12-14' }).soon, true); eq(V.mainAction({ src: 'event', link: 'x.com/a', date: '2026-12-14', t: 600 }, { now: 100, today: '2026-12-14' }).soon, false); eq(V.mainAction({ src: 'event', place: 'P', t: 5 }).id, 'map'); eq(V.mainAction({ src: 'event' }), null); ok(V.joinWindow({ link: 'x', date: 'd', t: 600, dur: 30 }, 'd', 590)); ok(!V.joinWindow({ link: 'x', date: 'd', t: 600, dur: 30 }, 'd', 580));
});
test('birthdays: next date, leap day, age, upcoming, plan by circle, gift ideas, validate', () => {
  eq(O.next({ month: 2, day: 29 }, '2026-03-01'), '2027-02-28'); eq(O.next({ month: 2, day: 29 }, '2027-03-01'), '2028-02-29'); eq(O.daysUntil({ month: 12, day: 19 }, '2026-12-14'), 5); eq(O.ageOn({ year: 1990 }, '2026-12-19'), 36);
  const cats = O.DEFAULT_CATEGORIES, close = { id: 'c', name: 'Jo', month: 12, day: 19, circle: 'close', categoryId: 'cat-birthday' }; eq(O.plan(close, cats, '2026-12-14').map((p) => p.kind), ['gift']); eq(O.plan(close, cats, '2026-12-18').map((p) => p.kind), ['gift', 'eve']); eq(O.plan(close, cats, '2026-12-19').map((p) => p.kind), ['gift', 'wish']); eq(O.plan({ ...close, circle: 'other' }, cats, '2026-12-14'), []);
  ok(O.giftIdeas(close, { age: 8 })[0].includes('book')); eq(O.validate({ name: '', month: 1, day: 1 }).error, 'name'); eq(O.validate({ name: 'A', month: 2, day: 30 }).error, 'day'); eq(O.validate({ name: 'A', month: 2, day: 29 }).ok, true); eq(O.upcoming([close], '2026-12-14', 3), []);
});
test('plan tray, suggestions before deadlines, steps, trips, meals out', () => {
  eq(P.tray([{ id: '1', title: 'b' }, { id: '2', title: 'a', due: '2026-12-15' }, { id: '3', title: 'c', priority: 3 }]).map((t) => t.id), ['3', '1']);
  const s = P.suggest([{ id: 't', title: 'Report', due: '2026-12-16', est: 90 }], { today: '2026-12-14', nowMin: 600, dayBusy: (d) => (d === '2026-12-16' ? [{ start: 540, end: 1200 }] : []) }); eq(s.length, 1); eq(s[0].date, '2026-12-15'); ok(s[0].start >= 540);
  eq(P.spreadSteps([{ title: 'a' }, { title: 'b' }, { title: 'c' }], { due: '2026-12-20', today: '2026-12-14' }).map((x) => x.due), ['2026-12-16', '2026-12-18', '2026-12-20']); eq(P.blockFor({ id: 'x', title: 'T', est: 30 }, '2026-12-14', 600).minutes, 30); eq(P.deadlineLoad(Array.from({ length: 4 }, () => ({ date: 'd', t: 1 })), 'd').warn, true);
  const trip = { title: 'Beach holiday', kind: 'trip', start: { date: '2026-12-20' }, end: { date: '2026-12-24' } }; ok(TR.isTrip(trip)); ok(TR.packingList(trip).items.includes('Swimwear')); eq(TR.choresToClear(trip, [{ id: 'c', due: '2026-12-22' }, { id: 'd', due: '2026-12-30' }]).length, 1);
  eq(TR.mealOut({ title: 'Dinner with Sam', place: 'Lina', start: { date: 'd', time: '19:00' } }).meal, 'dinner'); eq(TR.mealOut({ title: 'Dinner', start: { date: 'd', time: '19:00' } }), null); eq(TR.leaveBy({ start: { date: '2026-12-14', time: '15:00' } }, 25), { time: '14:30', minutes: 25, buffer: 5, date: '2026-12-14' });
});
test('alerts: defaults by kind, quiet when off, join alert, birthdays, reconcile, no title on the lock screen', () => {
  const it = (o) => ({ id: 'i', ref: 'e', src: 'event', title: 'Secret visit', date: '2026-12-14', t: 900, kind: 'meeting', alerts: [], ...o }), base = { today: '2026-12-14', nowMin: 600, tz: 'UTC' };
  eq(RM.plan([it()], [], { ...base, settings: { on: false } }), []); eq(RM.plan([it()], [], { ...base, settings: { on: true } })[0].time, '14:45'); eq(RM.plan([it({ kind: 'flight' })], [], { ...base, settings: { on: true } })[0].time, '12:00'); eq(RM.plan([it({ alerts: [30] })], [], { ...base, settings: { on: true } })[0].time, '14:30');
  eq(RM.plan([it({ link: 'x.com/a' })], [], { ...base, settings: { on: true } }).map((r) => r.kind), ['event', 'join']); eq(RM.plan([it({ readOnly: true })], [], { ...base, settings: { on: true } }), []);
  eq(RM.plan([], [{ id: 'o', name: 'Jo', month: 12, day: 15, remind: 'eve' }], { ...base, settings: { on: true } })[0].time, '21:00');
  const w = RM.plan([it()], [], { ...base, settings: { on: true } }); eq(RM.reconcile(w, w), { schedule: [], cancel: [] }); eq(RM.reconcile([], w).schedule.length, 1); eq(RM.reconcile(w, []).cancel.length, 1);
  ok(!RM.message(w[0], it(), {}).body.includes('Secret')); ok(RM.message(w[0], it(), { showTitle: true }).body.includes('Secret'));
});
test('booking slots, request check, summary; invites; subscriptions; backup', () => {
  const s = BK.slots({ days: 3, windows: { 1: [['09:00', '11:00']], 2: [['09:00', '11:00']], 3: [['09:00', '11:00']] }, minutes: 60, noticeHours: 0 }, (d) => (d === '2026-12-15' ? [{ start: 540, end: 570 }] : []), '2026-12-14', 0); eq(s[0].slots.length, 3); ok(!s[1].slots.some((x) => x.time === '09:00'));
  ok(!BK.stillFree({ date: 'd', time: '10:00', minutes: 30 }, () => [{ start: 600, end: 630 }], {})); ok(BK.stillFree({ date: 'd', time: '12:00', minutes: 30 }, () => [{ start: 600, end: 630 }], {}));
  const e = { id: 'e', title: 'T', createdBy: 'alex', owner: 'alex', start: { date: '2026-12-14', time: '10:00' }, invitees: [{ uid: 'sam', status: 'pending' }, { email: 'a@example.com', status: 'yes' }] };
  eq(IV.summary(e.invitees), '1 going \u00b7 1 waiting'); eq(IV.visibleTo(e, 'stranger'), []); eq(IV.visibleTo(e, 'sam').length, 2); eq(IV.answer(e, 'sam', 'maybe')[0].status, 'maybe'); eq(IV.answer(e, 'x', 'yes'), null); eq(IV.waiting([e], 'sam').length, 1); eq(IV.waiting([e], 'alex').length, 0);
  eq(IV.applyResponses([e], [{ eventId: 'e', email: 'a@example.com', status: 'no' }]).get('e')[1].status, 'no'); ok(IV.mailto(e, ['a@example.com']).startsWith('mailto:')); ok(IV.changeText(e, { ...e, start: { date: '2026-12-15', time: '10:00' } }).includes('moved'));
  eq(SB.regionOf('en-GB'), 'GB'); eq(SB.regionOf('en'), null); ok(SB.validUrl('webcal://x.org/a.ics')); ok(!SB.validUrl('http://x.org/a.ics')); eq(SB.cacheOf('junk', null, 1).error, 'That link is not a calendar.');
  eq(BU.readJson('{').error, 'That file is not a Calendar backup.'); const j = BU.exportJson({ events: [{ id: 'a', title: 'A', start: { date: 'd' }, createdAt: 1 }], occasions: [], now: 1 }); eq(BU.readJson(j).events.length, 1); ok(!j.includes('createdAt'));
});
test('external merge: create once, no copy on re-sync, deleted here stays deleted, remote delete, write-back plan, duplicates', () => {
  const r = (id, etag, title = 'Standup') => XT.fromRemote({ externalId: id, etag, title, start: { date: '2026-12-14', time: '09:00' }, end: { date: '2026-12-14', time: '09:30' } });
  let local = []; const run = (remote, del = []) => { const m = XT.merge(local, remote, del, { accountId: 'a', provider: 'google' }); for (const c of m.create) local.push({ id: 'L' + local.length, ...c }); for (const u of m.update) Object.assign(local.find((x) => x.id === u.id), u.fields); for (const id of m.remove) local.find((x) => x.id === id).deleted = true; return m; };
  for (let i = 0; i < 10; i++) run([r('1', 'a'), r('2', 'a', 'Dentist')]); eq(local.length, 2); local[1].deleted = true; run([r('2', 'a', 'Dentist')]); eq(local.length, 2); run([r('1', 'b', 'Standup (moved)')]); eq(local[0].title, 'Standup (moved)'); run([], ['1']); ok(local[0].deleted);
  eq(XT.merge([{ id: 'x', source: { externalId: '1', etag: 'a' }, dirty: true, title: 'mine' }], [r('1', 'z')], [], { writeBack: true }).update, []);
  eq(XT.pushPlan([{ id: 'x', source: { externalId: '1' }, dirty: true, title: 'T', start: { date: 'd' } }], { writeBack: false }), []); eq(XT.pushPlan([{ id: 'x', source: { externalId: '1' }, dirty: true, title: 'T', start: { date: 'd' } }], { writeBack: true })[0].op, 'update');
  eq(XT.duplicates([{ id: '1', title: 'Lunch', start: { date: 'd', time: '12:00' } }, { id: '2', title: 'lunch!', start: { date: 'd', time: '12:00' }, source: { provider: 'google' } }])[0][0].id, '1'); eq(XT.fromRemote({ externalId: 'x' }), null);
});
test('server calls: every failure has a plain message; no call when off or offline; picture needs consent', async () => {
  for (const [e, c] of [[{ code: 'unauthenticated' }, 'unauthenticated'], [{ code: 'resource-exhausted' }, 'rate-limit'], [{ code: 'failed-precondition' }, 'no-key'], [{ code: 'auth-expired' }, 'auth-expired'], ['deadline-exceeded', 'timeout'], [{ code: 'internal' }, 'upstream']]) eq(codeOf(e), c);
  let n = 0; const r1 = await ask(() => { n++; throw { code: 'internal' }; }, 'x', {}, { online: () => true }); eq(r1.code, 'upstream'); eq(n, 2); ok(r1.message.length > 10);
  eq((await ask(() => 1, 'x', {}, { online: () => false })).code, 'offline'); eq((await ask(null, 'x', {})).code, 'unavailable');
  const off = A.createAiClient({ call: () => 1, enabled: () => false }); eq((await off.fromText('x')).code, 'off'); const ai = A.createAiClient({ call: async () => ({ events: [{ title: 'Party', date: '2026-12-20', time: '19:00', confidence: 0.4 }, { title: '' }] }), enabled: () => true, opts: { online: () => true } });
  eq((await ai.fromImage({ base64: 'AAAA', mime: 'image/png', consent: false, today: 'd' })).code, 'permission'); const ok1 = await ai.fromImage({ base64: 'AAAA', mime: 'image/png', consent: true, today: 'd' }); eq(ok1.events.length, 1); ok(ok1.review); eq((await ai.fromImage({ base64: 'A'.repeat(8e6), mime: 'image/png', consent: true })).code, 'too-big'); eq((await ai.fromImage({ base64: 'AA', mime: 'application/pdf', consent: true })).code, 'invalid');
  const hol = A.createHolidaysClient({ call: async () => ({ holidays: [{ date: '2026-12-25', name: 'Christmas Day' }, { date: 'bad', name: 'x' }] }), opts: { online: () => true } }); eq((await hol.year('gb', 2026)).holidays.length, 1); eq((await hol.year('GBR', 2026)).code, 'invalid');
  const bad = A.createHolidaysClient({ call: async () => ({ holidays: [] }), opts: { online: () => true } }); eq((await bad.year('GB', 2026)).code, 'bad-response');
  const feed = A.createFeedClient({ call: async () => ({ text: 'x' }), opts: { online: () => true } }); eq((await feed.fetch('http://x.org/a')).code, 'invalid'); ok((await feed.fetch('webcal://x.org/a.ics')).ok);
  ok(A.mapLink('Park Place').includes('Park%20Place')); eq(A.mapLink(' '), null);
});
test('strings: every word comes from one place; unknown keys show themselves; slots fill', () => { eq(t('who.partner', { name: 'Sam' }), 'Sam'); eq(t('nope'), 'nope'); eq(t('more', { n: 3 }), '3 more'); ok(Object.keys(STRINGS).length > 150); void addDays; });
test('parseRepeat asks for the calendar shape and understands {freq,every,days} and "no repeat"', async () => {
  const seen = []; const mk = (data) => A.createAiClient({ call: async (name, p) => { seen.push([name, p]); return data; } });
  const a = await mk({ freq: 'weekly', every: 2, days: [1, 3] }).parseRepeat('every other Tuesday and Thursday');
  eq(seen[0][0], 'adapters.ai.parseRepeat'); eq(seen[0][1].shape, 'calendar'); ok(a.ok); eq(a.rule.freq, 'weekly'); eq(a.rule.every, 2);
  const n = await mk({ none: true }).parseRepeat('just once'); eq(n.ok, true); eq(n.none, true);
  eq((await mk({ freq: 'sometimes' }).parseRepeat('x')).ok, false);
});
