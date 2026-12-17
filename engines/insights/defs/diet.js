// Diet insights D1 to D3 (analytics-ten.md §3.2; wording from design/analytics-mockup.html).
import { RULES } from '../config.js';
import { round1 } from '../stats.js';
import { num, plural } from '../wording.js';
import { lineChart } from './helpers.js';
import { addDays, daysBetween, parseKey } from '../../time/civil.js';
import { weightTrendSlope } from '../../diet/trend.js';
import { goalDateRange } from '../../diet/goal-date.js';

const R = RULES, MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthOf = (key) => MONTHS[parseKey(key).m - 1];

// ---- D1: Am I on track today? (the Energy card in words) ------------------------------------------------------------
// data.energy = the Diet engine's energyCard() result + {meals, nextMeal?, band?: {min, max}} (band = the goal's "under" range)
export const D1 = {
  id: 'D1', app: 'diet', topic: 'Today', question: 'Am I on track today?',
  inputs: [{ key: 'energy', kinds: ['diary', 'workouts', 'cardio'] }], privacy: { partner: 'view' }, min: R.energy,
  measure(data) {
    const e = data.energy;
    if (!e || e.empty) return { needs: 'Your body stats' };
    if (!(e.meals >= R.energy.minMeals)) return { needs: 'Log your first meal' };
    const meal = ['breakfast', 'lunch', 'dinner'].includes(e.nextMeal) ? e.nextMeal : 'dinner';
    return Object.assign({ meal, n: e.meals, band: e.band || null }, e);
  },
  outcomes: [
    { id: 'floor', when: (f) => f.belowFloor, headline: (f) => 'Have a proper ' + f.meal + '.', support: 'You have eaten little today.', action: (f) => ({ id: 'diet.logMeal', label: 'Log ' + f.meal, params: { slot: f.meal } }) },
    { id: 'well-under', when: (f) => f.band && f.gap > f.band.max, headline: 'Eat a little more today.', support: 'You are well under what you used.', action: (f) => ({ id: 'diet.logMeal', label: 'Log ' + f.meal, params: { slot: f.meal } }) },
    { id: 'planned', when: (f) => f.band ? f.gap >= f.band.min : f.gap > 0, headline: (f) => 'Good day. Have a normal ' + f.meal + '.', support: (f) => (f.band ? 'You ate less than you burned, as planned.' : 'You ate less than you burned.'), action: (f) => ({ id: 'diet.logMeal', label: 'Log ' + f.meal, params: { slot: f.meal } }) },
    { id: 'light', when: () => true, headline: (f) => 'Keep ' + f.meal + ' light.', support: 'You have eaten about what you used.', action: (f) => ({ id: 'diet.logMeal', label: 'Log ' + f.meal, params: { slot: f.meal } }) },
  ],
  why: (f) => ({
    numbers: [{ label: 'Food eaten', value: num(f.eaten) + ' kcal', app: 'diet' }, { label: 'Energy used', value: num(f.used) + ' kcal', app: 'training' }],
    tables: [{ title: 'Energy today (estimates)', cols: ['Part', 'kcal'], rows: [['Body at rest', f.atRest], ['Moving around', f.moving], ['Workouts', f.workouts], ['Energy used', f.used], ['Food eaten', f.eaten], [f.gap >= 0 ? 'Under' : 'Over', Math.abs(f.gap)]] }],
    summary: 'You ate ' + num(Math.abs(f.gap)) + (f.gap >= 0 ? ' less' : ' more') + ' than you used. All numbers are estimates.', note: '',
  }),
  basis: (f) => 'From ' + plural(f.n, 'meal', 'meals') + (f.movingSource === 'steps' ? ', your steps' : '') + (f.workouts ? ' and your workout.' : '.'),
};

