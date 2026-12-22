// Plan my tasks on the real Schedule and To-Do engines behind the shims the door uses; Calendar's events count as busy time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBus } from '../../core/bus/bus.js';
import { memoryKv } from '../../data/sync/kv.js';
import { createDevStore } from './dev-store.js';
import { createHubCore } from './hub-core.js';
import { autoPlan } from '../../engines/schedule/autoplan.js';

const today = '2026-12-22';
test('a task with a length is placed after a calendar meeting, written to To-Do, and undone', async () => {
  const bus = createBus({ strict: false }), { store } = createDevStore({ bus, historyEntry: (e) => ({ ...e }) });
  const h = createHubCore({ bus, store, kv: memoryKv(), today: () => today, nowMin: () => 480, hhmm: () => '08:00' });
  await store.create('events', { title: 'Standup', kind: 'event', allDay: false, start: { date: today, time: '08:00' }, end: { date: today, time: '11:00' } });
  const T = await h.adapter('todo'), made = await T.add({ title: 'Write report' }); await T.edit(made.id, { est: 60 });
  const S = await h.engine('schedule');
  assert.ok((await S.day(today)).items.some((i) => i.source === 'calendar' && i.title === 'Standup'), 'the meeting shows in the day');
  const tasks = S.deps.apps.tasks, { plan } = await autoPlan(S, tasks);
  const mine = plan.find((x) => x.id === made.id); assert.ok(mine, 'placed'); assert.ok(mine.date > today || mine.start >= 660, 'not on top of the meeting');
  const r = await tasks.edit(mine.id, { due: mine.date, dueTime: String(Math.floor(mine.start / 60)).padStart(2, '0') + ':' + String(mine.start % 60).padStart(2, '0') });
  assert.ok((await tasks.get(made.id)).dueTime); await r.undo(); assert.ok(!(await tasks.get(made.id)).dueTime);
});
