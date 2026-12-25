import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoPlan } from '../autoplan.js';
import { calendarEvents } from '../external-events.js';

test('auto plan: urgent first, inside free time, before the due day, timed and done tasks left alone', async () => {
  const S = { today: () => '2027-01-04', rnow: () => ({ date: '2027-01-04', minutes: 600 }), freeSlots: async (d, o) => [{ start: Math.max(600, o.from || 0), end: 700 }] };
  const all = { a: { priority: 1, due: null }, b: { priority: 2, due: '2027-01-04' }, c: { priority: 2, dueTime: '09:00' }, d: { priority: 0, due: null } };
  const tasks = { unplaced: async () => [{ id: 'a', title: 'A', minutes: 60 }, { id: 'b', title: 'B', minutes: 60 }, { id: 'c', title: 'C', minutes: 10 }, { id: 'd', title: 'D', minutes: 500 }], get: async (id) => all[id] };
  const r = await autoPlan(S, tasks, { split: false });
  assert.deepEqual(r.plan.map((x) => [x.id, x.date, x.start]), [['b', '2027-01-04', 615], ['a', '2027-01-05', 600]]);
  assert.deepEqual(r.left.map((x) => x.id), ['d']);
  assert.deepEqual(await autoPlan(S, null), { plan: [], left: [] });
});

test('auto plan: a higher To-Do priority goes first (0 is none)', async () => {
  const S = { today: () => '2027-01-04', rnow: () => ({ date: '2027-01-04', minutes: 480 }), freeSlots: async () => [{ start: 600, end: 700 }] };
  const pri = { none: 0, low: 1, high: 3 };
  const tasks = { unplaced: async () => Object.keys(pri).map((id) => ({ id, title: id, minutes: 30 })), get: async (id) => ({ priority: pri[id] }) };
  assert.deepEqual((await autoPlan(S, tasks)).plan.map((x) => x.id), ['high', 'low', 'none']);
});

test('calendar events: only the Calendar shape, timed, not deleted elsewhere; repeats expanded', async () => {
  const events = [{ id: 'own', date: '2027-01-04', time: '10:00', title: 'mine' }, { id: 'old', title: 'Copied', date: '2027-01-04', time: '11:00', legacy: true, start: { date: '2027-01-04', time: '11:00' } }, { id: 'g', title: 'Standup', start: { date: '2027-01-04', time: '09:00' }, end: { date: '2027-01-04', time: '09:15' } }, { id: 'all', title: 'Holiday', allDay: true, start: { date: '2027-01-04' }, end: { date: '2027-01-04' } }];
  const src = calendarEvents({ now: () => 1, deps: {}, eventsAll: async () => events });
  assert.deepEqual((await src.items('2027-01-04')).map((x) => [x.title, x.start, x.end]), [['Standup', '09:00', '09:15']]);
  assert.deepEqual(await src.items('2027-01-05'), []);
});

test('auto plan: a long task no window holds goes in parts of 30 min or more, before its due day (rating gap 9)', async () => {
  const S = { today: () => '2027-01-04', rnow: () => ({ date: '2027-01-04', minutes: 480 }), freeSlots: async () => [{ start: 600, end: 660 }, { start: 840, end: 900 }] };
  const tasks = { unplaced: async () => [{ id: 'r', title: 'Report', minutes: 150 }], get: async () => ({ due: '2027-01-05' }) };
  const r = await autoPlan(S, tasks);
  assert.deepEqual(r.plan.map((x) => [x.date, x.start, x.minutes, x.part, x.of]), [['2027-01-04', 600, 60, 1, 3], ['2027-01-04', 840, 60, 2, 3], ['2027-01-05', 600, 30, 3, 3]]);
  assert.equal(r.left.length, 0); assert.ok(r.plan.every((x) => !x.late));
  const tiny = { unplaced: async () => [{ id: 't', title: 'Big', minutes: 600 }], get: async () => ({}) };
  assert.deepEqual((await autoPlan({ ...S, freeSlots: async () => [{ start: 600, end: 620 }] }, tiny)).left.map((x) => x.id), ['t'], 'no part under 30 min: it stays unplaced');
  const short = { unplaced: async () => [{ id: 's', title: 'Short', minutes: 45 }], get: async () => ({}) };
  assert.equal((await autoPlan({ ...S, freeSlots: async () => [{ start: 600, end: 630 }] }, short)).plan.length, 0, 'under an hour is never split');
});
