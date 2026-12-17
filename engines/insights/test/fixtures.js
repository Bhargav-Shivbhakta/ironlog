// Made-up sample data that reproduces the numbers on design/analytics-mockup.html. No personal values.
import { addDays } from '../../time/civil.js';

export const TODAY = '2026-12-17';                       // a Thursday; this week starts Monday 2026-12-14
export const monday = (weeksAgo) => addDays('2026-12-14', -7 * weeksAgo);
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// nights ending on `days` consecutive dates up to today; `over` sets hours on given dates
export function nights(n, over = {}, base = 7) {
  const med = [7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 6.5, 6.5, 6.5, 6.5, 6.5, 7.5, 7.5, 7.5, 7.5, 7.5];   // median 7
  return Array.from({ length: n }, (_, i) => { const date = addDays(TODAY, -(n - 1 - i)); return { date, hours: over[date] != null ? over[date] : (base === 7 ? med[i % med.length] : base) }; });
}
const wk = (weeksAgo, value) => ({ key: monday(weeksAgo), value });

export const mockup = () => ({
  e1rm: { lift: 'squat', sessions: 18, weekly: [wk(8, 100), wk(7, 101.5), wk(6, 101), wk(5, 103), wk(4, 104), wk(3, 105.5), wk(2, 105.5), wk(0, 107)] },
  sleep: { nights: nights(21, { [TODAY]: 5.4 }) },
  legs: { last48: 9400, usual: 7800, weeks: 8 },
  muscles: { weeks: 8, days: { legs: 2, back: 0 }, list: [
    { muscle: 'Legs', week: 4800, usual: 4000 }, { muscle: 'Chest', week: 3100, usual: 3000 }, { muscle: 'Shoulders', week: 2200, usual: 2200 },
    { muscle: 'Arms', week: 1900, usual: 2000 }, { muscle: 'Back', week: 1200, usual: 3000 }, { muscle: 'Core', week: 900, usual: 1000 }] },
  plan: { weeks: [{ label: '3 weeks ago', done: 5, due: 5, toCome: 0 }, { label: '2 weeks ago', done: 5, due: 5, toCome: 0 }, { label: 'Last week', done: 4, due: 5, toCome: 0 }, { label: 'This week', done: 3, due: 4, toCome: 1 }] },
  energy: { empty: false, atRest: 1650, moving: 420, workouts: 380, used: 2450, eaten: 1739, gap: 711, belowFloor: false, movingSource: 'steps', meals: 3, nextMeal: 'dinner', band: { min: 500, max: 750 } },
  weighIns: weighIns(), weightGoal: { goalKg: 68, startKg: 71.4 },
});
// 22 weigh-ins over 28 days exactly on a line from 71.4 to 70.5
export function weighIns(days = [0, 1, 2, 3, 5, 6, 7, 8, 9, 11, 12, 13, 14, 16, 17, 18, 19, 21, 22, 24, 26, 28], f = (d) => 71.4 - 0.9 * d / 28) {
  return days.map((d) => ({ date: addDays('2026-11-19', d), weight: f(d) }));
}
// X1: 3 short nights, 8 good nights, a clear gap (9,100 against 10,900)
export function sleepAndSessions() {
  const short = [9000, 9100, 9200], good = [10300, 10500, 10700, 10900, 11100, 11300, 11500, 10900];
  const over = {}, sessions = [];
  short.forEach((v, i) => { const d = addDays(TODAY, -2 - i * 3); over[d] = 5.5; sessions.push({ date: d, volume: v }); });
  good.forEach((v, i) => { const d = addDays(TODAY, -3 - i * 3 - 1); over[d] = 6.5 + (i % 3) * 0.5; if (!over[d] || sessions.some((s) => s.date === d)) return; sessions.push({ date: d, volume: v }); });
  return { sleep: { nights: nights(30, over) }, sessions };
}
// X3 and the custom question: 7 weeks of protein and weekly squat gains (high weeks gain 1.5 kg on average, low weeks 0.3)
export function proteinAndSquat() {
  const gains = [1.4, 0.1, 1.5, 0.4, 1.6, 0.3, 1.5], protein = [110, 80, 105, 90, 120, 85, 108];
  let lvl = 100; const weekly = [{ key: monday(8), value: lvl }], series = [];
  gains.forEach((g, i) => { lvl = Math.round((lvl + g) * 10) / 10; weekly.push({ key: monday(7 - i), value: lvl }); for (let d = 0; d < 7; d++) series.push({ key: addDays(monday(7 - i), d), value: protein[i] }); });
  return { e1rm: { lift: 'squat', sessions: 20, weekly }, series: { protein: series } };
}
