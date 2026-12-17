// The Energy card on the store: reads the body stats, today's weight and steps (check-in), the workouts and cardio the Training engine saved,
// and what was eaten, then hands the numbers to the pure energyCard(). Nothing is cached: every call reads fresh, so no event has to clear anything.
import { RULES } from './config.js';
import { energyCard } from './energy-card.js';
import { ageOf, restingEnergy, activityFactor } from './targets.js';
import { addDays } from '../time/civil.js';

export function createEnergy({ store, today, estimators = {}, setup, totals }) {
  async function forDate(date = today()) {
    const su = await setup.rec('setup'), tg = await setup.rec('targets'), mode = await setup.mode();
    if (mode && mode.mode === 'logOnly') return { hidden: true };                                  // log-only: no calorie totals unless turned on
    if (!su) return { empty: true, label: 'Add body stats' };
    const cks = await store.query('checkins', [['date', '>=', addDays(date, -60)], ['date', '<=', date]]);
    const byDate = cks.map((c) => ({ ...c, date: c.date || c.id })).sort((a, b) => (a.date < b.date ? -1 : 1));
    const todays = byDate.find((c) => c.date === date), latest = [...byDate].reverse().find((c) => c.weight > 0);
    const kg = (todays && todays.weight > 0 && +todays.weight) || (latest && +latest.weight) || su.startWeightKg;
    const age = ageOf({ birthYear: su.birthYear }, date), bmr = age != null && kg ? restingEnergy(su.sex, kg, su.heightCm, age) : null;
    const [ws, cardio] = await Promise.all([store.query('workouts', [['date', '==', date]]), store.query('cardio', [['date', '==', date]])]);
    const liftSec = ws.reduce((s, w) => s + (w.sessionDurationSec || 0), 0);
    const liftKcal = liftSec && kg ? Math.round(RULES.energy.liftMet * kg * (liftSec / 3600)) : 0;
    let cardioKcal = 0, cardioSteps = 0;
    for (const e of cardio) { const k = estimators.cardio ? estimators.cardio(e, kg) : null; cardioKcal += (k && k.active) || e.activeCal || 0; cardioSteps += estimators.cardioSteps ? estimators.cardioSteps(e) : 0; }
    const t = await totals(date);
    return energyCard({ bmr, weightKg: kg, activityFactor: activityFactor(su.activity), steps: todays && todays.steps > 0 ? +todays.steps : null, cardioSteps, workouts: { liftKcal, cardioKcal }, eaten: t.calories, target: tg ? { kcal: tg.kcal, floor: tg.floor } : null, dayOver: date < today() });
  }
  return { forDate };
}
