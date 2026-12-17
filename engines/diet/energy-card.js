// The Energy card numbers (CEO decisions 2026-12-17: "deficit first", "split in plain words"). NEW; replaces the Training ring's
// "Burned / Eaten / Net" with: Body at rest + Moving around + Workouts = Energy used, against Food eaten, and the gap as the big number.
// Pure. Workouts come in as numbers (the Training engine's events and records are read by engine.js, not here).
// Rules kept from the compliance doc: workouts never raise the eating target ("remaining" ignores them), no praise for eating less.
import { RULES } from './config.js';
import { say } from './copy.js';

const E = RULES.energy, D = RULES.day;
// input: {bmr, weightKg, activityFactor, steps (null when unknown), cardioSteps (steps already inside a logged cardio session),
//         workouts: {liftKcal, cardioKcal}, eaten, target: {kcal, floor} | null, dayOver: bool}
export function energyCard(i) {
  if (!i.bmr) return { empty: true, label: 'Add body stats' };
  const kg = i.weightKg || E.defaultWeightKg, w = i.workouts || {};
  const steps = i.steps > 0 ? Math.max(0, i.steps - (i.cardioSteps || 0)) : null;       // treadmill steps are inside the cardio session: not counted twice
  const moving = steps != null ? Math.round(steps * kg * E.stepKcalPerKgStep) : Math.round(i.bmr * ((i.activityFactor || RULES.activityFactor[RULES.defaultActivity]) - 1));
  const atRest = Math.round(i.bmr), workouts = Math.round((w.liftKcal || 0) + (w.cardioKcal || 0)), used = atRest + moving + workouts, eaten = Math.round(i.eaten || 0);
  const gap = used - eaten, kind = gap > 0 ? 'deficit' : gap < 0 ? 'surplus' : 'even', t = i.target || null;
  let vs = 'none';
  if (eaten > 0 && t) vs = eaten < t.kcal * D.under ? 'under' : eaten > t.kcal * D.over ? 'over' : 'ok';
  const belowFloor = !!(t && i.dayOver && eaten > 0 && eaten < t.floor);
  const statusLabel = belowFloor ? say('floor', { floor: t.floor.toLocaleString('en-US') }) : { none: 'Nothing logged yet', under: 'Under your target', ok: 'On track', over: 'Over your target' }[vs];
  const top = Math.max(used, eaten, 1);
  return {
    empty: false, atRest, moving, movingSource: steps != null ? 'steps' : 'estimate', workouts, used, eaten, gap, kind, big: Math.abs(gap),
    headline: kind === 'even' ? 'Even today' : Math.abs(gap).toLocaleString('en-US') + ' kcal ' + (kind === 'deficit' ? 'under' : 'over') + ' today',
    vsGoal: vs, statusLabel, belowFloor, praise: false,                                         // never "good job for eating less"
    remaining: t ? Math.max(0, t.kcal - eaten) : null,                                          // workouts are NOT added to the eating target
    sum: `${atRest} + ${moving} + ${workouts} = ${used} used, ${eaten} eaten`,
    bars: { scale: top, used: { atRest: atRest / top, moving: moving / top, workouts: workouts / top }, eaten: eaten / top, gapStartsAt: Math.min(used, eaten) / top, gap: Math.abs(gap) / top },
    rows: [
      { key: 'atRest', label: 'Body at rest', kcal: atRest, info: 'Energy your body uses while you rest.' },
      { key: 'moving', label: 'Moving around', kcal: moving, info: steps != null ? 'Walking and daily movement, worked out from your steps.' : 'Walking and daily movement, estimated from the activity you chose.' },
      { key: 'workouts', label: 'Workouts', kcal: workouts, info: 'The training sessions you logged.' },
      { key: 'eaten', label: 'Food eaten', kcal: eaten, info: 'Everything you logged today.' },
    ],
    note: say('estimate'),
  };
}
