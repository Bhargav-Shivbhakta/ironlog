// streak.js: the part that first-paint code needs, kept in its own file so a first paint does not carry the rest of the module (the original re-exports it).
import { addDays, weekday } from '../time/civil.js';
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function trainedDates(dailyLogs, workoutLogs) {
  const logged = new Set(), trained = new Set();
  for (const x of dailyLogs || []) { const date = x.date || x.id; logged.add(date); if (x.habits && x.habits.workout) trained.add(date); }
  for (const x of workoutLogs || []) {
    const date = x.date || String(x.id).split(':')[0];
    if ((x.exercises || []).some((e) => (e.sets || []).length)) trained.add(date);
  }
  return { logged, trained };
}
export function workoutStreak(prof, trained, today) {
  let streak = 0, cursor = today;
  for (let i = 0; i < 500; i++) {
    const dn = DAY_NAMES[weekday(cursor)];
    const sched = prof.weekSchedule && prof.weekSchedule[dn];
    const isTrainDay = sched ? sched.status === 'Train' : true;
    if (trained.has(cursor)) streak++;
    else if (i === 0) { /* today still open */ }
    else if (isTrainDay) break;
    if (cursor < prof.program.startDate && !trained.has(cursor)) break;
    cursor = addDays(cursor, -1);
  }
  return streak;
}
