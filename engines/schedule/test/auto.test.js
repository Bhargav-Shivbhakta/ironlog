import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, settle } from './wiring.js';
import { createMemoryServer } from '../../../data/store/memory-backend.js';
import { rng, int, pick } from './helpers.js';

// fake apps: items linked to blocks by BLOCK ID (the contract), with a tick each
function fakeApps(S) {
  const items = { diet: [], skin: [], chores: [], tasks: [] };
  const mk = (k) => ({ forBlock: async (date, blockId) => items[k].filter((x) => x.blockId === blockId && x.date === date), tick: async (id, done) => { items[k].find((x) => x.id === id).done = done; } });
  return { items, apps: { diet: mk('diet'), skin: mk('skin'), chores: mk('chores'), tasks: mk('tasks') } };
}
const D = '2026-12-14';
async function blockNamed(S, title, date = D) { return (await S.day(date)).blocks.find((b) => b.title === title); }

test('AUT-001: a workout ticks the Training block, once, with Undo; a block you unticked is left alone', async () => {
  const S = setup({ hhmm: '08:00' }); await S.useRoutine(); const g = await blockNamed(S, 'Workout');
  S.bus.emit('workout.finished', { date: D, durationSec: 1800 }); await settle();
  assert.equal((await blockNamed(S, 'Workout')).done, true); assert.equal((await blockNamed(S, 'Workout')).source, 'auto:gym');
  const runs = await S.automations.runs(); assert.equal(runs.length, 1); assert.equal(runs[0].text, 'Workout ticked from Training');
  await S.automations.undo(runs[0].id); assert.equal((await blockNamed(S, 'Workout')).done, false);
  await S.tick(D, g.id, true); await S.tick(D, g.id, false);                   // the person unticks it
  S.bus.emit('workout.finished', { date: D, durationSec: 1800 }); await settle(); assert.equal((await blockNamed(S, 'Workout')).done, false);
});
test('every rule has a mode and a default; Off does nothing; Ask leaves a proposal', async () => {
  const S = setup(); await S.useRoutine(); const modes = await S.automations.modes();
  for (const id of ['AUT-001', 'AUT-002', 'AUT-003', 'AUT-004', 'AUT-005', 'AUT-006', 'AUT-007', 'AUT-041', 'AUT-050', 'AUT-051', 'REV-morning', 'REV-evening', 'REV-weekly']) assert.ok(['do', 'ask', 'off'].includes(modes[id]), id);
  assert.equal(modes['AUT-050'], 'ask'); assert.equal(modes['AUT-051'], 'off'); assert.equal(modes['AUT-001'], 'do');
  await S.automations.setMode('AUT-001', 'off'); assert.equal((await S.automations.run('AUT-001', { date: D }, D)).skipped, 'off');
  await S.automations.setMode('AUT-001', 'ask'); const r = await S.automations.run('AUT-001', { date: D }, D); assert.ok(r.proposal); assert.equal((await blockNamed(S, 'Workout')).done, false);
  assert.equal((await S.automations.run('AUT-001', { date: D }, D)).skipped, 'already');
  const a = await S.automations.accept(r.proposal.id); assert.ok(a.run); assert.equal((await blockNamed(S, 'Workout')).done, true);
  assert.equal((await S.automations.setMode('REV-morning', 'ask')).error, 'unknown-mode'); assert.equal((await S.automations.setMode('nope', 'do')).error, 'unknown-rule');
});
test('AUT-002/004: a block is ticked only when EVERY linked item is done; undoing a chore removes only the rule\u2019s tick', async () => {
  const F = {}; const S = setup({ deps: { apps: (F.f = fakeApps(null)).apps } }); await S.useRoutine();
  const lunch = await blockNamed(S, 'Lunch'), tidy = await blockNamed(S, 'Tidy up');
  F.f.items.diet.push({ id: 'm1', blockId: lunch.id, date: D, done: true }, { id: 'm2', blockId: lunch.id, date: D, done: false });
  S.bus.emit('meal.logged', { diaryId: 'x', date: D, mealId: 'm1' }); await settle(); assert.equal((await blockNamed(S, 'Lunch')).done, false);
  F.f.items.diet[1].done = true; S.bus.emit('meal.logged', { diaryId: 'y', date: D, mealId: 'm2' }); await settle(); assert.equal((await blockNamed(S, 'Lunch')).done, true); assert.equal((await blockNamed(S, 'Lunch')).source, 'auto:meals');
  F.f.items.chores.push({ id: 'c1', blockId: tidy.id, date: D, done: true }, { id: 'c2', blockId: tidy.id, date: D, done: true });
  S.bus.emit('chore.done', { choreId: 'c2', date: D }); await settle(); assert.equal((await blockNamed(S, 'Tidy up')).done, true);
  F.f.items.chores[1].done = false; S.bus.emit('chore.undone', { choreId: 'c2', date: D }); await settle(); assert.equal((await blockNamed(S, 'Tidy up')).done, false);
  // a tick the person made is never removed by a rule
  await S.tick(D, tidy.id, true); S.bus.emit('chore.undone', { choreId: 'c2', date: D }); await settle(); assert.equal((await blockNamed(S, 'Tidy up')).done, true);
});
test('AUT-007: ticking a block ticks what is linked, one toast line, one Undo; no ping-pong', async () => {
  const f = fakeApps(null); const S = setup({ deps: { apps: f.apps } }); await S.useRoutine(); const lunch = await blockNamed(S, 'Lunch');
  f.items.diet.push({ id: 'm1', blockId: lunch.id, date: D, done: false }, { id: 'm2', blockId: lunch.id, date: D, done: false }); f.items.tasks.push({ id: 't1', blockId: lunch.id, date: D, done: false });
  await S.tick(D, lunch.id, true); await settle();
  assert.deepEqual(f.items.diet.map((x) => x.done), [true, true]); assert.equal(f.items.tasks[0].done, true);
  const run = (await S.automations.runs()).find((r) => r.ruleId === 'AUT-007'); assert.equal(run.text, 'Lunch: 2 meals, 1 task done');
  assert.equal((await S.automations.runs()).filter((r) => r.ruleId !== 'AUT-007').length, 0, 'the items it ticked did not start another rule');
  await S.automations.undo(run.id); assert.deepEqual(f.items.diet.map((x) => x.done), [false, false]); assert.equal(f.items.tasks[0].done, false);
  await S.tick(D, lunch.id, true, { source: 'auto:meals' }); await settle(); assert.equal((await S.automations.runs()).filter((r) => r.ruleId === 'AUT-007').length, 1);
});
test('AUT-006: focus minutes tick the focus block; AUT-041: wake and sleep ask once, then follow', async () => {
  const S = setup({ hhmm: '11:00' }); await S.useRoutine();
  await S.store.create('focusSessions', { date: D, minutes: 30 }, { id: 'f1' });
  S.bus.emit('focus.ended', { minutes: 30, source: 'timer' }); await settle();
  assert.equal((await S.automations.runs()).length, 0);              // the Work block is not a focus block by name
  await S.saveDay('Monday', [{ start: '10:00', end: '12:00', activity: 'Deep work' }, { start: '21:00', end: '22:00', activity: 'Wind down' }]);
  S.bus.emit('focus.ended', { minutes: 30, source: 'timer' }); await settle(); assert.equal((await blockNamed(S, 'Deep work')).done, true);
  const r = await S.automations.run('AUT-041', { date: D }, D); assert.ok(r.proposal); assert.match(r.proposal.text, /up 09:30, bed 22:00/);
  const a = await S.automations.accept(r.proposal.id); assert.ok(a.run); assert.deepEqual(S.log.filter((x) => x[0] === 'day.shapeChanged').pop()[1], { date: D, wake: '09:30', sleep: '22:00' });
  assert.equal((await S.settings()).followDay.wake, 570); assert.equal((await S.automations.run('AUT-041', { date: D }, D + 'b')).skipped, 'nothing');
  await S.automations.undo(a.run.id); assert.equal((await S.settings()).followDay, null);
});
test('the port other apps call: tick, untick, move, free slots, blocks, wake and sleep', async () => {
  const S = setup(); await S.useRoutine(); const lunch = await blockNamed(S, 'Lunch'), p = S.port;
  const tok = await p.tick({ blockId: lunch.id, date: D, status: 'eaten' }); assert.equal((await blockNamed(S, 'Lunch')).done, true); await p.untick(tok); assert.equal((await blockNamed(S, 'Lunch')).done, false);
  await p.setBlock(D, lunch.id, true, 'auto:tasks'); assert.equal((await blockNamed(S, 'Lunch')).source, 'auto:tasks');
  const mv = await p.moveBlock({ blockId: lunch.id, date: D }, { start: 13 * 60 + 30 }); assert.equal(mv.ok, true); assert.equal((await blockNamed(S, 'Lunch')).startHM, '13:30'); await mv.undo(); assert.equal((await blockNamed(S, 'Lunch')).startHM, '12:30');
  assert.equal((await p.moveBlock({ blockId: 'zzz', date: D }, { start: 600 })).ok, false);
  assert.ok((await p.freeSlots(D, { minutes: 20 })).length); assert.equal((await p.blocks(D)).length, 8); assert.deepEqual(await p.wakeSleep(D), { wake: '06:30', sleep: '22:00' });
});
test('shown sources (AUT-018..023) can be switched off', async () => {
  const S = setup({ deps: { sources: [{ id: 'bills', app: 'budget', label: 'Budget', items: async () => [{ id: 'b1', title: 'Rent due', start: '09:00', end: '09:30' }] }] } }); await S.useRoutine();
  assert.ok((await S.day(D)).items.some((i) => i.title === 'Rent due')); await S.automations.setShow('bills', false); assert.ok(!(await S.day(D)).items.some((i) => i.title === 'Rent due'));
  const shows = await S.automations.shows(); assert.equal(shows.find((x) => x.source === 'bills').on, false); assert.equal(shows.length, 6);
});

