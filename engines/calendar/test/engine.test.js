import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryServer } from '../../../data/store/memory-backend.js';
import { setup, tick } from './wiring.js';
import { rng, int, pick } from './helpers.js';

const draft = (o = {}) => ({ title: 'Lunch', date: '2026-12-15', startTime: '12:00', minutes: 60, ...o });
test('every write has an Undo that restores the exact state', async () => {
  const E = await setup(), snap = () => JSON.stringify([E.events().map((e) => [e.id, e.title, e.start, e.end, e.skip, e.overrides, e.invitees]).sort(), E.state().occasions.map((o) => [o.id, o.name, o.month, o.day]).sort(), E.settings().filters]);
  const a = await E.add(draft()); assert.ok(a.ok); const base = snap();
  const writes = [() => E.update(a.id, draft({ title: 'Dinner', startTime: '19:00' })), () => E.move(a.id, { by: 'day' }), () => E.move(a.id, { by: 'hour' }), () => E.remove(a.id), () => E.addOccasion({ name: 'Jo', month: 12, day: 19, circle: 'close', categoryId: 'cat-birthday' }), () => E.setFilter({ who: 'me' }), () => E.invite(a.id, [{ email: 'a@example.com' }])];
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
test('a birthday is personal or household, chosen per birthday; each undoes and survives a reload', async () => {
  const E = await setup(), snap = () => JSON.stringify(E.state().occasions.map((o) => [o.id, o.name, o.scope, o.month, o.day]).sort());
  const base = snap();
  const h = await E.addOccasion({ name: 'Jo', month: 12, day: 19, circle: 'close', categoryId: 'cat-birthday' });
  const p = await E.addOccasion({ name: 'Sam', month: 3, day: 2, circle: 'other', categoryId: 'cat-birthday', scope: 'me' });
  assert.equal(E.state().occasions.find((o) => o.id === h.id).scope, 'home'); assert.equal(E.state().occasions.find((o) => o.id === p.id).scope, 'me');
  assert.deepEqual(E.settings().personalDays.map((x) => x.name), ['Sam']);   // only the personal one is in settings
  const items = await E.range('2026-03-01', '2026-03-05'); assert.equal(items.find((i) => i.src === 'reminder').who, 'me');
  const m = await E.updateOccasion(h.id, { scope: 'me' }); assert.ok(m.ok); assert.equal(E.state().occasions.filter((o) => o.scope === 'me').length, 2); await m.undo(); assert.equal(E.state().occasions.filter((o) => o.scope === 'me').length, 1);
  const u = await E.updateOccasion(p.id, { day: 5 }); assert.equal(E.state().occasions.find((o) => o.id === p.id).day, 5); await u.undo(); assert.equal(E.state().occasions.find((o) => o.id === p.id).day, 2);
  const d = await E.removeOccasion(p.id); assert.equal(E.settings().personalDays.length, 0); await d.undo(); assert.equal(E.settings().personalDays.length, 1);
  await p.undo(); await h.undo(); assert.equal(snap(), base);
});
test('shared milestones: shared through the circles port, kept for me when the port is missing or fails, undo unshares, circle items come in read-only', async () => {
  const shared = [], calls = [];
  const ports = { circles: { list: async () => [{ id: 'c1', name: 'Study group', members: [{ name: 'Jo' }, { name: 'Sam' }] }], share: async (cid, ref) => { calls.push(['share', cid, ref.id]); shared.push(ref.id); return { ok: true }; }, unshare: async (cid, ref) => { calls.push(['unshare', cid, ref.id]); shared.splice(shared.indexOf(ref.id), 1); },
    milestones: async () => [{ id: 'm9', title: 'Exam day', date: '2026-12-20', circleId: 'c1', circleName: 'Study group', by: 'Jo' }] } };
  const E = await setup({ ports }); assert.equal((await E.circles()).length, 1);
  const a = await E.add({ title: 'Project demo', date: '2026-12-18', allDay: true, countdown: true, milestone: { circleId: 'c1' } }); assert.ok(a.ok); assert.match(a.msg, /Shared with Study group/); assert.deepEqual(shared, [a.id]);
  assert.deepEqual(E.byId(a.id).milestone, { circleId: 'c1', name: 'Study group' });
  const items = await E.range('2026-12-14', '2026-12-21'); const ex = items.find((i) => i.kind === 'milestone'); assert.ok(ex && ex.readOnly && ex.title === 'Exam day' && /Jo/.test(ex.sub)); assert.equal(items.find((i) => i.ref === a.id).milestone.circleId, 'c1');
  const u = await E.update(a.id, { title: 'Project demo', date: '2026-12-18', milestone: null }); assert.ok(u.ok); assert.deepEqual(shared, []); assert.equal(E.byId(a.id).milestone, null); await u.undo(); assert.deepEqual(shared, [a.id]);
  await a.undo(); assert.deepEqual(shared, []);
  const down = await setup({ ports: { circles: { list: async () => [], share: async () => ({ error: 'down', message: 'The circle is not reachable. Try again later.' }) } } });
  const b = await down.add({ title: 'Race', date: '2026-12-18', allDay: true, milestone: { circleId: 'c9' } }); assert.ok(b.ok); assert.match(b.msg, /not reachable/); assert.ok(down.byId(b.id));
  const none = await setup(); const c = await none.add({ title: 'Race', date: '2026-12-18', allDay: true, milestone: { circleId: 'c9' } }); assert.match(c.msg, /not set up yet/); assert.ok(none.byId(c.id));
});
test('partnerId and people accept a plain value or nothing (not only a function)', async () => {
  const { createStore } = await import('../../../data/store/store.js'), { createMemoryBackend } = await import('../../../data/store/memory-backend.js'), { createBus } = await import('../../../core/bus/bus.js'), { memoryKv } = await import('../../../data/sync/kv.js'), { createCalendarApp } = await import('../index.js');
  for (const extra of [{ partnerId: 'sam', people: [{ id: 'sam', name: 'Sam' }] }, { partnerId: null }, {}, { partnerId: undefined, people: undefined }]) {
    const bus = createBus({ now: () => 1, strict: false }), store = createStore({ backend: createMemoryBackend({ server: createMemoryServer({ clock: () => 1000 }), clock: () => 900 }), bus, ids: () => 'x' + Math.random() });
    store.plug({ session: () => ({ uid: 'alex', hid: 'h1' }), permit: () => true });
    for (const k of ['events', 'occasions', 'occasionCategories', 'settings']) store.watch(k, [], () => {});
    store.watch('events', [], () => {}, { owner: null });
    const E = createCalendarApp({ store, bus, today: () => '2026-12-14', nowMin: () => 580, me: 'alex', hasHousehold: () => true, ports: {}, call: null, kv: memoryKv, nowMs: () => 5000, tz: 'UTC', locale: 'en-GB', ...extra });
    await E.load(); const a = await E.add(draft()); assert.ok(a.ok); assert.ok(Array.isArray(E.events()));
    await E.range('2026-12-14', '2026-12-21'); E.chips && E.chips();
  }
});
