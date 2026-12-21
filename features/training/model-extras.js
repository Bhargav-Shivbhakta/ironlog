// The streak, the goals and the devices that the Wide and Tall bodies and the sheets draw, read through the same engine-shaped reader as model-read.js. The peek imports this file
// only for Wide and Tall; the full model has it with model.js.
import { circleViews, commentsFor } from './circle.js';
import { addDays, weekday } from '../../engines/time/civil.js';
import { fmt0 } from './model-read.js';

// X: {engine, deps, today, profile}; returns {readExtras(S), all(S)}: all adds the devices as well (the first load of the full model)
export function extrasOf({ engine, deps, today, profile }) {
  async function readExtras(S) {
    const date = S.date, st = await engine.streak(profile, { today: date }).catch(() => 0), pa = deps.partnerStreak ? await deps.partnerStreak().catch(() => null) : null;
    S.comments = deps.store ? await commentsFor(deps.store, date).catch(() => []) : [];
    S.streak = [st, pa ? pa.days : null]; S.partner = pa ? pa.name : '';
    const people = deps.sharing ? await deps.sharing.people().catch(() => []) : [], views = people.length ? await circleViews({ engine, people: people.filter((x) => x.role !== 'coach'), today: date }) : [];
    S.streaks = views.filter((v) => v.state === 'ok').map((v) => ({ name: v.name, days: v.streak, role: v.role })); if (!S.streaks.length && pa) S.streaks = [{ name: pa.name, days: pa.days, role: 'partner' }];
    if (S.streaks.length) { S.streak[1] = S.streaks[0].days; S.partner = S.streaks[0].name; }
    const wk = addDays(date, -((weekday(date) + 6) % 7)), lifts = await engine.lifts({ days: 8 }), cardio = await engine.cardio.list({ days: 8 });
    const lifted = new Set(lifts.filter((w) => w.date >= wk && (w.exercises || []).some((e) => e.sets.length)).map((w) => w.date));
    const plan = await engine.plan(date), ws = plan ? plan.resolved.weekSchedule : profile.weekSchedule || {};
    const trainDays = Object.values(ws).filter((x) => x.status === 'Train').length || 4;
    const diet = deps.diet ? await deps.diet().catch(() => null) : null, inp = await engine.targetInputs();
    const defs = [...(diet ? [{ label: 'Calories', val: fmt0(diet.kcal[1]) + ' kcal' }, { label: 'Protein', val: diet.protein[1] + ' g' }] : []),
      { label: 'Steps', val: fmt0((profile.targets && profile.targets.steps) || 9000) }, { label: 'Lifting', val: trainDays + '/wk' }, { label: 'Cardio', val: '2/wk' }];
    const rows = await engine.targets.rows({ defs, log: S.checkin || inp.log, totals: diet ? { calories: diet.kcal[0], protein: diet.protein[0] } : {}, lifts: inp.lifts, cardioDays: inp.cardioDays, fixedPlan: false, phaseN: null });
    const names = { Lifting: 'Lifts' }, units = { Lifting: 'this week', Cardio: 'this week', Calories: 'kcal', Protein: 'g', Steps: '' };
    const g = rows.filter((r) => r.kind === 'bar').map((r) => [names[r.label] || r.label, units[r.label] || '', +r.current, r.targetNum, r.label, r.edited]);
    S.rings = engine.targets.rings(rows);
    S.goals = g;
  }
  const all = async (S) => { await readExtras(S); S.devices = deps.health ? await deps.health.workouts(S.date).catch(() => []) : []; };
  return { readExtras, all };
}
