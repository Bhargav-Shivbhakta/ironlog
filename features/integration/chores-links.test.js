// Chores in the other apps (features/chores/README.md CHR-131 and CHR-133; rating 2026-12-23, Chores gap 5): Calendar shows each chore on its due day, Schedule
// draws the chores of the day and its blocks tick them, both ways. On the real household (harness.js: every engine, the automations, made-up Alex and Sam).
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHousehold } from './harness.js';
import { addDays } from '../../engines/time/civil.js';

const T = '2026-12-17';
const blockNamed = async (h, name) => ((await (await h.engine('schedule')).day(T)).items || []).find((i) => i.type !== 'source' && new RegExp(name, 'i').test(i.title || i.label || ''));

test('CHR-131: Calendar shows each chore on the day it is due; a late one shows on today, with how late (CEO 2026-12-24: Calendar follows Chores)', async () => {
  const h = await makeHousehold(), ch = await h.adapter('chores'), cal = await h.engine('calendar');
  const due = await ch.due(T), week = (await cal.range(addDays(T, -7), addDays(T, 6))).filter((i) => i.src === 'chore'), at = (id) => week.filter((i) => i.ref === id).map((i) => i.date);
  assert.ok(due.length >= 3, 'the sample has chores due today');
  for (const c of due) { const d = at(c.id); assert.equal(d.length, 1, c.title + ' once in Calendar'); assert.equal(d[0], T, c.title + ' on today'); if (c.late) assert.equal(week.find((i) => i.ref === c.id).late, c.late, c.title + ' says how late'); }
  assert.ok(due.some((c) => c.late), 'the sample has a late chore');
  assert.ok(week.every((i) => i.title && i.sub === 'Chores'), 'with its name, marked as a chore');
  assert.ok(week.some((i) => i.date > T), 'chores coming later this week show on their day too');
  h.stop();
});
test('CHR-131: a chore moved to later shows on its new day in Calendar, not on today; Undo brings it back (CEO 2026-12-24)', async () => {
  const h = await makeHousehold(), ch = await h.adapter('chores'), cal = await h.engine('calendar'), eng = await h.engine('chores'), c = (await ch.due(T)).find((x) => !x.late);
  const days = async () => (await cal.range(addDays(T, -7), addDays(T, 6))).filter((i) => i.src === 'chore' && i.ref === c.id).map((i) => i.date);
  const wait = async (want) => { for (let k = 0; k < 20; k++) { const d = await days(); if (JSON.stringify(d) === JSON.stringify(want)) return d; await new Promise((x) => setTimeout(x, 50)); } return days(); };
  assert.deepEqual(await days(), [T], c.title + ' is on today first');
  const r = await eng.later(c.id, { days: 2 }); await h.settle(); assert.ok(r && !r.error, 'moved to later');
  assert.deepEqual(await wait([addDays(T, 2)]), [addDays(T, 2)], c.title + ' shows on its new day, once');
  const dueIds = new Set((await ch.due(T)).map((x) => x.id)), today = (await cal.range(T, T)).filter((i) => i.src === 'chore' && i.date === T).map((i) => i.ref);
  assert.deepEqual(today.filter((id) => !dueIds.has(id)), [], 'today in Calendar holds only what Chores says is due today');
  if (r.undo) { await r.undo(); await h.settle(); assert.deepEqual(await wait([T]), [T], 'Undo puts it back on today'); }
  h.stop();
});
test('CHR-131: a chore marked done today leaves today in Calendar; Undo puts it back', async () => {
  const h = await makeHousehold(), ch = await h.adapter('chores'), cal = await h.engine('calendar'), c = (await ch.due(T)).find((x) => !x.late), onToday = async () => (await cal.range(T, T)).some((i) => i.src === 'chore' && i.ref === c.id && i.date === T);
  const before = await onToday(); assert.equal(before, true, c.title + ' is on today first'); const r = await ch.tick(c.id, true); await h.settle(); assert.equal(r.ok, true);
  const after = await (async () => { for (let k = 0; k < 20; k++) { if (!(await onToday())) return false; await new Promise((x) => setTimeout(x, 50)); } return true; })();
  assert.equal(after, false, c.name + ' is not on today once done'); await r.undo(); await h.settle(); if (before) { let back = false; for (let k = 0; k < 20 && !back; k++) { back = await onToday(); if (!back) await new Promise((x) => setTimeout(x, 50)); } assert.equal(back, true, 'back after Undo'); }
  h.stop();
});
test('CHR-133: Schedule draws the chores of the day that have a time, at their time', async () => {
  const h = await makeHousehold(), ch = await h.adapter('chores'), day = await (await h.engine('schedule')).day(T), src = day.items.filter((i) => i.type === 'source');
  const timed = (await ch.due(T)).filter((c) => c.time); assert.ok(timed.length >= 2);
  for (const c of timed) assert.ok(src.some((i) => i.id === 'chores:' + c.id && i.title === c.title), c.title + ' in Schedule');
  assert.ok(!src.some((i) => /^chores:/.test(i.id) && !timed.some((c) => 'chores:' + c.id === i.id)), 'no chore without a time');
  h.stop();
});
test('CHR-133: ticking its Schedule block ticks the chore (AUT-007); done in Chores ticks the block (AUT-004); Undo takes both back', async () => {
  const h = await makeHousehold(), ch = await h.adapter('chores'), eng = await h.engine('schedule'), blk = await blockNamed(h, 'Tidy up'); assert.ok(blk, 'a tidy-up block');
  await ch.linkToBlock('c3', blk.id); await eng.tick(T, blk.id, true, { source: 'manual' }); await h.settle(); assert.equal(await ch.isDone('c3', T), true, 'the block ticked the chore');
  const run = (await h.automations.recent()).find((x) => x.ruleId === 'AUT-007'); assert.ok(run); await h.automations.undo(run.chainId); assert.equal(await ch.isDone('c3', T), false, 'Undo');
  h.stop();
  const g = await makeHousehold(), ch2 = await g.adapter('chores'), b2 = await (async () => ((await (await g.engine('schedule')).day(T)).items || []).find((i) => i.type !== 'source' && /Tidy up/.test(i.title)))(); await ch2.linkToBlock('c3', b2.id);
  const c = await g.engine('chores'); await c.done('c3', { who: 'alex' }); await g.settle();
  const tidy = async () => ((await (await g.engine('schedule')).day(T)).items || []).find((i) => i.id === b2.id);
  assert.equal((await tidy()).done, true, 'the chore ticked the block'); const log = (await c.load()).history.find((x) => x.choreId === 'c3' && x.date === T); await c.undo(log.id); await g.settle(); assert.equal((await tidy()).done, false, 'Undo unticks it');
  g.stop();
});

test('CHR-132: a pledge linked to a chore ticks the day the chore is done, and unticks when Chores takes it back', async () => {
  const h = await makeHousehold(), c = await h.engine('chores'), e = await h.engine('pledge'); await e.load();
  const made = await e.add({ title: 'Vacuum every week', kind: 'linked', src: { type: 'chore', id: 'c3', name: 'Vacuum the living room' }, freq: 'daily', length: 21 });
  assert.ok(made && made.id, JSON.stringify(made && made.message)); const id = made.id, ticked = () => !!(e.get(id).log || {})[T];
  assert.equal(ticked(), false, 'not done yet');
  await c.done('c3', { who: 'alex' }); await h.settle(); await (e.syncLinked ? e.syncLinked() : e.load()); await h.settle();
  assert.equal(ticked(), true, 'the chore done today ticks the pledge');
  const log = (await c.load()).history.find((x) => x.choreId === 'c3' && x.date === T); await c.undo(log.id); await h.settle(); await (e.syncLinked ? e.syncLinked() : e.load()); await h.settle();
  assert.equal(ticked(), false, 'taken back in Chores: unticked');
  h.stop();
});
