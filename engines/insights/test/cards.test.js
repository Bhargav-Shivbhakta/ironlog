// The rest of the cards (D4 D5, Budget, Chores, Pledge, Skin, others, X2 X4-X10): minimum data just under and over, outcomes, wording.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStandard, lint, DEFS } from '../index.js';
import { TODAY, rng } from './fixtures.js';
import { addDays } from '../../time/civil.js';

const eng = createStandard(), run = (id, d) => eng.run(d, { today: TODAY }).find((r) => r.id === id);
const ok = (id, d) => { const r = run(id, d); assert.ok(r && !r.needs, id + ' should be a card: ' + (r && r.needs)); assert.deepEqual(lint(r), [], id); return r; };
const no = (id, d, msg) => { const r = run(id, d); assert.ok(r && r.needs, id + ' should need more'); if (msg) assert.equal(r.needs, msg); assert.equal(r.headline, undefined); return r; };
const day = (i) => addDays(TODAY, -i);

test('D4 protein: 3 logged days needs more, 4 gives a card; short or fine', () => {
  const p = (n, g) => ({ protein: { target: 120, days: Array.from({ length: n }, (_, i) => ({ date: day(i + 1), g })) } });
  no('D4', p(3, 90), '1 more logged day'); assert.equal(ok('D4', p(4, 90)).outcome, 'short'); assert.equal(ok('D4', p(4, 110)).outcome, 'ok'); assert.equal(ok('D4', p(4, 108)).outcome, 'ok'); assert.equal(ok('D4', p(4, 107)).outcome, 'short');
  no('D4', { protein: { target: null, days: [] } }, 'A protein goal');
});
test('D5 water: 2 days needs more, 3 gives a card', () => {
  const w = (n, ml) => ({ water: { days: Array.from({ length: n }, (_, i) => ({ date: day(i + 1), ml, goalMl: 2000 })) } });
  no('D5', w(2, 2500), '1 more day of water'); assert.equal(ok('D5', w(3, 2500)).outcome, 'good'); assert.equal(ok('D5', w(3, 1000)).headline, 'Drink a little more water.'); assert.equal(ok('D5', w(3, 1000)).app, 'water');
});
test('B1 budget: 7 days into the month; under and over plan; long names are cut', () => {
  const b = { limit: 3000, spent: 1000, categories: [{ name: 'Eating out of the house every night', limit: 300, spent: 400 }, { name: 'Groceries', limit: 800, spent: 300 }] };
  assert.equal(eng.run({ budget: b }, { today: '2026-12-06' }).find((r) => r.id === 'B1').needs, '1 more day into the month');
  const r = eng.run({ budget: b }, { today: '2026-12-17' }).find((r) => r.id === 'B1'); assert.equal(r.outcome, 'under'); assert.deepEqual(lint(r), []);
  const o = eng.run({ budget: Object.assign({}, b, { spent: 2500 }) }, { today: '2026-12-17' }).find((x) => x.id === 'B1'); assert.equal(o.outcome, 'over'); assert.match(o.action.label, /^Move \d+ from Groceries$/); assert.deepEqual(lint(o), []);
  assert.equal(eng.run({ budget: { limit: 0 } }, { today: '2026-12-17' }).find((x) => x.id === 'B1').needs, 'A monthly plan');
});
test('B2 B3 B4: bills covered or tight, normal month, saving ahead or behind, with minimums', () => {
  no('B2', { bills: { items: [], free: 0 } }); assert.equal(ok('B2', { bills: { items: [{ name: 'Rent', amount: 500, due: '2026-12-20' }], free: 40 } }).outcome, 'covered'); assert.equal(ok('B2', { bills: { items: [{ name: 'Rent', amount: 500, due: '2026-12-20' }], free: -10 } }).outcome, 'tight');
  const m = (months, t, u, top) => ({ month: { months, thisMonth: t, usual: u, top } });
  no('B3', m(2, 100, 100), '1 more full month'); assert.equal(ok('B3', m(3, 105, 100)).outcome, 'normal'); assert.equal(ok('B3', m(3, 106, 100, { name: 'Eating out' })).support, 'Eating out is the main reason.'); assert.equal(ok('B3', m(3, 90, 100)).outcome, 'low');
  const s = (months, saved) => ({ saving: { goal: 1000, months, saved, plannedByNow: 300 } });
  no('B4', s(1, 500), '1 more month of saving'); assert.equal(ok('B4', s(2, 300)).outcome, 'ahead'); assert.equal(ok('B4', s(2, 299)).outcome, 'behind');
});
test('C1 C2 C3 chores: 2 weeks needed, fair and unfair, slipping for 3 weeks, week progress', () => {
  const c = (weeks, me, partner) => ({ chores: { weeks, split: { me, partner } } });
  no('C1', c(1, 50, 50), '1 more week of chores'); assert.equal(ok('C1', c(2, 50, 50)).outcome, 'fair'); assert.equal(ok('C1', c(2, 40, 60)).outcome, 'fair'); assert.equal(ok('C1', c(2, 39, 61)).outcome, 'partner'); assert.equal(ok('C1', c(2, 70, 30)).outcome, 'me'); no('C1', c(2, 0, 0));
  no('C2', { slipping: { weeks: 2, items: [] } }, '1 more week of chores'); assert.equal(ok('C2', { slipping: { weeks: 3, items: [{ name: 'Bathroom', lateWeeksInRow: 3 }] } }).headline, 'Bathroom keeps slipping.'); assert.equal(ok('C2', { slipping: { weeks: 3, items: [{ name: 'Bathroom', lateWeeksInRow: 2 }] } }).outcome, 'none');
  assert.equal(ok('C2', { slipping: { weeks: 5, items: [{ name: 'A very long chore name indeed', lateWeeksInRow: 4 }] } }).outcome, 'slip');
  const w = (weeks, done, total) => ({ week: { weeks, done, total, open: ['x'] } });
  no('C3', w(1, 1, 2)); assert.equal(ok('C3', w(2, 11, 11)).outcome, 'all'); assert.equal(ok('C3', w(2, 6, 11)).outcome, 'most'); assert.equal(ok('C3', w(2, 2, 11)).outcome, 'some'); no('C3', w(2, 0, 0));
});
test('P1 P2 P3 pledge: 7 days, 4 weeks, 8 weeks; a broken streak is never alarming', () => {
  const days = (n, k) => Array.from({ length: n }, (_, i) => ({ date: day(i), kept: i % k !== 0 }));
  no('P1', { pledge: { days: days(6, 2) } }, '1 more day of check-ins'); assert.equal(ok('P1', { pledge: { days: days(28, 4) } }).outcome, 'good'); const low = ok('P1', { pledge: { days: days(28, 2) } }); assert.equal(low.outcome, 'steady'); assert.ok(!/miss|fail|broke|lost/i.test(low.headline + low.support));
  const by = (kept) => Array.from({ length: 7 }, (_, wd) => ({ wd, kept: wd === 4 ? kept : 4, total: 4 }));
  no('P2', { pledge: { byWeekday: by(1).map((x) => Object.assign(x, { total: 3 })) } }); assert.equal(ok('P2', { pledge: { byWeekday: by(1) } }).headline, 'Thursdays are the hard day.'); assert.equal(ok('P2', { pledge: { byWeekday: by(1) } }).action.label, 'Add a Thursday reminder'); assert.equal(ok('P2', { pledge: { byWeekday: by(2) } }).outcome, 'none');
  const t = (weeks, now, before) => ({ pledge: { weeks, now, before } });
  no('P3', t(7, 0.8, 0.6), '1 more week of check-ins'); assert.equal(ok('P3', t(8, 0.9, 0.7)).action.label, 'Raise the goal'); assert.equal(ok('P3', t(8, 0.8, 0.6)).action.label, 'Check in today'); assert.equal(ok('P3', t(8, 0.5, 0.7)).outcome, 'harder'); assert.equal(ok('P3', t(8, 0.65, 0.6)).outcome, 'steady');
});
test('S1 S2 S3 skin: minimums, wording never claims a cure, and skin is never shared', () => {
  const wk = (...b) => ({ skin: { weeks: b.map((x, i) => ({ week: 'w' + i, bad: x })) } });
  no('S1', wk(5, 4), '1 more week of skin check-ins'); assert.equal(ok('S1', wk(6, 5, 4)).outcome, 'better'); assert.equal(ok('S1', wk(4, 5, 6)).outcome, 'worse'); assert.equal(ok('S1', wk(4, 5, 4)).outcome, 'same');
  const c = (weeksAfter, before, after) => ({ skin: { change: { product: 'the new serum', weeksAfter, before, after } } });
  no('S2', c(3, 5, 2), '1 more week with the product'); assert.equal(ok('S2', c(4, 5, 4)).outcome, 'calmer'); assert.equal(ok('S2', c(4, 5, 6)).headline, 'Your skin may be reacting.'); assert.equal(ok('S2', c(4, 5, 5)).outcome, 'same'); assert.match(ok('S2', c(4, 5, 4)).why.note, /not proof/); no('S2', { skin: {} });
  const n = (k, d) => ({ skin: { nights: Array.from({ length: k }, (_, i) => ({ date: day(i + 1), done: i < d })) } });
  no('S3', n(6, 6), '1 more night of routine'); assert.equal(ok('S3', n(14, 10)).outcome, 'steady'); assert.equal(ok('S3', n(14, 4)).action.label, 'Set a reminder');
  for (const id of ['S1', 'S2', 'S3', 'X4']) assert.equal(DEFS.find((d) => d.id === id).privacy.partner, 'never');
});
test('K1 K2 K3 K4 K5 and the weekday pattern O1', () => {
  assert.equal(ok('K1', { tomorrow: { plannedMin: 900, freeMin: 60 } }).outcome, 'full'); assert.equal(ok('K1', { tomorrow: { plannedMin: 400, freeMin: 560 } }).outcome, 'ok'); no('K1', {});
  const k = (weeks, a, b) => ({ clock: { weeks, thisWeekMin: a, lastWeekMin: b } });
  no('K2', k(1, 60, 30), '1 more week of focus'); assert.equal(ok('K2', k(2, 360, 300)).outcome, 'more'); assert.equal(ok('K2', k(2, 300, 300)).outcome, 'less');
  const g = (weeks, cats) => ({ groceryCats: { weeks, cats } });
  no('K3', g(3, [{ name: 'Dairy', spent: 5 }]), '1 more week of shopping'); assert.equal(ok('K3', g(4, [{ name: 'Dairy', spent: 40 }, { name: 'Produce', spent: 60 }])).headline, 'Most of your money goes on produce.'); assert.equal(ok('K3', g(4, [{ name: 'Dairy', spent: 25 }, { name: 'Produce', spent: 25 }, { name: 'Meat', spent: 25 }, { name: 'Pantry', spent: 25 }])).outcome, 'even');
  const cal = (n) => ({ calWeek: { days: [{ weekday: 'Monday', events: n }, { weekday: 'Tuesday', events: 1 }, { weekday: 'Thursday', events: n + 2 }] } });
  no('K4', { calWeek: { days: [{ weekday: 'Monday', events: 2 }] } }, '1 more event this week'); assert.equal(ok('K4', cal(1)).headline, 'Thursday is your busiest day.');
  assert.equal(ok('K5', { notes: { pinned: 6 } }).outcome, 'many'); assert.equal(ok('K5', { notes: { pinned: 5 } }).outcome, 'ok');
});
// ---- slots: weekday and time-of-day patterns ----------------------------------------------------------------------------
const tuesdays = (n, other) => { const out = []; for (let i = 0; i < n; i++) out.push({ date: addDays('2026-11-03', 7 * (i % 6)) }); for (let i = 0; i < other; i++) out.push({ date: addDays('2026-11-04', i % 40) }); return out; };
test('O1 To-Do: 15 tasks over 4 weeks; a real Tuesday habit, not noise', () => {
  assert.equal(addDays('2026-11-03', 0), '2026-11-03');
  no('O1', { doneTasks: tuesdays(10, 2) }, '3 more tasks'); assert.equal(ok('O1', { doneTasks: tuesdays(14, 6) }).headline, 'Plan heavy tasks on Tuesdays.');
  const spread = Array.from({ length: 28 }, (_, i) => ({ date: addDays('2026-11-01', i) })); assert.equal(ok('O1', { doneTasks: spread }).outcome, 'none');
  no('O1', { doneTasks: Array.from({ length: 15 }, () => ({ date: day(3) })) }, '3 more weeks of records'.replace('3', '4'));
});
test('X9 focus: mornings, 15 sessions in 3 weeks; afternoons say afternoons', () => {
  const f = (n, time) => Array.from({ length: n }, (_, i) => ({ date: addDays(TODAY, -2 - i), time, value: 25 }));
  no('X9', { focus: f(14, '09:00') }, '1 more session'); const a = ok('X9', { focus: f(20, '09:00') }); assert.equal(a.headline, 'Block your mornings for focus.'); assert.equal(a.action.label, 'Block 9:00 for focus'); assert.match(JSON.stringify(a.why), /may be linked/);
  assert.equal(ok('X9', { focus: f(20, '14:30') }).headline, 'Block your afternoons for focus.');
  const mixed = Array.from({ length: 21 }, (_, i) => ({ date: addDays(TODAY, -2 - i), time: ['09:00', '14:00', '19:00'][i % 3], value: 25 })); assert.equal(ok('X9', { focus: mixed }).outcome, 'none');
});
test('X6 weekend meals out: 8 matching meals in 6 weeks, mostly weekends', () => {
  const sat = (n) => Array.from({ length: n }, (_, i) => ({ date: addDays('2026-10-31', 7 * (i % 6)) })), week = (n) => Array.from({ length: n }, (_, i) => ({ date: addDays('2026-11-02', i % 5) }));
  no('X6', { eatingOut: sat(7) }, '1 more meal out'); assert.equal(ok('X6', { eatingOut: sat(9).concat(week(2)) }).headline, 'Plan your weekend meals.'); assert.equal(ok('X6', { eatingOut: sat(3).concat(week(10)) }).outcome, 'none');
  no('X6', { eatingOut: sat(8).map((x, i) => ({ date: addDays(TODAY, -3 - i) })) });
  assert.equal(DEFS.find((d) => d.id === 'X6').privacy.partner, 'never');
});
// ---- cross pairs ------------------------------------------------------------------------------------------------------------
const mon = (w) => addDays('2026-12-14', -7 * w), wdays = (w, f) => Array.from({ length: 7 }, (_, d) => ({ key: addDays(mon(w), d), value: f(d) }));
test('X2 food and weight: 5 weeks needs more, 6 with a gap gives a hint, never the opposite direction', () => {
  const mk = (n, dir = 1) => { const cal = [], wi = []; let lvl = 72; for (let w = n; w >= 1; w--) { const hi = w % 2 === 0; lvl += dir * (hi ? 0.4 : -0.2); cal.push(...wdays(w, () => (hi ? 2500 : 2000) + w * 7)); wi.push(...wdays(w, () => lvl).map((p) => ({ date: p.key, weight: p.value }))); } return { weighIns: wi, series: { calories: cal } }; };
  assert.match(run('X2', mk(5)).needs, /more week/); const c = ok('X2', mk(12)); assert.equal(c.headline, 'Keep your food near your target.'); assert.match(JSON.stringify(c.why), /may be linked/); assert.equal(c.confidence, 'ok'); assert.equal(run('X2', mk(12, -1)).needs, 'No clear link yet');
  assert.equal(DEFS.find((d) => d.id === 'X2').privacy.partner, 'never');
});
test('X4 skin and sleep: 5 flare days needed; flare-ups after short nights', () => {
  const mk = (flares) => { const nights = [], fl = []; for (let i = 1; i <= 40; i++) { const short = i % 3 === 0; nights.push({ date: day(i), hours: short ? 5.2 : 7.2 }); fl.push({ key: day(i), value: short && i / 3 <= flares ? 1 : 0 }); } return { sleep: { nights }, series: { skinFlare: fl } }; };
  assert.match(run('X4', mk(4)).needs, /flare-up day/); const c = ok('X4', mk(12)); assert.equal(c.headline, 'Try an earlier bedtime.'); assert.equal(c.badge, null); assert.match(JSON.stringify(c.why), /may be linked/);
});
test('X5 water and energy, X7 snacks and diet, X8 chores after leg day, X10 sleep and pledges', () => {
  const r = rng(5), wat = [], en = []; for (let i = 1; i <= 28; i++) { const hi = i % 2 === 0; wat.push({ key: day(i), value: hi ? 2300 : 1500 }); en.push({ key: day(i), value: (hi ? 4 : 3) + (r() - 0.5) * 0.4 }); }
  assert.equal(ok('X5', { series: { water: wat, energyRating: en } }).headline, 'Drink a little more water.'); assert.match(run('X5', { series: { water: wat.slice(0, 8), energyRating: en.slice(0, 8) } }).needs, /more day/);
  const sn = [], over = []; [3, 0, 4, 1, 3, 0, 4, 1].forEach((s, i) => { const w = 8 - i; sn.push(...wdays(w, (d) => (d === 0 ? s : 0))); over.push(...wdays(w, (d) => (d < (s >= 3 ? 4 : 1) ? 1 : 0))); });
  assert.equal(ok('X7', { series: { snacksBought: sn, daysOver: over } }).headline, 'Swap snacks on your list.');
  const leg = [], eff = []; for (let i = 1; i <= 40; i++) { const l = i % 4 === 0; leg.push({ key: day(i), value: l ? 1 : 0 }); eff.push({ key: day(i - 1 || 1), value: 0 }); }
  const eff2 = []; for (let i = 1; i <= 40; i++) eff2.push({ key: day(i), value: i % 4 === 3 ? 60 + (i % 3) : 30 + (i % 3) });   // the day after a leg day (i % 4 === 3) is heavier
  assert.equal(ok('X8', { series: { legDay: leg, choreEffort: eff2 } }).headline, 'Keep the day after legs light.');
  const sl = [], pl = []; for (let w = 12; w >= 1; w--) { const good = w % 2 === 0; sl.push(...wdays(w, () => (good ? 7.5 : 5.5))); pl.push(...wdays(w, (d) => (good ? (d < 6 ? 1 : 0) : (d < 3 ? 1 : 0)))); }
  const x10 = ok('X10', { sleep: { nights: sl.map((p) => ({ date: p.key, hours: p.value })) }, series: { pledgeKept: pl } }); assert.equal(x10.headline, 'Keep your bedtime steady.'); assert.match(JSON.stringify(x10.why), /may be linked/);
});
test('every new card obeys U-10 for every outcome text (static check of all definitions)', () => {
  const sample = ok('D5', { water: { days: Array.from({ length: 3 }, (_, i) => ({ date: day(i + 1), ml: 1, goalMl: 2 })) } });
  for (const d of DEFS) for (const o of d.outcomes) for (const k of ['headline', 'support']) if (typeof o[k] === 'string') assert.deepEqual(lint(Object.assign({}, sample, { headline: k === 'headline' ? o[k] : 'Fine.', support: k === 'support' ? o[k] : 'Fine.', action: { label: 'Go' } })), [], d.id + ': ' + o[k]);
  assert.ok(DEFS.length >= 38);
});
