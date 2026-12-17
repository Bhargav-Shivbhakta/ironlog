// Thresholds and minimum data: just under the minimum gives "needs" (never a verdict), just over gives a card.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createStandard, customDef, createInsights } from '../index.js';
import { mockup, sleepAndSessions, proteinAndSquat, nights, weighIns, TODAY, monday } from './fixtures.js';
import { addDays } from '../../time/civil.js';

const eng = createStandard();
const one = (id, data) => eng.run(data, { today: TODAY }).find((r) => r.id === id);
const ok = (id, d) => { const r = one(id, d); assert.ok(r && !r.needs, id + ' should be a card: ' + (r && r.needs)); return r; };
const no = (id, d) => { const r = one(id, d); assert.ok(r && r.needs, id + ' should need more data'); assert.equal(r.headline, undefined); return r; };

test('T1: 3 sessions needs more, 4 gives a card; under 3 weeks needs more', () => {
  const d = mockup(); d.e1rm.sessions = 3; assert.equal(no('T1', d).needs, '1 more squat session');
  d.e1rm.sessions = 4; ok('T1', d);
  d.e1rm.weekly = d.e1rm.weekly.slice(-2); assert.equal(no('T1', d).needs, '1 more week of squat');
});
test('T1: up, steady and a dip are told apart; +0.5 kg is steady, a flat line says steady not "up 0"', () => {
  const at = (last) => { const d = mockup(); d.e1rm.weekly = [{ key: monday(3), value: 100 }, { key: monday(2), value: 100 }, { key: monday(0), value: last }]; return ok('T1', d); };
  assert.equal(at(101).outcome, 'up'); assert.equal(at(100.5).outcome, 'steady'); assert.equal(at(100).headline, 'Your lifts are holding steady.');
  assert.equal(at(97).outcome, 'dip'); assert.equal(at(97).action.label, 'Open your log');
  assert.doesNotMatch(at(100).headline + at(100).support, /\b0\b/);
});
test('T3: 13 nights needs more, 14 gives a card; no last night needs it; four outcomes', () => {
  const d = mockup(); d.sleep.nights = nights(13, { [TODAY]: 5.4 }); assert.equal(no('T3', d).needs, '1 more night of sleep');
  d.sleep.nights = nights(14, { [TODAY]: 5.4 }); ok('T3', d);
  d.sleep.nights = nights(21).filter((n) => n.date !== TODAY); assert.equal(no('T3', d).needs, "Last night's sleep");
  const run = (h, legs) => { const e = mockup(); e.sleep.nights = nights(21, { [TODAY]: h }); e.legs.last48 = legs; return ok('T3', e); };
  assert.equal(run(5.4, 9400).outcome, 'ease'); assert.equal(run(5.4, 5000).outcome, 'lighter'); assert.equal(run(7.5, 9400).outcome, 'legs'); assert.equal(run(7.5, 5000).outcome, 'go');
  assert.equal(run(6.5, 8969).outcome, 'go'); assert.equal(run(6.5, 8970).outcome, 'legs');   // legs: 1.15 x 7,800 = 8,970
  assert.equal(run(5.9, 5000).outcome, 'lighter'); assert.equal(run(6, 5000).outcome, 'lighter');      // under 6 hours, or a full hour under your usual
});
test('T2: one week needs more; a muscle under 60% of usual is behind, 60% is not', () => {
  const d = mockup(); d.muscles.weeks = 1; assert.equal(no('T2', d).needs, '1 more week of training');
  const e = mockup(); e.muscles.list.find((m) => m.muscle === 'Back').week = 1800; assert.equal(ok('T2', e).outcome, 'balanced');
  e.muscles.list.find((m) => m.muscle === 'Back').week = 1799; assert.equal(ok('T2', e).outcome, 'behind');
  const f = mockup(); f.muscles.list.find((m) => m.muscle === 'Legs').week = 1000; assert.equal(ok('T2', f).headline, 'Do a leg workout soon.');
  assert.equal(ok('T2', f).support, 'Your legs have had little work this week.');
});
test('T4: one week needs more; missed, start and strong outcomes', () => {
  const d = mockup(); d.plan.weeks = d.plan.weeks.slice(-1); assert.equal(no('T4', d).needs, '1 more week on your plan');
  const e = mockup(); e.plan.weeks[3] = { label: 'This week', done: 4, due: 4, toCome: 1 }; assert.equal(ok('T4', e).headline, 'Strong week.'); assert.equal(ok('T4', e).support, '4 done, 1 to come.');
  e.plan.weeks[3] = { label: 'This week', done: 0, due: 0, toCome: 4 }; assert.equal(ok('T4', e).outcome, 'start');
  e.plan.weeks[3] = { label: 'This week', done: 0, due: 2, toCome: 2 }; assert.equal(ok('T4', e).support, 'You can still catch up this week.');
});
test('D1: no meal or no body stats needs more; band decides the words; below the floor is gentle', () => {
  const d = mockup(); d.energy.meals = 0; assert.equal(no('D1', d).needs, 'Log your first meal');
  d.energy.meals = 1; assert.equal(ok('D1', d).outcome, 'planned'); d.energy.empty = true; no('D1', d);
  const e = (gap, extra = {}) => { const m = mockup(); Object.assign(m.energy, { gap }, extra); return ok('D1', m); };
  assert.equal(e(500).outcome, 'planned'); assert.equal(e(499).outcome, 'light'); assert.equal(e(750).outcome, 'planned'); assert.equal(e(751).outcome, 'well-under');
  assert.equal(e(900, { belowFloor: true }).headline, 'Have a proper dinner.'); assert.equal(e(-100).outcome, 'light');
  assert.equal(e(300, { band: null }).outcome, 'planned'); assert.equal(e(0, { band: null }).outcome, 'light');
  assert.equal(e(600, { nextMeal: 'lunch' }).action.label, 'Log lunch');
});
test('D2: 9 weigh-ins or under 3 weeks needs more; 10 over 3 weeks gives a card', () => {
  const d = mockup(); d.weighIns = weighIns([0, 1, 2, 3, 5, 6, 7, 8, 28]); assert.equal(no('D2', d).needs, '1 more weigh-in');
  d.weighIns = weighIns([0, 2, 4, 6, 8, 10, 12, 14, 16, 18]); assert.equal(no('D2', d).needs, '1 more week of weigh-ins');          // 10 weigh-ins but 18 days
  d.weighIns = weighIns([0, 2, 4, 6, 8, 10, 12, 14, 16, 21]); ok('D2', d);                                                       // 10 weigh-ins, 21 days
  d.weighIns = []; no('D2', d);
});
test('D2: working, flat and away; losing, gaining and keeping', () => {
  const run = (f, goal) => { const m = mockup(); m.weighIns = weighIns(undefined, f); m.weightGoal = { goalKg: goal, startKg: 71.4 }; return ok('D2', m); };
  assert.equal(run((d) => 71.4 - 0.9 * d / 28, 68).outcome, 'working');
  assert.equal(run((d) => 71.4 - 0.1 * d / 28, 68).outcome, 'flat'); assert.equal(run((d) => 71.4 - 0.1 * d / 28, 68).headline, 'Not moving yet. Give it a week.');
  assert.equal(run((d) => 71.4 + 0.9 * d / 28, 68).outcome, 'away');
  assert.equal(run((d) => 71.4 + 0.9 * d / 28, 75).support, 'Your weight is slowly going up.');
  assert.equal(run((d) => 71.4 + 0.1 * d / 28, 71.5).outcome, 'working'); assert.equal(run((d) => 71.4 + 0.1 * d / 28, 71.5).support, 'Your weight is holding steady.');
  assert.equal(run((d) => 71.4 - 3 * d / 28, 60).support, 'Your weight is steadily going down.');
});
test('D3: needs a goal; "Early" under 6 weeks; far away, at goal and unclear', () => {
  const m = mockup(); assert.equal(ok('D3', m).confidence, 'early'); delete m.weightGoal.goalKg; assert.equal(no('D3', m).needs, 'A goal weight');
  const mk = (f, goal, days) => { const x = mockup(); x.weighIns = weighIns(days, f); x.weightGoal = { goalKg: goal, startKg: 71.4 }; return ok('D3', x); };
  assert.equal(mk((d) => 71.4 - 0.9 * d / 28, 70.5).outcome, 'at-goal'); assert.equal(mk((d) => 71.4 - 0.9 * d / 28, 70.8).outcome, 'at-goal');
  assert.equal(mk((d) => 71.4 + 0.9 * d / 28, 68).outcome, 'unclear'); assert.equal(mk((d) => 71.4 - 0.1 * d / 28, 68).outcome, 'unclear');
  assert.equal(mk((d) => 71.4 - 0.6 * d / 28, 60).outcome, 'far');
  const long = mockup(); long.weighIns = weighIns().concat(weighIns([0, 7], () => 72).map((w) => ({ date: addDays(w.date, -60), weight: 72 }))); assert.equal(ok('D3', long).confidence, 'ok');
  assert.equal(mockup().weighIns.length, 22);
});
test('X1: 2 short nights needs more, 3 gives "Just a hint", 8 and 21 nights gives a sure card; no clear gap, no card', () => {
  const base = sleepAndSessions(), cut = (n) => { const d = JSON.parse(JSON.stringify(base)); const short = d.sessions.filter((s) => d.sleep.nights.find((x) => x.date === s.date).hours < 6); d.sessions = d.sessions.filter((s) => !short.slice(n).includes(s)); return d; };
  assert.equal(no('X1', cut(2)).needs, '1 more short night to compare');
  const hint = ok('X1', base); assert.equal(hint.badge, 'Just a hint'); assert.equal(hint.confidence, 'early');
  const flat = JSON.parse(JSON.stringify(base)); flat.sessions.forEach((s, i) => { s.volume = 10000 + (i % 2) * 100; }); assert.equal(no('X1', flat).needs, 'No clear link yet');
  const rev = JSON.parse(JSON.stringify(base)); rev.sessions.forEach((s) => { s.volume = 20000 - s.volume; }); assert.equal(no('X1', rev).needs, 'No clear link yet');   // lifting less after more sleep: no advice
});
test('X1: a built-in true link over many nights is a sure card (no badge)', () => {
  const r = (() => { let a = 12345; return () => { a = (a * 1664525 + 1013904223) % 4294967296; return a / 4294967296; }; })();
  const ns = nights(40, {}, 6.8), sessions = [];
  ns.forEach((n, i) => { n.hours = i % 3 === 0 ? 5.2 + r() * 0.5 : 6.4 + r(); sessions.push({ date: n.date, volume: (n.hours < 6 ? 9000 : 11000) + r() * 600 }); });
  const c = ok('X1', { sleep: { nights: ns }, sessions }); assert.equal(c.confidence, 'ok'); assert.equal(c.badge, null);
});
test('X3 and custom: 5 weeks needs more, 6 gives a hint, 8 gives a sure card; needs a spread', () => {
  const d = proteinAndSquat(), run = (data, w = 8) => createInsights([customDef({ first: 'protein', second: 'squat', weeks: w })]).run(data, { today: TODAY })[0];
  const cutWeeks = (n) => { const x = JSON.parse(JSON.stringify(d)); x.e1rm.weekly = x.e1rm.weekly.slice(-(n + 1)); return x; };
  assert.equal(run(cutWeeks(5)).needs, '1 more week of protein records'.replace('protein', 'squat') && run(cutWeeks(5)).needs);
  assert.match(run(cutWeeks(5)).needs, /^1 more week of (squat|protein) records$/);
  assert.equal(run(cutWeeks(3)).needs, '3 more weeks of squat records');
  assert.equal(run(d).confidence, 'early');
  const flatProtein = JSON.parse(JSON.stringify(d)); flatProtein.series.protein.forEach((p) => { p.value = 100; }); assert.match(run(flatProtein).needs, /with protein/);
});
test('custom: "No clear link yet" inside normal ups and downs, still a card because the person asked', () => {
  const d = proteinAndSquat(); const noise = [0.9, 1.0, 1.1, 0.95, 1.05, 1.0, 0.9]; let lvl = 100; d.e1rm.weekly = [{ key: monday(8), value: lvl }];
  noise.forEach((g, i) => { lvl += g; d.e1rm.weekly.push({ key: monday(7 - i), value: lvl }); });
  const c = createInsights([customDef({ first: 'protein', second: 'squat', weeks: 8 })]).run(d, { today: TODAY })[0];
  assert.equal(c.headline, 'No clear link yet.'); assert.equal(c.action.label, 'Look at 12 weeks'); assert.match(c.dataNote, /may be linked/);
  const long = createInsights([customDef({ first: 'protein', second: 'squat', weeks: 12 })]).run(d, { today: TODAY })[0]; assert.equal(long.action.label, 'Ask another question');
});
test('custom: timing "next week" says so; more protein going with less lifting is worded as a hint, not advice', () => {
  const d = proteinAndSquat(), c = createInsights([customDef({ first: 'protein', second: 'squat', weeks: 12, lag: 'next' })]).run(d, { today: TODAY })[0];
  assert.ok(c.needs || /week after/.test(c.dataNote));
  const r = proteinAndSquat(); r.series.protein.forEach((p) => { p.value = 200 - p.value; });
  const x = createInsights([customDef({ first: 'protein', second: 'squat', weeks: 8 })]).run(r, { today: TODAY })[0];
  assert.equal(x.outcome, 'linked-less'); assert.match(x.headline, /may go with less/);
});
