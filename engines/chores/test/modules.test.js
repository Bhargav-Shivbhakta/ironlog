// The new modules: library, merge, fair share, reminders, fitting, extras, the three insight cards. Made-up data only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as lib from '../library.js';
import { planMerge, undoToken, findDuplicates, oldTurn } from '../merge.js';
import * as fair from '../fair.js';
import { planDay, dueNowReminders, toMin, fromMin } from '../remind.js';
import { fitIntoFreeTime, morningList, cantDoChoices, firstSlot, skipUntil } from '../fit.js';
import { onHold, validHold, holdFromTrips, roomMeter, learnedMinutes, heavyDayShift, groceryLines, cleanOf } from '../extras.js';
import { statusFor } from '../rules.js';
import { CHORES_DEFS, insightData } from '../insights.js';
import { createInsights } from '../../insights/engine.js';
import { rng, randomChores, randomHistory, PEOPLE, addDaysUTC } from './fixtures.js';

const TODAY = '2026-12-14';       // a Monday
const P = ['alex', 'sam'];
const c = (id, o = {}) => ({ id, name: id, freqType: 'daily', assignedTo: ['alex'], lastCompleted: null, estimatedMinutes: 10, ...o });

// ---------------- library and room setup ----------------
test('library: every template has steps, minutes, effort, supplies, a room that exists; ids are unique', () => {
  const rooms = new Set(lib.ROOMS.map((r) => r.id)), seen = new Set();
  assert.ok(lib.TEMPLATES.length >= 50);
  for (const t of lib.TEMPLATES) { assert.ok(rooms.has(t.room), t.id); assert.ok(!seen.has(t.id), 'dup ' + t.id); seen.add(t.id); assert.ok(t.steps.length >= 2 && t.steps.every((s) => s.length > 3), t.id); assert.ok(t.minutes > 0 && t.every >= 1 && [1, 2, 3].includes(t.effort), t.id); assert.ok(Array.isArray(t.supplies)); }
  for (const r of lib.ROOMS) assert.ok(lib.TEMPLATES.some((t) => t.room === r.id), 'room without chores: ' + r.id);
});
test('room setup: tick rooms and chores appear; a room\'s toggle and the "has a" toggles add the rest', () => {
  const base = lib.preview({ rooms: ['kitchen', 'bathroom'], people: P, today: TODAY });
  assert.deepEqual(base.groups.map((g) => g.room), ['kitchen', 'bathroom', 'home'], 'whole home always');
  assert.ok(!base.chores.some((x) => /pet/i.test(x.name)) && !base.chores.some((x) => x.room === 'Bedroom'));
  assert.ok(lib.preview({ rooms: ['kitchen'], flags: ['pet'], people: P, today: TODAY }).chores.some((x) => x.name === 'Wash the pet bowls'));
  assert.equal(lib.preview({ rooms: ['kids'], people: P, today: TODAY }).chores.some((x) => x.room === 'Kids\u2019 room'), false, 'the kids\u2019 room needs "has kids"');
  assert.equal(lib.preview({ rooms: ['kids'], flags: ['kids'], people: P, today: TODAY }).chores.some((x) => x.room === 'Kids\u2019 room'), true);
  assert.equal(lib.preview({ rooms: ['balcony'], flags: ['balcony'], people: P, today: TODAY }).groups[0].label, 'Balcony');
});
test('room setup: every chore is complete, split fairly, first round spread over the week, levels change the rhythm', () => {
  const all = lib.preview({ rooms: lib.ROOMS.map((r) => r.id), flags: ['pet', 'kids', 'balcony', 'plants'], people: P, today: TODAY });
  assert.equal(all.count, lib.TEMPLATES.length);
  for (const x of all.chores) { assert.ok(x.assignedTo.length === 1 && P.includes(x.assignedTo[0])); assert.ok(x.instructions.includes('\u2192') && x.estimatedMinutes > 0 && x.category && x.room && x.libraryId); assert.ok(['daily', 'everyNDays'].includes(x.freqType)); }
  const gap = Math.abs(all.perPerson.alex - all.perPerson.sam) / (all.perPerson.alex + all.perPerson.sam); assert.ok(gap < 0.1, 'split within 10%: ' + JSON.stringify(all.perPerson));
  const first = all.chores.filter((x) => x.dueOverride).map((x) => x.dueOverride); assert.ok(new Set(first).size >= 5, 'not everything is due on day one');
  assert.ok(first.every((d) => d >= TODAY && d <= addDaysUTC(TODAY, 6)));
  const rhythm = (lv) => lib.preview({ rooms: ['kitchen'], level: lv, people: P, today: TODAY }).chores.find((x) => x.libraryId === 'k-floor');
  assert.deepEqual([rhythm('light').freqDays, rhythm('normal').freqDays, rhythm('thorough').freqDays], [11, 7, 4]);
  assert.equal(lib.preview({ rooms: ['kitchen'], level: 'thorough', people: P, today: TODAY }).chores.find((x) => x.libraryId === 'k-counters').freqType, 'daily');
});
test('room setup: a second run adds nothing that is already there; unticked chores are left out', () => {
  const a = lib.preview({ rooms: ['kitchen'], people: P, today: TODAY }), again = lib.preview({ rooms: ['kitchen', 'bathroom'], people: P, today: TODAY, existing: a.chores });
  assert.ok(again.chores.every((x) => !a.chores.some((y) => y.libraryId === x.libraryId)) && again.count > 0);
  const skip = lib.preview({ rooms: ['kitchen'], people: P, today: TODAY, skip: ['k-oven', 'k-fridge'] }); assert.equal(skip.count, a.count - 2);
  const typed = lib.preview({ rooms: ['kitchen'], people: P, today: TODAY, existing: [{ name: 'Wash the dishes' }] }); assert.ok(!typed.chores.some((x) => x.name === 'Wash the dishes'), 'a chore typed by hand is not doubled');
});
// ---------------- merge ----------------
const OLD = { alex: { chores: [{ id: 'o1', title: 'Take out bins', weekdays: [1, 4] }, { id: 'o2', title: 'Wipe the stairs', weekdays: [6], rotates: true, rotateStart: '2026-11-28' }, { id: 'o3', title: 'Plants', weekdays: [2], shared: true }, { id: 'bad' }], log: { 'o1:2026-12-07': { done: true, by: 'alex' }, 'o1:2026-12-11': { done: true, by: 'alex' }, 'o2:2026-12-12': { done: true, by: 'alex' } } },
  sam: { chores: [{ id: 'q1', title: 'Take out bins', weekdays: [1, 4] }, { id: 'q3', title: 'Plants', weekdays: [2], shared: true }], log: { 'q1:2026-12-10': { done: true, by: 'sam' } } } };
