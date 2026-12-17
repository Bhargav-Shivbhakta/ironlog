import { test } from 'node:test';
import assert from 'node:assert/strict';
import { make, notice, at, DAY } from './helpers.js';

test('bundling: three due notices in one window become one "3 things this morning"; safety stands alone', async () => {
  const { n, go, mem } = make({ t: '08:00' });
  for (const m of ['09:00', '09:04', '09:08']) await n.submit(notice({ at: at(m), title: 'Pay the plumber £80' }));
  await n.submit(notice({ priority: 'safety', app: 'diet', kind: 'medicine', at: at('09:02'), title: 'Take the tablet' }));
  const out = await go('09:10');
  assert.equal(out.length, 2);
  const b = out.find((m) => m.bundle), s = out.find((m) => !m.bundle);
  assert.equal(b.body, '3 things this morning'); assert.equal(b.title, 'Home Hub'); assert.equal(b.items.length, 3);
  assert.equal(s.priority, 'safety'); assert.equal(s.urgent, true);
});
test('bundling: a window is a window: notices 3 hours apart stay separate; nudges and dues do not mix', async () => {
  const { n, go } = make({ t: '08:00' });
  await n.submit(notice({ at: at('09:00') })); await n.submit(notice({ at: at('12:00') }));
  await n.submit(notice({ priority: 'nudge', app: 'water', kind: 'drink', at: at('09:00'), title: 'Drink' }));
  assert.equal((await go('09:01')).length, 2); assert.equal((await go('12:01')).length, 1);
});
test('bundling: a soft notice a few minutes later joins the one going out (look-ahead), a due one only within 10 minutes', async () => {
  const { n, go } = make({ t: '08:00' });
  await n.submit(notice({ priority: 'nudge', at: at('10:00') })); await n.submit(notice({ priority: 'tip', app: 'insights', kind: 'tip', at: at('10:20') }));
  const out = await go('10:00'); assert.equal(out.length, 1); assert.equal(out[0].items.length, 2);
  await n.submit(notice({ at: at('11:00') })); await n.submit(notice({ at: at('11:25') }));
  assert.equal((await go('11:00')).length, 1); assert.equal((await go('11:25')).length, 1);
});
test('bundling: direct tone says it plainly', async () => {
  const { n, go } = make({ t: '07:00', settings: { tone: 'direct' } });
  for (let i = 0; i < 2; i++) await n.submit(notice({ at: at('08:00') }));
  assert.equal((await go('08:00'))[0].body, '2 things need you this morning');
});

test('cap: nudges and tips stop at the daily cap; safety and due always pass, even with a cap of 0', async () => {
  const { n, go } = make({ t: '06:00', settings: { cap: 2 } });
  for (let i = 0; i < 5; i++) await n.submit(notice({ priority: 'nudge', app: 'water', kind: 'drink' + i, at: at('10:00') }));
  await n.submit(notice({ priority: 'due', at: at('10:00') })); await n.submit(notice({ priority: 'safety', app: 'diet', kind: 'medicine', at: at('10:00') }));
  await go('10:00');
  const d = n.counts(); assert.equal(d.sent.nudge, 2); assert.equal(d.sent.due, 1); assert.equal(d.sent.safety, 1); assert.equal(d.dropped.cap, 3);
  const z = make({ t: '06:00', settings: { cap: 0 } });
  await z.n.submit(notice({ priority: 'due', at: at('10:00') })); await z.n.submit(notice({ priority: 'nudge', app: 'water', kind: 'd', at: at('10:00') })); await z.go('10:00');
  assert.equal(z.n.counts().sent.due, 1); assert.equal(z.n.counts().sent.nudge, 0);
});
test('cap: one tip a day; the cap counts per day, so tomorrow starts fresh', async () => {
  const { n, go } = make({ t: '06:00', settings: { cap: 5 } });
  await n.submit(notice({ priority: 'tip', app: 'insights', kind: 'a', at: at('09:00') })); await n.submit(notice({ priority: 'tip', app: 'insights', kind: 'b', at: at('09:00') }));
  await go('09:00'); assert.equal(n.counts().sent.tip, 1); assert.equal(n.counts().dropped.cap, 1);
  await n.submit(notice({ priority: 'tip', app: 'insights', kind: 'c', at: at('09:00', '2026-12-15') })); await go('09:00', '2026-12-15');
  assert.equal(n.counts('2026-12-15').sent.tip, 1);
});

test('priority pass-through: safety ignores quiet hours, pause, switches and focus; due and nudge do not', async () => {
  const s = { apps: { diet: false }, kinds: {}, pausedDay: DAY };
  const { n, go } = make({ t: '23:00', settings: s, focus: () => ({ phase: 'work', paused: false, endAt: at('23:50') }) });
  await n.submit(notice({ priority: 'safety', app: 'diet', kind: 'medicine', at: at('23:10') }));
  await n.submit(notice({ priority: 'nudge', app: 'diet', kind: 'log', at: at('23:10'), deadline: at('23:30') }));
  const out = await go('23:10'); assert.equal(out.length, 1); assert.equal(out[0].priority, 'safety');
  assert.equal(n.counts().dropped.off, 1);
});
test('dedupe: the same key is one notice; a pending one is updated, a sent one is a duplicate', async () => {
  const { n, go, state } = make({ t: '08:00' });
  const a = await n.submit(notice({ key: 'k1', at: at('09:00'), title: 'one' })); const b = await n.submit(notice({ key: 'k1', at: at('09:30'), title: 'two' }));
  assert.equal(b.status, 'updated'); assert.equal(b.id, a.id); assert.equal(n.pending().length, 1); assert.equal(n.pending()[0].title, 'two');
  const out = await go('09:30'); assert.equal(out.length, 1);
  assert.equal((await n.submit(notice({ key: 'k1', at: at('09:40') }))).status, 'dupe'); assert.equal(Object.keys(state.q).length, 0);
});
test('dedupe: the default key is app + kind + item + day, so the same chore tomorrow is a new notice', async () => {
  const { n } = make({ t: '08:00' });
  const r = { id: 'c1' };
  assert.equal((await n.submit(notice({ app: 'chores', kind: 'due', ref: r, at: at('09:00') }))).status, 'queued');
  assert.equal((await n.submit(notice({ app: 'chores', kind: 'due', ref: r, at: at('09:00', '2026-12-15') }))).status, 'queued');
  assert.equal(n.pending().length, 2);
});
test('skip if done: the source app is asked at fire time; done things are dropped, and counted', async () => {
  const { n, go, done } = make({ t: '08:00' });
  const x = notice({ at: at('09:00') }), y = notice({ at: at('09:00') });
  await n.submit(x); await n.submit(y); done.add(x.ref.id);
  const out = await go('09:00'); assert.equal(out.length, 1); assert.equal(n.counts().dropped.done, 1);
});
test('invalid notices are refused', async () => {
  const { n } = make();
  await assert.rejects(() => n.submit({ app: 'todo', kind: 'x', priority: 'urgent', title: 't' }), /priority/);
  await assert.rejects(() => n.submit({ kind: 'x', priority: 'due', title: 't' }), /app/);
  await assert.rejects(() => n.submit({ app: 'a', kind: 'x', priority: 'due' }), /title/);
});
