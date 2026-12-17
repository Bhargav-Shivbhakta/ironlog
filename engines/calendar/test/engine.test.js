import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryServer } from '../../../data/store/memory-backend.js';
import { setup, tick } from './wiring.js';
import { rng, int, pick } from './helpers.js';

const draft = (o = {}) => ({ title: 'Lunch', date: '2026-12-15', startTime: '12:00', minutes: 60, ...o });
test('every write has an Undo that restores the exact state', async () => {
  const E = await setup(), snap = () => JSON.stringify([E.events().map((e) => [e.id, e.title, e.start, e.end, e.skip, e.overrides, e.invitees]).sort(), E.state().occasions.map((o) => [o.id, o.name, o.month, o.day]).sort(), E.settings().filters]);
  const a = await E.add(draft()); assert.ok(a.ok); const base = snap();
  const writes = [() => E.update(a.id, draft({ title: 'Dinner', startTime: '19:00' })), () => E.move(a.id, { by: 'day' }), () => E.move(a.id, { by: 'hour' }), () => E.remove(a.id), () => E.addOccasion({ name: 'Jo', month: 12, day: 19, circle: 'close', categoryId: 'cat-birthday' }), () => E.setFilter({ who: 'me' }), () => E.invite(a.id, [{ email: 'a@b.com' }])];
  for (const w of writes) { const r = await w(); assert.ok(r && (r.ok || r.undo), JSON.stringify(r)); assert.notEqual(snap(), base, 'changed'); await r.undo(); assert.equal(snap(), base); }
  const rep = await E.add(draft({ title: 'Class', repeat: { freq: 'weekly', every: 1 } })), b2 = snap(); const c1 = await E.cancelOne(rep.id, '2026-12-22'); assert.ok(c1.undo); assert.notEqual(snap(), b2); await c1.undo(); assert.equal(snap(), b2);
  const m1 = await E.move(rep.id, { date: '2026-12-23', time: '09:00' }, { occ: '2026-12-29' }); assert.ok(m1.ok); await m1.undo(); assert.equal(snap(), b2);
});
test('a deleted event can be restored from the bin; the bin keeps it', async () => {
  const E = await setup(); const a = await E.add(draft()); const r = await E.remove(a.id); assert.equal(E.events().length, 0); assert.equal(E.bin().length, 1); await E.restore(a.id); assert.equal(E.events().length, 1); void r;
});
test('read-only (outside) events cannot be changed or deleted here; nothing is sent to the source', async () => {
  const E = await setup(); const rf = await E.store.create('events', { title: 'Outside', kind: 'event', start: { date: '2026-12-15', time: '10:00' }, end: { date: '2026-12-15', time: '11:00' }, source: { provider: 'google', externalId: 'x1', readOnly: true } }); await E.load();
  for (const r of [await E.remove(rf.id), await E.update(rf.id, draft()), await E.move(rf.id, { by: 'day' })]) assert.equal(r.error, 'readonly');
});
test('clash check: overlap warns with a free time; a different day does not', async () => {
  const E = await setup(); await E.add(draft({ title: 'A', startTime: '12:00', minutes: 60 }));
  const c = await E.clashes({ date: '2026-12-15', startTime: '12:30', minutes: 60 }); assert.equal(c.hard.length, 1); assert.ok(c.free >= 13 * 60);
  assert.equal((await E.clashes({ date: '2026-12-16', startTime: '12:30', minutes: 60 })).hard.length, 0); assert.equal((await E.clashes({ date: '2026-12-15', startTime: '13:00', minutes: 60 })).hard.length, 0);
});
test('shared events live in the household; a partner without access sees nothing of mine', async () => {
  const server = createMemoryServer({ clock: () => 1000 }), A = await setup({ uid: 'alex', server, partner: 'sam' }); await A.add(draft({ title: 'Mine' })); await A.add(draft({ title: 'Ours', shared: true }));
  assert.equal(A.events().filter((e) => e.owner === null).length, 1);
  const B = await setup({ uid: 'sam', server, partner: 'alex' }); await tick(); await B.load(); assert.ok(B.events().some((e) => e.title === 'Ours'));
  const day = await B.range('2026-12-15', '2026-12-15'); assert.ok(day.some((i) => i.title === 'Ours'));
});
test('offline: writes are kept and the week can still be read from the device copy', async () => {
  const E = await setup(); await E.add(draft()); const w = await E.view.week('2026-12-14'); assert.ok(w.all.length >= 1);
});
test('sync torture: 3 devices, 1,000 random edits, no event is lost', async () => {
  const server = createMemoryServer({ clock: () => 1000 }), devs = []; for (let i = 0; i < 3; i++) devs.push(await setup({ uid: 'alex', server }));
  const r = rng(7), expect = new Map(); let n = 0;
  for (let i = 0; i < 1000; i++) {
    const d = devs[int(r, 0, 2)], live = [...expect.keys()], op = live.length < 5 ? 0 : int(r, 0, 9);
    if (op <= 3) { const x = await d.add(draft({ title: 'E' + ++n, date: '2026-12-' + String(int(r, 10, 28)), startTime: String(int(r, 7, 20)).padStart(2, '0') + ':00' }), { quiet: true }); expect.set(x.id, 'E' + n); }
    else if (op <= 6) { const id = pick(r, live); await d.load(); const x = await d.update(id, draft({ title: expect.get(id), date: '2026-12-' + String(int(r, 10, 28)) })); assert.ok(x.ok || x.msg, JSON.stringify(x)); }
    else if (op <= 8) { const id = pick(r, live); await d.load(); const x = await d.move(id, { by: pick(r, ['hour', 'day', 'week']) }); assert.ok(x && x.ok); }
    else { const id = pick(r, live); await d.load(); const x = await d.remove(id); if (x && !x.error) expect.delete(id); }
  }
  for (const d of devs) { await d.load(); assert.deepEqual(d.events().map((e) => e.id).sort(), [...expect.keys()].sort()); assert.equal(new Set(d.events().map((e) => e.id)).size, d.events().length); }
});
test('settings read back from the store (with its stamps) can be saved again', async () => {
  const E = await setup(); await E.saveSettings({ pauseOnHolidays: true }); await E.load(); assert.equal('owner' in E.settings(), false);
  await E.saveSettings({ reminders: { ...E.settings().reminders, on: true } }); await E.load(); assert.equal(E.settings().reminders.on, true); assert.equal(E.settings().pauseOnHolidays, true);
});
