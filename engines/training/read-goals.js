// The reads behind the goal rings (the Wide and Tall widgets, the sheets): today's check-in, the last 8 days of lifts and cardio, and the target rows over the plan-settings doc.
// Read only; the full engine (engine-tools.js, meta-tools.js) uses the same functions. Kept apart from read.js so the Small, Medium and Large peeks do not carry it.
import { addDays } from '../time/civil.js';
import * as D from './dashboard.js';

const META = ['id', 'owner', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'deleted', 'v', 'lastChangeId'];
export const strip = (r) => Object.fromEntries(Object.entries(r).filter(([k]) => !META.includes(k)));
export const cardioDays = (recs) => { const m = {}; for (const r of recs) (m[r.date] = m[r.date] || []).push(r); return Object.entries(m).map(([date, list]) => ({ date, entries: list.sort((a, b) => (a.createdAt - b.createdAt) || (a.id < b.id ? -1 : 1)).map((x) => ({ ...strip(x), date: undefined, _id: x.id })).map(({ date: _d, ...e }) => e) })); };

// deps: {store, today}
export function goalReads({ store, today }) {
  const since = (days) => [['date', '>=', addDays(today(), -days)]];
  async function logs(days) {
    const [daily, lifts, cardio] = await Promise.all([store.query('checkins', since(days)), store.query('workouts', since(days)), store.query('cardio', since(days))]);
    return { daily, lifts, cardio: cardioDays(cardio).map((d) => ({ date: d.date, entries: d.entries.map(({ _id, ...e }) => e) })) };
  }
  const targets = {
    override: async (o) => { const { id, owner, createdBy, createdAt, updatedBy, updatedAt, lastChangeId, deleted, v, ...rest } = (await store.get({ kind: 'trainingPlan', id: 'targets', owner: o && o.owner }, o && o.owner ? { owner: o.owner, source: 'server' } : undefined)) || {}; return rest; },
    rows: async ({ defs, log, totals, lifts, cardioDays: cd, fixedPlan, phaseN }, o) => D.targetRows({ defs, override: await targets.override(o), fixedPlan, phaseN, live: D.liveValues({ log, totals, counts: D.weekCounts(lifts, cd, today()) }) }),
    rings: D.goalRings,
  };
  const targetInputs = async () => { const { daily, lifts, cardio } = await logs(8); return { log: daily.find((d) => d.date === today()) || null, lifts, cardioDays: cardio }; };
  return { targets, targetInputs };
}
