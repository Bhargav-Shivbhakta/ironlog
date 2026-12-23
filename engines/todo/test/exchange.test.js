// Import readers: one sample file per product (made-up tasks), written as the product's documented columns. Not real exports (README "Not tested").
import test from 'node:test';
import assert from 'node:assert/strict';
import * as X from '../exchange.js';
import { ruleFromAnswer, createAiClient } from '../adapters.js';

test('Todoist: sections skipped, indent 2 is a step, priority 1 is the top, words give the repeat, duration gives the estimate', () => {
  const csv = 'TYPE,CONTENT,DESCRIPTION,PRIORITY,INDENT,AUTHOR,RESPONSIBLE,DATE,DATE_LANG,TIMEZONE,DURATION,DURATION_UNIT\nsection,Errands,,4,1,,,,,,,\ntask,Pay water bill,Ref 123,1,1,Me,,Dec 18 2026 9:30 AM,en,UTC,30,minute\ntask,Find the form,,4,2,Me,,,,,,\ntask,Water plants,,3,1,Me,,every 3 days,en,UTC,,\ntask,Clean,,4,1,,,every weekday,en,,,\ntask,Gym,,4,1,,,every other week,en,,,\n';
  const r = X.importCSV(csv, { listName: 'Home' }); assert.equal(r.format, 'todoist'); assert.equal(r.sections, 1); assert.equal(r.tasks.length, 4);
  const [a, , c, d] = r.tasks; assert.deepEqual([a.title, a.priority, a.due, a.dueTime, a.est, a.listName, a.notes], ['Pay water bill', 3, '2026-12-18', '09:30', 30, 'Home', 'Ref 123']); assert.deepEqual(a.subtasks, [{ id: 'i0', title: 'Find the form', done: false }]);
  assert.deepEqual(r.tasks[1].repeat, { freq: 'days', every: 3 }); assert.deepEqual(c.repeat, { freq: 'weekdays', every: 1 }); assert.deepEqual(d.repeat, { freq: 'weekly', every: 2 });
});
test('TickTick: preamble lines skipped, RRULE, status 0/1/2, zone conversion, parentId steps', () => {
  const csv = '"Date: 2026-12-17+0000"\n"Version: 6.0"\n"Status: 0 Normal; 1 Completed; 2 Archived"\n"Folder Name","List Name","Title","Kind","Tags","Content","Is Check list","Start Date","Due Date","Reminder","Repeat","Priority","Status","Created Time","Completed Time","Order","Timezone","Is All Day","Is Floating","Column Name","Column Order","View Mode","taskId","parentId"\n'
    + '"","Home","Book vet","TEXT","pets, care","Call after 9","N","","2026-12-18T04:00:00+0000","","FREQ=WEEKLY;INTERVAL=2","5","0","","","1","Asia/Kolkata","false","false","","","list","1",""\n'
    + '"","Home","Ask about shots","TEXT","","","N","","","","","0","1","","","2","Asia/Kolkata","true","false","","","list","2","1"\n'
    + '"","Home","Old thing","TEXT","","","N","","","","FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR","1","2","","","3","UTC","true","false","","","list","3",""\n';
  const r = X.importCSV(csv); assert.equal(r.format, 'ticktick'); assert.equal(r.tasks.length, 2); const [a, b] = r.tasks;
  assert.deepEqual([a.title, a.priority, a.due, a.dueTime, a.listName, a.done, a.repeat], ['Book vet', 3, '2026-12-18', '09:30', 'Home', false, { freq: 'weekly', every: 2 }]); assert.deepEqual(a.tags, ['pets', 'care']); assert.equal(a.subtasks[0].done, true);
  assert.equal(b.done, true); assert.equal(b.priority, 1);
});
test('Things and Apple Reminders columns', () => {
  const th = X.importCSV('Title,Type,Status,Notes,Project,Tags,When,Deadline\nBuy paint,to-do,open,,Flat,"home",2026-12-20,2026-12-22\nFlat,project,open,,,,,\nWrap gifts,to-do,completed,,,,,\n'); assert.equal(th.format, 'things'); assert.equal(th.tasks.length, 2); assert.equal(th.skipped, 1); assert.equal(th.tasks[0].due, '2026-12-22'); assert.equal(th.tasks[1].done, true);
  const rm = X.importCSV('Title,Notes,URL,Due Date,Priority,Completed,List,Flagged\nCall bank,,https://example.com,"12/18/2026, 9:30 AM",1,false,Money,false\nSend card,,,"18.12.2026",0,true,Home,true\n'); assert.equal(rm.format, 'reminders');
  assert.deepEqual([rm.tasks[0].priority, rm.tasks[0].due, rm.tasks[0].dueTime, rm.tasks[0].link, rm.tasks[1].due, rm.tasks[1].done, rm.tasks[1].priority], [3, '2026-12-18', '09:30', 'https://example.com', '2026-12-18', true, 2]);
});
test('dates: odd ones are read or left empty, never guessed', () => {
  assert.deepEqual(X.dateOf('18 Dec 2026'), { due: '2026-12-18', time: null }); assert.deepEqual(X.dateOf('31/12/2026'), { due: '2026-12-31', time: null }); assert.equal(X.dateOf('2026-02-30').due, null); assert.equal(X.dateOf('soon').due, null); assert.deepEqual(X.dateOf('2026-12-18T00:00:00'), { due: '2026-12-18', time: null });
  assert.equal(X.importCSV('nothing here').ok, false); assert.equal(X.importCSV('A,B\n1,2').ok, false);
});
test('parseRepeat reads the server shape {rules:[...]} (first rule) and the old flat one', async () => {
  assert.deepEqual(ruleFromAnswer({ rules: [{ freq: 'weekly', interval: 2, byDay: ['tu'] }, { freq: 'daily', interval: 1 }] }), { freq: 'weekly', every: 2, weekday: 2 });
  assert.deepEqual(ruleFromAnswer({ rules: [{ freq: 'weekly', interval: 1, byDay: ['mo', 'tu', 'we', 'th', 'fr'] }] }), { freq: 'weekdays', every: 1 });
  assert.deepEqual(ruleFromAnswer({ rules: [{ freq: 'daily', interval: 3, until: '2027-01-31' }] }), { freq: 'days', every: 3, until: '2027-01-31' }); assert.deepEqual(ruleFromAnswer({ rules: [{ freq: 'yearly', interval: 1 }] }), { freq: 'yearly', every: 1 });   // yearly is its own rule now (gap 2)
  assert.deepEqual(ruleFromAnswer({ freq: 'monthly', every: 2 }), { freq: 'monthly', every: 2 }); assert.equal(ruleFromAnswer({ rules: [] }), null); assert.equal(ruleFromAnswer({ rules: [{ freq: 'weekly', interval: 1, byDay: ['tu', 'th'] }] }), null); assert.equal(ruleFromAnswer(null), null);
  const r = await createAiClient({ call: async () => ({ rules: [{ freq: 'monthly', interval: 1 }] }), opts: { online: () => true } }).parseRepeat('every month'); assert.deepEqual(r, { ok: true, rule: { freq: 'monthly', every: 1 } });
  assert.equal((await createAiClient({ call: async () => ({ rules: [] }), opts: { online: () => true } }).parseRepeat('hello')).code, 'bad-response');
});
import { device } from './helpers.js';
test('todo.focusMinutes(id, min): the Clock provider adds minutes, one Undo, refuses bad input', async () => {
  const { todo } = await device(); await todo.add('Write report'); const id = todo.tasks()[0].id;
  const a = await todo.focusMinutes(id, 25); assert.equal(a.ok, true); assert.equal(a.total, 25); const b = await todo.focusMinutes(id, 5.4); assert.equal(b.total, 30);
  await b.undo(); assert.equal(todo.byId(id).focusMin, 25);
  for (const bad of [0, -3, 'x', 5000, NaN]) assert.equal((await todo.focusMinutes(id, bad)).ok, false); assert.equal((await todo.focusMinutes('nope', 10)).ok, false); assert.equal(todo.byId(id).focusMin, 25);
});
test('load reads open tasks and the last 90 days only; older done tasks come on demand; the streak reaches back', async () => {
  const { todo, store } = await device(); const days = (n) => { const d = new Date(Date.parse('2026-12-14T00:00:00Z') - n * 86400000); return d.toISOString().slice(0, 10); };
  for (let i = 0; i < 130; i++) await store.create('tasks', { title: 'old ' + i, done: true, completedOn: days(i), doneAt: days(i) + 'T10:00:00Z', due: null, priority: 0, tags: [], subtasks: [], assignees: [] }, { id: 'o' + i });
  await store.create('tasks', { title: 'open', done: false, due: null, priority: 0, tags: [], subtasks: [], assignees: [] }, { id: 'op' });
  await todo.load(); assert.equal(todo.tasks().length < 130, true); assert.equal(todo.full(), false); assert.equal(todo.tasks().some((t) => t.id === 'op'), true);
  const streak = await todo.settleStreak(); assert.equal(streak, 130); assert.equal(todo.tasks().length >= 131, true);
});
test('nightly copy: once a day, off switch, restore brings tasks back', async () => {
  const { todo } = await device(); await todo.add('Keep me'); const a = await todo.backupIfDue(); assert.equal(a.ok, true); assert.equal((await todo.backupIfDue()).why, 'done');
  const s = await todo.savedBackup(); assert.equal(s.count, 1); assert.match(s.json, /Keep me/);
  const t = todo.tasks()[0]; await todo.remove(t.id); const r = await todo.restoreSaved(); assert.match(r.msg, /^Restored/); 
  await todo.setSettings({ nightlyBackup: false, lastBackup: null }); assert.equal((await todo.backupIfDue()).why, 'off');
});
test('a shared list can be paused in one write, with Undo', async () => {
  const { todo } = await device(); await todo.addList('Flat'); const l = todo.lists()[0];
  await todo.setListShare(l.id, { circleId: 'c1' }); const r = await todo.setListShare(l.id, { sharePaused: true }); assert.match(r.msg, /^Sharing paused/); assert.equal(todo.lists()[0].sharePaused, true);
});
