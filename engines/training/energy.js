// Body stats and the energy ring. Port of gym/index.html: ageFromBirthdate, bmrFor, ACTIVITY_*, renderEnergyRing (numbers and text).
import { kcalForEntry } from './cardio.js';
import { estimateLiftKcal } from './checkin.js';

export const ACTIVITY_MULTIPLIERS = { desk: 1.2, onfeet: 1.35, active: 1.5 };   // everyday movement only: logged workouts are added on top
export const ACTIVITY_LABELS = { desk: 'Mostly desk / sitting', onfeet: 'On your feet sometimes', active: 'On your feet most of the day' };
export const ARC_FULL = 207.3;   // stroke length of the ring

// Age from a stored birthdate, so it never goes stale. today: 'YYYY-MM-DD'.
export function ageFromBirthdate(iso, today) {
  const b = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''), t = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today || '');
  if (!b || !t) return null;
  let age = +t[1] - +b[1]; const m = +t[2] - +b[2];
  if (m < 0 || (m === 0 && +t[3] < +b[3])) age--;
  return age > 0 ? age : null;
}
export function bmrFor(stats, weightKg, today) {
  const age = ageFromBirthdate(stats && stats.birthdate, today);
  if (!stats || !stats.heightCm || !age || !stats.sex || !weightKg) return null;
  const base = 10 * weightKg + 6.25 * stats.heightCm - 5 * age;
  return Math.round(stats.sex === 'female' ? base - 161 : base + 5);
}
// The body-stats record the Progress tab saves/reads, with the live defaults.
export const bodyStats = (d = {}) => ({ heightCm: d.heightCm ?? null, birthdate: d.birthdate ?? null, sex: d.sex ?? null, activityLevel: d.activityLevel || 'onfeet' });

// The weight the ring uses: today's check-in, else the latest logged, else the program start weight.
export const energyWeight = (todayLog, latestWeight, startWeight) => (todayLog && todayLog.weight) || latestWeight || startWeight;

// o: {stats, today, weightKg (today's check-in, else latest, else start), cardioEntries (today), liftSec (today), intake (kcal eaten), steps, startWeight}
// With no BMR the ring says "Add body stats". Otherwise: {burned, pct, offset, neat, exerciseActive, intake, net, copy, label}
export function energyRing(o) {
  const bmr = bmrFor(o.stats, o.weightKg, o.today);
  if (!bmr) return { empty: true, num: '—', label: 'Add body stats', offset: ARC_FULL, copy: 'Add your height, age, sex and activity level on the Progress tab once and this ring will calculate today\'s calorie burn automatically.' };
  const cardioActive = (o.cardioEntries || []).reduce((s, e) => s + ((kcalForEntry(e, o.startWeight) || {}).active || 0), 0);
  const liftActive = estimateLiftKcal(o.liftSec || 0, o.weightKg);
  const exerciseActive = Math.round(cardioActive + liftActive);
  const neat = Math.round(bmr * (ACTIVITY_MULTIPLIERS[o.stats.activityLevel] || ACTIVITY_MULTIPLIERS.onfeet));
  const burned = neat + exerciseActive;
  const fullActiveDay = Math.round(bmr * ACTIVITY_MULTIPLIERS.active + 400);   // the ring's "100%": a full active day with a solid workout
  const pct = Math.max(2, Math.min(100, Math.round(100 * burned / fullActiveDay)));
  const intake = Math.round(o.intake || 0), net = intake - burned;
  return {
    empty: false, bmr, num: burned, burned, label: 'Burned today', pct, offset: ARC_FULL * (1 - pct / 100), neat, exerciseActive, intake, net,
    netLabel: net > 0 ? 'Surplus' : 'Deficit', steps: o.steps || 0,
    copy: 'Est. ' + neat + ' kcal baseline (' + (ACTIVITY_LABELS[o.stats.activityLevel] || '') + ') + ' + exerciseActive + ' kcal from ' + ((cardioActive || liftActive) ? 'today\'s logged workouts' : 'workouts (none logged yet today)') + '.',
  };
}
