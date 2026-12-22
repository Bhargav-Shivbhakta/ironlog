// The ways a task reaches the person or gets in: reminders with the app closed, places, the calendar, a pasted email and the AI door.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncPush, recordId } from '../push.js';
import * as R from '../reminders.js';
import { crossings, makePlace, meters } from '../places.js';
import { eventFor, addToCalendar, target } from '../calendar-link.js';
import { pastedEmail, fromEmail } from '../capture.js';
import { createAiClient } from '../adapters.js';

const memory = () => {
  const m = new Map(); const key = (k, id) => k + '/' + id;
  return { m, async query(kind, where = []) { return [...m].filter(([k]) => k.startsWith(kind + '/')).map(([, v]) => v).filter((v) => where.every(([f, , x]) => f.split('.').reduce((o, p) => o && o[p], v) === x)); },
    async create(kind, data, o = {}) { const id = o.id || 'r' + m.size; m.set(key(kind, id), { ...data, id }); return { kind, id }; }, async update(ref, f) { Object.assign(m.get(key(ref.kind, ref.id)), f); },
    async get(ref) { return m.get(key(ref.kind, ref.id)) || null; }, async softDelete(ref) { m.get(key(ref.kind, ref.id)).deleted = true; } };
};
const task = (over = {}) => ({ id: 't1', title: 'Call the plumber', due: '2027-03-28', dueTime: '18:00', priority: 0, done: false, ...over });
const plan = (tasks) => R.plan(tasks, { today: '2027-03-27', nowMin: 600 }, { on: true, digest: { on: false } }, 'Europe/London');
const msg = (tasks) => (r) => R.message(r, tasks.find((t) => t.id === r.taskId), { on: true }, 1);

test('closed-app reminders are the records the server sends: pending, an instant, words, buttons; the title stays hidden', async () => {
  const store = memory(), tasks = [task()];
  const a = await syncPush({ store, uid: 'u1', tz: 'Europe/London', want: plan(tasks), message: msg(tasks) });
  assert.equal(a.scheduled, 2);
  const due = store.m.get('reminders/' + recordId({ id: 'task:t1:due' }));
  assert.equal(due.state, 'pending'); assert.equal(due.door, 'todo'); assert.equal(due.link, '#todo'); assert.equal(due.tz, 'Europe/London');
  assert.equal(due.fireAt, Date.UTC(2027, 2, 28, 16, 50), '17:50 in London on the day the clocks have moved');
  assert.deepEqual(due.actions, ['done', 'snooze'], 'the server keeps plain words only'); assert.equal(due.sourceId, 't1'); assert.doesNotMatch(due.title + due.body, /plumber/);
  const again = await syncPush({ store, uid: 'u1', tz: 'Europe/London', want: plan(tasks), message: msg(tasks) });
  assert.deepEqual([again.scheduled, again.kept, again.cancelled], [0, 2, 0]);
  store.m.get('reminders/todo-task-t1-due').state = 'sent';
  assert.equal((await syncPush({ store, uid: 'u1', tz: 'Europe/London', want: plan(tasks), message: msg(tasks) })).scheduled, 0, 'a sent one is not rung again');
  const done = await syncPush({ store, uid: 'u1', tz: 'Europe/London', want: plan([task({ done: true })]), message: msg(tasks) });
  assert.equal(done.cancelled, 1); assert.equal(store.m.get('reminders/todo-task-t1-overdue').state, 'cancelled');
});

test('a place rings on arriving or leaving, once, and not on the first fix or a vague one', () => {
  const home = makePlace('Home', 51.5, -0.12, 'arrive'), t = [{ id: 'a', place: home }, { id: 'b', place: { ...home, when: 'leave' } }];
  const at = (dLat, accuracy = 20) => ({ lat: 51.5 + dLat, lon: -0.12, accuracy });
  assert.ok(Math.abs(meters(at(0), at(0.001)) - 111) < 2);
  let r = crossings(t, at(0.01)); assert.deepEqual(r.hits, []);
  r = crossings(t, at(0, 900), r.state); assert.deepEqual(r.hits, []);
  r = crossings(t, at(0), r.state); assert.deepEqual(r.hits.map((x) => x.id), ['a']);
  r = crossings(t, at(0.0015), r.state); assert.deepEqual(r.hits, [], '167 m is inside the slack');
  r = crossings(t, at(0.01), r.state); assert.deepEqual(r.hits.map((x) => x.id), ['b']);
  assert.deepEqual(crossings([{ id: 'c', place: home, done: true }], at(0), {}).state, {});
});

test('a task goes to the calendar once, and to the connected one only when sending is on', async () => {
  const accounts = { x: { writeBack: false, calendarIds: ['no'] }, y: { writeBack: true, calendarIds: ['cal1'], label: 'Work' } };
  assert.equal(target(accounts).label, 'Work'); assert.equal(target({ x: accounts.x }), null);
  const e = eventFor(task({ est: 45 }), { me: 'u1', tz: 'Europe/London', out: accounts.y }).value;
  assert.deepEqual([e.start.date, e.start.time, e.end.time, e.pushTo], ['2027-03-28', '18:00', '18:45', 'cal1']);
  assert.equal(eventFor(task({ dueTime: null })).value.allDay, true);
  const store = memory(), engine = { byId: () => task(), ctx: () => ({ me: 'u1', tz: 'UTC' }) };
  await store.create('settings', { accounts }, { id: 'calendar' });
  const a = await addToCalendar({ engine, store, id: 't1' }); assert.match(a.msg, /Work gets it/);
  assert.equal((await addToCalendar({ engine, store, id: 't1' })).error, 'Already on your calendar.');
  await a.undo(); assert.ok((await addToCalendar({ engine, store, id: 't1' })).msg);
});

test('a pasted email is one task; a list is not an email', () => {
  const mail = pastedEmail('From: Jo <jo@example.com>\nSubject: Re: Sign the lease friday\nDate: today\n\nPlease see https://example.com/lease\nThanks');
  assert.equal(mail.subject, 'Re: Sign the lease friday');
  const t = fromEmail(mail, { today: '2027-03-22', me: 'u1', nowMin: 0, people: [], lists: [], tasks: [] });
  assert.equal(t.title, 'Sign the lease'); assert.equal(t.due, '2027-03-26'); assert.equal(t.link, 'https://example.com/lease'); assert.match(t.notes, /^From Jo/);
  assert.equal(pastedEmail('buy rice\ncall Sam'), null);
});

test('the AI door answer is read, and a rules answer says why', async () => {
  const ai = (answer) => createAiClient({ call: async () => answer });
  assert.deepEqual((await ai({ source: 'ai', result: { steps: ['One'] } }).breakDown('x')).steps, ['One']);
  assert.equal((await ai({ source: 'ai', result: { tasks: [{ title: 'Buy rice' }] } }).splitDump('buy rice')).tasks.length, 1);
  assert.equal((await ai({ ok: true, source: 'rules', reason: 'ai.capped' }).splitDump('a')).code, 'ai-cap');
  assert.equal((await ai({ ok: true, source: 'rules', reason: 'feature.off' }).breakDown('a')).code, 'no-key');
});
