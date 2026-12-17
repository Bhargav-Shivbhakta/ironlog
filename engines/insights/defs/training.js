// Training insights T1 to T4 (analytics-ten.md §3.1; wording from design/analytics-mockup.html).
import { RULES } from '../config.js';
import { median, roundTo, round1 } from '../stats.js';
import { kg, signedKg, plural } from '../wording.js';
import { tableOf } from '../card.js';
import { weekLabel, lineChart } from './helpers.js';

const R = RULES;

// ---- T1: Am I getting stronger? -------------------------------------------------------------------------------------
// data.e1rm = {lift, weekly:[{key: week start, value: best estimated max that week}], sessions}
export const T1 = {
  id: 'T1', app: 'training', topic: 'Strength', question: 'Am I getting stronger?',
  inputs: [{ key: 'e1rm', kinds: ['workouts'] }], privacy: { partner: 'view' }, min: R.strength,
  measure(data, ctx) {
    const e = data.e1rm, M = R.strength;
    if (!e || !e.weekly || !e.weekly.length) return { needs: 'Log a few lifts first' };
    const lift = e.lift || 'lift', weeks = e.weekly.slice().sort((a, b) => (a.key < b.key ? -1 : 1)).slice(-M.windowWeeks);
    if (e.sessions < M.minSessions) return { needs: plural(M.minSessions - e.sessions, 'more ' + lift + ' session', 'more ' + lift + ' sessions') };
    if (weeks.length < M.minWeeks) return { needs: plural(M.minWeeks - weeks.length, 'more week of ' + lift, 'more weeks of ' + lift) };
    const pts = weeks.map((w) => ({ label: weekLabel(w.key, ctx.today), value: w.value }));
    const change = roundTo(weeks[weeks.length - 1].value - weeks[0].value, R.rounding.liftKg);
    return { lift, pts, change, n: e.sessions, weeks: weeks.length };
  },
  outcomes: [
    { id: 'up', when: (f) => f.change >= R.strength.upKg, headline: 'You are getting stronger. Lift a little more.', support: 'Small steps are working.', action: { id: 'training.addWeight', label: 'Add 2.5 kg next time' } },
    { id: 'steady', when: (f) => f.change > R.strength.downKg, headline: 'Your lifts are holding steady.', support: 'Steady is fine. Try one more rep.', action: { id: 'training.addRep', label: 'Add a rep next time' } },
    { id: 'dip', when: () => true, headline: 'A lighter patch. It happens.', support: 'Rest well and keep showing up.', action: { id: 'training.openLog', label: 'Open your log' } },
  ],
  why: (f) => ({
    numbers: [{ label: 'Change', value: signedKg(f.change), note: 'in ' + f.weeks + ' weeks, ' + f.lift, app: 'training' }],
    chart: lineChart('Est. max (kg)', f.pts, ['Weeks ago', 'Est. max (kg)']), tables: [], note: 'Warm-up sets left out.',
  }),
  basis: (f) => 'From ' + f.n + ' ' + f.lift + ' sessions.', early: (f) => f.weeks < 4,
};

