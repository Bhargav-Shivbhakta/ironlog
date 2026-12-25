// Points and leaderboard, seasonal chores and projects, weather-aware chores, photo proof, helper links, the service switches.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, chore, seed, settle } from './helpers.js';
import { inSeason, spreadProject, backOn, seasonLabel } from '../season.js';
import { dayFits, suggest } from '../weather.js';
import { streakOf, standings, periodStart } from '../points.js';
import { createServices, plain } from '../services.js';
import { memoryKv } from '../../../data/sync/kv.js';

const FLAGS = { weather: true, proof: true, helper: true };
const fc = (rows) => ({ days: rows.map(([date, code, rainPct, maxC = 20, minC = 10]) => ({ date, code, rainPct, maxC, minC })) });

test('points: off by default; on: effort points on a done chore, a streak, a board with ranks; leaderboard is its own switch', async () => {
  const { chores, store, state } = setup({ today: '2026-12-16' });
  await seed(store, [['a', chore('Vacuum', { assignedTo: ['alex'], estimatedMinutes: 20 })], ['b', chore('Dishes', { assignedTo: ['sam'], estimatedMinutes: 10 })]]);
  assert.deepEqual(await chores.points.standings(), { off: true }, 'off until switched on');
  assert.equal((await chores.points.get()).leaderboard, false);
  await chores.points.set({ on: true });
  await chores.done('a'); state.today = '2026-12-17'; await chores.done('a', { who: 'alex' }); await chores.done('b', { who: 'sam' });
  const s = await chores.points.standings('week');
  assert.equal(s.rows[0].id, 'alex'); assert.equal(s.rows[0].points, 40); assert.equal(s.rows[0].streak, 2); assert.equal(s.rows[1].points, 10); assert.equal(s.board, false, 'no leaderboard until switched on');
  await chores.points.set({ leaderboard: true }); assert.equal((await chores.points.standings()).board, true);
  await chores.points.hideBoard(true); assert.equal((await chores.points.standings()).board, false, 'hiding is personal');
  await chores.points.set({ on: false }); assert.equal((await chores.points.get()).leaderboard, false, 'points off turns the board off too');
});
test('points: rewards, redeeming spends, too few points says how many to go, undo gives them back', async () => {
  const { chores, store } = setup(); await seed(store, [['a', chore('Vacuum', { estimatedMinutes: 30 })]]);
  await chores.points.set({ on: true }); await chores.done('a');
  assert.equal((await chores.points.addReward('', 5)).error, 'name'); assert.equal((await chores.points.addReward('Movie', 0)).error, 'cost');
  const big = (await chores.points.addReward('Day out', 100)).reward, small = (await chores.points.addReward('Movie', 20)).reward;
  const no = await chores.points.redeem(big.id); assert.equal(no.error, 'short'); assert.match(no.message, /70 to go/);
  const ok = await chores.points.redeem(small.id); assert.equal(ok.ok, true); assert.equal((await chores.points.balance()).left, 10);
  await chores.points.undoRedeem(ok.record.id); assert.equal((await chores.points.balance()).left, 30);
  const rm = await chores.points.removeReward(small.id); assert.equal((await chores.points.get()).rewards.length, 1); await chores.points.restoreReward(rm.reward); assert.equal((await chores.points.get()).rewards.length, 2);
});
test('points: pure streak and period rules', () => {
  const h = (d, by = 'alex') => ({ choreId: 'a', date: d, by, doers: [by] });
  assert.equal(streakOf([h('2026-12-16'), h('2026-12-15')], 'alex', '2026-12-17'), 2, 'today not over yet: yesterday counts');
  assert.equal(streakOf([h('2026-12-14')], 'alex', '2026-12-17'), 0);
  assert.equal(periodStart('week', '2026-12-17'), '2026-12-14'); assert.equal(periodStart('month', '2026-12-17'), '2026-12-01');
  const s = standings([h('2026-12-16'), h('2026-12-16', 'sam')], [{ id: 'a', estimatedMinutes: 10 }], ['alex', 'sam'], '2026-12-17');
  assert.deepEqual(s.rows.map((r) => r.rank), [1, 1], 'a tie shares a rank');
});

