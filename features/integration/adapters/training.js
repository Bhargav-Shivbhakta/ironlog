// What Training provides (contract.js PROVIDES.training): is it a training day, what was done, how long.
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const LEGS = /squat|deadlift|leg|lunge|calf/i;
export function createTrainingAdapter(h) {
  const T = () => h.engine('training');
  const dayName = (date) => NAMES[new Date(date + 'T12:00:00Z').getUTCDay()];
  const planned = async (date) => { const t = await T(), pl = await t.plan(date).catch(() => null); return ((pl && pl.resolved && pl.resolved.workouts) || {})[dayName(date)] || []; };
  const done = async (date) => (await (await T()).lifts({ days: 3 })).filter((w) => w.date === date);
  return {
    // planned workout day, or a workout already logged that day
    async isTrainingDay(date) { return (await planned(date)).length > 0 || (await done(date)).length > 0; },
    // a day that asks a lot of the body (legs): Chores offers the big jobs to someone else (CHR-A04)
    async isHeavyDay(date) { return (await planned(date)).some((x) => LEGS.test(x.name)) || (await done(date)).some((w) => (w.exercises || []).some((x) => LEGS.test(x.name))); },
    // the day as Skin and Pledge ask for it: the finished sessions (seconds) and whether the plan says train
    async day(date) { const d = date || h.today(); return { sessions: (await done(d)).map((w) => ({ durationSec: w.sessionDurationSec || 0 })), planStatus: (await planned(d)).length ? 'Train' : 'Rest' }; },
    async workouts(date) { return (await done(date)).map((w) => ({ id: w.id, date: w.date, day: w.day, minutes: Math.round((w.sessionDurationSec || 0) / 60), sets: (w.exercises || []).reduce((n, e) => n + (e.sets || []).length, 0) })); },
    async minutes(date) { return (await done(date)).reduce((n, w) => n + Math.round((w.sessionDurationSec || 0) / 60), 0); },
    // Schedule's "workout day" pattern for its day shape (sync in the engine, so it answers from what was last read)
    async todayPlanName(date) { const l = await planned(date); return l.length ? dayName(date) : null; },
  };
}
