// Noise guard for the new cross cards, recap, rank, and the adapters from records (a fake store) to cards.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStandard, recap, isRecapDay, rank, LAYOUT, DEFS } from '../index.js';
import { compute } from '../adapters/compute.js';
import { loadRecords, buildData } from '../adapters/index.js';
import { recapMetrics } from '../adapters/metrics.js';
import { choresInput, slippingInput, choreWeekInput, pledgeInput, groceryInput, budgetInput, monthInput, billsInput, savingInput } from '../adapters/home.js';
import { skinWeeks, skinChange, skinNights, tomorrowInput, clockInput, doneTasks, notesInput, calWeekInput } from '../adapters/day.js';
import { TODAY, rng } from './fixtures.js';
import { addDays } from '../../time/civil.js';

const eng = createStandard(), day = (i) => addDays(TODAY, -i);

test('noise: 200 seeded random series give X2 X4 X5 X7 X8 X10 no more than 1 card in 20 each', () => {
  const hits = { X2: 0, X4: 0, X5: 0, X7: 0, X8: 0, X10: 0 };
  for (let s = 1; s <= 200; s++) {
    const r = rng(s * 104729), daily = (n, f) => Array.from({ length: n }, (_, i) => ({ key: day(i + 1), value: f(i) }));
    const d = { series: {}, sleep: { nights: daily(60, () => 5 + r() * 3.5).map((p) => ({ date: p.key, hours: p.value })) }, weighIns: daily(84, () => 70 + r() * 2).map((p) => ({ date: p.key, weight: p.value })) };
    Object.assign(d.series, { calories: daily(84, () => 1800 + r() * 900), skinFlare: daily(56, () => (r() < 0.25 ? 1 : 0)), water: daily(28, () => 1000 + r() * 2000), energyRating: daily(28, () => 1 + r() * 4),
      snacksBought: daily(56, () => (r() < 0.2 ? 1 : 0)), daysOver: daily(56, () => (r() < 0.4 ? 1 : 0)), legDay: daily(42, () => (r() < 0.3 ? 1 : 0)), choreEffort: daily(42, () => r() * 90), pledgeKept: daily(84, () => (r() < 0.6 ? 1 : 0)) });
    for (const c of eng.cards(d, { today: TODAY })) if (c.id in hits) hits[c.id]++;
  }
  for (const [id, n] of Object.entries(hits)) assert.ok(n <= 10, id + ' gave ' + n + ' cards on noise');
});
test('recap: three bundles, three sentences at most, skipped under 3 days, nothing hidden by the person leaks', () => {
  const m = { body: { days: 5, trainDone: 4, trainPlanned: 5, dietOnTarget: 5, dietDays: 7, weight: { state: 'flat', kg: 70.5 }, shortSleepHeavy: 2, strip: [] }, home: { days: 4, choresDone: 11, choresTotal: 12, spend: { under: 90 } }, day: { days: 6, tasksDone: 18, tasksTotal: 22, focusH: 6, pledgeRate: 0.75, bars: [1, 2, 3, 4, 3, 3, 2] } };
  const r = recap(m, TODAY); assert.equal(r.length, 3);
  assert.deepEqual(r[0].sentences, ['You trained 4 of 5 sessions and ate on target 5 of 7 days.', 'Your weight is flat at 70.5 kg.', 'Sleep was short on two heavy days.']);
  assert.equal(r[0].basis, 'From 5 of 7 days.'); assert.equal(r[0].action.label, "Plan next week's heavy days");
  assert.deepEqual(r[1].sentences, ['11 of 12 chores done; spending is 90 under plan.']); assert.equal(r[1].action.label, 'Swap one chore');
  assert.deepEqual(r[2].sentences, ['You finished 18 of 22 tasks, 6 h of focus, kept 75% of pledges.']); assert.equal(r[2].action.label, 'Plan the week');
  for (const x of r) assert.ok(x.sentences.length <= 3 && x.chart && x.action);
  const hid = recap(m, TODAY, { hide: ['weight', 'sleep'] })[0]; assert.equal(hid.sentences.length, 1); assert.ok(!/weight|sleep/i.test(hid.sentences.join(' '))); assert.equal(hid.action.label, 'Open your plan');
  const thin = recap(Object.assign({}, m, { home: Object.assign({}, m.home, { days: 2 }) }), TODAY)[1]; assert.equal(thin.skipped, true); assert.equal(thin.needs, '1 more day of records');
  assert.equal(recap({}, TODAY).every((x) => x.skipped), true);
  assert.equal(recap({ home: { days: 3, choresDone: 1, choresTotal: 2, spend: { over: 90 } } }, TODAY)[1].action.label, 'Move 40 to Groceries');
  assert.equal(isRecapDay('2026-12-20'), true); assert.equal(isRecapDay(TODAY), false);
});
test('rank: Today shows one strongest cross card, not twice in 7 days, never a second in a day, a recap on Sunday', () => {
  const card = (id, o) => Object.assign({ id, app: 'training', apps: ['training'], cross: true, confidence: 'ok', strength: 0.3, headline: id }, o);
  const cards = [card('A', { strength: 0.2 }), card('B', { strength: 0.6 }), card('C', { confidence: 'early', strength: 0.9 }), card('T', { cross: false, strength: 1 }), { id: 'N', app: 'diet', needs: 'x' }];
  assert.deepEqual(rank(cards, { screen: 'today', today: TODAY }).cards.map((c) => c.id), ['B']);
  assert.deepEqual(rank(cards, { screen: 'today', today: TODAY, shown: { B: day(3) } }).cards.map((c) => c.id), ['A']);
  assert.deepEqual(rank(cards, { screen: 'today', today: TODAY, shown: { B: day(7) } }).cards.map((c) => c.id), ['B']);
  assert.deepEqual(rank(cards, { screen: 'today', today: TODAY, shown: { A: TODAY, B: day(9) } }).cards.map((c) => c.id), ['A']);
  assert.deepEqual(rank(cards, { screen: 'today', today: TODAY, off: ['B', 'A', 'C'] }).cards, []);
  const sun = '2026-12-20', rc = recap({ day: { days: 5, tasksDone: 1, tasksTotal: 2, bars: [] } }, sun), s = rank(cards, { screen: 'today', today: sun, recaps: rc }); assert.equal(s.kind, 'recap'); assert.equal(s.recaps.length, 1);
});
test('rank: an app tab shows its own cards best first, 1 column on phone and 2 on laptop, widget M shows one, missing data is listed', () => {
  const many = Array.from({ length: 9 }, (_, i) => ({ id: 'D' + i, app: 'diet', apps: ['diet'], confidence: i % 2 ? 'early' : 'ok', strength: 0, headline: 'h' })).concat([{ id: 'X', app: 'training', apps: ['training', 'diet'], cross: true, confidence: 'ok', strength: 0.5 }, { id: 'Y', app: 'diet', needs: 'More weigh-ins' }]);
  const p = rank(many, { screen: 'app', app: 'diet', size: 'compact', today: TODAY }); assert.equal(p.cards.length, 6); assert.equal(p.columns, 1); assert.equal(p.cards[0].id, 'X'); assert.deepEqual(p.missing, [{ id: 'Y', app: 'diet', needs: 'More weigh-ins' }]);
  assert.equal(rank(many, { screen: 'app', app: 'diet', size: 'large', today: TODAY }).columns, 2); assert.equal(LAYOUT.expanded.columns, 2);
  assert.equal(rank(many, { screen: 'widget', app: 'diet', today: TODAY }).cards.length, 1); assert.equal(rank(many, { screen: 'app', app: 'diet', size: 'compact', today: TODAY, off: ['X'] }).cards[0].id, 'D0');
});
// ---- adapters ---------------------------------------------------------------------------------------------------------------
test('home adapters: budget, bills, months, saving, chores, grocery, pledge from records', () => {
  const cats = [{ id: 'c1', name: 'Groceries', limit: 600 }, { id: 'c2', name: 'Eating out', limit: 200 }, { id: 'c3', name: 'Pay', type: 'income', limit: 0 }];
  const tx = [{ id: 1, type: 'expense', amount: 100, categoryId: 'c1', date: '2026-12-05' }, { id: 2, type: 'expense', amount: 50, categoryId: 'c2', date: '2026-12-06' }, { id: 3, type: 'income', amount: 900, date: '2026-12-01' }, { id: 4, type: 'expense', amount: 300, categoryId: 'c1', date: '2026-11-10' }, { id: 5, type: 'expense', amount: 100, categoryId: 'c1', date: '2026-10-10' }, { id: 6, type: 'expense', amount: 200, categoryId: 'c1', date: '2026-09-10' }];
  const b = budgetInput(tx, cats, TODAY); assert.deepEqual([b.limit, b.spent], [800, 150]); assert.deepEqual(b.categories.map((c) => c.spent), [100, 50]);
  const m = monthInput(tx, TODAY); assert.equal(m.months, 3); assert.equal(m.usual, 200); assert.equal(m.thisMonth, Math.round(150 / 17 * 31));
  const bi = billsInput([{ name: 'Rent', amount: 500, nextDue: '2026-12-28' }, { name: 'Gym', amount: 30, nextDue: '2027-01-15' }], [{ nextDate: '2026-12-30' }], [{ balance: 900 }, { balance: 5000, type: 'savings' }], TODAY); assert.deepEqual(bi, { items: [{ name: 'Rent', amount: 500, due: '2026-12-28' }], free: 400 });
  assert.deepEqual(savingInput([{ type: 'savings', goal: 1000, monthly: 100, balance: 250, startDate: '2026-09-17' }], TODAY), { saved: 250, goal: 1000, perMonth: 100, months: 3, plannedByNow: 300 }); assert.equal(savingInput([], TODAY), null);
  const chores = [{ id: 'a', name: 'Bathroom', estimatedMinutes: 30, freq: { type: 'weekly' } }, { id: 'b', name: 'Bins', estimatedMinutes: 10, freq: { type: 'weekly' } }, { id: 'c', name: 'Garden', freq: { type: 'asNeeded' } }];
  const log = [{ choreId: 'a', date: '2026-12-01', kind: 'done', by: ['me'] }, { choreId: 'b', date: '2026-12-03', by: ['p'] }, { choreId: 'b', date: '2026-12-10', kind: 'done', by: ['p'] }, { choreId: 'a', date: '2026-12-15', kind: 'pass', by: ['p'] }, { choreId: 'b', date: '2026-12-15', kind: 'done', by: ['p'] }];
  const ci = choresInput(chores, log, 'me', 'p', TODAY); assert.equal(ci.weeks, 2); assert.ok(ci.split.me > 0 && ci.split.partner > 0); assert.equal(choresInput(chores, [], 'me', 'p', TODAY), null);
  const sl = slippingInput(chores, log, TODAY); assert.equal(sl.items.find((x) => x.name === 'Bathroom').lateWeeksInRow, 1); assert.equal(sl.items.find((x) => x.name === 'Bins').lateWeeksInRow, 0); assert.equal(sl.items.length, 2);
  const cw = choreWeekInput(chores, log, TODAY); assert.deepEqual([cw.total, cw.done, cw.open], [2, 1, ['Bathroom']]);
  const gi = groceryInput([{ productId: 'p1', purchasedQty: 2, actualPrice: 3, boughtAt: '2026-11-01T10:00' }, { productId: 'p2', purchasedQty: 1, actualPrice: 20, boughtAt: '2026-12-01T10:00' }], [{ id: 'p1', category: 'dairy' }, { id: 'p2', category: 'meat' }], TODAY); assert.ok(gi.weeks >= 6); assert.equal(gi.cats.length, 2);
  const lg = {}; for (let i = 0; i < 28; i++) lg[day(i)] = i % 7 === 0 ? 0 : 1;
  const pi = pledgeInput([{ log: lg }, { log: { [day(1)]: 1 } }], TODAY); assert.equal(pi.days.length, 28); assert.equal(pi.byWeekday.reduce((s, x) => s + x.total, 0), 28); assert.ok(pi.now > 0.8); assert.equal(pi.before, null);
});
test('day adapters: skin weeks, product change, routine nights, tomorrow, clock, tasks, notes, calendar', () => {
  const ck = [{ date: '2026-11-23', kind: 'pimples', value: 6 }, { date: '2026-11-25', kind: 'pimples', value: 2 }, { date: '2026-12-02', kind: 'pimples', value: 5 }, { date: '2026-12-09', kind: 'pimples', value: 1 }, { date: '2026-12-10', kind: 'photo' }, { date: '2026-12-15', kind: 'pimples', value: 9 }];
  assert.deepEqual(skinWeeks(ck, TODAY), [{ week: '2026-11-23', bad: 8 }, { week: '2026-11-30', bad: 5 }, { week: '2026-12-07', bad: 1 }]);
  const ch = skinChange([{ name: 'Serum', startDate: '2026-11-23' }], ck.concat([{ date: '2026-11-10', kind: 'pimples', value: 8 }]), TODAY); assert.equal(ch.product, 'Serum'); assert.equal(ch.weeksAfter, 3); assert.equal(skinChange([], ck, TODAY), null);
  assert.deepEqual(skinNights([{ date: day(1), steps: { a: { done: true } } }, { date: day(2), steps: { a: { done: false } } }, { date: TODAY, steps: {} }], TODAY).map((x) => x.done), [false, true]);
  const rt = [{ weekday: 'Friday', blocks: [{ start: '09:00', end: '12:00' }, { start: '13:00', end: '17:00' }] }], ev = [{ start: { date: '2026-12-18', time: '18:00' }, end: { date: '2026-12-18', time: '19:30' } }];
  assert.deepEqual(tomorrowInput(rt, ev, TODAY), { plannedMin: 180 + 240 + 90, freeMin: 960 - 510 }); assert.equal(tomorrowInput([], [], TODAY), null);
  const fs = [{ startedAt: '2026-12-16T09:15:00', minutes: 25 }, { startedAt: '2026-12-08T14:00:00', minutes: 50 }, { startedAt: 1700000000000, minutes: 5 }]; const c = clockInput(fs, TODAY); assert.deepEqual([c.thisWeekMin, c.lastWeekMin], [25, 50]);
  assert.equal(doneTasks([{ done: true, doneAt: '2026-12-16T10:00:00' }, { done: true, doneAt: 1700000000000 }, { done: false, doneAt: '2026-12-16' }]).length, 1); assert.equal(doneTasks([{ done: true, doneAt: 5 }], () => '2026-12-01').length, 1);
  assert.equal(notesInput([{ pin: true }, { pin: false }, { pin: true, deleted: true }]).pinned, 1);
  const cw = calWeekInput([{ start: { date: '2026-12-18' } }, { start: { date: '2026-12-18' } }], TODAY); assert.equal(cw.days[1].weekday, 'Friday'); assert.equal(cw.days[1].events, 2);
});
// a fake store: query(kind, where, opts) over arrays, scope-aware like the real one
function fakeStore(db, { noHousehold = false } = {}) {
  return { async query(kind, where = [], o = {}) {
    if (o.owner === null && noHousehold) { const e = new Error('no household'); e.code = 'failed-precondition'; throw e; }
    return (db[kind] || []).filter((r) => where.every(([f, op, v]) => op === '>=' && r[f] >= v));
  } };
}
test('records -> cards: loadRecords + buildData + the engine, with a fake store; no household is fine', async () => {
  const db = { checkins: Array.from({ length: 30 }, (_, i) => ({ id: day(i + 1), date: day(i + 1), weightKg: 71.4 - (29 - i) * 0.03, sleep: 7, energy: 3 })), water: [{ date: day(1), goalMl: 2000, sips: [{ ml: 2500 }] }, { date: day(2), goalMl: 2000, sips: [{ ml: 2100 }] }, { date: day(3), goalMl: 2000, sips: [{ ml: 2200 }] }], notes: [{ pin: true }], goals: [{ id: 'setup', goalWeightKg: 68 }] };
  const st = fakeStore(db, { noHousehold: true }), rec = await loadRecords(st, TODAY); assert.equal(rec.checkins.length, 30); assert.deepEqual(rec.chores, []);
  const out = await compute({ store: st, ctx: { today: TODAY, me: 'me' }, view: { screen: 'app', app: 'water', size: 'compact' } });
  const d5 = out.results.find((r) => r.id === 'D5'); assert.equal(d5.outcome, 'good'); assert.equal(out.ranked.cards[0].id, 'D5'); assert.equal(out.recaps.length, 3);
  assert.ok(out.results.find((r) => r.id === 'D2').headline); assert.ok(out.results.find((r) => r.id === 'T3').needs);
  const part = await compute({ store: st, ctx: { today: TODAY, me: 'p' }, owner: 'me', viewer: 'p', levelOf: () => 'none' }); assert.deepEqual(part.results, []);
});
test('recap metrics from records: days, plan, diet, weight and the Sunday line', () => {
  const rec = { workouts: [{ date: '2026-12-14', exercises: { a: { name: 'Squat', sets: [{ weight: 100, reps: 5 }] } } }, { date: '2026-12-16', exercises: { a: { name: 'Squat', sets: [{ weight: 100, reps: 5 }] } } }], checkins: [], trainingPlan: [{ week: { Monday: { status: 'Train' }, Wednesday: { status: 'Train' }, Friday: { status: 'Train' } } }],
    diary: [{ date: day(1), status: 'eaten', nutrition: { calories: 2000 } }, { date: day(2), status: 'eaten', nutrition: { calories: 4000 } }], goals: [{ id: 'targets', kcal: 2000 }], choreLog: [], transactions: [], chores: [], tasks: [], pledges: [], focusSessions: [] };
  const data = buildData(rec, { today: TODAY }), m = recapMetrics(rec, data, TODAY);
  assert.equal(m.body.trainDone, 2); assert.equal(m.body.trainPlanned, 3); assert.equal(m.body.dietDays, 2); assert.equal(m.body.dietOnTarget, 1); assert.ok(m.body.days >= 3); assert.equal(m.body.strip.length, 7);
  assert.equal(recap(m, TODAY)[0].sentences[0], 'You trained 2 of 3 sessions and ate on target 1 of 2 days.');
});
test('privacy through records: hh kinds go to a household member, personal kinds need a grant', () => {
  const full = (opts) => eng.run({}, Object.assign({ today: TODAY, viewer: 'p', owner: 'me' }, opts)).map((r) => r.id);
  assert.ok(!full({}).includes('C1')); assert.ok(full({ household: true }).includes('C1')); assert.ok(!full({ household: true }).includes('D5')); assert.ok(full({ household: true, levelOf: (k) => (k === 'water' ? 'view' : 'none') }).includes('D5'));
  assert.ok(!full({ household: true, levelOf: () => 'edit' }).some((i) => ['B1', 'S1', 'X4', 'X6', 'D2'].includes(i)));
});