test('season: windows, one that runs over New Year, the resting chore is not due, late or counted; back on date', async () => {
  const s = { from: '10-01', to: '11-15' }, w = { from: '12-01', to: '02-28' };
  for (const [t, a, b] of [['2026-10-01', true, false], ['2026-11-15', true, false], ['2026-11-16', false, false], ['2026-09-30', false, false], ['2026-12-31', false, true], ['2027-01-20', false, true], ['2026-03-01', false, false]]) { assert.equal(inSeason({ season: s }, t), a, 'oct-nov ' + t); assert.equal(inSeason({ season: w }, t), b, 'dec-feb ' + t); }
  assert.equal(inSeason({}, '2026-06-01'), true); assert.equal(inSeason({ season: { from: 'x' } }, '2026-06-01'), true);
  assert.equal(backOn({ season: s }, '2026-12-17'), '2027-10-01'); assert.equal(backOn({ season: s }, '2026-08-01'), '2026-10-01'); assert.equal(backOn({ season: s }, '2026-10-10'), null); assert.equal(seasonLabel(s), 'Oct 1 to Nov 15');
  const { chores, store } = setup({ today: '2026-12-17' });
  await seed(store, [['g', chore('Clear the gutters', { assignedTo: ['alex'], lastCompleted: '2026-11-01', freqType: 'everyNDays', freqDays: 7 })], ['d', chore('Dishes', { assignedTo: ['alex'] })]]);
  assert.equal((await chores.board('alex')).mine.length, 2);
  assert.equal((await chores.season.set('g', s)).ok, true);
  const b = await chores.board('alex'); assert.deepEqual(b.mine.map((r) => r.id), ['d'], 'resting: not on the list'); assert.equal(b.counts.late, 0);
  const row = b.all.find((r) => r.id === 'g'); assert.equal(row.status, 'resting'); assert.match(row.pill.text, /Resting until Oct 1/);
  assert.equal((await chores.season.resting())[0].back, '2027-10-01');
  assert.equal((await chores.season.set('g', { from: '13-01', to: '02-01' })).error, 'season');
  await chores.season.set('g', null); assert.equal((await chores.board('alex')).mine.length, 2, 'back in season by removing the window');
});
test('season: a project spreads its jobs over the weeks, people in turn, nothing before the start or after the end; one Undo', async () => {
  const p = spreadProject({ name: 'Autumn', jobs: [{ name: 'Gutters' }, { name: 'Windows' }, { name: 'Garden beds' }, { name: 'Shed' }], from: '2026-10-01', to: '2026-11-15', who: ['alex', 'sam'], day: 6 });
  assert.equal(p.chores.length, 4); assert.ok(p.chores.every((c) => c.startDate >= '2026-10-01' && c.startDate <= '2026-11-15' && new Date(c.startDate + 'T12:00:00Z').getUTCDay() === 6));
  assert.deepEqual(p.chores.map((c) => c.assignedTo[0]), ['alex', 'sam', 'alex', 'sam']); assert.equal(new Set(p.chores.map((c) => c.startDate)).size, 4, 'one per week while there are enough weeks');
  assert.equal(spreadProject({ name: '', jobs: [{ name: 'x' }], from: '2026-10-01', to: '2026-10-30' }).error, 'name'); assert.equal(spreadProject({ name: 'A', jobs: [], from: '2026-10-01', to: '2026-10-30' }).error, 'jobs');
  assert.equal(spreadProject({ name: 'A', jobs: [{ name: 'x' }], from: '2026-10-05', to: '2026-10-01' }).error, 'dates'); assert.equal(spreadProject({ name: 'A', jobs: [{ name: 'x' }], from: '2026-10-01', to: '2026-10-02', day: 6 }).error, 'dates');
  const { chores } = setup({ today: '2026-10-01' }); const r = await chores.season.addProject({ name: 'Autumn', jobs: [{ name: 'Gutters' }, { name: 'Shed' }], from: '2026-10-01', to: '2026-11-15' });
  assert.equal(r.count, 2); assert.equal((await chores.board('alex')).all.length, 2);
  await chores.season.undoProject(r.ids); assert.equal((await chores.board('alex')).all.length, 0);
});

