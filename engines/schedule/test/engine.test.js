import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, settle } from './wiring.js';

test('routine, day view and the block you are in', async () => {
  const S = setup(); await S.useRoutine();
  const d = await S.day('2026-12-14');                          // a Monday
  assert.equal(d.blocks.length, 8); assert.equal(d.progress.total, 8);
  const now = d.blocks.find((b) => b.state === 'now');           // 09:40: Work 09:00-12:30
  assert.equal(now.title, 'Work'); assert.equal(d.blocks[0].state, 'missed');
  assert.ok(d.blocks.every((b) => /^b-/.test(b.id)));
  assert.equal((await S.day('2026-12-20')).blocks.length, 5);   // Sunday
});
test('tick and untick one record per block and date, with Undo and a bus event', async () => {
  const S = setup(); await S.useRoutine(); const id = (await S.day('2026-12-14')).blocks[0].id;
  const r = await S.tick('2026-12-14', id, true); assert.equal(r.was, false);
  assert.equal((await S.day('2026-12-14')).blocks[0].done, true);
  assert.deepEqual(S.log.filter((x) => x[0] === 'block.ticked').pop()[1], { date: '2026-12-14', blockId: id, done: true, source: 'manual' });
  await r.undo(); assert.equal((await S.day('2026-12-14')).blocks[0].done, false);
  assert.equal((await S.tick('2026-12-14', id, false)).same, true);
});
test('drag: move one block on that day only, snap to 5, overlap warning, Undo', async () => {
  const S = setup(); await S.useRoutine(); const day = await S.day('2026-12-14'), b = day.blocks.find((x) => x.title === 'Tidy up');
  const r = await S.moveBlock('2026-12-14', b.id, { start: 18 * 60 + 40 }); assert.equal(r.error, undefined);
  const after = (await S.day('2026-12-14')).blocks.find((x) => x.id === b.id); assert.equal(after.startHM, '18:40'); assert.equal(after.moves, 1);
  assert.equal((await S.day('2026-12-21')).blocks.find((x) => x.id === b.id).startHM, '18:45');          // the routine itself is untouched
  const clash = await S.moveBlock('2026-12-14', b.id, { start: 19 * 60 + 30 }); assert.match(clash.warning, /overlaps with Dinner/);
  await clash.undo(); await r.undo(); assert.equal((await S.day('2026-12-14')).blocks.find((x) => x.id === b.id).startHM, '18:45');
});
test('events: add, repeat, edit, delete and restore; bad input is refused with a plain message', async () => {
  const S = setup(); await S.useRoutine();
  assert.equal((await S.addEvent({ title: ' ', date: '2026-12-15' })).error, 'title');
  assert.equal((await S.addEvent({ title: 'X', date: '2026-12-15', start: '25:00' })).error, 'time');
  assert.equal((await S.addEvent({ title: 'X', date: '2026-12-15', start: '10:00', end: '09:00' })).error, 'order');
  const a = await S.addEvent({ title: 'Dentist', date: '2026-12-15', start: '15:00', end: '15:45', repeat: 'weekly' });
  assert.ok(a.id); assert.equal((await S.day('2026-12-22')).items.filter((i) => i.title === 'Dentist').length, 1);
  assert.equal((await S.day('2026-12-14')).items.filter((i) => i.title === 'Dentist').length, 0);
  const u = await S.updateEvent(String(a.id.id || a.id), { title: 'Dentist (Dr Lee)' }); assert.equal(u.msg, 'Dentist (Dr Lee) saved');
  const del = await S.removeEvent(String(a.id.id || a.id)); assert.equal((await S.day('2026-12-15')).items.filter((i) => i.type === 'event').length, 0);
  await del.undo(); assert.equal((await S.day('2026-12-15')).items.filter((i) => i.type === 'event').length, 1);
});
test('free time, free slots and the next free time', async () => {
  const S = setup({ hhmm: '09:40' }); await S.useRoutine();
  const w = await S.freeWindows('2026-12-14'); assert.ok(w.length && w.every((x) => x.end - x.start >= 20));
  const s = await S.freeSlots('2026-12-14', { minutes: 30, from: 17 * 60 }); assert.ok(s.every((x) => x.start >= 17 * 60 && x.end - x.start >= 30));
  const n = await S.nextFreeSlot('2026-12-14', 30, 17 * 60); assert.ok(n && n.start >= 17 * 60);
});
test('the day follows the routine day: before 04:30 it is still yesterday', async () => {
  const S = setup({ today: '2026-12-15', hhmm: '03:10' }); await S.useRoutine();
  assert.equal(S.rnow().date, '2026-12-14'); assert.equal(S.rnow().minutes, 190 + 1440);
});
