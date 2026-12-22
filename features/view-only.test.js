import test from 'node:test';
import assert from 'node:assert/strict';
import { allowed, editable, notice } from './view-only.js';
import { PARTNER_APPS } from '../data/sharing-levels.js';
import { destsFor } from './today/quick-add.js';

const APPS = ['todo', 'notes', 'calendar', 'diet', 'training', 'water', 'skin', 'pledge', 'chores', 'schedule', 'budget', 'grocery', 'clock'];
test('looking is allowed, every change is not (a new control is off until listed)', () => {
  for (const [app, a] of [['todo', 'td.view|due'], ['calendar', 'cal.item|1'], ['diet', 'd.day|x'], ['training', 'tp.back'], ['skin', 'k.tab|x'], ['schedule', 's.day.open|x'], ['grocery', 'g.tick|1'], ['notes', 'sheet.close']]) assert.ok(allowed(app, a), `${app} ${a}`);
  for (const [app, a] of [['todo', 'td.tick|1'], ['calendar', 'cal.del|1'], ['diet', 'd.l.log'], ['training', 't.addset'], ['water', 'wt.set|1'], ['skin', 'k.tick|1'], ['pledge', 'p.check|1'], ['chores', 'c.done|1'], ['chores', 'c.back|c8'], ['schedule', 's.am.ok'], ['budget', 'b.del|1'], ['grocery', 'g.complete'], ['cook', 'c.tick'], ['clock', 'ck.del|1']]) assert.ok(!allowed(app, a), `${app} ${a}`);
  for (const app of APPS) assert.ok(!allowed(app, app + '.something.new'), app);
});
test('which app may be changed follows what the partner gave; household apps need some edit at all', () => {
  const tasks = (k) => k === 'tasks' || k === 'taskLists', none = () => false;
  assert.equal(editable('todo', tasks), true); assert.equal(editable('notes', tasks), false); assert.equal(editable('cook', tasks), false);
  for (const app of [...APPS, 'today', 'upnext', 'cook']) assert.equal(editable(app, none), false, app);
  for (const app of Object.keys(PARTNER_APPS)) assert.equal(editable(app, () => true), true, app);
  assert.equal(notice('Sam', 'notes'), 'You can only view Sam’s Notes.');
});
test('quick add: a view-only partner leaves only the household shopping list', () => {
  assert.deepEqual(destsFor(), ['To-Do', 'Grocery', 'Schedule', 'Notes']);
  assert.deepEqual(destsFor({ may: () => false }), ['Grocery']);
  assert.deepEqual(destsFor({ may: () => false, owned: (a) => a !== 'grocery' }), []);
  assert.deepEqual(destsFor({ may: (k) => k === 'routines' }), ['Grocery', 'Schedule']);
});