// ---- shared by D2 and D3: the weight line over the last 28 days -----------------------------------------------------
// data.weighIns = [{date, weight}], data.weightGoal = {goalKg, startKg}
function weightFacts(data, ctx) {
  const W = R.weight, all = (data.weighIns || []).slice().sort((a, b) => (a.date < b.date ? -1 : 1)).filter((w) => w.date <= ctx.today);
  if (!all.length) return { needs: 'Weigh in a few times' };
  const last = all[all.length - 1].date, pts = all.filter((w) => daysBetween(w.date, last) <= W.windowDays);
  const span = daysBetween(pts[0].date, last);
  if (pts.length < W.minWeighIns) return { needs: plural(W.minWeighIns - pts.length, 'more weigh-in', 'more weigh-ins') };
  if (span < W.minDays) return { needs: plural(Math.ceil((W.minDays - span) / 7), 'more week of weigh-ins', 'more weeks of weigh-ins') };
  const xy = pts.map((w) => ({ x: daysBetween(pts[0].date, w.date), y: w.weight })), slope = weightTrendSlope(xy);
  const mx = xy.reduce((s, p) => s + p.x, 0) / xy.length, my = xy.reduce((s, p) => s + p.y, 0) / xy.length, at = (x) => my + slope * (x - mx);
  const xl = daysBetween(pts[0].date, last), labels = ['4 wks ago', '3 wks ago', '2 wks ago', '1 wk ago', 'Now'];
  const table = labels.map((label, i) => ({ label, value: round1(at(xl - 28 + 7 * i)) }));
  const g = data.weightGoal || null, now = round1(at(xl)), weekly = slope * 7;
  const journey = daysBetween(all[0].date, last);
  return { n: pts.length, last, weekly, now, table, down: round1(table[0].value - table[4].value), goal: g && g.goalKg != null ? g.goalKg : null, startKg: g && g.startKg != null ? g.startKg : table[0].value, journey };
}

// ---- D2: Is my diet working? ----------------------------------------------------------------------------------------
const aim = (f) => (f.goal == null || Math.abs(f.goal - f.now) < 0.5 ? 'keep' : f.goal < f.now ? 'loss' : 'gain');
const rate = (f) => (aim(f) === 'loss' ? -f.weekly : aim(f) === 'gain' ? f.weekly : -Math.abs(f.weekly));   // kg a week toward the aim (keep: 0 is best)
const flat = (f) => Math.abs(f.weekly) < R.weight.workingKgWeek;
export const D2 = {
  id: 'D2', app: 'diet', topic: 'Weight', question: 'Is my diet working?',
  inputs: [{ key: 'weighIns', kinds: ['checkins', 'body'] }, { key: 'weightGoal', kinds: ['goals'] }], privacy: { partner: 'never' }, min: R.weight,
  measure: weightFacts,
  outcomes: [
    { id: 'working', when: (f) => (aim(f) === 'keep' ? flat(f) : rate(f) >= R.weight.workingKgWeek), headline: 'Your diet is working. Eat the same this week.',
      support: (f) => (aim(f) === 'keep' ? 'Your weight is holding steady.' : 'Your weight is ' + (Math.abs(f.weekly) < 0.5 ? 'slowly' : 'steadily') + ' going ' + (f.weekly < 0 ? 'down.' : 'up.')),
      action: { id: 'diet.keepTarget', label: 'Keep your daily target' } },
    { id: 'flat', when: (f) => flat(f), headline: 'Not moving yet. Give it a week.', support: 'Your weight has been flat lately.', action: { id: 'diet.openTargets', label: 'Review your target' } },
    { id: 'away', when: () => true, headline: 'Time to adjust a little.', support: 'Your weight is going the other way.', action: { id: 'diet.openTargets', label: 'Review your target' } },
  ],
  why: (f) => ({
    numbers: [{ label: 'Weight', value: f.now + ' kg', note: (f.down >= 0 ? 'down ' : 'up ') + Math.abs(f.down) + ' in 4 weeks', app: 'diet' }],
    chart: lineChart('Trend (kg)', f.table, ['When', 'Trend (kg)']), tables: [], note: 'Dots: weigh-ins. Line: trend.',
  }),
  basis: (f) => 'From ' + f.n + ' weigh-ins.',
};

