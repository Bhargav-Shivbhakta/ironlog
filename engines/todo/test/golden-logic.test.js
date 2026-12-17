// Golden: repeat dates, labels, waiting, views, order, hand-over, "often", load, chains, ticking and new tasks: same answers as the live assets/todo-core.js on seeded random inputs, in four zones.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { live, haveLive, ZONES, inZone } from './live.js';
import { dayLabel, addMonths } from '../dates.js';
import * as G from '../logic.js';
import { completion, reopening, newTask } from '../model.js';
import { parse } from '../parse.js';
import { J, rng, dateKeys, EDGES, makeTasks, items, repeatCompare, viewCompare } from './golden.js';

const L = haveLive ? live() : null;
test('repeat: every rule, 4 zones, month ends, leap day, clock changes: same date as the live app', { skip: !haveLive }, () => { const { n, bad } = repeatCompare(); assert.ok(n > 40000); assert.deepEqual(bad.slice(0, 3), []); });
test('months: the 31st plus a month is the last day, as live', { skip: !haveLive }, () => {
  inZone('UTC', () => { for (const d of [...EDGES, ...dateKeys(rng(3), 300)]) for (const k of [1, 2, 12, -1]) { const a = L.addMonths(d, k), b = addMonths(d, k); assert.equal(b, a, d + ' ' + k); } });
});
test('dayLabel: same words as live for 400 days around today, 4 zones', { skip: !haveLive }, () => {
  for (const zone of ZONES) inZone(zone, () => { for (const today of ['2026-12-14', '2026-03-08', '2026-09-27', '2028-02-29']) for (let i = -40; i < 40; i++) { const d = L.addDays(today, i); assert.equal(dayLabel(d, today), L.dayLabel(d, today), zone + ' ' + today + ' ' + i); } assert.equal(dayLabel('', '2026-12-14'), ''); });
});

test('waiting: openDeps, isBlocked, unlocks, wouldLoop, level, longest, owner, view: same as live', { skip: !haveLive }, () => {
  const r = rng(5);
  for (let s = 1; s <= 30; s++) {
    const all = makeTasks(s), ids = all.map((t) => t.id);
    for (const t of all) { assert.equal(J(G.openDeps(t, all).map((x) => x.id)), J(L.openDeps(t, all).map((x) => x.id))); assert.equal(G.isBlocked(t, all), L.isBlocked(t, all)); assert.equal(G.unlocks(t, all), L.unlocks(t, all)); assert.equal(G.level(all, t.id), L.level(all, t.id)); }
    for (let k = 0; k < 20; k++) { const a = ids[Math.floor(r() * ids.length)], b = ids[Math.floor(r() * ids.length)]; assert.equal(G.wouldLoop(all, a, b), L.wouldLoop(all, a, b)); }
    assert.equal(J(G.longest(all)), J(L.longest(all)));
    const its = items(all, r); for (const me of ['Anusha', 'Bhargav']) for (const it of its) assert.equal(G.owner(it, me), L.owner(it, me));
    assert.equal(J(G.view(all.slice(0, 5), all.slice(5, 9)).map((x) => [x.t.id, x.sh])), J(L.view(all.slice(0, 5), all.slice(5, 9)).map((x) => [x.t.id, x.sh])));
  }
});
test('showDue and score: same as live', { skip: !haveLive }, () => { const { n, bad } = viewCompare(); assert.ok(n > 10000); assert.deepEqual(bad.slice(0, 2), []); });
test('sortItems: smart, time and priority order equal live', { skip: !haveLive }, () => {
  const r = rng(13); for (let s = 1; s <= 30; s++) { const all = makeTasks(s), its = items(all.filter((t) => !t.done), r); for (const mode of ['smart', 'time', 'priority', undefined]) assert.equal(J(G.sortItems(its, mode, all, '2026-12-14').map((x) => x.t.id)), J(L.sortItems(its, mode, all, '2026-12-14').map((x) => x.t.id)), mode); }
});
test('often and load: same as live', { skip: !haveLive }, () => {
  const r = rng(21);
  for (let s = 1; s <= 30; s++) { const all = makeTasks(s, 60), its = items(all, r); assert.equal(J(G.often(its, 6)), J(L.often(its, '2026-12-14', 6))); assert.equal(J(G.load(its, '2026-12-14', 7)), J(L.load(its, '2026-12-14', 7))); }
});
test('ticking: the next occurrence and the un-tick equal live (repeat words, no due, month ends)', { skip: !haveLive }, () => {
  inZone('America/Los_Angeles', () => {
    for (const rep of ['daily', 'everyNDays', 'weekly', 'weekdays', 'monthly', 'none']) for (const due of [...EDGES, null]) {
      const mk = () => ({ id: 'x', title: 'Water', done: false, due, repeat: rep, freqDays: 4, subtasks: [{ id: 's', title: 'a', done: true }], priority: 2, tags: ['q'] });
      const arr = [mk()], res = L.complete(arr, 'x', 'Anusha', '2026-12-14'), t = mk(), mine = completion({ ...t, repeat: rep === 'none' ? null : rep, freqDays: 4 }, { who: 'Anusha', today: '2026-12-14', nowIso: 'x', newId: () => 'n' });
      assert.equal(!!mine.spawn, !!res.spawned, rep + ' ' + due); assert.equal(mine.patch.completedOn, arr[0].completedOn);
      if (res.spawned) { const sp = arr[1]; assert.equal(mine.spawn.due, sp.due); assert.equal(mine.spawn.priority, sp.priority); assert.deepEqual(mine.spawn.subtasks.map((s) => s.done), sp.subtasks.map((s) => s.done)); assert.deepEqual(mine.spawn.tags, sp.tags);
        const back = L.reopen(arr, 'x'); assert.equal(arr.length, 1); assert.equal(back.spawnedId, null); const re = reopening({ ...t, spawnedId: 'n' }, [{ ...t, spawnedId: 'n' }, { id: 'n', done: false }]); assert.equal(re.remove, 'n'); }
    }
  });
});
test('new task from parsed text: same fields as live newTask (title, day, time, priority, repeat, estimate, order links)', { skip: !haveLive }, () => {
  const lists = [{ id: 'home', name: 'Home' }];
  for (const text of ['Pay rent every month tomorrow 4pm !2 #home ~30m', 'Call dad', 'fix door someday', 'x every 3 days', 'start friday plan garden', 'water plants every other day']) {
    const now = new Date(2026, 11, 14, 9, 0), a = L.newTask(L.parse(text, { now, lists, me: 'Bhargav' }), { today: '2026-12-14', me: 'Bhargav', defaultToday: false, listId: L.parse(text, { now, lists, me: 'Bhargav' }).listId }), p = parse(text, { today: '2026-12-14', nowMin: 540, lists, me: 'Bhargav' }), b = newTask(p, { today: '2026-12-14', me: 'Bhargav', defaultToday: false });
    assert.equal(b.title, a.title); assert.equal(b.priority, a.priority); assert.equal(b.due, a.due); assert.equal(b.dueTime, a.dueTime); assert.equal(b.est || undefined, a.est); assert.equal(b.listId || 'personal', a.listId);
    assert.equal(b.repeat ? b.repeat.freq : 'none', a.repeat === 'none' ? 'none' : a.repeat === 'everyNDays' ? 'days' : a.repeat); if (a.repeat === 'everyNDays') assert.equal(b.repeat.every, a.freqDays);
  }
});
