// The week's numbers for the three recap bundles (Body, Home, Day), from the records and the built data. Pure.
import { RULES as DIET } from '../../diet/config.js';
import { weightTrendSlope } from '../../diet/trend.js';
import { pace } from '../../budget/pace.js';
import { dietDays, planInput } from './body.js';
import { sum, addDays, daysBetween } from './util.js';

const last7 = (today) => Array.from({ length: 7 }, (_, i) => addDays(today, -6 + i));
const has = (rows, d, key = 'date') => (rows || []).some((r) => !r.deleted && r[key] === d);

export function recapMetrics(rec, data, today) {
  const ds = last7(today), R = (k) => rec[k] || [];
  // Body
  const tg = R('goals').find((g) => g.id === 'targets'), diet = dietDays(R('diary'), ds[0], today).filter((d) => d.meals > 0);
  const onTarget = tg ? diet.filter((d) => d.kcal >= tg.kcal * DIET.day.under && d.kcal <= tg.kcal * DIET.day.over).length : 0;
  const plan = planInput(R('trainingPlan')[0], R('workouts'), today, 1), cur = plan && plan.weeks[0];
  const trainedDays = new Set(R('workouts').filter((w) => !w.deleted && w.date >= ds[0] && w.date <= today).map((w) => w.date));
  const w28 = (data.weighIns || []).filter((w) => daysBetween(w.date, today) <= 28), slope = w28.length >= 3 ? weightTrendSlope(w28.map((w) => ({ x: daysBetween(w28[0].date, w.date), y: w.weight }))) * 7 : null;
  const hours = new Map((data.sleep.nights || []).map((n) => [n.date, n.hours])), heavy = (data.sessions || []).filter((s) => s.date >= ds[0] && s.date <= today && s.volume >= median((data.sessions || []).map((x) => x.volume)));
  const body = { days: ds.filter((d) => trainedDays.has(d) || diet.some((x) => x.date === d) || has(R('checkins'), d)).length, trainDone: cur ? cur.done : 0, trainPlanned: cur ? cur.due + cur.toCome : null,
    dietOnTarget: onTarget, dietDays: tg ? diet.length : 0, weight: slope == null ? null : { state: Math.abs(slope) < 0.1 ? 'flat' : slope < 0 ? 'down' : 'up', kg: Math.round(w28[w28.length - 1].weight * 10) / 10 },
    shortSleepHeavy: heavy.filter((s) => hours.has(s.date) && hours.get(s.date) < 6).length, strip: ds.map((d) => ({ train: trainedDays.has(d), diet: diet.some((x) => x.date === d && tg && x.kcal >= tg.kcal * DIET.day.under && x.kcal <= tg.kcal * DIET.day.over) })) };
  // Home
  const wk = data.week, b = data.budget, p = b && b.limit > 0 ? pace({ limit: b.limit, spent: b.spent, today }) : null;
  const logged = ds.filter((d) => has(R('choreLog'), d) || (R('transactions') || []).some((t) => !t.deleted && t.date === d)).length;
  const home = { days: logged, choresDone: wk ? wk.done : null, choresTotal: wk ? wk.total : null, spend: p ? (p.under ? { under: Math.round(p.amount) } : { over: Math.round(p.amount) }) : null };
  // Day
  const done = (data.doneTasks || []).filter((t) => t.date >= ds[0] && t.date <= today), open = R('tasks').filter((t) => !t.deleted && !t.done && t.due && t.due >= ds[0] && t.due <= today).length;
  const focusMin = sum((data.focus || []).filter((f) => f.date >= ds[0] && f.date <= today).map((f) => f.value)), pd = (data.pledge && data.pledge.days || []).filter((x) => x.date >= ds[0]);
  const day = { days: ds.filter((d) => done.some((t) => t.date === d) || (data.focus || []).some((f) => f.date === d) || pd.some((x) => x.date === d)).length, tasksDone: done.length, tasksTotal: done.length + open,
    focusH: Math.round(focusMin / 6) / 10, pledgeRate: pd.length ? pd.filter((x) => x.kept).length / pd.length : null, bars: ds.map((d) => done.filter((t) => t.date === d).length) };
  return { body, home, day };
}
function median(a) { if (!a.length) return Infinity; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; }