// ---- D3: Will I reach my goal? --------------------------------------------------------------------------------------
const toGo = (f) => (aim(f) === 'gain' ? f.goal - f.now : f.now - f.goal);
function goalRange(f, ctx) {
  const r = goalDateRange(toGo(f), Math.abs(rate(f)), ctx.today);
  return r;
}
const rangeText = (r) => {
  const a = monthOf(r.from), b = monthOf(r.to), ya = parseKey(r.from).y, yb = parseKey(r.to).y;
  if (a === b && ya === yb) return 'Could be around ' + a + '.';
  return 'Could be anywhere from ' + a + (ya !== yb ? ' ' + ya : '') + ' to ' + b + (ya !== yb ? ' ' + yb : '') + '. A date this far away is a guess.';
};
export const D3 = {
  id: 'D3', app: 'diet', topic: 'Goal', question: 'Will I reach my goal?',
  inputs: [{ key: 'weighIns', kinds: ['checkins', 'body'] }, { key: 'weightGoal', kinds: ['goals'] }], privacy: { partner: 'never' }, min: R.weight,
  measure(data, ctx) {
    const f = weightFacts(data, ctx);
    if (f.needs) return f;
    if (f.goal == null) return { needs: 'A goal weight' };
    const away = aim(f) === 'keep' || rate(f) < R.weight.workingKgWeek, atGoal = toGo(f) <= 0;
    const range = !atGoal && !away ? goalRange(f, ctx) : null;
    const weeks = range ? range.weeks : 0, mid = range ? addDays(ctx.today, Math.round(weeks * 7)) : null;
    return Object.assign(f, { atGoal, away: !atGoal && away, range, weeks, mid, far: weeks > R.goalDate.maxWeeks });
  },
  outcomes: [
    { id: 'at-goal', when: (f) => f.atGoal, headline: 'You are at your goal.', support: 'Keep eating the same way.', action: { id: 'diet.planMeals', label: "Plan this week's meals" } },
    { id: 'unclear', when: (f) => f.away, headline: 'Your goal date is not clear yet.', support: 'Your weight needs to move first.', action: { id: 'diet.openTargets', label: 'Review your target' } },
    { id: 'far', when: (f) => f.far, headline: 'Your goal is a long way off.', support: 'A small change could bring it closer.', action: { id: 'diet.openTargets', label: 'Review your target' } },
    { id: 'around', when: () => true, headline: (f) => 'You should reach your goal around ' + monthOf(f.mid) + '.', support: 'Keep eating the same way.', action: { id: 'diet.planMeals', label: "Plan this week's meals" },
      visual: (f) => ({ form: 'progress', start: f.startKg, now: f.now, goal: f.goal, from: f.range.from, to: f.range.to }) },
  ],
  why: (f) => ({
    numbers: [{ label: 'Now', value: f.now + ' kg', app: 'diet' }, { label: 'Goal', value: f.goal + ' kg', app: 'diet' }],
    tables: [{ title: 'Goal progress', cols: ['Item', 'Value'], rows: [['Start', f.startKg + ' kg'], ['Now', f.now + ' kg'], ['Goal', f.goal + ' kg']].concat(f.range ? [['Likely', monthOf(f.range.from) + ' to ' + monthOf(f.range.to)]] : []) }],
    note: f.range ? rangeText(f.range) : 'This is a guess from your last 4 weeks.',
  }),
  noteOnly: true, basis: (f) => 'From ' + f.n + ' weigh-ins, at the pace of the last 4 weeks.', early: (f) => f.journey < R.weight.earlyDays,
};
export const DIET = [D1, D2, D3];