// ---- T3: Should I push or ease off today? ---------------------------------------------------------------------------
// data.sleep = {nights:[{date, hours}]}; data.legs = {last48, usual, weeks}
export const T3 = {
  id: 'T3', app: 'training', topic: 'Today', question: 'Should I push or ease off today?',
  inputs: [{ key: 'sleep', kinds: ['checkins'] }, { key: 'legs', kinds: ['workouts'] }], privacy: { partner: 'never' }, min: R.today,
  measure(data, ctx) {
    const T = R.today, nights = (data.sleep && data.sleep.nights) || [], legs = data.legs;
    if (nights.length < T.minNights) return { needs: plural(T.minNights - nights.length, 'more night of sleep', 'more nights of sleep') };
    const last = nights.find((x) => x.date === ctx.today);
    if (!last) return { needs: "Last night's sleep" };
    if (!legs || !(legs.usual > 0)) return { needs: 'A few weeks of leg days' };
    const usual = median(nights.filter((x) => x !== last).map((x) => x.hours));
    const shortSleep = last.hours < T.shortSleepH || last.hours <= usual - T.sleepBelowUsualH, heavyLegs = legs.last48 >= legs.usual * T.legsHeavy;
    return { sleepLast: last.hours, sleepUsual: round1(usual), legsLast: legs.last48, legsUsual: legs.usual, shortSleep, heavyLegs, n: nights.length, weeks: legs.weeks || 0 };
  },
  outcomes: [
    { id: 'ease', when: (f) => f.shortSleep && f.heavyLegs, headline: 'Take it easy today.', support: 'You slept little and worked your legs yesterday.', action: { id: 'training.swapUpper', label: 'Swap to upper body' } },
    { id: 'lighter', when: (f) => f.shortSleep, headline: 'Go a little lighter today.', support: 'You slept little last night.', action: { id: 'training.startLight', label: 'Start a lighter session' } },
    { id: 'legs', when: (f) => f.heavyLegs, headline: 'Go easy on your legs today.', support: 'You worked your legs yesterday.', action: { id: 'training.swapUpper', label: 'Swap to upper body' } },
    { id: 'go', when: () => true, headline: 'You are ready to train.', support: 'You slept well and are rested.', action: { id: 'training.start', label: 'Start as planned' } },
  ],
  why: (f) => ({
    numbers: [{ label: 'Sleep', value: f.sleepLast + ' h', note: 'last night', app: 'clock' }, { label: 'Legs lifted', value: kg(f.legsLast), note: 'yesterday', app: 'training' }],
    tables: [{ title: 'Today against your usual', cols: ['When', 'Sleep', 'Legs lifted'], rows: [['Last night, yesterday', f.sleepLast + ' h', kg(f.legsLast)], ['Your usual', f.sleepUsual + ' h', kg(f.legsUsual)]] }], note: '',
  }),
  basis: (f) => 'From ' + f.n + ' nights of sleep and ' + f.weeks + ' weeks of training.',
};

// ---- T2: Am I training the right things? ----------------------------------------------------------------------------
// data.muscles = {weeks, list:[{muscle, week, usual}]} in kg
const PHRASE = { back: ['back', 'Your back has'], legs: ['leg', 'Your legs have'], chest: ['chest', 'Your chest has'], shoulders: ['shoulder', 'Your shoulders have'], arms: ['arm', 'Your arms have'], core: ['core', 'Your core has'] };
const phrase = (m) => PHRASE[m.toLowerCase()] || [m.toLowerCase(), 'Your ' + m.toLowerCase() + ' has'];
const status = (v) => (v >= R.balance.targetHighKg ? 'Above' : v >= R.balance.targetLowKg ? 'On target' : v >= R.balance.justUnderKg ? 'Just under' : 'Low');
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];
const dayWord = (n, muscle) => (n === 0 ? 'no ' + phrase(muscle)[0] + ' day yet' : COUNT[n].toLowerCase() + ' ' + phrase(muscle)[0] + (n === 1 ? ' day' : ' days'));
// "Two leg days, no back day yet. " from data.muscles.days = {legs: 2, back: 0} (days each muscle was trained in the last 7 days)
function dayNote(f) {
  if (!f.days || !f.behind) return '';
  const top = f.list[0].muscle, tn = f.days[top.toLowerCase()], bn = f.days[f.behind.muscle.toLowerCase()];
  if (tn == null || bn == null || tn > 7 || bn > 7 || top === f.behind.muscle) return '';
  const a = tn === 0 ? 'No ' + phrase(top)[0] + ' day' : COUNT[tn] + ' ' + phrase(top)[0] + (tn === 1 ? ' day' : ' days');
  return a + ', ' + dayWord(bn, f.behind.muscle) + '. ';
}
export const T2 = {
  id: 'T2', app: 'training', topic: 'Balance', question: 'Am I training the right things?',
  inputs: [{ key: 'muscles', kinds: ['workouts'] }], privacy: { partner: 'view' }, min: R.balance,
  measure(data) {
    const m = data.muscles;
    if (!m || !m.list || !m.list.length) return { needs: 'Log a few workouts first' };
    if (m.weeks < R.balance.minWeeks) return { needs: plural(R.balance.minWeeks - m.weeks, 'more week of training', 'more weeks of training') };
    const behind = m.list.filter((x) => x.usual > 0 && x.week / x.usual < R.balance.behind).sort((a, b) => a.week / a.usual - b.week / b.usual)[0] || null;
    const list = m.list.slice().sort((a, b) => b.week - a.week);
    return { behind, list, n: m.weeks, days: m.days || null };
  },
  outcomes: [
    { id: 'behind', when: (f) => !!f.behind, headline: (f) => 'Do a ' + phrase(f.behind.muscle)[0] + ' workout soon.', support: (f) => phrase(f.behind.muscle)[1] + ' had little work this week.',
      action: (f) => ({ id: 'training.addDay', label: 'Add a ' + phrase(f.behind.muscle)[0] + ' day', params: { muscle: f.behind.muscle.toLowerCase() } }) },
    { id: 'balanced', when: () => true, headline: 'Your week looks balanced.', support: 'Every muscle got some work.', action: { id: 'training.openWeek', label: 'See your week' } },
  ],
  why(f) {
    const tables = [];
    if (f.behind) tables.push({ title: f.behind.muscle + ' against your usual', cols: [f.behind.muscle, 'Lifted'], rows: [['This week', kg(f.behind.week)], ['Your usual', kg(f.behind.usual)]] });
    tables.push({ title: 'Volume last 7 days (target 2 to 4k kg)', cols: ['Muscle', 'Volume (k kg)', 'Status'], rows: f.list.map((x) => [x.muscle, round1(x.week / 1000), status(x.week)]) });
    return { numbers: f.behind ? [{ label: f.behind.muscle, value: kg(f.behind.week), note: 'this week', app: 'training' }] : [], tables, note: dayNote(f) + 'From the last 7 days.' };
  },
  noteOnly: true, basis: (f) => 'From the last 7 days and ' + f.n + ' weeks of training.',
};

