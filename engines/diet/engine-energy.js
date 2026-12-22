// The Energy card on the store: reads the body stats, today's weight and steps (check-in), the workouts and cardio the Training engine saved,
// and what was eaten, then hands the numbers to the pure energyCard(). Nothing is cached: every call reads fresh, so no event has to clear anything.
import { RULES } from './config.js';
import { energyCard } from './energy-card.js';
import { ageOf, restingEnergy, activityFactor } from './targets.js';
import { addDays } from '../time/civil.js';

export function createEnergy({ store, today, estimators = {}, setup, totals, totalsFor }) {
  // one day's card from records already read: `cks` check-ins up to that day (oldest first), `ws` and `cardio` of that day
  function card(date, { su, tg, cks, ws, cardio, eaten }) {
    const todays = cks.find((c) => c.date === date), latest = [...cks].reverse().find((c) => c.weight > 0);
    const kg = (todays && todays.weight > 0 && +todays.weight) || (latest && +latest.weight) || su.startWeightKg;
    const age = ageOf({ birthYear: su.birthYear }, date), bmr = age != null && kg ? restingEnergy(su.sex, kg, su.heightCm, age) : null;
    const liftSec = ws.reduce((s, w) => s + (w.sessionDurationSec || 0), 0);
    const liftKcal = liftSec && kg ? Math.round(RULES.energy.liftMet * kg * (liftSec / 3600)) : 0;
    let cardioKcal = 0, cardioSteps = 0;
    for (const e of cardio) { const k = estimators.cardio ? estimators.cardio(e, kg) : null; cardioKcal += (k && k.active) || e.activeCal || 0; cardioSteps += estimators.cardioSteps ? estimators.cardioSteps(e) : 0; }
    return energyCard({ bmr, weightKg: kg, activityFactor: activityFactor(su.activity), steps: todays && todays.steps > 0 ? +todays.steps : null, cardioSteps, workouts: { liftKcal, cardioKcal }, eaten, target: tg ? { kcal: tg.kcal, floor: tg.floor } : null, dayOver: date < today() });
  }
  const sorted = (cks) => cks.map((c) => ({ ...c, date: c.date || c.id })).sort((a, b) => (a.date < b.date ? -1 : 1));
  async function forDate(date = today()) {
    const su = await setup.rec('setup'), tg = await setup.rec('targets'), mode = await setup.mode();
    if (mode && mode.mode === 'logOnly') return { hidden: true };                                  // log-only: no calorie totals unless turned on
    if (!su) return { empty: true, label: 'Add body stats' };
    const cks = sorted(await store.query('checkins', [['date', '>=', addDays(date, -60)], ['date', '<=', date]]));
    const [ws, cardio] = await Promise.all([store.query('workouts', [['date', '==', date]]), store.query('cardio', [['date', '==', date]])]);
    const t = await totals(date);
    return card(date, { su, tg, cks, ws, cardio, eaten: t.calories });
  }
  // Eaten against burned, day by day, oldest first (DIET-163). One read of each kind for the whole span. {hidden} | {empty} | {days: [{date, eaten, used}]}
  async function range(n = 14) {
    const su = await setup.rec('setup'), tg = await setup.rec('targets'), mode = await setup.mode();
    if (mode && mode.mode === 'logOnly') return { hidden: true };
    if (!su) return { empty: true };
    const end = today(), dates = Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));
    const [all, ws, cardio, eaten] = await Promise.all([store.query('checkins', [['date', '>=', addDays(dates[0], -60)], ['date', '<=', end]]), store.query('workouts', [['date', '>=', dates[0]]]), store.query('cardio', [['date', '>=', dates[0]]]), totalsFor(dates)]);
    const cks = sorted(all), days = dates.map((date, i) => { const c = card(date, { su, tg, cks: cks.filter((x) => x.date <= date && x.date >= addDays(date, -60)), ws: ws.filter((w) => w.date === date), cardio: cardio.filter((e) => e.date === date), eaten: eaten[i].calories }); return c.empty ? null : { date, eaten: c.eaten, used: c.used }; });
    return days.every(Boolean) ? { days } : { empty: true };
  }
  return { forDate, range };
}
