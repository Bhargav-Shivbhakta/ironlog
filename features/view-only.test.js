import test from 'node:test';
import assert from 'node:assert/strict';
import { allowed, editable, notice } from './view-only.js';
import { PARTNER_APPS } from '../data/sharing-choice.js';
import { destsFor } from './today/quick-add.js';

const APPS = ['todo', 'notes', 'calendar', 'diet', 'training', 'water', 'skin', 'pledge', 'chores', 'schedule', 'budget', 'grocery', 'clock'];
test('looking is allowed, every change is not (a new control is off until listed)', () => {
  for (const [app, a] of [['todo', 'td.view|due'], ['calendar', 'cal.item|1'], ['diet', 'd.day|x'], ['training', 'tp.back'], ['skin', 'k.tab|x'], ['schedule', 's.day.open|x'], ['grocery', 'g.why|1'], ['notes', 'sheet.close']]) assert.ok(allowed(app, a), `${app} ${a}`);
  for (const [app, a] of [['todo', 'td.tick|1'], ['calendar', 'cal.del|1'], ['diet', 'd.l.log'], ['training', 't.addset'], ['water', 'wt.set|1'], ['skin', 'k.tick|1'], ['pledge', 'p.check|1'], ['chores', 'c.done|1'], ['chores', 'c.back|c8'], ['schedule', 's.am.ok'], ['budget', 'b.del|1'], ['grocery', 'g.complete'], ['cook', 'c.tick'], ['clock', 'ck.del|1']]) assert.ok(!allowed(app, a), `${app} ${a}`);
  for (const app of APPS) assert.ok(!allowed(app, app + '.something.new'), app);
});
test('Diet: Log food, the weekly check, settings and the owner-only tools are not offered to a view-only partner; looking still works', () => {
  for (const a of ['d.sheet|log', 'd.sheet|weekly', 'd.sheet|allergies', 'd.sheet|settings', 'd.sheet|plan', 'd.sheet|importer', 'd.sheet|meds', 'd.sheet|fasting', 'd.sheet|slots', 'd.sheet|goals', 'd.sheet|backup', 'd.sheet|report', 'd.setup', 'd.x.poke', 'd.x.madd']) assert.ok(!allowed('diet', a), a);
  for (const a of ['d.sheet|day', 'd.sheet|progress', 'd.sheet|recipes', 'd.sheet|nutrients', 'd.x.nr|7', 'd.close', 'd.menu']) assert.ok(allowed('diet', a), a);
});
test('which app may be changed follows what the partner gave; household apps need some edit at all', () => {
  const tasks = (k) => k === 'tasks' || k === 'taskLists', none = () => false;
  assert.equal(editable('todo', tasks), true); assert.equal(editable('notes', tasks), false); assert.equal(editable('cook', tasks), false);
  for (const app of [...APPS, 'today', 'upnext', 'cook']) assert.equal(editable(app, none), false, app);
  for (const app of Object.keys(PARTNER_APPS)) assert.equal(editable(app, () => true), true, app);
  assert.equal(notice('Sam', 'notes'), 'You can only view Sam’s Notes.');
});
test('quick add: nothing I may not change is offered, the household Grocery list included', () => {
  assert.deepEqual(destsFor(), ['To-Do', 'Grocery', 'Schedule', 'Notes']);
  assert.deepEqual(destsFor({ may: () => false }), []);
  assert.deepEqual(destsFor({ may: (k) => k === 'grocery' }), ['Grocery']);
  assert.deepEqual(destsFor({ may: (k) => k === 'routines' }), ['Schedule']);
});

test('Clock and Pledge on someone else\u2019s day: looking works, their own-only records are never offered', () => {
  const all = () => true, none = () => false;
  for (const a of ['ck.tab|clock:sw', 'ck.sheet|world', 'ck.sheet.close']) assert.ok(allowed('clock', a, none), a);
  for (const a of ['ck.al.new', 'ck.city.del|x', 'ck.map.tap', 'ck.sw.start', 'ck.tm.quick|5']) assert.ok(!allowed('clock', a, none), a);
  assert.ok(allowed('clock', 'ck.al.new', all)); assert.ok(!allowed('clock', 'ck.sw.start', all)); assert.ok(!allowed('clock', 'ck.map.tap', all));
  for (const a of ['p.new', 'p.check|1', 'p.day|1~2026-01-01']) assert.ok(!allowed('pledge', a, all), a);
});

test('Grocery and Chores follow their own level, not "any edit"', () => {
  assert.equal(editable('grocery', (k) => k !== 'grocery'), false); assert.equal(editable('chores', (k) => k === 'chores'), true);
  for (const a of ['g.tick|1', 'g.add', 'g.rm|1', 'g.addnew']) assert.ok(!allowed('grocery', a, () => false), a);
  for (const a of ['g.tile|x', 'g.capadd', 'g.approve|1', 'g.claim|1', 'g.split|1', 'g.fameven', 'g.tripstart', 'g.kradd', 'g.kraddyes', 'g.smadd', 'g.addp|1', 'g.have|1', 'g.automode|a|do', 'g.finish']) assert.ok(!allowed('grocery', a, () => false), a);
  for (const a of ['g.list', 'g.prod|1', 'g.lapgo|pantry', 'g.lapplace|All', 'g.wk|2']) assert.ok(allowed('grocery', a, () => false), a);
});