// ---- T4: Am I on plan? ----------------------------------------------------------------------------------------------
// data.plan = {weeks:[{label, done, due, toCome}]} oldest first, the last one is this week; due = planned so far
export const T4 = {
  id: 'T4', app: 'training', topic: 'Plan', question: 'Am I on plan?',
  inputs: [{ key: 'plan', kinds: ['workouts', 'trainingPlan'] }], privacy: { partner: 'view' }, min: R.plan,
  measure(data) {
    const w = (data.plan && data.plan.weeks) || [];
    if (w.length < R.plan.minWeeks) return { needs: plural(R.plan.minWeeks - w.length, 'more week on your plan', 'more weeks on your plan') };
    const cur = w[w.length - 1], done = w.reduce((s, x) => s + x.done, 0), due = w.reduce((s, x) => s + x.due, 0);
    return { weeks: w, cur, done, due, missed: Math.max(0, cur.due - cur.done), toCome: cur.toCome || 0, n: w.length };
  },
  outcomes: [
    { id: 'missed', when: (f) => f.missed > 0, headline: 'Make up the session you missed.',
      support: (f) => (f.cur.done > 0 ? 'Otherwise a strong week: ' + f.cur.done + ' done' + (f.toCome ? ', ' + f.toCome + ' to come' : '') + '.' : 'You can still catch up this week.'),
      action: { id: 'training.reschedule', label: 'Reschedule the missed one' }, visual: (f) => ({ form: 'pips', done: f.done, missed: f.due - f.done, toCome: f.toCome }) },
    { id: 'start', when: (f) => f.cur.due === 0, headline: 'Your week is just starting.', support: 'Your next session is on your plan.', action: { id: 'training.openPlan', label: 'Open your plan' }, visual: (f) => ({ form: 'pips', done: f.done, missed: f.due - f.done, toCome: f.toCome }) },
    { id: 'strong', when: () => true, headline: 'Strong week.', support: (f) => (f.toCome ? f.cur.done + ' done, ' + f.toCome + ' to come.' : 'Everything planned so far is done.'),
      action: { id: 'training.openPlan', label: 'Open your plan' }, visual: (f) => ({ form: 'pips', done: f.done, missed: f.due - f.done, toCome: f.toCome }) },
  ],
  why: (f) => ({
    numbers: [{ label: 'Sessions done', value: f.done + ' of ' + f.due, note: 'in ' + f.n + ' weeks', app: 'training' }],
    tables: [{ title: 'Planned sessions by week', cols: ['Week', 'Done', 'Due so far'], rows: f.weeks.map((x) => [x.label, x.done, x.toCome ? x.due + ' (' + x.toCome + ' to come)' : x.due]) }], note: '',
  }),
  basis: (f) => f.done + ' of ' + f.due + ' planned sessions done in ' + f.n + ' weeks.',
};
export const TRAINING = [T1, T3, T2, T4];
