'use strict';
// Launch line A13 for Calendar: the old Calendar's yearly days and their kinds are copied (never moved) into the household's occasions, with every
// field the old app stored. Made-up data only (no real names or dates of real people).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { loadCalendar, convertCalendar, CAL } = require('./convert-clock');
const { sink } = require('./util');
const APPS = require('../../tools/release/apps.js');

const ctx = { hid: 'hh-test', pivot: 'uid-a' };
const doc = (v) => ({ json: JSON.stringify(v) });
// the shapes apps/calendar.html writes: reminders {id, name, month, day (both zero-padded strings), categoryId, circle 'C'|'O'}, kinds {id, name}
const REM = [
  { id: 'rem-1', name: 'Test Person One', month: '03', day: '07', categoryId: 'cat-birthday', circle: 'C' },
  { id: 'rem-2', name: 'Test Couple', month: '11', day: '30', categoryId: 'cat-anniversary', circle: 'O' },
  { id: 'rem-3', name: 'Leap Day Friend', month: '02', day: '29', categoryId: 'cat-custom-1' },
  { id: 'rem-4', name: '  Spaces Around  ', month: 12, day: 1, categoryId: 'cat-custom-1', circle: 'C' },
];
const CATS = [{ id: 'cat-birthday', name: 'Birthday' }, { id: 'cat-anniversary', name: 'Anniversary' }, { id: 'cat-custom-1', name: 'Name day' }];
const writesOf = () => APPS.APPS.calendar.writes;

test('every reminder and kind is copied with every field; the old data is not changed', async () => {
  const M = await loadCalendar(), docs = { [CAL + 'reminders']: doc(REM), [CAL + 'reminderCategories']: doc(CATS) }, before = JSON.stringify(docs), s = sink(0);
  convertCalendar(docs, ctx, s, M);
  assert.equal(JSON.stringify(docs), before, 'copy only: the old documents are left as they were');
  const occ = (id) => s.out['households/hh-test/occasions/' + id];
  assert.deepEqual(Object.keys(s.out).filter((p) => /\/occasions\//.test(p)).sort(), REM.map((r) => 'households/hh-test/occasions/' + r.id).sort(), 'one occasion per reminder, same id');
  for (const r of REM) {
    const o = occ(r.id);
    assert.equal(o.name, r.name.trim(), r.id + ' name'); assert.equal(o.month, +r.month, r.id + ' month'); assert.equal(o.day, +r.day, r.id + ' day');
    assert.equal(o.categoryId, r.categoryId, r.id + ' kind'); assert.equal(o.circle, r.circle === 'C' ? 'close' : 'other', r.id + ' circle');
    assert.equal(o.owner, null, 'household record'); assert.equal(o.createdBy, 'uid-a'); assert.equal(o.migratedFrom, CAL + 'reminders#' + r.id);
  }
  const cat = (id) => s.out['households/hh-test/occasionCategories/' + id];
  assert.deepEqual(CATS.map((c) => [cat(c.id).name, cat(c.id).icon]), [['Birthday', 'cake'], ['Anniversary', 'heart'], ['Name day', 'bell']]);
  assert.deepEqual(s.reported, {}, 'nothing left out');
  const re = writesOf(); assert.ok(re instanceof RegExp); for (const p of Object.keys(s.out)) assert.match(p, re, 'the release only lets Calendar write ' + re + ', not ' + p);
});

test('running it twice gives the same records (safe to run again)', async () => {
  const M = await loadCalendar(), docs = { [CAL + 'reminders']: doc(REM), [CAL + 'reminderCategories']: doc(CATS) }, a = sink(0), b = sink(0);
  convertCalendar(docs, ctx, a, M); convertCalendar(docs, ctx, b, M);
  assert.deepEqual(b.out, a.out);
});

test('the old first-run shape (birthdays only) becomes Birthday days with the two built-in kinds', async () => {
  const M = await loadCalendar(), s = sink(0);
  convertCalendar({ [CAL + 'birthdays']: doc([{ id: 'b1', name: 'Test Child', month: 6, day: 15 }]) }, ctx, s, M);
  assert.equal(s.out['households/hh-test/occasions/b1'].categoryId, 'cat-birthday');
  assert.equal(s.out['households/hh-test/occasions/b1'].migratedFrom, CAL + 'birthdays#b1');
  assert.ok(s.out['households/hh-test/occasionCategories/cat-birthday'] && s.out['households/hh-test/occasionCategories/cat-anniversary']);
});

test('reminders the new app cannot read are reported, never half-copied; reminders with no kinds get the built-in ones', async () => {
  const M = await loadCalendar(), s = sink(0);
  const bad = [{ id: 'x1', name: '', month: '01', day: '01' }, { id: 'x2', name: 'No Such Day', month: '02', day: '31' }, { id: 'x3', name: 'Bad Month', month: '13', day: '01' }, { id: 'a/b', name: 'Slash Id', month: '01', day: '02' }, null];
  convertCalendar({ [CAL + 'reminders']: doc([...bad, REM[0]]), [CAL + 'reminderCategories']: doc([]) }, ctx, s, M);
  assert.equal(s.reported.occasionUnusable, 5);
  assert.deepEqual(Object.keys(s.out).filter((p) => /\/occasions\//.test(p)), ['households/hh-test/occasions/rem-1']);
  assert.ok(s.out['households/hh-test/occasionCategories/cat-birthday'], 'built-in kinds when the old list of kinds is empty');
});

test('nothing at all: nothing is written', async () => {
  const M = await loadCalendar(), s = sink(0); convertCalendar({}, ctx, s, M); assert.deepEqual(s.out, {});
});
