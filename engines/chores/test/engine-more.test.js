// The engine's setup, merge, hold, reminders, automations, log and backup on the real store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryServer } from '../../../data/store/memory-backend.js';
import { setup, settle, chore, seed } from './helpers.js';

const OLD = { alex: { chores: [{ id: 'o1', title: 'Take out bins', weekdays: [1, 4] }, { id: 'o3', title: 'Plants', weekdays: [2], shared: true }], log: { 'o1:2026-12-07': { done: true, by: 'alex' }, 'o1:2026-12-11': { done: true, by: 'alex' } } },
  sam: { chores: [{ id: 'q1', title: 'Take out bins', weekdays: [1, 4] }], log: { 'q1:2026-12-10': { done: true, by: 'sam' } } } };

test('room setup on the store: confirm all creates one record per chore with a fixed id; a second run adds none; undo removes them', async () => {
  const { chores, server, store } = setup();
  assert.equal(await chores.setup.done(), false);
  const sel = { rooms: ['kitchen', 'bathroom'], flags: ['pet'], level: 'normal' }, p = await chores.setup.preview(sel);
  const r = await chores.setup.apply(sel); assert.equal(r.created, p.count); assert.equal(await chores.setup.done(), true);
  assert.equal(server.list('households/h1/chores').length, p.count);
  assert.equal((await chores.chore('lib-k-floor')).freqDays, 7);
  assert.equal((await chores.setup.apply(sel)).created, 0, 'running it again changes nothing');
  assert.equal((await chores.board('alex')).all.length, p.count);
  await chores.setup.undo(r.ids); assert.equal((await store.query('chores', [])).length, 0);
});
test('merge on the store: the old lists become one list; reversible; running it twice does not double anything', async () => {
  const { chores, store, server } = setup();
  await seed(store, [['bins', chore('Take out the bins', { freqType: 'specificDays', days: [1, 4], links: [{ profile: 'alex', scheduleChoreId: 'o1' }], lastCompleted: '2026-12-07' })]]);
  await store.create('choreLog', { choreId: 'bins', date: '2026-12-07', task: 'Take out the bins', by: 'alex' }, { id: 'bins_2026-12-07' });
  const pre = await chores.merge.preview(OLD); assert.deepEqual(pre.summary, { chores: 2, matched: 1, created: 1, completions: 2, skippedDuplicates: 1 });
  const r = await chores.merge.apply(OLD); assert.equal(r.ok, true);
  assert.equal(server.list('households/h1/chores').length, 2); assert.equal((await chores.chore('bins')).lastCompleted, '2026-12-11');
  assert.equal((await chores.chore('bins')).links.length, 2, 'both old copies linked');
  assert.equal((await store.query('choreLog', [['choreId', '==', 'bins']])).length, 3, 'the 7th, 10th and 11th once each');
  assert.equal((await chores.merge.preview(OLD)).summary.completions, 0, 'a second run finds nothing new');
  const again = await chores.merge.apply(OLD); assert.equal(again.summary.created, 0);
  const b = await chores.board('alex'); assert.equal(b.all.filter((x) => /bins/i.test(x.name)).length, 1, 'one bins chore in the morning list');
  await chores.merge.undo(r.token);
  assert.deepEqual([(await store.query('chores', [])).map((x) => x.id), (await chores.chore('bins')).lastCompleted, (await chores.chore('bins')).links.length], [['bins'], '2026-12-07', 1]);
  assert.equal((await store.query('choreLog', [['choreId', '==', 'bins']])).length, 1);
  assert.deepEqual(await chores.merge.duplicates(), []);
});
test('fair-share view: numbers for the split; either person can hide it for themselves, and the partner\'s choice is separate', async () => {
  const server = createMemoryServer({ clock: () => 1000 }), A = setup({ uid: 'alex', server }), B = setup({ uid: 'sam', server });
  await seed(A.store, [['x', chore('X', { estimatedMinutes: 30 })], ['y', chore('Y', { estimatedMinutes: 10, assignedTo: ['sam'] })]]);
  for (const d of ['2026-12-02', '2026-12-09']) { A.state.today = B.state.today = d; await A.chores.done('x'); await B.chores.done('y', { who: 'sam' }); }
  A.state.today = B.state.today = '2026-12-14';
  const v = await A.chores.fair.view(); assert.equal(v.hidden, false); assert.equal(v.rows.length, 2); assert.equal(v.heaviest, 'alex'); assert.match(v.line, /^You \d+% \u00b7 Sam \d+%$/); assert.equal(v.fair, false);
  await A.chores.fair.hide(true); assert.deepEqual(await A.chores.fair.view(), { hidden: true });
  assert.equal((await B.chores.fair.view()).hidden, false, 'Sam still sees it');
  await A.chores.fair.hide(false); assert.equal((await A.chores.fair.view()).hidden, false);
});
test('vacation hold: nothing is due during it, the board and the plan skip it, and it can be cleared', async () => {
  const { chores, store, state } = setup();
  await seed(store, [['a', chore('A')]]);
  assert.equal((await chores.board('alex')).mine.length, 1);
  assert.equal((await chores.hold.set('2026-12-10', '2026-12-01')).error, 'The end is before the start');
  assert.deepEqual((await chores.hold.set('2026-12-14', '2026-12-20')).hold, { from: '2026-12-14', to: '2026-12-20' });
  const b = await chores.board('alex'); assert.deepEqual([b.mine.length, b.counts.left], [0, 0]); assert.equal((await chores.reminders.plan()).length, 0);
  state.today = '2026-12-21'; assert.deepEqual((await chores.board('alex')).mine.map((r) => [r.id, r.status]), [['a', 'today']]);
  state.today = '2026-12-14'; await chores.hold.clear(); assert.equal((await chores.board('alex')).mine.length, 1);
});
test('reminders on the store: before and after, switched off per rule, sent once, quiet once done', async () => {
  const { chores, store, state, kv } = setup({ hhmm: '17:35' });
  await seed(store, [['bins', chore('Bins', { dueTime: '18:00' })]]);
  assert.deepEqual((await chores.reminders.plan()).map((r) => [r.kind, r.at]), [['before', '17:30'], ['after', '20:00'], ['evening', '20:00']]);
  const first = await chores.reminders.fire(); assert.deepEqual(first.map((r) => r.kind), ['before']); assert.deepEqual(await chores.reminders.fire(), [], 'sent once');
  state.hhmm = '20:05'; await chores.done('bins'); assert.deepEqual(await chores.reminders.fire(), [], 'done: quiet');
  await chores.undo('bins_2026-12-14'); await chores.automations.setMode('CHR-A02', 'off');
  assert.deepEqual((await chores.reminders.plan()).map((r) => r.kind), ['before'], 'after reminders off');
  assert.deepEqual(await chores.automations.setMode('CHR-A01', 'ask'), { error: 'unknown-mode' }, 'a reminder is on or off');
  await chores.reminders.set({ before: { minutes: 60 } }); assert.equal((await chores.reminders.plan())[0].at, '17:00'); void kv;
});
test('automations: Ask me leaves a proposal, accepting makes one run, one Undo puts it back; Do it applies at once; Off does nothing', async () => {
  const { chores, store, events, bus, state } = setup({ hhmm: '09:40', deps: { freeSlots: async () => [{ start: '10:00', end: '12:00' }, { start: '14:00', end: '15:00' }] } });
  await seed(store, [['a', chore('A', { estimatedMinutes: 30 })], ['b', chore('B', { estimatedMinutes: 40 })], ['h', chore('H', { assignedTo: ['sam'] })]]);
  const A = chores.automations;
  assert.deepEqual(await A.modes().then((m) => [m['AUT-052'], m['AUT-053'], m['AUT-054'], m['CHR-A01'], m['CHR-A06']]), ['ask', 'ask', 'off', 'do', 'off']);
  const r1 = await A.run('AUT-052', { who: 'alex' }, state.today); assert.match(r1.proposal.text, /^2 chores, 70 min, fits/); assert.equal((await chores.chore('a')).plannedAt, undefined);
  assert.equal((await A.run('AUT-052', { who: 'alex' }, state.today)).skipped, 'already', 'the same proposal once a day');
  assert.equal((await A.proposals()).length, 1);
  const acc = await A.accept(r1.proposal.id); assert.equal(acc.run.ruleId, 'AUT-052');
  assert.deepEqual([(await chores.chore('a')).plannedAt.start, (await chores.chore('b')).plannedAt.start], ['10:00', '10:35'].sort().length ? ['10:00', '10:35'] : []);
  assert.equal((await A.proposals()).length, 0);
  const u = await A.undo(acc.run.id); assert.equal(u.ok, true); assert.equal((await chores.chore('a')).plannedAt, null); assert.equal((await A.undo(acc.run.id)).error, 'nothing-to-undo');
  await A.setMode('AUT-052', 'off'); assert.equal((await A.run('AUT-052', { who: 'alex' }, '2026-12-15')).skipped, 'off');
  await A.setMode('AUT-052', 'do'); const d = await A.run('AUT-052', { who: 'alex' }, '2026-12-16'); assert.ok(d.run && (await chores.chore('a')).plannedAt); await A.undo(d.run.id); assert.equal((await chores.chore('a')).plannedAt, null);
  await settle(); await bus.idle(); assert.ok(events.filter((e) => e[0] === 'automation.ran').length >= 2);
  assert.equal((await A.setMode('AUT-052', 'maybe')).error, 'unknown-mode'); assert.equal((await A.setMode('nope', 'do')).error, 'unknown-rule');
  assert.equal((await A.setMode('CHR-A06', 'ask')).error, 'Needs Budget', 'cleaner cost waits for Budget');
});
test('automation can\'t do it: three choices, accepted one at a time, one Undo', async () => {
  const { chores, store, state } = setup({ deps: { freeSlots: async () => [{ start: '15:00', end: '16:00' }] } });
  await seed(store, [['v', chore('V', { estimatedMinutes: 20, freqType: 'everyNDays', freqDays: 7, lastCompleted: '2026-12-07' })]]);
  const A = chores.automations, r = await A.run('AUT-053', { choreId: 'v' }, state.today); assert.deepEqual(r.proposal.data.choices.map((o) => o.id), ['pass', 'slot', 'skip'], 'Sam has nothing today, so passing is offered first');
  const pass = await A.accept(r.proposal.id, { choice: 'pass' }); assert.deepEqual((await chores.chore('v')).assignedTo, ['sam']);
  await A.undo(pass.run.id); const back = await chores.chore('v'); assert.deepEqual([back.assignedTo, back.passedBy], [['alex'], null]);
  const r2 = await A.run('AUT-053', { choreId: 'v' }, '2026-12-15'); await A.accept(r2.proposal.id, { choice: 'skip' }); assert.equal((await chores.chore('v')).snoozedUntil, '2026-12-21');
});
test('automations from other apps: block tick, trip hold, hard day, supplies to Grocery (stubs stand in for the other apps)', async () => {
  const ticks = [], added = [], routines = { tick: async (l, d) => { ticks.push([l, d]); return 't1'; }, untick: async () => { ticks.pop(); } };
  const { chores, store, state, bus } = setup({ deps: { routines, calendar: { trips: async () => [{ from: '2026-12-26', to: '2026-12-31', title: 'Trip' }] }, training: { isHeavyDay: async () => true }, grocery: { add: async (l) => { assert.ok(l.every((x) => x && typeof x.name === 'string' && x.qty === 1), 'the port gets {name, qty} lines'); const ids = l.map((x) => 'line-' + x.name); added.push(...l.map((x) => x.name)); return ids; }, remove: async (t) => { (t || []).forEach((id) => added.splice(added.indexOf(id.slice(5)), 1)); }, onList: async () => ['soap'] } } });
  await seed(store, [['w', chore('W', { estimatedMinutes: 40, effort: 3, links: [{ profile: 'alex', scheduleChoreId: 'o1' }], suppliesList: ['Soap', 'Bleach'] })]]);
  const A = chores.automations;
  await chores.done('w'); await settle(); await bus.idle(); await settle();
  assert.deepEqual(ticks, [[[{ profile: 'alex', scheduleChoreId: 'o1' }], '2026-12-14']], 'a done chore ticks its Schedule block'); const run = (await A.runs())[0]; await A.undo(run.id); assert.equal(ticks.length, 0, 'undo only takes back that tick');
  await chores.undo('w_2026-12-14');
  const t = await A.run('CHR-A03', {}, state.today); assert.match(t.proposal.text, /2026-12-26 to 2026-12-31/); await A.accept(t.proposal.id); assert.deepEqual(await chores.hold.get(), { from: '2026-12-26', to: '2026-12-31' });
  const h = await A.run('CHR-A04', {}, state.today); assert.match(h.proposal.text, /Offer 1 job to Sam/); const hr = await A.accept(h.proposal.id); assert.deepEqual((await chores.chore('w')).assignedTo, ['sam']); await A.undo(hr.run.id); assert.deepEqual((await chores.chore('w')).assignedTo, ['alex']);
  const g = await A.run('CHR-A05', { choreIds: ['w'] }, state.today); assert.match(g.proposal.text, /^Add Bleach to Grocery/); const gr = await A.accept(g.proposal.id); assert.deepEqual(added, ['Bleach']); await A.undo(gr.run.id); assert.deepEqual(added, []);
});
test('what shows in Calendar and Schedule: due chores by day, none during a hold, nothing when the rule is off', async () => {
  const { chores, store, state } = setup();
  await seed(store, [['d', chore('Daily', { lastCompleted: '2026-12-14' })], ['w', chore('Weekly', { freqType: 'everyNDays', freqDays: 7, lastCompleted: '2026-12-10' })], ['m', chore('Mon+Thu', { freqType: 'specificDays', days: [1, 4], lastCompleted: '2026-12-11' })], ['n', chore('Need', { freqType: 'asNeeded' })]]);
  const a = await chores.day.agenda('2026-12-14', '2026-12-22'), by = (id) => a.filter((x) => x.id === id).map((x) => x.date);
  assert.deepEqual(by('w'), ['2026-12-17', '2026-12-24'].filter((d) => d <= '2026-12-22')); assert.deepEqual(by('m'), ['2026-12-14', '2026-12-17', '2026-12-21']);
  assert.deepEqual(by('d'), ['2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22']); assert.deepEqual(by('n'), []);
  await chores.hold.set('2026-12-16', '2026-12-18'); assert.ok(!(await chores.day.agenda('2026-12-14', '2026-12-22')).some((x) => x.date >= '2026-12-16' && x.date <= '2026-12-18'));
  await chores.automations.setMode('AUT-022', 'off'); assert.deepEqual(await chores.day.agenda('2026-12-14', '2026-12-22'), []); void state;
});
test('morning list, rooms, insights and learned time through the engine', async () => {
  const { chores, store } = setup({ deps: { freeSlots: async () => [{ start: '13:00', end: '15:00' }] } });
  await seed(store, [['a', chore('A', { estimatedMinutes: 20, room: 'Kitchen' })], ['b', chore('B', { estimatedMinutes: 10, assignedTo: ['alex', 'sam'], room: 'Kitchen' })]]);
  const m = await chores.day.morning(); assert.deepEqual([m.count, m.minutes], [2, 30]); assert.match(m.line, /fits after lunch$/);
  assert.equal((await chores.day.rooms()).rooms[0].name, 'Kitchen'); assert.deepEqual(await chores.day.cards(), [], 'no cards without a few weeks of chores'); assert.equal(await chores.day.learn('a'), null);
  assert.equal((await chores.day.choices('a')).length, 3);
});
test('the log: filter, edit moves the chore\'s date, delete and restore, heat map; the backup round trip with Undo last restore', async () => {
  const { chores, store, state } = setup();
  await seed(store, [['a', chore('A', { freqType: 'everyNDays', freqDays: 3 })]]);
  for (const d of ['2026-12-06', '2026-12-09', '2026-12-12']) { state.today = d; await chores.done('a', { note: d === '2026-12-09' ? 'deep' : undefined }); }
  state.today = '2026-12-14';
  assert.equal((await chores.log.list({ q: 'deep' })).length, 1); assert.equal((await chores.log.list({ person: 'sam' })).length, 0); assert.equal((await chores.log.list({ from: '2026-12-08' })).length, 2);
  await chores.log.edit('a_2026-12-12', { date: '2026-12-13', notes: ' moved ', rating: 'good' }); assert.equal((await chores.chore('a')).lastCompleted, '2026-12-13');
  assert.deepEqual((await chores.log.list({ q: 'moved' })).map((h) => [h.date, h.rating]), [['2026-12-13', 'good']]);
  await chores.log.remove(['a_2026-12-12']); assert.equal((await chores.chore('a')).lastCompleted, '2026-12-09'); assert.equal((await chores.log.recentlyDeleted()).length, 1);
  await chores.log.restore('a_2026-12-12'); assert.equal((await chores.chore('a')).lastCompleted, '2026-12-13');
  const hm = await chores.log.heatmap(); assert.equal(hm.cells[0].date, hm.start); assert.equal(hm.cells.at(-1).date, '2026-12-14'); assert.equal(hm.cells.filter((c) => c.count).length, 3);
  const file = await chores.backup.export(); assert.equal(file.name, 'household-chores-backup-2026-12-14.json'); assert.equal(file.data.version, 4); assert.equal(chores.backup.check(file.data), null);
  await chores.done('a', { date: '2026-12-14' }); await chores.later('a', { days: 1 });
  assert.equal((await chores.backup.restore({ chores: 5 })).error, 'it has no chores and history lists.');
  const r = await chores.backup.restore(file.data); assert.equal(r.history, 3);
  assert.deepEqual([(await chores.chore('a')).lastCompleted, (await store.query('choreLog', [])).length], ['2026-12-13', 3]);
  assert.equal(await chores.backup.hasSafety(), true); await chores.backup.undoRestore();
  assert.deepEqual([(await chores.chore('a')).lastCompleted, (await store.query('choreLog', [])).length], ['2026-12-14', 4], 'Undo last restore brings back what was there');
});
test('a member leaving: their chores move to someone else, a rotation stops', async () => {
  const { chores, store } = setup();
  await seed(store, [['a', chore('A', { assignedTo: ['sam'] })], ['b', chore('B', { assignedTo: ['alex', 'sam'] })], ['r', chore('R', { assignedTo: ['sam'], rotationEnabled: true, rotationMembers: ['alex', 'sam'] })]]);
  assert.equal((await chores.memberLeft('sam', 'alex')).moved, 3);
  assert.deepEqual([(await chores.chore('a')).assignedTo, (await chores.chore('b')).assignedTo, (await chores.chore('r')).rotationEnabled], [['alex'], ['alex'], false]);
});
test('chaos: two phones tick, move later and pass the same chores 500 times; both end in the same state with one completion per day', async () => {
  const server = createMemoryServer({ clock: () => 1000 }), A = setup({ uid: 'alex', server }), B = setup({ uid: 'sam', server }), r = (await import('./fixtures.js')).rng(77);
  await seed(A.store, [['x', chore('X', { assignedTo: ['alex', 'sam'] })], ['y', chore('Y', { freqType: 'everyNDays', freqDays: 3, lastCompleted: '2026-10-01' })], ['z', chore('Z')]]);
  const days = new Set();
  for (let i = 0; i < 500; i++) {
    const day = '2026-0' + (1 + (i % 9)) + '-' + String(1 + ((i * 7) % 27)).padStart(2, '0'); A.state.today = B.state.today = day; days.add(day);
    const ops = [() => A.chores.done('x', { who: 'alex' }), () => B.chores.done('x', { who: 'sam' }), () => A.chores.later('y', { days: 2 }), () => B.chores.later('y', { days: 2 }), () => B.chores.cantDo('z', { reason: 'Passing to someone else', assignee: 'alex' }), () => A.chores.cantDo('z', { reason: 'Passing to someone else', assignee: 'sam' })];
    await Promise.all(ops.filter(() => r() < 0.7).map((f) => f()));
    if (r() < 0.5) await A.chores.undo('x_' + day).catch(() => {});
  }
  const snap = async (X) => JSON.stringify([(await X.store.query('chores', [])).map((c) => [c.id, c.lastCompleted, c.snoozedUntil, c.assignedTo]), (await X.store.query('choreLog', [])).map((h) => h.id).sort()]);
  assert.equal(await snap(A), await snap(B), 'identical on both phones');
  const logs = await A.store.query('choreLog', [['choreId', '==', 'x']]), perDay = {}; for (const l of logs) perDay[l.date] = (perDay[l.date] || 0) + 1;
  assert.ok(Object.values(perDay).every((n) => n === 1), 'never two completions of the same chore on one day');
});
