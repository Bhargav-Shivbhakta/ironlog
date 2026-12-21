// Streaks and partner comparison. Port of gym/index.html readProfileTraining (the logic part) and workoutStreakFor.
import { addDays, weekday, weekStartOf } from '../time/civil.js';
import { setVolumeKg } from './muscles.js';
import { DAY_NAMES, trainedDates, workoutStreak } from './streak-core.js';
export { trainedDates, workoutStreak } from './streak-core.js';
// Dates the person trained: a check-in with the workout habit, or a workout record with at least one set.
// Consecutive trained days back from today. Days the plan marks as not "Train" neither break nor add; today not done yet does not break.
// prof: {weekSchedule:{Monday:{status}}, program:{startDate}}
// Longest run of consecutive trained calendar days (for "best streak").
export function bestStreak(trained) {
  const days = [...trained].sort(); let best = 0, run = 0, prev = null;
  for (const d of days) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return best;
}
// Side-by-side numbers for the partner view. each side: {name, lifts, daily, prof, unitFor}. Only what the partner shared is passed in.
export function compare(me, partner, today, weekStart = 'mon') {
  const from = weekStartOf(today, weekStart);
  const side = (s) => {
    const t = trainedDates(s.daily, s.lifts);
    const week = [...t.trained].filter((d) => d >= from && d <= today);
    let kg = 0;
    for (const w of s.lifts) if (w.date >= from && w.date <= today) for (const e of w.exercises || []) for (const set of e.sets || []) kg += setVolumeKg(s.unitFor || (() => 'kg'), e.id, set);
    return { name: s.name, streak: workoutStreak(s.prof, t.trained, today), best: bestStreak(t.trained), trainedToday: t.trained.has(today), sessionsThisWeek: week.length, kgThisWeek: Math.round(kg) };
  };
  const a = side(me), b = side(partner);
  return { me: a, partner: b, bothTrainedToday: a.trainedToday && b.trainedToday, weekFrom: from };
}