test('weather: what a day fits; suggestions keep, move to the next good day, or say there is none', () => {
  assert.equal(dayFits({ code: 1, rainPct: 10 }, 'dry'), true); assert.equal(dayFits({ code: 61, rainPct: 90 }, 'dry'), false); assert.equal(dayFits({ code: 3, rainPct: 60 }, 'dry'), false); assert.equal(dayFits({ code: 95, rainPct: 0 }, 'dry'), false);
  assert.equal(dayFits({ code: 1, rainPct: 0, maxC: 4, minC: 0 }, 'mild'), false); assert.equal(dayFits({ code: 1, rainPct: 0, maxC: 35, minC: 20 }, 'mild'), false); assert.equal(dayFits({ code: 1, maxC: 20 }, 'mild'), true); assert.equal(dayFits(null, 'dry'), null);
  const ch = [{ id: 'w', name: 'Hang the washing outside', weather: 'dry', freqType: 'daily', lastCompleted: null }, { id: 'n', name: 'Dishes', freqType: 'daily' }];
  const wet = fc([['2026-12-17', 61, 90], ['2026-12-18', 3, 50], ['2026-12-19', 1, 10]]);
  const a = suggest(ch, wet, '2026-12-17'); assert.equal(a.length, 1); assert.equal(a[0].kind, 'move'); assert.equal(a[0].to, '2026-12-19'); assert.match(a[0].text, /Rain likely today\. Move Hang the washing outside to Saturday\?/);
  assert.equal(suggest(ch, fc([['2026-12-17', 1, 5]]), '2026-12-17')[0].kind, 'good');
  assert.equal(suggest(ch, fc([['2026-12-17', 61, 90], ['2026-12-18', 61, 90]]), '2026-12-17')[0].kind, 'none');
  assert.deepEqual(suggest(ch, { days: [] }, '2026-12-17'), [], 'no forecast for today: no suggestion');
});
test('weather on the engine: every state has a plain message; stale copy when the server is down; the rule asks, moves, undoes', async () => {
  const kv = memoryKv(); let mode = 'ok', calls = 0, clock = 5000;
  const call = async (name, data) => { calls++; assert.equal(name, 'weatherForecast'); if (mode === 'down') { const e = new Error('weather.down'); e.details = { code: 'weather.down' }; throw e; } if (mode === 'off') { const e = new Error('feature.off'); throw e; } return fc([['2026-12-17', 61, 90], ['2026-12-18', 61, 90], ['2026-12-19', 1, 10]]); };
  const { chores, store } = setup({ kv, today: '2026-12-17', extra: { call, flags: { weather: true }, now: () => clock } });
  await seed(store, [['w', chore('Hang the washing outside', { assignedTo: ['alex'], weather: 'dry' })]]);
  assert.equal((await chores.weather.suggest()).state, 'off', 'off until switched on'); assert.equal((await chores.services.set('helper', true)).error, 'nokey', 'a service without a key cannot be switched on');
  await chores.services.set('weather', true); assert.equal((await chores.weather.suggest()).state, 'place');
  assert.equal((await chores.weather.setPlace(120, 0)).error, 'place'); await chores.weather.setPlace(51.5074, -0.1278);
  const ok = await chores.weather.suggest(); assert.equal(ok.state, 'ok'); assert.equal(ok.items[0].kind, 'move'); assert.equal(calls, 1);
  await chores.weather.suggest(); assert.equal(calls, 1, 'a second look within 30 minutes uses the saved answer');
  clock += 40 * 60000; mode = 'down'; const stale = await chores.weather.suggest(); assert.equal(stale.state, 'ok'); assert.equal(stale.stale, true, 'server down: the last good forecast, marked');
  clock += 7 * 3600e3; const gone = await chores.weather.suggest(); assert.equal(gone.state, 'error'); assert.equal(gone.message, 'The weather service is not answering.'); assert.equal(gone.retry, true);
  mode = 'off'; assert.match((await chores.weather.suggest()).message, /Not switched on yet/);
  mode = 'ok'; clock += 3600e3;
  assert.equal((await chores.automations.setMode('CHR-A07', 'ask')).ok, true);
  const r = await chores.automations.run('CHR-A07', {}, '2026-12-17'); assert.ok(r.proposal, 'asks first'); assert.equal((await chores.chore('w')).snoozedUntil == null, true, 'nothing moved yet');
  const acc = await chores.automations.accept(r.proposal.id); assert.equal((await chores.chore('w')).snoozedUntil, '2026-12-19');
  await chores.automations.undo(acc.run.id); assert.equal((await chores.chore('w')).snoozedUntil == null, true, 'one Undo');
});

