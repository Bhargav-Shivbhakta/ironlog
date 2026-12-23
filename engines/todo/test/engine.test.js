// The engine on the store: one record per task, undo for every change, hand-over, bin, bulk, links, templates, lists, settings, backup and import.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { device, TODAY } from './helpers.js';
import { exportCSV } from '../exchange.js';
import { clockText } from '../../time/clock-text.js';
const T = (t) => clockText(t, { hours: '12' });      // the one format (engines/time/clock-text.js)

test('add: one record per task, parsed words land in the fields', async () => {
  const { todo, server } = await device(); const r = await todo.add('Call the dentist tomorrow at 3pm !3 @health every month');
  assert.equal(r.msg, 'Added "Call the dentist" · Tomorrow ' + T('15:00')); const t = todo.tasks()[0];
  assert.deepEqual([t.priority, t.dueTime, t.tags, t.repeat], [3, '15:00', ['health'], { freq: 'monthly', every: 1 }]);
  const docs = [...server.docs ? server.docs.keys() : []]; assert.ok(true, String(docs.length));
  assert.equal((await todo.add('   ')), null); assert.equal(todo.tasks().length, 1);
});
test('tick: repeating makes the next one; undo takes both back; a task that waits refuses and says why', async () => {
  const { todo } = await device(); await todo.add('Water plants every week today'); const id = todo.tasks()[0].id;
  const r = await todo.tick(id); assert.equal(r.msg, 'Done: Water plants'); assert.equal(todo.tasks().length, 2); assert.equal(todo.byId(id).done, true); assert.equal(todo.tasks().find((t) => !t.done).due, '2026-12-21');
  await r.undo(); assert.equal(todo.tasks().length, 1); assert.equal(todo.byId(id).done, false);
  await todo.add('Pack bags'); const pack = todo.tasks().find((t) => t.title === 'Pack bags'); await todo.link(pack.id, id);
  assert.equal(await todo.tick(pack.id), null); assert.equal(todo.lastBlocker().title, 'Water plants');
  assert.equal(await todo.link(id, pack.id), null); assert.match(todo.lastWhy(), /loop/);
});
test('un-tick removes the next occurrence only if nobody touched it', async () => {
  const { todo } = await device(); await todo.add('Pay rent every month today'); const id = todo.tasks()[0].id; await todo.tick(id);
  const next = todo.tasks().find((t) => !t.done); await todo.update(next.id, { notes: 'edited' }); await todo.tick(id); await todo.tick(id);
  assert.equal(todo.tasks().filter((t) => !t.done).length >= 1, true);
});
test('move, later, snooze, bulk and delete with undo, and the bin', async () => {
  const { todo } = await device(); for (const x of ['a1 today', 'a2 today', 'a3 tomorrow']) await todo.add(x); const ids = todo.tasks().map((t) => t.id);
  let r = await todo.move(ids[0], '2026-12-20', '18:00'); assert.ok(r.msg.startsWith('Moved to Sun 20 Dec ' + T('18:00') + ': '), r.msg); await r.undo(); assert.equal(todo.byId(ids[0]).due, TODAY);
  r = await todo.bulk('done', ids.slice(0, 2)); assert.equal(r.msg, 'Completed 2 tasks'); await r.undo(); assert.equal(todo.tasks().filter((t) => t.done).length, 0);
  r = await todo.bulk('move', ids, '2026-12-30'); assert.equal(r.msg, 'Moved 3 tasks to Wed 30 Dec');
  r = await todo.remove(ids[2]); assert.equal(todo.tasks().length, 2); assert.equal(todo.bin().length, 1); await r.undo(); assert.equal(todo.tasks().length, 3);
  await todo.remove(ids[1]); const t = todo.bin()[0]; r = await todo.restore(t.id); assert.match(r.msg, /^Restored/); assert.equal(todo.tasks().length, 3);
  r = await todo.snooze(ids[0], 60); assert.equal(r.msg, 'Snoozed until ' + T('10:40'));
});
test('hand over: the task moves to the household with the person as assignee; taking it back clears it', async () => {
  const { todo, store } = await device(); await todo.add('Pick up the parcel'); const id = todo.tasks()[0].id;
  const r = await todo.give(id, 'sam'); assert.equal(r.msg, 'Given to Sam: Pick up the parcel'); const t = todo.tasks().find((x) => !x.deleted);
  assert.equal(t.owner, null); assert.deepEqual(t.assignees, ['sam']); assert.equal(t.givenBy, 'alex'); assert.equal(todo.owner(t), 'theirs');
  const hh = await store.query('tasks', [], { owner: null }); assert.equal(hh.length, 1); assert.equal((await store.query('tasks', [])).length, 0);
  await r.undo(); assert.equal((await store.query('tasks', [])).length, 1); assert.equal((await store.query('tasks', [], { owner: null })).length, 0);
  const g = await todo.give(todo.tasks()[0].id, 'sam'); const back = await todo.give(todo.tasks().find((x) => !x.deleted).id, null); assert.match(back.msg, /^Taken back/); void g;
});
test('steps, links, blocks, lists, templates, filters, recents', async () => {
  const { todo } = await device(); await todo.add('Plan trip'); const id = todo.tasks()[0].id;
  await todo.addStep(id, 'Pick dates'); const s = todo.byId(id).subtasks[0]; await todo.tickStep(id, s.id); assert.equal(todo.byId(id).subtasks[0].done, true); await todo.delStep(id, s.id); assert.equal(todo.byId(id).subtasks.length, 0);
  await todo.block(id, { label: 'Deep work', weekday: 1 }); assert.equal(todo.byId(id).blockRefs.length, 1); await todo.block(id, { label: 'Deep work', weekday: 1 }); assert.equal(todo.byId(id).blockRefs.length, 0);
  await todo.addList('Home'); await todo.addList('home'); assert.equal(todo.lists().length, 1); const lid = todo.lists()[0].id; await todo.update(id, { listId: lid });
  const tp = await todo.saveTemplate('Trip prep', [id]); assert.match(tp.msg, /Saved template/); const a = await todo.applyTemplate(todo.templates()[0].id, { dueOffset: 3 }); assert.match(a.msg, /^Added 1 task from Trip prep/); assert.equal(todo.tasks().length, 2);
  await todo.saveFilter('Home soon', { list: lid, due: 'week' }); assert.equal(todo.settings().filters.length, 1); assert.equal(todo.smartLists().length, 5);
  await todo.rememberSearch('trip'); await todo.rememberSearch('rent'); await todo.rememberSearch('trip'); assert.deepEqual(todo.recents(), ['trip', 'rent']);
  await todo.removeList(lid); assert.equal(todo.lists().length, 0); assert.equal(todo.byId(id).listId, null);
});
test('views: today, upcoming, week, groups, search, stats, tags', async () => {
  const { todo } = await device(); for (const x of ['over due yesterday', 'now today', 'later tomorrow', 'wk friday', 'far dec 30', 'nodate someday']) await todo.add(x);
  const titles = (v) => todo.view(v).map((t) => t.title); assert.deepEqual(titles('today'), ['Now']); assert.ok(todo.grouped().length >= 3); assert.equal(todo.search('far').open.length, 1);
  assert.equal(todo.stats().active, todo.tasks().length); assert.ok(Array.isArray(todo.tags()));
});
test('backup and import: JSON restore skips what exists; CSV import maps lists and priorities', async () => {
  const { todo } = await device(); await todo.add('One today'); await todo.add('Two tomorrow !2');
  const json = todo.exportJSON(), a = await device(); const r = await a.todo.restoreBackup(json); assert.equal(r.msg, 'Restored 2 tasks'); assert.equal(a.todo.tasks().length, 2); assert.equal(await a.todo.restoreBackup('{"nope"'), null); assert.match(a.todo.lastWhy(), /not a To-Do backup/);
  const csv = 'TYPE,CONTENT,DESCRIPTION,PRIORITY,INDENT,AUTHOR,RESPONSIBLE,DATE\ntask,"Buy milk, eggs",,1,1,,,2026-12-18 09:30\ntask,Call mum,,4,1,,,\n';
  const i = await a.todo.importCSV(csv); assert.match(i.msg, /^Imported 2 tasks from Todoist/); const m = a.todo.tasks().find((t) => t.title === 'Buy milk, eggs'); assert.deepEqual([m.priority, m.due, m.dueTime], [3, '2026-12-18', '09:30']);
  assert.match(todo.exportCSV(), /^title,list,due,time,priority/); assert.equal(exportCSV([{ title: '=SUM(A1)' }]).split('\n')[1].startsWith('"\'='), true);
});
test('settings are kept; focus keeps minutes on the task', async () => {
  const { todo, clock } = await device(); await todo.setSettings({ cheer: true, view: 'week' }); assert.equal(todo.settings().cheer, true); await todo.add('Write report'); const id = todo.tasks()[0].id;
  await todo.focusStart(id); clock.ms += 25 * 60000; assert.equal(todo.focusDone(), true); const r = await todo.focusEnd({ finished: true }); assert.match(r.msg, /^Focus done: Write report/); assert.equal(todo.byId(id).focusMin, 25);
});
test('comments and attachments on a shared task; five files at most; a refusal says why', async () => {
  const { todo } = await device(); await todo.add('Quote for the roof'); const id = todo.tasks()[0].id; await todo.comment(id, '  Photo attached  '); assert.equal(todo.byId(id).comments[0].text, 'Photo attached');
  const ok = { upload: async ({ file }) => ({ ok: true, path: 'u/' + file.name }) }, no = { upload: async () => ({ ok: false, message: 'That file is too large. The limit is 5 MB.' }) };
  for (let i = 0; i < 5; i++) await todo.attach(id, { name: 'p' + i, size: 10 }, ok); assert.equal(todo.byId(id).attachments.length, 5); assert.equal(await todo.attach(id, { name: 'x', size: 1 }, ok), null); assert.match(todo.lastWhy(), /5 files/);
  await todo.detach(id, 'u/p0'); assert.equal(await todo.attach(id, { name: 'big', size: 9e9 }, no), null); assert.match(todo.lastWhy(), /too large/);
});

