// Gap 2 (rating 2026-12-23): full repeat rules. nth weekday, last weekday, yearly, and repeat counted from the day it was done.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextDue, nextAfterDone, nthOf, firstOn, describe, repeatOf, ruleFromDraft, draftFromRule, onChoices, choiceOf } from '../repeat.js';
import { fromText, completion } from '../model.js';
import { repeatFrom, repeatCell, repeatFromCell } from '../exchange.js';
import { weekday, addDays } from '../dates.js';
import { device } from './helpers.js';

test('nthOf: nth weekday, last weekday and working days, every month of 4 years', () => {
  for (let y = 2026; y <= 2029; y++) for (let m = 1; m <= 12; m++) for (let wd = 0; wd < 7; wd++) {
    const first = nthOf(y, m, 1, wd), last = nthOf(y, m, -1, wd);
    assert.equal(weekday(first), wd); assert.ok(+first.slice(8) <= 7); assert.equal(weekday(last), wd); assert.ok(addDays(last, 7).slice(5, 7) !== last.slice(5, 7));
    for (let n = 2; n <= 4; n++) assert.equal(nthOf(y, m, n, wd), addDays(first, 7 * (n - 1)));
  }
  assert.equal(nthOf(2026, 12, -1, null, true), '2026-12-31'); assert.equal(nthOf(2027, 1, -1, null, true), '2027-01-29'); assert.equal(nthOf(2027, 5, 1, null, true), '2027-05-03');
});
test('nextDue: monthly nth rules step whole months and skip a month when the date is already past', () => {
  const r = { freq: 'monthly', every: 1, nth: 2, weekday: 3 };
  assert.equal(nextDue('2026-12-09', r), '2027-01-13'); assert.equal(nextDue('2026-12-01', r), '2026-12-09');
  assert.equal(nextDue('2026-12-09', { ...r, every: 3 }), '2027-03-10');
  assert.equal(nextDue('2026-12-25', { freq: 'monthly', every: 1, nth: -1, weekday: 5 }), '2027-01-29');
  assert.equal(nextDue('2027-01-29', { freq: 'monthly', every: 1, nth: -1, workday: true }), '2027-02-26');
  assert.equal(nextDue('2026-12-09', { ...r, until: '2027-01-01' }), null);
});
test('nextDue: yearly keeps the date; a leap day lands on Feb 28', () => {
  assert.equal(nextDue('2026-03-15', { freq: 'yearly', every: 1 }), '2027-03-15'); assert.equal(nextDue('2028-02-29', { freq: 'yearly', every: 1 }), '2029-02-28');
  assert.equal(nextDue('2026-03-15', { freq: 'yearly', every: 10 }), '2036-03-15');
});
test('repeat from completion: the next date counts from the day it was ticked, not the due date', () => {
  const r = { freq: 'days', every: 10, fromDone: true };
  assert.equal(nextAfterDone('2026-12-01', r, '2026-12-20'), '2026-12-30'); assert.equal(nextAfterDone('2026-12-01', { freq: 'days', every: 10 }, '2026-12-20'), '2026-12-11');
  assert.equal(nextAfterDone(null, r, '2026-12-20'), '2026-12-30');
  const c = completion({ id: 'a', title: 'Haircut', due: '2026-11-01', repeat: { freq: 'weekly', every: 6, fromDone: true } }, { who: 'alex', today: '2026-12-23', nowIso: 'x', newId: () => 'b' });
  assert.equal(c.spawn.due, addDays('2026-12-23', 42)); assert.equal(c.spawn.repeat.fromDone, true);
});
test('repeatOf keeps the new fields only when they make sense', () => {
  assert.deepEqual(repeatOf({ repeat: { freq: 'monthly', every: 1, nth: 9, weekday: 3 } }), { freq: 'monthly', every: 1, weekday: 3 });
  assert.deepEqual(repeatOf({ repeat: { freq: 'weekly', every: 1, nth: 2, weekday: 3 } }), { freq: 'weekly', every: 1, weekday: 3 });
  assert.deepEqual(repeatOf({ repeat: { freq: 'monthly', every: 1, nth: -1, workday: true, weekday: 2 } }), { freq: 'monthly', every: 1, nth: -1, workday: true });
  assert.equal(repeatOf({ repeat: { freq: 'hourly', every: 1 } }), null);
});
test('describe: plain words for every new rule', () => {
  assert.equal(describe({ freq: 'monthly', every: 1, nth: 2, weekday: 3 }), 'Every second Wednesday of the month');
  assert.equal(describe({ freq: 'monthly', every: 1, nth: -1, workday: true }), 'Every last weekday of the month');
  assert.equal(describe({ freq: 'monthly', every: 2, nth: 1, weekday: 1 }), 'Every first Monday every 2 months');
  assert.equal(describe({ freq: 'yearly', every: 1 }), 'Every year'); assert.equal(describe({ freq: 'yearly', every: 5 }), 'Every 5 years');
  assert.equal(describe({ freq: 'days', every: 3, fromDone: true }), 'Every 3 days after done');
  assert.equal(choiceOf({ repeat: { freq: 'weekly', every: 1, fromDone: true } }), 'other'); assert.equal(choiceOf({ repeat: { freq: 'weekly', every: 1 } }), 'weekly');
});
test('the "More" sheet draft turns into a rule and back', () => {
  const cases = [{ unit: 'month', every: 1, on: 'nth:2:3', fromDone: false, until: '' }, { unit: 'month', every: 2, on: 'nth:-1:w', fromDone: false, until: '' }, { unit: 'year', every: 1, on: '', fromDone: false, until: '' },
    { unit: 'day', every: 3, on: '', fromDone: true, until: '' }, { unit: 'week', every: 2, on: '', fromDone: false, until: '2027-06-30' }, { unit: 'weekdays', every: 1, on: '', fromDone: false, until: '' }];
  for (const d of cases) assert.deepEqual(draftFromRule(ruleFromDraft(d)), d);
  assert.equal(ruleFromDraft({ unit: '' }), null); assert.equal(ruleFromDraft({ unit: 'day', every: 500 }).every, 99);
  assert.deepEqual(onChoices('2026-12-25').map((x) => x[1]), ['Same date', 'Fourth Friday', 'Last Friday', 'First weekday', 'Last weekday']);
  assert.deepEqual(onChoices('2026-12-09').map((x) => x[1]), ['Same date', 'Second Wednesday', 'First weekday', 'Last weekday']);
});
test('quick add reads the new repeat words; the due date is the first day on the rule', () => {
  const ctx = { today: '2026-12-23', nowMin: 600, people: [] }, f = (t) => fromText(t, ctx);
  let t = f('Pay card every last weekday of the month'); assert.equal(t.title, 'Pay card'); assert.deepEqual(t.repeat, { freq: 'monthly', every: 1, nth: -1, workday: true }); assert.equal(t.due, '2026-12-31');
  t = f('Book club every 2nd Wednesday of the month'); assert.equal(t.title, 'Book club'); assert.equal(t.due, '2027-01-13');
  t = f('Bins every last friday'); assert.equal(t.due, '2026-12-25'); assert.equal(t.repeat.nth, -1);
  t = f('Passport every 10 years'); assert.deepEqual(t.repeat, { freq: 'yearly', every: 10 });
  t = f('Renew insurance yearly'); assert.deepEqual(t.repeat, { freq: 'yearly', every: 1 }); assert.equal(t.title, 'Renew insurance');
  t = f('Water plants every 3 days after done'); assert.equal(t.title, 'Water plants'); assert.deepEqual(t.repeat, { freq: 'days', every: 3, fromDone: true });
  t = f('Haircut every 6 weeks from when it is done'); assert.equal(t.title, 'Haircut'); assert.equal(t.repeat.fromDone, true);
  t = f('Pack bags after done thing'); assert.equal(t.repeat, null); assert.match(t.title, /after done/);   // no repeat: "after done" stays words
  t = f('Call mum every second friday'); assert.deepEqual(t.repeat, { freq: 'days', every: 14 });           // the live meaning (every other) is kept
});
test('import and export: RRULE, Todoist words (every! = from completion) and our own CSV cell', () => {
  assert.deepEqual(repeatFrom('FREQ=MONTHLY;BYDAY=2WE'), { freq: 'monthly', every: 1, nth: 2, weekday: 3 });
  assert.deepEqual(repeatFrom('FREQ=MONTHLY;BYDAY=-1FR;INTERVAL=2'), { freq: 'monthly', every: 2, nth: -1, weekday: 5 });
  assert.deepEqual(repeatFrom('FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1'), { freq: 'monthly', every: 1, nth: -1, workday: true });
  assert.deepEqual(repeatFrom('FREQ=YEARLY'), { freq: 'yearly', every: 1 }); assert.deepEqual(repeatFrom('every year'), { freq: 'yearly', every: 1 });
  assert.deepEqual(repeatFrom('every! 3 days'), { freq: 'days', every: 3, fromDone: true }); assert.deepEqual(repeatFrom('every 3rd friday'), { freq: 'monthly', every: 1, nth: 3, weekday: 5 });
  for (const r of [{ freq: 'monthly', every: 1, nth: -1, workday: true, fromDone: true }, { freq: 'monthly', every: 3, nth: 2, weekday: 0 }, { freq: 'yearly', every: 2, until: '2030-01-01' }, { freq: 'weekly', every: 1 }])
    assert.deepEqual(repeatFromCell(repeatCell(r)), r);
  assert.deepEqual(repeatFromCell('weekly:2'), { freq: 'weekly', every: 2 });
});
test('engine: ticking a "last Friday" task makes the next one on the last Friday; Undo takes it back', async () => {
  const { todo } = await device({ today: '2026-12-23' });
  await todo.addFull({ title: 'Bins', due: '2026-12-25', repeat: { freq: 'monthly', every: 1, nth: -1, weekday: 5 } });
  const id = todo.tasks().find((t) => t.title === 'Bins').id, r = await todo.tick(id);
  const next = todo.tasks().find((t) => t.title === 'Bins' && !t.done); assert.equal(next.due, '2027-01-29');
  await r.undo(); assert.equal(todo.tasks().filter((t) => t.title === 'Bins').length, 1); assert.equal(todo.byId(id).done, false);
});
test('engine: a "from done" task ticked late counts from the day it was ticked', async () => {
  const { todo } = await device({ today: '2026-12-23' });
  await todo.addFull({ title: 'Filter', due: '2026-12-01', repeat: { freq: 'days', every: 30, fromDone: true } });
  await todo.tick(todo.tasks()[0].id); assert.equal(todo.tasks().find((t) => !t.done).due, '2027-01-22');
});
test('firstOn: today counts when it is on the rule', () => {
  assert.equal(firstOn('2026-12-25', { freq: 'monthly', every: 1, nth: -1, weekday: 5 }), '2026-12-25'); assert.equal(firstOn('2026-12-26', { freq: 'weekdays', every: 1 }), '2026-12-28');
});