test('merge: the same chore in both old lists becomes one; linked or same-named household chores are matched, not copied; nothing counted twice', () => {
  const chores = [c('bins', { name: 'Take out the bins', freqType: 'specificDays', days: [1, 4], assignedTo: ['alex'], links: [{ profile: 'alex', scheduleChoreId: 'o1' }], lastCompleted: '2026-12-07' })], history = [{ id: 'h1', choreId: 'bins', date: '2026-12-07', task: 'Take out the bins', by: 'alex' }];
  const p = planMerge({ chores, history, schedule: OLD, people: P, today: TODAY });
  assert.equal(p.unreadable, 1, 'the entry with no title is reported, not guessed');
  assert.deepEqual(p.matched.map((m) => m.choreId), ['bins'], 'matched by the link');
  assert.deepEqual(p.created.map((x) => x.name).sort(), ['Plants', 'Wipe the stairs']);
  assert.ok(p.linkAdds.some((l) => l.choreId === 'bins' && l.profile === 'sam' && l.scheduleChoreId === 'q1'), 'the partner\'s old copy is linked too');
  const doneBins = p.completions.filter((h) => h.choreId === 'bins').map((h) => h.date).sort();
  assert.deepEqual(doneBins, ['2026-12-10', '2026-12-11'], '12-07 was already in the log: skipped, not counted twice');
  assert.equal(p.summary.skippedDuplicates, 1);
  const plants = p.created.find((x) => x.name === 'Plants'); assert.deepEqual(plants.assignedTo, P, 'a shared one is for both'); assert.equal(p.linkAdds.filter((l) => l.choreId === plants.id).length, 2);
  const stairs = p.created.find((x) => x.name === 'Wipe the stairs'); assert.equal(stairs.rotationEnabled, true); assert.deepEqual(stairs.assignedTo, [oldTurn(OLD.alex.chores[1], TODAY, P)]);
  assert.equal(p.lastCompleted.bins, '2026-12-11');
  assert.deepEqual(planMerge({ chores, history, schedule: OLD, people: P, today: TODAY }), p, 'deterministic');
});
test('merge: an unlinked household chore with the same words is linked (as the live "suggested match" does)', () => {
  const p = planMerge({ chores: [c('stairs', { name: 'Wipe the stairs', assignedTo: ['alex'] })], history: [], schedule: { alex: OLD.alex, sam: { chores: [], log: {} } }, people: P, today: TODAY });
  assert.ok(!p.created.some((x) => x.name === 'Wipe the stairs')); assert.ok(p.linkAdds.some((l) => l.choreId === 'stairs' && l.scheduleChoreId === 'o2'));
  assert.deepEqual(findDuplicates([c('a', { name: 'Mop floor' }), c('b', { name: 'mop  FLOOR' }), c('d', { name: 'Mop floor', freqType: 'everyNDays', freqDays: 5 })]), [['a', 'b']]);
  const t = undoToken(p, [c('stairs', { lastCompleted: '2026-12-01' })]); assert.equal(t.lastBefore.stairs, '2026-12-01');
});
// ---------------- fair share ----------------
function monthOf(seed, today = TODAY) {
  const r = rng(seed), chores = randomChores(r, today, 12, P).map((x, i) => ({ ...x, estimatedMinutes: 5 + (i % 4) * 10, effort: 1 + (i % 3) }));
  return { chores, history: randomHistory(r, chores, today, 90, P).filter((h) => !h.kind) };
}
test('fair share: 50 fixed four-week histories: shares add up, points add up, order does not matter, a shared job is split', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const { chores, history } = monthOf(seed), s = fair.share(history, chores, P, TODAY);
    const inWindow = history.filter((h) => h.date >= s.from && h.date <= TODAY);
    const expected = inWindow.reduce((a, h) => a + fair.pointsOf(h, Object.fromEntries(chores.map((x) => [x.id, x]))), 0);
    assert.ok(Math.abs(s.total - expected) <= 2, 'points: ' + s.total + ' vs ' + expected);
    if (s.total) assert.ok(Math.abs(s.rows.reduce((a, r) => a + r.share, 0) - 1) < 1e-9);
    assert.deepEqual(fair.share(history.slice().reverse(), chores, P, TODAY), s, 'order independent');
    assert.equal(s.weeks.length, 4); assert.equal(s.weeks[3].to, TODAY);
  }
});
test('fair share: effort counts, not the number of jobs; points saved with a record do not change when the chore later does', () => {
  const chores = [c('big', { estimatedMinutes: 60, effort: 3 }), c('small', { estimatedMinutes: 5, effort: 1 })];
  const h = (id, who, d, n) => ({ id: id + d + n, choreId: id, date: d, task: id, by: who });
  const hist = [h('big', 'alex', '2026-12-10', 1), h('small', 'sam', '2026-12-10', 1), h('small', 'sam', '2026-12-11', 1), h('small', 'sam', '2026-12-12', 1)];
  const s = fair.share(hist, chores, P, TODAY); assert.ok(s.rows[0].share > 0.8, 'one big job outweighs three small ones'); assert.equal(s.heaviest, 'alex'); assert.equal(s.even, false);
  assert.equal(fair.pointsOf({ choreId: 'big', points: 12 }, { big: chores[0] }), 12);
  const two = fair.loads([{ ...h('big', 'alex & sam', '2026-12-10', 2), by: 'alex & sam' }], chores, P, '2026-12-01', TODAY); assert.equal(two.alex.points, two.sam.points);
  assert.equal(fair.share([], chores, P, TODAY).total, 0); assert.equal(fair.shareLine(fair.share([], chores, P, TODAY), 'alex'), 'Nothing done yet');
  assert.equal(fair.shareLine(s, 'alex', (x) => x.toUpperCase()), 'You ' + Math.round(s.rows[0].share * 100) + '% \u00b7 SAM ' + Math.round(s.rows[1].share * 100) + '%');
});
test('fair rotation: less load gets the turn; a tie alternates; 50 histories always name someone with no more than the other', () => {
  const L = (a, b) => ({ alex: { points: a }, sam: { points: b } });
  assert.equal(fair.nextTurn(P, L(100, 40)), 'sam'); assert.equal(fair.nextTurn(P, L(40, 100)), 'alex');
  assert.equal(fair.nextTurn(P, L(100, 98), 'alex'), 'sam', 'a tie: not the one who just had a turn'); assert.equal(fair.nextTurn(P, L(100, 98), 'sam'), 'alex');
  assert.equal(fair.nextTurn(P, L(0, 0)), 'alex'); assert.equal(fair.nextTurn(P, L(0, 0), 'alex'), 'sam');
  for (let seed = 1; seed <= 50; seed++) { const { chores, history } = monthOf(seed), l = fair.loads(history, chores, P, '2026-11-17', TODAY), n = fair.nextTurn(P, l, 'alex'); const other = P.find((p) => p !== n); assert.ok(l[n].points <= l[other].points * 1.05 + 1, `seed ${seed}`); }
});
test('fair rotation needs both people: propose, accept, decline, go back; strangers cannot', () => {
  let r = fair.newRotation();
  assert.equal(fair.acceptFair(r, 'sam', P).error, 'no-proposal'); assert.equal(fair.proposeFair(r, 'eve', P, 1).error, 'not-in-household');
  r = fair.proposeFair(r, 'alex', P, 1).rotation; assert.deepEqual([r.mode, r.proposedBy, r.accepted], ['turns', 'alex', { alex: true }]);
  assert.equal(fair.acceptFair(r, 'eve', P).error, 'not-in-household');
  assert.equal(fair.acceptFair(r, 'alex', P).started, false, 'saying yes twice is still one yes');
  const on = fair.acceptFair(r, 'sam', P); assert.equal(on.started, true); assert.equal(fair.isFair(on.rotation), true);
  assert.equal(fair.proposeFair(on.rotation, 'sam', P, 2).error, 'already-fair');
  assert.equal(fair.isFair(fair.backToTurns(on.rotation)), false);
  assert.deepEqual(fair.declineFair(r).accepted, {}); assert.equal(fair.declineFair(on.rotation).mode, 'fair', 'declining an old proposal changes nothing once it runs');
  assert.deepEqual(fair.swapTurn({ rotationMembers: P, assignedTo: ['alex'], rotationIndex: 0 }).assignedTo, ['sam']);
  assert.deepEqual(fair.fairViewFor(true, { total: 5 }), { hidden: true }); assert.equal(fair.fairViewFor(false, { total: 5 }).total, 5);
});
// ---------------- reminders ----------------
test('reminders: before and after the due time; quiet if done, moved, on hold, or not yours', () => {
  const chores = [c('bins', { dueTime: '18:00' }), c('plants'), c('late', { freqType: 'everyNDays', freqDays: 2, lastCompleted: '2026-12-10' }), c('done', { lastCompleted: TODAY, dueTime: '08:00' }), c('moved', { snoozedUntil: '2026-12-16', dueTime: '08:00' }), c('hers', { assignedTo: ['sam'], dueTime: '08:00' })];
  const plan = planDay(chores, { who: 'alex', today: TODAY, nameOf: (x) => x });
  const k = (kind, id) => plan.find((r) => r.kind === kind && (r.choreId === id || (r.choreIds || []).includes(id)));
  assert.equal(k('before', 'bins').at, '17:30', '30 minutes before its time'); assert.equal(k('before', 'plants').at, '09:00', 'no time: 09:00');
  assert.equal(k('after', 'bins').at, '20:00', 'two hours after its time'); assert.equal(k('evening', 'plants').at, '20:00', 'one evening line for what is still open');
  assert.equal(k('before', 'late'), undefined, 'a chore that is days late gets the evening line, not a heads-up'); assert.ok(k('evening', 'late'));
  for (const id of ['done', 'moved', 'hers']) assert.ok(!plan.some((r) => r.choreId === id || (r.choreIds || []).includes(id)), id + ' stays quiet');
  assert.ok(plan.every((r, i) => !i || plan[i - 1].at <= r.at), 'in time order');
  assert.equal(planDay(chores, { who: 'alex', today: TODAY, settings: { before: { on: false }, after: { on: false } } }).length, 0, 'both can be switched off');
});
test('reminders: quiet hours move or drop a reminder; a chore that was planned into a slot is reminded at that slot; the fixed key makes two devices send one', () => {
  const p = planDay([c('early', { dueTime: '07:10' }), c('night', { dueTime: '23:50' }), c('slot', { plannedAt: { date: TODAY, start: '15:00', end: '15:20' }, dueTime: '08:00' })], { who: 'alex', today: TODAY });
  assert.equal(p.find((r) => r.choreId === 'early' && r.kind === 'before').at, '07:00', 'before 07:00 moves to the end of quiet hours');
  assert.ok(!p.some((r) => r.choreId === 'night' && r.kind === 'after'), 'an "after" reminder past bedtime is dropped');
  assert.equal(p.find((r) => r.choreId === 'slot' && r.kind === 'before').at, '14:30');
  assert.deepEqual(p.map((r) => r.key), planDay([c('early', { dueTime: '07:10' }), c('night', { dueTime: '23:50' }), c('slot', { plannedAt: { date: TODAY, start: '15:00', end: '15:20' }, dueTime: '08:00' })], { who: 'alex', today: TODAY }).map((r) => r.key));
  assert.equal(fromMin(toMin('09:05') + 70), '10:15');
});
test('reminders at fire time: asked again whether the chore is still open; sent ones are not sent twice', () => {
  const chores = [c('a', { dueTime: '12:00' })], plan = planDay(chores, { who: 'alex', today: TODAY }), at = (m) => dueNowReminders(plan, chores, { who: 'alex', today: TODAY, nowMin: m });
  assert.deepEqual(at(11 * 60 + 30).map((r) => r.kind), ['before']); assert.deepEqual(at(9 * 60), []);
  assert.deepEqual(dueNowReminders(plan, [{ ...chores[0], lastCompleted: TODAY }], { who: 'alex', today: TODAY, nowMin: 11 * 60 + 30 }), [], 'done in the meantime: quiet');
  assert.deepEqual(dueNowReminders(plan, chores, { who: 'alex', today: TODAY, nowMin: 11 * 60 + 30, sent: [plan[0].key] }), []);
});
// ---------------- fitting, morning list, can't do ----------------
test('fit into free time: earliest slots, overdue first, in time for its own time, what does not fit is left', () => {
  const chores = [c('a', { estimatedMinutes: 30 }), c('b', { estimatedMinutes: 20, freqType: 'everyNDays', freqDays: 1, lastCompleted: '2026-12-10' }), c('t', { estimatedMinutes: 15, dueTime: '12:00' }), c('z', { estimatedMinutes: 90 }), c('x', { assignedTo: ['sam'] })];
  const f = fitIntoFreeTime(chores, { who: 'alex', today: TODAY, nowMin: 9 * 60 + 40, freeSlots: [{ start: '12:00', end: '13:00' }, { start: '09:00', end: '10:30' }, { start: '18:00', end: '19:00' }] });
  assert.deepEqual(f.placed.map((p) => [p.choreId, p.start]), [['b', '09:40'], ['t', '10:05'], ['a', '12:00']].sort((x, y) => x[1].localeCompare(y[1])).map((x) => x), 'overdue b first, t before noon');
  assert.deepEqual(f.left, ['z']); assert.equal(f.minutes, 65); assert.match(f.line, /^3 chores, 65 min, fits this morning$/);
  assert.equal(fitIntoFreeTime(chores, { who: 'alex', today: TODAY, nowMin: 0, freeSlots: [] }).placed.length, 0);
  assert.deepEqual(firstSlot([{ start: '10:00', end: '10:10' }, { start: '11:00', end: '12:00' }], 30, 0), { start: '11:00', end: '11:30', gap: 5 });
});
test('morning list: yours, minutes, who has what; with fair rotation on, shared and unowned jobs go to the lighter person', () => {
  const chores = [c('mine', { estimatedMinutes: 20 }), c('hers', { assignedTo: ['sam'], estimatedMinutes: 40, effort: 3 }), c('both1', { assignedTo: P, estimatedMinutes: 30 }), c('both2', { assignedTo: P, estimatedMinutes: 10 })];
  const plain = morningList(chores, { who: 'alex', people: P, today: TODAY });
  assert.deepEqual([plain.mine.sort(), plain.minutes], [['both1', 'both2', 'mine'], 60], 'a shared job is in both lists today');
  const f = morningList(chores, { who: 'alex', people: P, today: TODAY, fairOn: true, load: { alex: { points: 0 }, sam: { points: 0 } } });
  assert.deepEqual(f.mine.sort(), ['both1', 'both2', 'mine'].filter((x) => f.assign[x] === 'alex' || x === 'mine').sort()); assert.equal(f.split.alex + f.split.sam, 4, 'each job has exactly one owner'); assert.ok(f.split.alex >= 1 && f.split.sam >= 1);
  assert.equal(f.assign.both1, 'alex', 'sam already has the big one, so the biggest shared one goes to alex');
  const g = morningList(chores, { who: 'alex', people: P, today: TODAY, fairOn: true, load: { alex: { points: 900 }, sam: { points: 0 } } }); assert.equal(g.assign.both1, 'sam', 'alex did a lot this month');
  assert.match(morningList([c('x', { estimatedMinutes: 15 })], { who: 'alex', people: P, today: TODAY, freeSlots: [{ start: '13:00', end: '14:00' }], nowMin: 9 * 60 }).line, /^1 chore, 15 min, fits after lunch$/);
  assert.equal(morningList([], { who: 'alex', people: P, today: TODAY }).line, '');
});
test('can\'t do it: three ready choices, best first', () => {
  const ch = c('v', { freqType: 'everyNDays', freqDays: 7, lastCompleted: '2026-12-07', estimatedMinutes: 20 }), ctx = { who: 'alex', partner: 'sam', partnerName: 'Sam', today: TODAY, nowMin: 600, freeSlots: [{ start: '15:00', end: '16:00' }], minutesLeft: { alex: 60, sam: 55 } };
  assert.deepEqual(cantDoChoices(ch, ctx).map((o) => o.id), ['slot', 'pass', 'skip']); assert.equal(cantDoChoices(ch, ctx)[0].label, 'Today at 3:00 PM');
  assert.deepEqual(cantDoChoices(ch, { ...ctx, freeSlots: [] }).map((o) => o.id), ['tomorrow', 'pass', 'skip']);
  assert.deepEqual(cantDoChoices(ch, { ...ctx, minutesLeft: { alex: 90, sam: 20 } }).map((o) => o.id), ['pass', 'slot', 'skip'], 'the partner is much lighter: pass first');
  assert.deepEqual(cantDoChoices({ ...ch, freqType: 'daily' }, ctx).map((o) => o.id), ['slot', 'skip', 'pass'], 'skipping a daily chore costs little');
  assert.deepEqual(cantDoChoices(ch, { ...ctx, partner: null }).map((o) => o.id), ['slot', 'skip']);
  assert.equal(skipUntil(ch, TODAY), '2026-12-21'); assert.equal(skipUntil(c('d'), TODAY), '2026-12-15'); assert.equal(skipUntil(c('n', { freqType: 'asNeeded' }), TODAY), '2026-12-21');
});
// ---------------- extras ----------------
test('vacation hold: nothing is due during it; what came due during it is due the day after', () => {
  const hold = { from: '2026-12-16', to: '2026-12-20' }, daily = c('d', { lastCompleted: '2026-12-15' }), far = c('f', { freqType: 'everyNDays', freqDays: 30, lastCompleted: '2026-12-01' }), s = (x, t) => statusFor(x, t, { hold });
  assert.deepEqual(['2026-12-15', '2026-12-16', '2026-12-20', '2026-12-21', '2026-12-22'].map((t) => s({ ...daily, lastCompleted: '2026-12-14' }, t)), ['today', 'upcoming', 'upcoming', 'today', 'overdue']);
  assert.equal(s(far, '2026-12-18'), 'upcoming'); assert.equal(s(far, '2026-12-31'), 'today', 'due 12-31, after the hold: unchanged');
  assert.equal(s(c('asn', { freqType: 'asNeeded' }), '2026-12-18'), 'asneeded');
  assert.deepEqual([onHold(hold, '2026-12-16'), onHold(hold, '2026-12-21'), onHold(null, TODAY)], [true, false, false]);
  assert.equal(validHold('2026-12-20', '2026-12-16', TODAY).error, 'The end is before the start'); assert.equal(validHold('2026-12-01', '2026-12-05', TODAY).error, 'That break is already over'); assert.ok(validHold(TODAY, TODAY, TODAY).hold);
  assert.equal(holdFromTrips([{ from: '2026-12-26', to: '2026-12-31', title: 'Trip' }, { from: '2026-12-20', to: '2026-12-20', title: 'Day out' }], null, TODAY).title, 'Trip'); assert.equal(holdFromTrips([{ from: '2026-12-26', to: '2026-12-31' }], { from: '2026-12-25', to: '2027-01-01' }, TODAY), null);
});
test('room meter: rooms fade as days pass; the worst room is "do next"', () => {
  const chores = [c('k1', { room: 'Kitchen', freqType: 'everyNDays', freqDays: 4, lastCompleted: TODAY }), c('k2', { room: 'Kitchen', freqType: 'everyNDays', freqDays: 4, lastCompleted: '2026-12-13' }), c('b1', { room: 'Bathroom', freqType: 'everyNDays', freqDays: 4, lastCompleted: '2026-12-02' }), c('n', { room: 'Bathroom', freqType: 'asNeeded' })];
  const m = roomMeter(chores, TODAY); assert.deepEqual(m.rooms.map((r) => [r.name, r.label]), [['Bathroom', 'Overdue'], ['Kitchen', 'Fresh']]); assert.equal(m.doNext.next, 'b1');
  assert.equal(cleanOf(c('x', { freqType: 'everyNDays', freqDays: 10, lastCompleted: '2026-12-04' }), TODAY), 0.5, 'due today = half clean'); assert.equal(cleanOf(c('y', { freqType: 'asNeeded' }), TODAY), null);
});
test('learned time: needs three real durations, then the median; only a clear difference is offered', () => {
  const run = (d, took) => ({ choreId: 'a', date: d, took }), ch = c('a', { estimatedMinutes: 10 });
  assert.equal(learnedMinutes(ch, [run('2026-12-01', 30), run('2026-12-02', 30)]), null);
  assert.deepEqual(learnedMinutes(ch, [run('2026-12-01', 30), run('2026-12-02', 25), run('2026-12-03', 32)]), { minutes: 30, from: 10, runs: 3 });
  assert.equal(learnedMinutes(ch, [run('2026-12-01', 11), run('2026-12-02', 9), run('2026-12-03', 10)]), null, 'close to the estimate: leave it');
});
test('heavy day: your biggest jobs due today are offered to your partner, two at most', () => {
  const chores = [c('v', { estimatedMinutes: 30 }), c('m', { estimatedMinutes: 25, effort: 3 }), c('w', { estimatedMinutes: 40, effort: 3 }), c('small', { estimatedMinutes: 5 }), c('hers', { assignedTo: ['sam'], estimatedMinutes: 60 }), c('passed', { estimatedMinutes: 60, passedBy: { by: 'sam' } })];
  assert.deepEqual(heavyDayShift(chores, { who: 'alex', partner: 'sam', today: TODAY }), [{ choreId: 'w', to: 'sam' }, { choreId: 'm', to: 'sam' }]);
  assert.deepEqual(groceryLines([c('a', { suppliesList: ['Soap', 'Cloth'] }), c('b', { supplies: 'Mop and bucket' }), c('c', { supplies: 'Soap, Gloves' })], ['a', 'b', 'c', 'zz'], ['cloth']), ['Soap', 'Mop', 'bucket', 'Gloves']);
});
// ---------------- insight cards ----------------
test('insight cards C1 to C3: plain advice, within the wording rules, numbers behind Why, need data first', () => {
  const eng = createInsights(CHORES_DEFS), run = (d) => eng.run(d, { today: TODAY, viewer: 'alex', owner: 'alex' });
  const chores = [c('big', { estimatedMinutes: 40, effort: 3, freqType: 'everyNDays', freqDays: 3, lastCompleted: TODAY }), c('small', { estimatedMinutes: 5, assignedTo: ['sam'], freqType: 'everyNDays', freqDays: 7, lastCompleted: TODAY })];
  const h = (id, who, d) => ({ id: id + who + d, choreId: id, date: d, task: id, by: who });
  const hist = []; for (let i = 0; i < 28; i += 3) hist.push(h('big', 'alex', addDaysUTC(TODAY, -i))); for (let i = 0; i < 28; i += 7) hist.push(h('small', 'sam', addDaysUTC(TODAY, -i)));
  const nameOf = (x) => ({ alex: 'Alex', sam: 'Sam' }[x]), data = (hs) => insightData({ chores, history: hs, people: P, me: 'alex', today: TODAY, nameOf });
  const cards = run(data(hist)); assert.equal(cards.length, 3);
  const c1 = cards.find((x) => x.id === 'C1'); assert.ok(!c1.needs); assert.equal(c1.headline, 'You are doing more of the chores.'); assert.equal(c1.support, 'Hand one to Sam?'); assert.equal(c1.action.label, 'Swap two chores'); assert.ok(c1.why.numbers.some((n) => /%/.test(n.value)), 'percent only behind Why');
  assert.ok(!/\d/.test(c1.headline + c1.support), 'no digits on the face');
  const flip = run({ ...data(hist), me: 'sam' }).find((x) => x.id === 'C1'); assert.equal(flip.headline, 'Alex is doing more of the chores.');
  assert.match(run(data(hist.filter((x) => x.date > addDaysUTC(TODAY, -8)))).find((x) => x.id === 'C1').needs, /more week/);
  assert.equal(run(data([])).find((x) => x.id === 'C1').needs, 'A few finished chores');
  const c3 = cards.find((x) => x.id === 'C3'); assert.ok(['top', 'near', 'pile'].includes(c3.outcome));
  const slow = []; for (let w = 0; w < 5; w++) slow.push(h('bath', 'alex', addDaysUTC(TODAY, -w * 12)));
  const bath = c('bath', { name: 'Clean the bathroom', freqType: 'everyNDays', freqDays: 7, lastCompleted: TODAY });
  const c2 = run(insightData({ chores: [bath, ...chores], history: [...slow, ...hist], people: P, me: 'alex', today: TODAY, nameOf })).find((x) => x.id === 'C2'); assert.equal(c2.headline, 'Clean the bathroom keeps running late.'); assert.equal(c2.action.label, 'Move it to the weekend');
  assert.equal(cards.find((x) => x.id === 'C2').outcome, 'fine');
  const partnerEng = eng.run(data(hist), { today: TODAY, viewer: 'sam', owner: 'alex', levelOf: () => 'view' }); assert.equal(partnerEng.length, 3, 'household data: the partner may see the cards');
});

test('fair rotation works for any household size: three members must all agree', async () => {
  const { proposeFair, acceptFair, isFair } = await import('../fair.js');
  const ppl = ['a', 'b', 'c'];
  let r = proposeFair({ mode: 'turns', accepted: {} }, 'a', ppl, 1).rotation;
  let x = acceptFair(r, 'b', ppl); assert.equal(x.started, false); assert.equal(isFair(x.rotation), false);
  x = acceptFair(x.rotation, 'c', ppl); assert.equal(x.started, true); assert.equal(isFair(x.rotation), true);
  assert.equal(proposeFair({ mode: 'turns', accepted: {} }, 'z', ppl, 1).error, 'not-in-household');
});