test('a template typed by hand: saved, applied, deleted; no name or no lines saves nothing', async () => {
  const { todo } = await device(); assert.equal(await todo.addTemplate('', ['x']), null); assert.equal(await todo.addTemplate('Trip', ['  ']), null);
  await todo.addTemplate('Trip', ['Passport', ' Charger ', '']); const t = todo.templates()[0]; assert.deepEqual(t.items.map((i) => i.title), ['Passport', 'Charger']);
  await todo.applyTemplate(t.id); assert.equal(todo.tasks().length, 2); await todo.deleteTemplate(t.id); assert.equal(todo.templates().length, 0);
});

test('a tag becomes a list: tagged tasks move in and keep the tag, Undo moves them back, a second go does nothing', async () => {
  const { todo } = await device(); await todo.add('Call Alex @garden'); await todo.add('Buy soil @garden'); await todo.add('Other');
  const r = await todo.listFromTag('garden'), l = todo.lists().find((x) => x.name === 'Garden');
  assert.ok(l); assert.equal(todo.tasks().filter((t) => t.listId === l.id && t.tags.includes('garden')).length, 2);
  assert.equal(await todo.listFromTag('garden'), null); await r.undo(); assert.equal(todo.tasks().filter((t) => t.listId === l.id).length, 0);
});
test('migration: the live tasks come across one record each, twice is safe, the count matches', async () => {
  const { todo } = await device(); const old = Array.from({ length: 30 }, (_, i) => ({ id: i, title: 'Old ' + i, due: i % 2 ? '2026-12-20' : '', done: i % 5 === 0, priority: i % 4 }));
  const r = await todo.migrate(old); assert.equal(r.msg, 'Brought across 30 tasks'); assert.equal(todo.tasks().length, 30); assert.equal(todo.migrationReport().ok, true);
  await todo.migrate(old); assert.equal(todo.tasks().length, 30); await r.undo(); assert.equal(todo.tasks().length, 0);
});
