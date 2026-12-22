// Today screen numbers: target bars and their edits (TRN-031/032), goal rings (TRN-028), the three tiles (TRN-029).
// Ports of renderTodayTargets / saveTargetOverride / parseTargetNumber / renderDashboard (gym/index.html) and renderGoals (gym/gym-v2.js).
// Nutrition totals (calories, protein, fat, carbs) come in as numbers: the Diet engine owns them (diary averages are TRN-170, Diet's).
import { addDays, daysBetween } from '../time/civil.js';
import { fmtHuman } from './planmeta.js';

export const TARGET_UNITS = { Calories: 'kcal', Protein: 'g', Fat: 'g', Carbs: 'g', Water: 'L', Steps: '', Sleep: 'h', Lifting: '/wk', Cardio: '/wk' };
const toNum = (s) => parseFloat(String(s).replace(/,/g, ''));
// "2,000 ± 100" -> 2000, "8-10" -> 9, "7,500" -> 7500, no number -> null
export function parseTargetNumber(val) {
  const pm = val.match(/^\s*([\d,]+(?:\.\d+)?)\s*±/); if (pm) return toNum(pm[1]);
  const rng = val.match(/([\d,]+(?:\.\d+)?)\s*[–-]\s*([\d,]+(?:\.\d+)?)/); if (rng) return (toNum(rng[1]) + toNum(rng[2])) / 2;
  const sg = val.match(/([\d,]+(?:\.\d+)?)/); return sg ? toNum(sg[1]) : null;
}
// the edit box: a number above zero is saved, anything else is ignored
export const validTarget = (num) => isFinite(num) && num > 0;
// saveTargetOverride: the doc fields to merge. A fixed plan also remembers the phase number the edit was made in.
export function targetUpdate(label, num, { fixedPlan = false, phaseN = null } = {}) {
  const upd = { [label]: num };
  if (fixedPlan && phaseN != null) upd['__ph_' + label] = phaseN;
  return upd;
}
// seven-day counts for Lifting / Cardio: distinct days in the last 7 (today and the 6 before) that have something logged
export function weekCounts(lifts, cardioDays, today) {
  const from = addDays(today, -6), inWeek = (d) => d >= from && d <= today;
  const lift = new Set((lifts || []).filter((w) => inWeek(w.date) && (w.exercises || []).some((e) => (e.sets || []).length)).map((w) => w.date));
  const cardio = new Set((cardioDays || []).filter((c) => inWeek(c.date) && (c.entries || []).length).map((c) => c.date));
  return { lifting: lift.size, cardio: cardio.size };
}
// log: today's check-in (or null); totals: {calories, protein, fat, carbs} from the Diet engine; counts: weekCounts()
export const liveValues = ({ log, totals = {}, counts }) => ({
  Calories: totals.calories, Protein: totals.protein, Fat: totals.fat, Carbs: totals.carbs,
  Water: (log && log.water) || 0, Steps: (log && log.steps) || 0, Sleep: (log && log.sleep) || 0, Lifting: counts.lifting, Cardio: counts.cardio,
});
// defs: [{label, val}] written targets; override: saved doc; live: liveValues(); fixedPlan/phaseN as in the live profile.
// -> rows: {label, kind:'bar', pct, opacity, curDisp, targetNum, unit, edited} or {label, kind:'plain', val} (no live number or no usable target)
export function targetRows({ defs, override = {}, live, fixedPlan = false, phaseN = null }) {
  return (defs || []).map((t) => {
    const unit = TARGET_UNITS[t.label], defaultNum = parseTargetNumber(t.val);
    const ovOk = override[t.label] != null && (!fixedPlan || override['__ph_' + t.label] === phaseN);
    const targetNum = ovOk ? override[t.label] : defaultNum, current = live[t.label];
    if (current == null || unit == null || !targetNum) return { label: t.label, kind: 'plain', val: t.val };
    const ratio = current / targetNum;
    return { label: t.label, kind: 'bar', unit, targetNum, edited: !!ovOk, current,
      pct: Math.max(2, Math.min(100, Math.round(ratio * 100))), opacity: (0.3 + 0.7 * Math.min(1, ratio)).toFixed(2), curDisp: Number.isInteger(current) ? current : current.toFixed(1) };
  });
}
export const GOAL_MAP = [['Calories', 'Calories'], ['Protein', 'Protein'], ['Steps', 'Steps'], ['Lifting', 'Workouts'], ['Cardio', 'Cardio']];
// goal rings from the bar rows: percent 0..100, a ring is full at 100, the number shows 1.2k style from 1000
export function goalRings(rows) {
  const by = {}; for (const r of rows) if (r.kind === 'bar') by[r.label] = r;
  const out = [];
  for (const [key, name] of GOAL_MAP) {
    const r = by[key]; if (!r) continue;
    const cur = parseFloat(String(r.curDisp)), tg = parseFloat(String(r.targetNum)); if (!tg) continue;
    const p = Math.max(0, Math.min(100, Math.round(100 * cur / tg)));
    out.push({ key, name, percent: p, full: p >= 100, show: cur >= 1000 ? (Math.round(cur / 100) / 10) + 'k' : Math.round(cur * 10) / 10 });
  }
  return out;
}
export const GOALS_EMPTY_TEXT = 'Goals appear once your plan has daily targets.';

// the programme-day, weight and to-go tiles. p: the profile {program:{startDate,endDate,targetWeight,startWeight}, phases?, fixedPlan?};
// dailyDesc: check-ins newest first (latest = first).
export function dashboardTiles(p, today, dailyDesc) {
  const pg = p.program, total = daysBetween(pg.startDate, pg.endDate);
  const elapsed = Math.max(0, Math.min(total, daysBetween(pg.startDate, today) + (p.fixedPlan && today >= pg.startDate ? 1 : 0)));
  let phaseText;
  if (p.phases) {
    if (p.fixedPlan && today < pg.startDate) phaseText = 'Starts ' + fmtHuman(pg.startDate);
    else { const ph = p.phases.find((x) => today >= x.start && today <= x.end) || p.phases[p.phases.length - 1]; phaseText = 'P' + ph.n + ' · ' + ph.name; }
  } else phaseText = today < pg.startDate ? 'Starts ' + fmtHuman(pg.startDate) : 'Ends ' + fmtHuman(pg.endDate);
  const t = { progday: { elapsed, total }, phaseText, canEditStart: !p.fixedPlan, togoLabel: p.phases ? 'To Target' : 'To Goal', togoFoot: (p.phases ? 'Central target ' : 'Goal weight ') + pg.targetWeight + ' kg' };
  if (dailyDesc && dailyDesc.length) {
    const latest = dailyDesc[0];
    Object.assign(t, { latestWeight: latest.weight, weight: { value: latest.weight ?? '—', foot: 'Logged ' + latest.date }, togo: latest.weight ? (latest.weight - pg.targetWeight).toFixed(1) : '—' });
  } else Object.assign(t, { latestWeight: null, weight: { value: pg.startWeight ?? '—', foot: 'Starting weight' }, togo: pg.startWeight === null ? '—' : (pg.startWeight - pg.targetWeight).toFixed(1) });
  return t;
}
