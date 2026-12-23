// The Schedule add sheet makes a real task in To-Do and a real chore in Chores (SCH-084, SCH-087), through the same ports the app hands it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHousehold } from './harness.js';
import { shimsFor } from './needs.js';

test('schedule: a task added from Schedule is in To-Do, in its block, and Undo takes it out', async () => {
  const h = await makeHousehold({ hhmm: '08:00' }), apps = shimsFor(h).schedule().apps, date = h.today();
  const block = (await (await h.adapter('schedule')).blocks(date))[0];
  const id = await apps.tasks.add({ title: 'Parity task', date, blockId: block.id, minutes: 20 });
  const t = (await h.engine('todo')).tasks().find((x) => x.id === id);
  assert.equal(t.title, 'Parity task'); assert.equal(t.due, date); assert.equal(t.est, 20);
  assert.ok((await apps.tasks.forBlock(date, block.id)).some((x) => x.id === id), 'under its block');
  await apps.tasks.remove(id);
  assert.ok(!(await apps.tasks.forBlock(date, block.id)).some((x) => x.id === id));
  h.stop();
});

test('schedule: a chore added from Schedule is in Chores, in its block, and Undo takes it out', async () => {
  const h = await makeHousehold({ hhmm: '08:00' }), apps = shimsFor(h).schedule().apps, date = h.today();
  const id = await apps.chores.add({ title: 'Parity chore', date, blockId: 'b-x', minutes: 0 });
  const has = async () => (await (await h.adapter('chores')).list()).some((c) => c.id === id && c.name === 'Parity chore');
  assert.ok(await has());
  assert.ok((await apps.chores.forBlock(date, 'b-x')).some((x) => x.id === id), 'due that day under its block');
  await apps.chores.remove(id);
  assert.ok(!(await has()));
  h.stop();
});

test('schedule: a focus session started from Schedule runs in Clock, pauses and ends', async () => {
  const h = await makeHousehold({ hhmm: '08:00' }), c = shimsFor(h).schedule().clock;
  assert.ok(await c.startFocus({ label: 'Parity', work: 25 }));
  assert.equal(c.focus().label, 'Parity');
  await c.pauseFocus(); assert.equal(!!c.focus().paused, true);
  await c.resumeFocus(); assert.equal(!!c.focus().paused, false);
  await c.endFocus(); assert.equal(c.focus().phase, 'idle');
  h.stop();
});

test('schedule: "Fit it in" gives the task that time, takes it off the list of unplaced ones, and Undo puts it back', async () => {
  const h = await makeHousehold({ hhmm: '08:00' }), apps = shimsFor(h).schedule().apps, date = h.today();
  const id = await apps.tasks.add({ title: 'Parity free', date, blockId: '', minutes: 10 });
  const listed = async () => (await apps.tasks.unplaced()).some((t) => t.id === id);
  assert.ok(await listed());
  const token = await apps.tasks.fit(id, { date, start: 9 * 60 + 5, end: 9 * 60 + 15 });
  assert.ok((await apps.tasks.timed(date)).some((t) => t.id === id && t.start === '09:05'));
  assert.ok(!(await listed()));
  await apps.tasks.unfit(token);
  assert.ok(await listed());
  h.stop();
});
