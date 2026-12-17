import { test } from 'node:test';
import assert from 'node:assert/strict';
import { make, notice, at } from './helpers.js';

test('done: asks the source app to mark it done, learns the time, and works from the message id or the notice id', async () => {
  const { n, go, doneCalls, done } = make({ t: '08:00' });
  const a = notice({ at: at('09:00') }), b = notice({ at: at('11:00') });
  const ra = await n.submit(a), rb = await n.submit(b);
  const [m] = await go('09:00'); assert.deepEqual((await n.act(m.id, 'done')).ids, [ra.id]);          // on the notification
  await go('11:00'); assert.equal((await n.act(rb.id, 'done')).ok, true);                                // in the app
  assert.deepEqual(doneCalls, [ra.id, rb.id]); assert.ok(done.has(a.ref.id)); assert.deepEqual(n.state.learned['todo.task'], [540, 660]);
});
test('snooze: comes back after 10, 30 or 60 minutes (30 if the number is odd), at most 3 times', async () => {
  const { n, go } = make({ t: '08:00' });
  const r = await n.submit(notice({ at: at('09:00'), deadline: at('09:30') })); let [m] = await go('09:00');
  let s = await n.act(m.id, 'snooze', 10); assert.equal(s.at, at('09:10')); assert.equal((await go('09:09')).length, 0);
  [m] = await go('09:10'); s = await n.act(m.id, 'snooze', 7); assert.equal(s.at, at('09:40'));
  [m] = await go('09:40'); s = await n.act(m.id, 'snooze', 60); assert.equal(s.at, at('10:40'));
  [m] = await go('10:40'); assert.deepEqual(await n.act(m.id, 'snooze', 10), { ok: false, reason: 'max' });
  assert.equal(r.status, 'queued');
});
test('snooze: a snoozed notice rings again without using up the daily cap', async () => {
  const { n, go } = make({ t: '06:00', settings: { cap: 1 } });
  await n.submit(notice({ priority: 'nudge', app: 'water', kind: 'd', at: at('09:00') }));
  const [m] = await go('09:00'); await n.act(m.id, 'snooze', 10); assert.equal((await go('09:10')).length, 1); assert.equal(n.counts().sent.nudge, 1);
});
test('later: moves to the learned time next time round, or three hours on when nothing is learned; never past the deadline', async () => {
  const { n, go } = make({ t: '08:00' });
  await n.submit(notice({ priority: 'nudge', app: 'water', kind: 'd', at: at('09:00') })); let [m] = await go('09:00');
  let r = await n.act(m.id, 'later'); assert.equal(r.at, at('12:00'));
  n.state.learned['water.d'] = [1200, 1205, 1195, 1200, 1210];
  [m] = await go('12:00'); r = await n.act(m.id, 'later'); assert.equal(r.at, at('20:00'));
  const t = make({ t: '08:00' });
  await t.n.submit(notice({ at: at('09:00'), deadline: at('10:00') })); [m] = await t.go('09:00');
  r = await t.n.act(m.id, 'later'); assert.equal(r.at, at('09:55'));
});
test('later: refused when it would land after the deadline, and not offered for safety', async () => {
  const { n, go } = make({ t: '08:00' });
  await n.submit(notice({ at: at('09:00'), deadline: at('09:03') })); let [m] = await go('09:00');
  assert.deepEqual(await n.act(m.id, 'later'), { ok: false, reason: 'too-late' });
  await n.submit(notice({ priority: 'safety', app: 'diet', kind: 'm', at: at('10:00') })); [m] = await go('10:00');
  assert.deepEqual(m.actions, ['done', 'snooze']); assert.deepEqual(await n.act(m.id, 'later'), { ok: false, reason: 'not-offered' });
});
test('bundles: snooze and later move every item; done is per item in the app; unknown ids and actions are refused', async () => {
  const { n, go } = make({ t: '08:00' });
  const ids = []; for (let i = 0; i < 3; i++) ids.push((await n.submit(notice({ at: at('09:00') }))).id);
  const [m] = await go('09:00'); assert.deepEqual(m.actions, ['snooze', 'later']);
  const s = await n.act(m.id, 'snooze', 10); assert.deepEqual(s.ids.sort(), ids.sort());
  const out = await go('09:10'); assert.equal(out.length, 1); assert.equal(out[0].items.length, 3);
  assert.equal((await n.act(ids[0], 'done')).ok, true); assert.equal((await n.act('nope', 'done')).reason, 'unknown'); assert.equal((await n.act(ids[1], 'dance')).reason, 'action');
});
test('a planned message lists its action buttons', async () => {
  const { n, mem } = make({ t: '08:00' });
  await n.submit(notice({ at: at('09:00') }));
  const m = mem.log.filter((x) => x.op === 'schedule').pop().m; assert.deepEqual(m.actions, ['done', 'snooze', 'later']);
});