test('services: toggles are off without keys; errors are plain; the photo and helper calls handle every answer', async () => {
  const kv = memoryKv(); let on = { proof: true, helper: true }, next = null, online = true;
  const call = async (n, d) => { if (next) { const e = new Error(next); e.details = { code: next }; throw e; } return n === 'choreProofPut' ? { path: 'proof/' + d.entryId } : n === 'choreHelperCreate' ? { id: 'hl1', url: 'https://x.test/h/abc', expiresAt: 9e12 } : {}; };
  const s = createServices({ call, kv, flags: FLAGS, on: () => on, online: () => online }), none = createServices({ call, kv, flags: {}, on: () => on });
  assert.equal(none.status('proof').state, 'nokey'); assert.equal((await none.proof.put({ choreId: 'a', entryId: 'e', image: 'AAAA' })).error, 'nokey'); assert.equal(none.status('helper').text, 'The server needs its link signing key.');
  assert.equal(createServices({ call, kv, flags: FLAGS, on: () => ({}) }).status('proof').state, 'off');
  assert.equal((await s.proof.put({ choreId: 'a', entryId: 'e', image: 'AAAA', mime: 'text/plain' })).error, 'type'); assert.equal((await s.proof.put({ choreId: 'a', entryId: 'e', image: 'A'.repeat(3e6) })).error, 'tooLarge');
  online = false; assert.match((await s.proof.put({ choreId: 'a', entryId: 'e', image: 'AAAA' })).message, /chore is done/); online = true;
  next = 'entitlement.required'; assert.equal((await s.proof.put({ choreId: 'a', entryId: 'e', image: 'AAAA' })).message, 'This needs the paid plan.'); next = 'server.error'; assert.equal((await s.helper.create({ label: 'Cleaner', choreIds: ['a'], days: 7 })).retry, true); next = null;
  assert.deepEqual(await s.proof.put({ choreId: 'a', entryId: 'e', image: 'AAAA' }), { ok: true, path: 'proof/e' });
  assert.equal((await s.helper.create({ label: ' ', choreIds: ['a'], days: 7 })).error, 'label'); assert.equal((await s.helper.create({ label: 'C', choreIds: [], days: 7 })).error, 'chores'); assert.equal((await s.helper.create({ label: 'C', choreIds: ['a'], days: 500 })).error, 'days');
  assert.equal(plain(new Error('zzz')), 'That did not work. Try again.');
});
test('photo proof on the engine: attach to a done record, remove, the record keeps working when the upload fails', async () => {
  let fail = false; const call = async (n, d) => { if (fail) { const e = new Error('server.error'); throw e; } return { path: 'proof/' + d.entryId }; };
  const { chores, store } = setup({ extra: { call, flags: FLAGS } }); await seed(store, [['a', chore('Bathroom')]]);
  await chores.services.set('proof', true); const r = await chores.done('a'), id = r.entry.id;
  fail = true; const bad = await chores.proof.put(id, { image: 'AAAA' }); assert.equal(bad.retry, true); assert.equal((await chores.board('alex')).done.length, 1, 'still done'); assert.equal((await store.get({ kind: 'choreLog', id, owner: null })).proof, undefined);
  fail = false; assert.equal((await chores.proof.put(id, { image: 'AAAA' })).ok, true); assert.equal((await store.get({ kind: 'choreLog', id, owner: null })).proof.path, 'proof/' + id);
  assert.equal((await chores.proof.remove(id)).ok, true); assert.equal((await store.get({ kind: 'choreLog', id, owner: null })).proof, null);
  assert.equal((await chores.proof.want('a', true)).ok, true); assert.equal((await chores.chore('a')).proof, true);
});
test('helper links: create (the server signs), the helper ticks, it counts as done with the label; revoked, ended and off-list ticks are refused', async () => {
  let clock = 1e12; const call = async () => ({ id: 'hl1', url: 'https://x.test/h/abc', expiresAt: clock + 7 * 86400000 });
  const { chores, store } = setup({ extra: { call, flags: FLAGS, now: () => clock } }); await seed(store, [['a', chore('Bathroom', { assignedTo: ['sam'] })], ['b', chore('Kitchen')]]);
  assert.equal((await chores.helper.create({ label: 'Cleaner', choreIds: ['a'], days: 7 })).error, 'off', 'off until switched on'); await chores.services.set('helper', true);
  const r = await chores.helper.create({ label: 'Cleaner', choreIds: ['a'], days: 7 }); assert.equal(r.ok, true); assert.equal(r.url, 'https://x.test/h/abc'); assert.equal((await chores.helper.list()).live.length, 1);
  assert.equal((await chores.helper.accept({ linkId: 'hl1', choreId: 'b', at: clock })).error, 'scope'); assert.equal((await chores.helper.accept({ linkId: 'nope', choreId: 'a', at: clock })).error, 'unknown');
  const t = await chores.helper.accept({ linkId: 'hl1', choreId: 'a', at: clock }); assert.equal(t.helper, 'Cleaner'); const e = (await chores.board('alex')).done[0]; assert.deepEqual(e.doers, ['Cleaner']); assert.equal(e.via, 'helper');
  assert.equal((await chores.helper.accept({ linkId: 'hl1', choreId: 'a', at: clock + 8 * 86400000 })).error, 'ended');
  await chores.helper.revoke('hl1'); assert.equal((await chores.helper.list()).live.length, 0); assert.equal((await chores.helper.accept({ linkId: 'hl1', choreId: 'a', at: clock })).error, 'revoked');
  await settle();
});
test('"who is not a function": the engine and the model take a plain value or nothing for who, people and today', async () => {
  const { createChores } = await import('../engine.js'); const { setup: s2 } = await import('./helpers.js');
  const base = s2(), e = createChores({ store: base.store, bus: base.bus, today: '2026-12-17', hhmm: () => '09:00', now: () => 1, me: 'alex', people: ['alex', 'sam'], kv: base.kv });
  await seed(base.store, [['a', chore('Dishes')]]); const b = await e.board('alex'); assert.equal(b.today, '2026-12-17'); assert.deepEqual(b.people, ['alex', 'sam']); assert.equal((await e.done('a')).ok, true, 'me given as a string');
  const none = createChores({ store: base.store, bus: base.bus, hhmm: () => '09:00', now: () => 1, kv: base.kv }); assert.doesNotThrow(() => none.d.me()); assert.deepEqual(none.d.people(), []);
});

