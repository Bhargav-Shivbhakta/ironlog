import { test } from 'node:test';
import assert from 'node:assert/strict';
import { device, mk, DAYS } from './helpers.js';
import { calc } from '../core.js';

test('add, edit, remove, undo and the 30-day bin', async () => {
  const d = device(), e = d.engine; await e.load();
  const a = await e.add(mk()); assert.ok(a.id); assert.equal(e.list().length, 1);
  assert.equal((await e.add({ title: '', start: '2026-12-08' })).error, 'invalid'); assert.equal((await e.add(mk({ days: [] }))).message, 'Pick at least one day');
  assert.equal((await e.add(mk({ kind: 'linked', src: { type: 'steps', min: 0 } }))).message, 'Enter a step count');
  const ed = await e.edit(a.id, { title: 'Read 30 minutes', misses: 3 }); assert.equal(e.raw(a.id).title, 'Read 30 minutes'); await ed.undo(); assert.equal(e.raw(a.id).title, 'Read 20 minutes'); assert.equal(e.raw(a.id).misses, 2);
  const rm = await e.remove(a.id); assert.equal(e.list().length, 0); assert.equal((await e.bin()).length, 1); await rm.undo(); assert.equal(e.list().length, 1);
  await e.remove(a.id); await e.load(); assert.equal(e.list().length, 0); await e.recover(a.id); assert.equal(e.list().length, 1);
  // stored per pledge: a second device sees the same record
  const d2 = device({ server: d.server }); await d2.engine.load(); assert.equal(d2.engine.list().length, 1);
});
test('tick, untick, undo, notes, past days, and the rules around them', async () => {
  const d = device(), e = d.engine; await e.load(); const { id } = await e.add(mk());
  const t = await e.tick(id); assert.equal(t.on, true); assert.equal(e.raw(id).log['2026-12-14'], 1); assert.equal(e.raw(id).at['2026-12-14'], 600);
  assert.deepEqual(d.events.map((x) => x[0]), ['dayMarked']);
  await t.undo(); assert.equal(e.raw(id).log['2026-12-14'], undefined);
  await e.tick(id, '2026-12-12', { note: 'Chapter 4' }); assert.equal(e.raw(id).notes['2026-12-12'], 'Chapter 4'); const un = await e.tick(id, '2026-12-12'); assert.equal(un.on, false); assert.equal(e.raw(id).notes['2026-12-12'], undefined);
  assert.equal((await e.tick(id, '2026-12-20')).error, 'out'); assert.equal((await e.tick(id, '2026-12-01')).error, 'out');
  const w = await e.add(mk({ days: [1], title: 'Mondays only' })); assert.equal((await e.tick(w.id, '2026-12-13')).error, 'rest');   // Sunday is not due
  // reload from the store: the same ticks (written key by key)
  await e.tick(id, '2026-12-10'); const d2 = device({ server: d.server }); await d2.engine.load(); assert.deepEqual(Object.keys(d2.engine.raw(id).log), ['2026-12-10']);
});
test('a pledge that ticks itself cannot be ticked by hand; manual mode lets go', async () => {
  const d = device(), e = d.engine; await e.load(); const a = await e.add(mk({ kind: 'linked', src: { type: 'steps', min: 8000 } }));
  assert.equal((await e.tick(a.id)).error, 'linked'); assert.equal((await e.tick(a.id, undefined, { force: true })).on, true);
});
test('numeric pledge: a value below the target does not tick, at or above does', async () => {
  const d = device(), e = d.engine; await e.load(); const a = await e.add(mk({ title: 'Read 20 minutes', target: { value: 20, unit: 'min', dir: 'up' } }));
  const lo = await e.tick(a.id, '2026-12-14', { value: 12 }); assert.equal(lo.short, true); assert.equal(e.raw(a.id).vals['2026-12-14'], 12); assert.equal(e.raw(a.id).log['2026-12-14'], undefined);
  const hi = await e.tick(a.id, '2026-12-14', { value: 25 }); assert.equal(hi.on, true); assert.equal(e.raw(a.id).vals['2026-12-14'], 25);
});
test('quit pledge: kept every day without a slip; a slip breaks that day; night tick writes the days', async () => {
  const d = device(), e = d.engine; await e.load(); const a = await e.add(mk({ title: 'No sugar after dinner', quit: true, start: '2026-12-10' }));
  assert.equal(e.calc(e.raw(a.id)).done, 4);                                      // 10, 11, 12, 13 (today after 22:00 only)
  await e.tick(a.id, '2026-12-12'); assert.equal(e.calc(e.raw(a.id)).done, 3); assert.equal(e.raw(a.id).slips['2026-12-12'], 1);
  d.state.min = 22 * 60 + 5; assert.equal(e.calc(e.raw(a.id)).done, 4);           // late in the evening today counts
  const n = await e.nightTick(); assert.equal(n.changed.length, 1); assert.equal(e.raw(a.id).log['2026-12-14'], 1); assert.equal(e.raw(a.id).log['2026-12-12'], undefined); await n.changed[0].undo(); assert.equal(Object.keys(e.raw(a.id).log).length, 0);
});
test('earned, claim, a referee must confirm, start over, all with Undo', async () => {
  const d = device(), e = d.engine; await e.load(); const a = await e.add(mk({ length: 3, start: '2026-12-12', misses: 0, prize: { name: 'Movie night' }, why: 'Sleep' }));
  await e.tick(a.id, '2026-12-12'); await e.tick(a.id, '2026-12-13'); const last = await e.tick(a.id, '2026-12-14'); assert.equal(last.earned, true); assert.deepEqual(d.events.at(-1), ['completed', { pledgeId: a.id, date: '2026-12-14' }]);
  const cl = await e.claim(a.id); assert.equal(cl.claimed, true); assert.equal(e.calc(e.raw(a.id)).status, 'claimed'); await cl.undo(); assert.equal(e.calc(e.raw(a.id)).status, 'earned');
  await e.invite(a.id, 'bo', 'referee'); await e.agreed(a.id, 'bo', true); const w = await e.claim(a.id); assert.equal(w.waiting, true); assert.equal(e.raw(a.id).claim.state, 'awaiting'); assert.equal(e.calc(e.raw(a.id)).status, 'earned');
  assert.equal((await e.confirm(a.id, true)).ok, true); assert.equal(e.calc(e.raw(a.id)).status, 'claimed');
  const rs = await e.restart(a.id); assert.equal(e.raw(a.id).start, '2026-12-14'); assert.deepEqual(e.raw(a.id).log, {}); await rs.undo(); assert.equal(e.raw(a.id).start, '2026-12-12');
  assert.equal((await e.claim(a.id)).error, 'not-earned');
});
test('rest days and pauses: no miss, streak runs through, limits per month, undo', async () => {
  const d = device(), e = d.engine; await e.load(); const a = await e.add(mk({ misses: 0, start: '2026-12-09' }));
  for (const day of ['2026-12-09', '2026-12-10', '2026-12-12', '2026-12-13']) await e.tick(a.id, day);   // 11th missed
  assert.equal(e.calc(e.raw(a.id)).status, 'failed'); const o = e.offers(); assert.equal(o.rest.length, 0);   // yesterday (13th) was kept: no offer for the 11th
  const r = await e.rest(a.id, '2026-12-11'); assert.equal(r.left, 1); assert.equal(e.calc(e.raw(a.id)).status, 'active'); assert.equal(e.calc(e.raw(a.id)).missed, 0);
  assert.equal((await e.rest(a.id, '2026-12-12')).error, 'no-rest');                      // kept day
  await r.undo(); assert.equal(e.calc(e.raw(a.id)).status, 'failed');
  const p = await e.pause(a.id, '2026-12-15', '2026-12-17', 'Away'); assert.equal(p.end, '2026-12-25'); await p.undo(); assert.equal(e.calc(e.raw(a.id)).end, '2026-12-22');
  assert.equal((await e.pause(a.id, '2026-12-17', '2026-12-15')).error, 'invalid');
  const b = await e.add(mk({ misses: 5, start: '2026-12-01', title: 'B' })); await e.rest(b.id, '2026-12-02'); await e.rest(b.id, '2026-12-03'); assert.equal((await e.rest(b.id, '2026-12-04')).message, 'No rest days left this month.');
});
test('a rest day is offered the morning after a miss, with the count left', async () => {
  const d = device(), e = d.engine; await e.load(); const a = await e.add(mk({ start: '2026-12-10', misses: 2 })); await e.tick(a.id, '2026-12-10'); await e.tick(a.id, '2026-12-11'); await e.tick(a.id, '2026-12-12');
  const o = e.offers(); assert.equal(o.rest[0].date, '2026-12-13'); assert.equal(o.rest[0].left, 2);
});
test('linked pledges tick themselves from the other apps and untick when the app takes it back', async () => {
  const d = device({ ports: { waterGoalMl: () => 2000 } }), e = d.engine, s = d.store; await e.load();
  const a = await e.add(mk({ kind: 'linked', src: { type: 'steps', min: 8000 }, start: '2026-12-10' })), w = await e.add(mk({ kind: 'linked', src: { type: 'water' }, title: 'Water', start: '2026-12-10' }));
  await s.create('checkins', { date: '2026-12-11', steps: 9000 }, { id: '2026-12-11' }); await s.create('checkins', { date: '2026-12-12', steps: 3000 }, { id: '2026-12-12' }); await s.create('water', { date: '2026-12-12', totalMl: 2100 }, { id: '2026-12-12' });
  const r = await e.syncLinked(); assert.deepEqual(Object.keys(e.raw(a.id).log), ['2026-12-11']); assert.deepEqual(Object.keys(e.raw(w.id).log), ['2026-12-12']); assert.equal(r.changed.length, 2);
  await s.create('checkins', { date: '2026-12-11', steps: 100 }, { id: '2026-12-11' }); await e.syncLinked(); assert.deepEqual(Object.keys(e.raw(a.id).log), []);
  const before = await e.syncLinked(); assert.equal(before.changed.length, 0);
  await e.edit(a.id, { auto: 'manual' }); await s.create('checkins', { date: '2026-12-13', steps: 20000 }, { id: '2026-12-13' }); await e.syncLinked(); assert.deepEqual(Object.keys(e.raw(a.id).log), []);
});
test('reminders: usual time, only if not done, silent for linked, last chance, supporter nudge', async () => {
  const d = device(), e = d.engine; await e.load(); const a = await e.add(mk({ start: '2026-12-01', length: 30, misses: 20 })); const l = await e.add(mk({ kind: 'linked', src: { type: 'water' }, title: 'Water', start: '2026-12-01', misses: 20 }));
  assert.equal(e.notices(1200).filter((x) => x.kind === 'checkin').length, 1); assert.equal(e.notices(1200)[0].at, 21 * 60);       // 9 pm until it learns
  for (const [day, m] of [['2026-12-03', 1210], ['2026-12-04', 1220], ['2026-12-05', 1215], ['2026-12-06', 1205]]) { d.state.date = day; d.state.min = m; await e.tick(a.id); } d.state.date = '2026-12-08'; d.state.min = 600; d.state.date = '2026-12-14';
  assert.equal(e.notices(600)[0].at, 1215 + 10);                                         // the median tick time + 10 minutes
  await e.tick(a.id); assert.equal(e.notices(600).length, 0); assert.equal(e.isDone(a.id), true);
  await e.setRemind(a.id, { on: false }); const w = await e.add(mk({ mode: 'perweek', perWeek: 4, start: '2026-12-08', misses: 5, title: 'Train 4 times a week' })); await e.tick(w.id, '2026-12-08'); d.state.date = '2026-12-14';
  const lc = e.offers().last.find((x) => x.id === w.id); assert.ok(lc); assert.match(lc.line, /more ticks? this week/);
  const g = await e.add(mk({ misses: 0, title: 'No slack', start: '2026-12-10' })); await e.tick(g.id, '2026-12-10'); await e.tick(g.id, '2026-12-11');
  await e.invite(g.id, 'bo', 'supporter'); await e.agreed(g.id, 'bo', true); assert.equal(e.offers().nudge.length, 0);   // missed only the 12th and 13th
});
test('forfeit task, prize in Budget, last-chance block: the ports are used and every one undoes', async () => {
  const tasks = [], res = [], blocks = [];
  const ports = { forfeit: { create: async (app, s) => { tasks.push([app, s]); return 't1'; }, remove: async () => { tasks.length = 0; } }, budget: { reserve: async (x) => { res.push(x); return 'r1'; }, release: async () => { res.push('rel'); }, cancel: async () => { res.length = 0; } }, schedule: { findGap: async () => ({ start: '17:30', end: '18:10' }), addBlock: async (b) => { blocks.push(b); return 'b1'; }, removeBlock: async () => { blocks.length = 0; } } };
  const d = device({ ports }), e = d.engine; await e.load(); const a = await e.add(mk({ misses: 0, start: '2026-12-10', prize: { name: 'Treat', amount: 40 } })); await e.setForfeit(a.id, { app: 'chores', title: 'Do the dishes' });
  const r = await e.reserve(a.id); assert.equal(res.length, 1); await r.undo(); assert.equal(res.length, 0); await e.reserve(a.id);
  const calm = await e.add(mk({ misses: 9, title: 'Calm', start: '2026-12-10' })); await e.setForfeit(calm.id, { app: 'chores', title: 'x' }); assert.equal((await e.runForfeit(calm.id)).error, 'not-failed'); await e.tick(a.id, '2026-12-10');          // 11, 12, 13 missed, no misses allowed: failed
  const f = await e.runForfeit(a.id); assert.equal(tasks[0][0], 'chores'); assert.equal(tasks[0][1].due, '2026-12-15'); assert.equal(e.raw(a.id).forfeit.ref, 't1'); await f.undo(); assert.equal(tasks.length, 0);
  const lc = await e.lastChanceBlock(a.id); assert.equal(blocks[0].start, '17:30'); await lc.undo(); assert.equal(blocks.length, 0);
  assert.equal((await e.setForfeit(a.id, { app: 'bank', title: 'x' })).error, undefined); assert.equal(e.raw(a.id).forfeit, undefined);   // an unknown app is not stored
});
test('a pledge a person cannot see: supporter view hides title and source; squad shows only who ticked', async () => {
  const d = device(), e = d.engine; await e.load(); const a = await e.add(mk({ title: 'Weigh in every day', kind: 'linked', src: { type: 'weigh' }, hideTitle: true, squad: true })); const { view } = await import('../share.js');
  const v = view(e.view(e.raw(a.id)), '2026-12-14'); assert.equal(v.title, 'A pledge'); assert.ok(!('src' in v) && !('log' in v) && !('notes' in v));
  const sq = await e.squad(); assert.equal(sq[0].name, 'You'); assert.deepEqual(Object.keys(sq[0]).sort(), ['best', 'due', 'name', 'ticked', 'uid']);
});
test('an invitation reaches the other person, who says yes (or no) and either can stop', async () => {
  const server = device().server, ann = device({ server, uid: 'ann', permit: () => true }), bo = device({ server, uid: 'bo', permit: () => true });
  await ann.engine.load(); const a = await ann.engine.add(mk({ title: 'Private thing' })); await ann.engine.invite(a.id, 'bo', 'referee');
  const inv = await bo.engine.invites(); assert.equal(inv.length, 1); assert.equal(inv[0].role, 'referee'); assert.equal(inv[0].owner.uid, 'ann');
  const r = await bo.engine.answer(a.id, 'ann', true); assert.ok(r.undo); await ann.engine.load(); assert.equal(ann.engine.raw(a.id).supporter.state, 'agreed'); assert.equal((await bo.engine.invites()).length, 0);
  assert.equal((await bo.engine.supporting()).length, 1); await ann.engine.stopSupport(a.id); await ann.engine.load(); assert.equal(ann.engine.raw(a.id).supporter, undefined);
  await ann.engine.invite(a.id, 'bo', 'supporter'); assert.equal((await bo.engine.answer(a.id, 'ann', false)).error, undefined); await ann.engine.load(); assert.equal(ann.engine.raw(a.id).supporter, undefined);
});
test('events: pledge.failed (once, with the day it was lost), pledge.claimed and pledge.restDay', async () => {
  const d = device(), e = d.engine, seen = []; for (const t of ['pledge.failed', 'pledge.claimed', 'pledge.restDay']) d.bus.on(t, (x) => seen.push([t, x.data]));
  await e.load(); const a = await e.add(mk({ title: 'Walk', start: '2026-12-08', length: 14, misses: 1 }));
  await e.load(); const f = seen.filter((x) => x[0] === 'pledge.failed'); assert.equal(f.length, 1); assert.equal(f[0][1].pledgeId, a.id); assert.equal(f[0][1].date, '2026-12-09');   // 1 miss allowed: lost on the 2nd missed day
  await e.load(); assert.equal(seen.filter((x) => x[0] === 'pledge.failed').length, 1);     // not again
  const b = await e.add(mk({ title: 'Stretch', start: '2026-12-13', length: 3, misses: 2 })); const r = await e.rest(b.id, '2026-12-13'); assert.ok(!r.error); assert.deepEqual(seen.filter((x) => x[0] === 'pledge.restDay').map((x) => x[1]), [{ pledgeId: b.id, date: '2026-12-13' }]);
  const c = await e.add(mk({ title: 'Read', length: 1, start: '2026-12-14', misses: 0 })); await e.tick(c.id, '2026-12-14'); await e.claim(c.id); assert.deepEqual(seen.filter((x) => x[0] === 'pledge.claimed').map((x) => x[1]), [{ pledgeId: c.id, date: '2026-12-14' }]);
});
test('weekly pledge: ticks this week against the target, and a chore pledge can be saved from the chores list', async () => {
  const { weekNow } = await import('../core.js'); const d = device(), e = d.engine; await e.load();
  const a = await e.add(mk({ title: 'Train', mode: 'perweek', perWeek: 3, start: '2026-12-14', length: 14 })); await e.tick(a.id, '2026-12-14');
  assert.deepEqual(weekNow(e.view(e.raw(a.id)), '2026-12-14'), { t: 1, q: 3, met: false, left: 7 }); await e.tick(a.id, '2026-12-13').catch(() => {});
  await d.store.create('chores', { name: 'Dishes', active: true }, { id: 'c1' }); assert.deepEqual(await e.chores(), [{ id: 'c1', name: 'Dishes' }]);
  const c = await e.add(mk({ title: 'Dishes daily', kind: 'linked', src: { type: 'chore', id: 'c1', name: 'Dishes' } })); assert.ok(!c.error, c.message);
});
test('recap: a weekly pledge that started after last week is not counted, and a part week is capped', async () => {
  const C = await import('../../time/civil.js'); C.setWeekStart('sun');          // weeks start on Sunday here (Language and region); see the test below for Monday
  const ST = await import('../stats.js'), base = { kind: 'own', mode: 'perweek', perWeek: 3, length: 21, misses: 0, log: {} }, T = '2026-12-14', week = ST.weekOf('2026-12-07'); C.setWeekStart('mon');   // Sun 6 to Sat 12 Dec
  const none = ST.recap([{ ...base, id: 'a', title: 'New', start: '2026-12-13' }], T, week); assert.equal(none.total, 0); assert.equal(none.per.length, 0);
  const part = ST.recap([{ ...base, id: 'b', title: 'Part', start: '2026-12-11', log: { '2026-12-11': 1, '2026-12-12': 1 } }], T, week); assert.deepEqual([part.per[0].kept, part.per[0].total], [2, 2]);   // 2 days of the week: target 2, not 3
  const full = ST.recap([{ ...base, id: 'c', title: 'Full', start: '2026-12-06', log: { '2026-12-06': 1, '2026-12-08': 1, '2026-12-10': 1, '2026-12-11': 1 } }], T, week); assert.deepEqual([full.per[0].kept, full.per[0].total], [3, 3]);
});
// Settings v2: Pledge's week follows the first day of the week in Language and region (engines/time/civil.js startOfWeek)
test('the week follows the first day of the week: Sunday, Monday or Saturday', async () => {
  const C = await import('../../time/civil.js'), ST = await import('../stats.js');
  for (const [ws, from] of [['sun', '2026-12-06'], ['mon', '2026-12-07'], ['sat', '2026-12-05']]) { C.setWeekStart(ws); assert.deepEqual(ST.weekOf('2026-12-10'), { from, to: C.addDays(from, 6) }, ws); }
  C.setWeekStart('mon');
});
test('weekly pledge: the target is met at exactly the target (not before, not only after), and a chore pledge needs a chore', async () => {
  const { weekNow } = await import('../core.js'), { checkSource } = await import('../sources.js'), p = { mode: 'perweek', perWeek: 3, start: '2026-12-14', length: 14, days: [0, 1, 2, 3, 4, 5, 6], log: {} };
  for (const [n, met] of [[0, false], [2, false], [3, true], [4, true]]) { const log = {}; for (let i = 0; i < n; i++) log['2026-12-' + (14 + i)] = 1; const w = weekNow({ ...p, log }, '2026-12-17'); assert.equal(w.met, met, n + ' ticks'); assert.equal(w.q, 3); assert.equal(w.t, n); assert.equal(w.left, 4); }
  assert.equal(weekNow({ ...p, mode: 'days' }, '2026-12-14'), null); assert.equal(weekNow(p, '2026-12-30'), null);
  assert.equal(checkSource({ type: 'chore' }), 'Choose a chore'); assert.equal(checkSource({ type: 'chore', name: '' }), 'Choose a chore'); assert.equal(checkSource({ type: 'chore', id: 'c1' }), null); assert.equal(checkSource({ type: 'chore', name: 'Dishes' }), null);
});
test('remind me at 8 pm: a real reminder goes to the Notifications engine, Undo takes it back, and it is not offered once 8 pm has passed', async () => {
  const sent = [], gone = [], d = device({ ports: { notify: { submit: async (n) => { sent.push(n); return { status: 'queued' }; }, resolve: async (a, r) => { gone.push([a, r]); return true; } } } }), e = d.engine; await e.load();
  assert.equal(e.canRemind(), true); const r = await e.remindRecap(); assert.ok(!r.error); assert.equal(sent.length, 1); assert.equal(sent[0].app, 'pledge'); assert.equal(sent[0].at, 1200); assert.equal(sent[0].ref.id, 'recap:2026-12-14');
  await r.undo(); assert.deepEqual(gone, [['pledge', sent[0].ref]]);
  d.state.min = 1199; assert.equal(e.canRemind(), true); d.state.min = 1200; assert.equal(e.canRemind(), false); assert.equal((await e.remindRecap()).error, 'late');   // exactly 8 pm is too late
  d.state.min = 21 * 60; assert.equal(e.canRemind(), false); assert.equal((await e.remindRecap()).error, 'late');
  assert.equal((await device().engine.remindRecap()).error, 'unavailable');
});
test('a partner’s card: this one name can be hidden, cheers turned off, and the referee step switched off, each with Undo', async () => {
  const server = device().server, ann = device({ server, uid: 'ann', permit: () => true }), bo = device({ server, uid: 'bo', permit: () => true });
  await ann.engine.load(); await ann.engine.setSettings({ shareTitles: true }); const a = await ann.engine.add(mk({ title: 'Read a page' })); await ann.engine.invite(a.id, 'bo', 'referee'); await ann.engine.agreed(a.id, 'bo', true);
  const seen = async () => (await bo.engine.supporting())[0].view;
  assert.equal((await seen()).title, 'Read a page'); assert.equal((await seen()).cheers, true);
  const hid = await ann.engine.setHidden(a.id, true); assert.equal((await seen()).title, 'A pledge'); await hid.undo(); assert.equal(ann.engine.raw(a.id).hideTitle || false, false);
  const off = await ann.engine.setSupport(a.id, { cheer: false, confirm: false }); assert.equal(ann.engine.raw(a.id).supporter.confirm, false); await off.undo(); assert.equal(ann.engine.raw(a.id).supporter.confirm, true);
  await ann.engine.setSupport(a.id, { cheer: false }); assert.equal((await seen()).cheers, false);
});