// ---------- sync torture: 3 devices, 1000 random edits, 10 runs, zero lost blocks ----------
test('three devices, 1000 random edits, 10 runs: no block is lost and every device ends the same', async () => {
  for (let run = 0; run < 10; run++) {
    const r = rng(900 + run), server = createMemoryServer({ clock: () => 1000 }), dev = ['a', 'b', 'c'].map((u) => setup({ uid: 'alex', server, kv: undefined, wire: false }));
    await dev[0].useRoutine(); await settle();
    const days = ['2026-12-14', '2026-12-15', '2026-12-16']; const ids = {}; for (const d of days) ids[d] = (await dev[0].day(d)).blocks.map((b) => b.id);
    for (let i = 0; i < 100; i++) {
      const S = pick(r, dev), d = pick(r, days), id = pick(r, ids[d]), k = r();
      if (k < 0.6) await S.tick(d, id, r() < 0.5, { force: true }); else if (k < 0.85) await S.moveBlock(d, id, { start: int(r, 6, 20) * 60 + int(r, 0, 11) * 5 }); else if (k < 0.95) await S.addEvent({ title: 'E' + i, date: d, start: '10:00', end: '10:30' }); else { const s = (await S.eventsAll())[0]; if (s) await S.removeEvent(String(s.id)); }
      if (i % 10 === 0) await settle();
    }
    await settle();
    for (const d of days) { const views = await Promise.all(dev.map((S) => S.day(d))); for (const v of views) assert.deepEqual(v.blocks.map((b) => b.id).sort(), ids[d].slice().sort(), 'a block was lost on ' + d); const sig = views.map((v) => JSON.stringify(v.items.map((x) => [x.id, x.startHM, x.done]))); assert.equal(new Set(sig).size, 1, 'devices differ on ' + d + ' run ' + run); }
  }
});