test('helperAutoConfirm: off by default, written to the household settings/chores record (what the server sweep reads), and back off', async () => {
  const { chores, store } = setup({ today: '2026-12-16' });
  assert.equal(await chores.helper.autoConfirm(), false);
  assert.deepEqual(await chores.helper.setAutoConfirm(true), { ok: true, on: true }); assert.equal(await chores.helper.autoConfirm(), true);
  assert.equal((await store.get({ kind: 'settings', id: 'chores', owner: null })).helperAutoConfirm, true);
  await chores.helper.setAutoConfirm('yes'); assert.equal(await chores.helper.autoConfirm(), false, 'only a real true turns it on');
});
test('parent approval: a helper tick waits; Approve marks it done by the helper and Undo takes it off; Not done marks nothing; badges come with the history', async () => {
  let clock = 1e12; const call = async () => ({ id: 'hl1', url: 'https://x.test/h/abc', expiresAt: clock + 7 * 86400000 }), ticks = [{ id: 'hl1__a__d', hid: 'h1', linkId: 'hl1', choreId: 'a', label: 'Mia', at: clock, state: 'pending' }, { id: 'hl1__b__d', hid: 'h1', linkId: 'hl1', choreId: 'b', label: 'Mia', at: clock, state: 'pending' }], said = [];
  const helperTicks = { pending: async () => ticks.filter((t) => t.state === 'pending'), decide: async (id, st) => { ticks.find((t) => t.id === id).state = st; said.push([id, st]); return { ok: true }; }, applied: async (id) => { said.push([id, 'applied']); return { ok: true }; } };
  const { chores, store } = setup({ extra: { call, flags: FLAGS, now: () => clock, helperTicks } }); await seed(store, [['a', chore('Toys')], ['b', chore('Kitchen')]]); await chores.services.set('helper', true);
  await chores.helper.create({ label: 'Mia', choreIds: ['a', 'b'], days: 7 });
  const w = await chores.helper.waiting(); assert.deepEqual(w.map((t) => [t.choreId, t.chore]), [['a', 'Toys'], ['b', 'Kitchen']]);
  const r = await chores.helper.approve(w[0]); assert.equal(r.ok, true); assert.deepEqual((await chores.board('alex')).done[0].doers, ['Mia']); assert.deepEqual(said.slice(0, 2), [['hl1__a__d', 'confirmed'], ['hl1__a__d', 'applied']]);
  const b = await chores.points.badges(); assert.deepEqual(b.find((x) => x.id === 'Mia').got.map((x) => x.id), ['first']); assert.equal(b.find((x) => x.id === 'Mia').helper, true);
  await chores.undo(r.entry.id); assert.equal((await chores.board('alex')).done.length, 0, 'Undo takes the tick off');
  assert.equal((await chores.helper.notDone(w[1])).ok, true); assert.deepEqual(said.at(-1), ['hl1__b__d', 'dismissed']); assert.equal((await chores.board('alex')).done.length, 0, 'nothing marked');
  assert.deepEqual(await chores.helper.waiting(), []);
});
