// TODO-052 (hand order, Move to list) and the one time format.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { device, TODAY } from './helpers.js';
import { setHour24, timeShort, whenWords, timesIn } from '../dates.js';
import { clockText } from '../../time/clock-text.js';
const H24 = (t) => clockText(t, { hours: '24' }), H12 = (t) => clockText(t, { hours: '12' });     // the one format every app uses

test('reorder saves a hand order, new tasks go below it, Undo restores', async () => {
  const { todo } = await device(); const ids = [];
  for (const t of ['Alpha', 'Bravo', 'Charlie', 'Delta']) { await todo.add(t + ' today'); ids.push(todo.tasks().filter((x) => x.title === t).pop().id); }
  const titles = () => todo.todayOpen().map((t) => t.title), before = titles();
  const want = [ids[3], ids[1], ids[0], ids[2]]; const r = await todo.reorder(want);
  assert.equal(r.msg, 'Order saved'); assert.deepEqual(titles(), ['Delta', 'Bravo', 'Alpha', 'Charlie']);
  await todo.add('Echo today'); assert.equal(titles().pop(), 'Echo');                       // a new task goes below the hand order
  assert.deepEqual(todo.view('pending').map((t) => t.title).slice(0, 4), ['Delta', 'Bravo', 'Alpha', 'Charlie']);
  await r.undo(); assert.deepEqual(titles().slice(0, 4), before.slice(0, 4));
  assert.equal(await todo.reorder([ids[0]]), null);                                          // one row: nothing to do
  assert.equal(await todo.reorder(todo.todayOpen().map((t) => t.id).slice(0, 0)), null);
});

test('Move to list, one task and several', async () => {
  const { todo } = await device(); await todo.addList('Work'); const w = todo.lists().find((l) => l.name === 'Work').id;
  await todo.add('One today'); await todo.add('Two today'); const [a, b] = todo.tasks().map((t) => t.id);
  let r = await todo.toList(a, w); assert.equal(todo.byId(a).listId, w); assert.match(r.msg, /^Moved to Work: /); await r.undo(); assert.equal(todo.byId(a).listId, null);
  assert.equal(await todo.toList(a, null), null);
  r = await todo.bulk('list', [a, b], w); assert.equal(r.msg, 'Moved 2 tasks to Work'); assert.equal(todo.byId(b).listId, w);
});

test('one time format follows the 12/24-hour setting', () => {
  setHour24(() => true); assert.equal(timeShort('07:30'), H24('07:30')); assert.equal(timeShort('18:00'), H24('18:00')); assert.equal(whenWords('2026-12-15', TODAY, '18:00'), 'Tomorrow ' + H24('18:00'));
  assert.equal(timesIn('Quiet 22:00 to 07:00.'), 'Quiet ' + H24('22:00') + ' to ' + H24('07:00') + '.');
  setHour24(() => false); assert.equal(timeShort('18:00'), H12('18:00')); assert.equal(timeShort('07:30'), H12('07:30')); assert.equal(timesIn('At 20:00, one reminder'), 'At ' + H12('20:00') + ', one reminder');
});

test('every done task has completedOn, an open one never does', async () => {
  const { todo } = await device(); const { TODAY: T } = await import('./helpers.js');
  await todo.add('Tick me today'); const id = todo.tasks()[0].id;
  let r = await todo.tick(id); assert.equal(todo.byId(id).done, true); assert.equal(todo.byId(id).completedOn, T);
  await r.undo(); assert.equal(todo.byId(id).done, false); assert.equal(todo.byId(id).completedOn, null);
  r = await todo.tick(id); r = await todo.tick(id); assert.equal(todo.byId(id).done, false); assert.equal(todo.byId(id).completedOn, null);   // untick clears it
  await todo.addFull({ title: 'Came in done', done: true }); const a = todo.tasks().find((t) => t.title === 'Came in done'); assert.equal(a.completedOn, T);   // a copy or an import that arrives done
  await todo.addFull({ title: 'Done long ago', done: true, doneAt: '2026-11-02T09:30:00.000Z' }); assert.equal(todo.tasks().find((t) => t.title === 'Done long ago').completedOn, '2026-11-02');
  await todo.addFull({ title: 'Open with a stale day', completedOn: '2026-11-02' }); assert.equal(todo.tasks().find((t) => t.title === 'Open with a stale day').completedOn, null);
  await todo.add('Bulk one'); await todo.add('Bulk two'); const ids = todo.tasks().filter((t) => /^Bulk/.test(t.title)).map((t) => t.id); await todo.bulk('done', ids); for (const i of ids) assert.equal(todo.byId(i).completedOn, T);
  const live = todo.tasks().filter((t) => t.done); assert.ok(live.length >= 4); for (const t of live) assert.ok(t.completedOn, t.title);
});
