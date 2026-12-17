import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { make, notice, at } from './helpers.js';
import { pushChannel, localChannel, memoryChannel, createDelivery } from '../index.js';

const msg = { id: 'm1', fireAt: at('09:00'), title: 'To-do', body: 'Something is due soon', priority: 'due', urgent: false, bundle: false, items: ['n1'], actions: ['done', 'snooze', 'later'], link: '#todo', tag: 'k', snoozeMin: 30 };
test('push channel: writes the record functions/push/reminders.js reads (door, fireAt, title, body, state pending, urgent) under the person', async () => {
  const w = []; const ch = pushChannel((p, r) => w.push([p, r]), { uid: 'u1', tz: 'Europe/London' });
  await ch.schedule(msg); await ch.cancel('m1');
  const [p, r] = w[0]; assert.equal(p, 'users/u1/reminders/m1');
  for (const f of ['id', 'door', 'fireAt', 'title', 'body', 'state', 'urgent', 'tz', 'link', 'sourceKind', 'sourceId']) assert.ok(f in r, f);
  assert.equal(r.state, 'pending'); assert.equal(typeof r.fireAt, 'number'); assert.deepEqual(r.actions.map((a) => a.label), ['Done', 'Snooze 30 min', 'Later']);
  assert.deepEqual(w[1], ['users/u1/reminders/m1', { state: 'cancelled' }]);
  const src = fs.readFileSync(new URL('../../../functions/push/reminders.js', import.meta.url), 'utf8');       // the server reads these fields and nothing else we write is required
  for (const f of ['after.state', 'after.fireAt', 'r.urgent', 'r.title', 'r.body', 'r.door', 'r.link', 'r.tz']) assert.ok(src.includes(f), f);
});
test('local channel: calls the native HHReminders plugin with an ISO time and the action ids; cancel by id', async () => {
  const calls = []; const ch = localChannel({ schedule: (x) => calls.push(['s', x]), cancel: (x) => calls.push(['c', x]) });
  await ch.schedule({ ...msg, fireAt: Date.now() + 3600e3 }); await ch.cancel('m1');
  assert.match(calls[0][1].at, /^\d{4}-\d\d-\d\dT/); assert.deepEqual(calls[0][1].actions, ['done', 'snooze', 'later']); assert.deepEqual(calls[1], ['c', { id: 'm1' }]);
});
test('one interface: the first available channel gets the message, the others never do', async () => {
  const local = memoryChannel('local', false), push = memoryChannel('push', true), dv = createDelivery([local, push]);
  assert.equal(await dv.send(msg), 'push'); local.on = true; assert.equal(await dv.send(msg), 'local');
  assert.equal(local.log.length, 1); assert.equal(push.log.length, 1); push.on = false; local.on = false; assert.equal(await dv.send(msg), null);
});
test('plan: a notice is handed to the channel ahead of time, and a change takes the old one back', async () => {
  const { n, mem, state } = make({ t: '08:00' });
  const r = await n.submit(notice({ at: at('09:00') })); const first = mem.log.find((x) => x.op === 'schedule').m;
  assert.equal(first.fireAt, at('09:00')); assert.equal(Object.keys(state.scheduled).length, 1);
  await n.submit(notice({ key: 'x', at: at('10:00') })); assert.ok(mem.log.some((x) => x.op === 'cancel' && x.id === first.id)); assert.equal(Object.keys(state.scheduled).length, 2); assert.ok(r.id);
});
test('plan: when the source says "done" elsewhere, the planned message is cancelled and nothing rings', async () => {
  const { n, mem, state, go } = make({ t: '08:00' });
  const a = notice({ at: at('09:00') }); await n.submit(a);
  assert.equal(await n.resolve('todo', a.ref), true); assert.equal(Object.keys(state.scheduled).length, 0); assert.equal((await go('09:05')).length, 0);
  assert.ok(mem.log.some((x) => x.op === 'cancel'));
});
test('plan: the app was closed when it rang; on the next open the state catches up, nothing rings twice, and its buttons still work', async () => {
  const { n, mem, go, doneCalls } = make({ t: '08:00' });
  await n.submit(notice({ at: at('09:00') })); const planned = mem.log.filter((x) => x.op === 'schedule').pop().m;
  const out = await go('12:00'); assert.equal(out.length, 1); assert.equal(out[0].id, planned.id);                     // same id the phone holds
  assert.equal(mem.log.filter((x) => x.op === 'send').length, 0); assert.equal(n.counts().sent.due, 1); assert.equal(n.inbox().length, 1);
  assert.equal((await n.act(planned.id, 'done')).ok, true); assert.equal(doneCalls.length, 1);
});
test('plan: the cap and quiet hours are applied in advance, and it only looks 48 hours ahead', async () => {
  const { n, state } = make({ t: '20:00', settings: { cap: 1 } });
  for (let i = 0; i < 3; i++) await n.submit(notice({ priority: 'nudge', app: 'water', kind: 'd' + i, at: at('21:00'), deadline: at('23:59') }));
  await n.submit(notice({ priority: 'nudge', app: 'water', kind: 'late', at: at('22:30'), deadline: at('23:59') }));
  await n.submit(notice({ priority: 'nudge', app: 'water', kind: 'far', at: at('09:00', '2026-12-20') }));
  const live = Object.values(state.scheduled); assert.equal(live.length, 1); assert.equal(live[0].fireAt, at('21:00'));
});
test('a person with no channel gets nothing sent but the engine still keeps the in-app inbox', async () => {
  const { n, go } = make({ t: '08:00', channels: [] });
  await n.submit(notice({ at: at('09:00'), title: 'Call the plumber' })); await go('09:00'); assert.equal(n.inbox()[0].items[0].title, 'Call the plumber');
});
