// Health import path, read side (training-ten #8, #9): the server adapters (Shortcut bridge, Junction, Terra, the iPhone app) write normalised samples
// into the person's own `healthInbox` records ({type, value, start, end, source}, functions/adapters/health.js). Training reads them to
// (a) fill today's check-in with steps, last night's sleep and weight, marked "From Health", and (b) list watch workouts of the day.
// Typed values win: a field the person already saved is never replaced. Imports stay in healthInbox: they are never copied into the shared kinds,
// so buddy, group and coach views cannot show them (the Strava rule).
import { addDays } from '../../engines/time/civil.js';

const dayOf = (ms, offMin) => new Date(ms + offMin * 60000).toISOString().slice(0, 10);
const latest = (l) => l.slice().sort((a, b) => b.end - a.end)[0];
// samples: the inbox records; date 'YYYY-MM-DD'; offMin: the person's UTC offset in minutes. Sleep that ends on `date` counts for that date.
export function dayFromSamples(samples, date, offMin = 0) {
  const on = (s) => dayOf(s.end, offMin) === date, by = (t) => samples.filter((s) => s.type === t && on(s));
  const sum = (l) => l.reduce((n, s) => n + s.value, 0), out = {};
  if (by('steps').length) out.steps = Math.round(sum(by('steps')));
  if (by('sleepMinutes').length) out.sleep = Math.round(sum(by('sleepMinutes')) / 6) / 10;                // hours, 0.1
  if (by('weightKg').length) out.weight = Math.round(latest(by('weightKg')).value * 10) / 10;
  if (by('restingHeartRate').length) out.restingHr = Math.round(latest(by('restingHeartRate')).value);
  if (by('bodyFatPct').length) out.bodyFat = Math.round(latest(by('bodyFatPct')).value * 10) / 10;
  return out;
}
export const workoutsFromSamples = (samples, date, offMin = 0) => samples.filter((s) => s.type === 'workoutMinutes' && dayOf(s.end, offMin) === date)
  .map((s) => ({ source: s.source, minutes: Math.round(s.value), at: s.start, kcal: Math.round((samples.find((k) => k.type === 'activeEnergyKcal' && k.start === s.start && k.source === s.source) || {}).value || 0) || null })).sort((a, b) => a.at - b.at);
export function createHealthReader({ store, offMin = () => 0 }) {
  const read = (date) => store.query('healthInbox', [['start', '>=', Date.parse(addDays(date, -1) + 'T00:00:00Z') - 14 * 3600000]]).catch(() => []);
  return { day: async (date) => dayFromSamples(await read(date), date, offMin()), workouts: async (date) => workoutsFromSamples(await read(date), date, offMin()) };
}
