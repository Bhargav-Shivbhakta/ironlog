// Savings goals with a plain status: Done, Ahead, On track, At risk (budget-ten #11, Must). Status comes from what was put in and the date.
// goal = {id, name, target, saved, due: 'YYYY-MM-DD', contributions: [{date, amount}], startDate}
import { daysBetween } from './dates.js';
const n = (v) => Number(v) || 0;
export const monthsBetween = (a, b) => Math.max(0, (daysBetween(a, b)) / 30.4375);
export function goalStatus(g, today) {
  const target = n(g.target), saved = n(g.saved);
  if (target <= 0) return { status: 'none', why: 'Set a target' };
  if (saved >= target) return { status: 'done', label: 'Done', left: 0 };
  const left = target - saved, monthsLeft = monthsBetween(today, g.due || today);
  if (!g.due) return { status: 'none', label: 'No date', left };
  if (daysBetween(today, g.due) <= 0) return { status: 'risk', label: 'At risk', left, needPerMonth: left, why: 'The date has passed' };
  const since = g.startDate && g.startDate < today ? g.startDate : (g.contributions || []).map((c) => c.date).sort()[0];
  const spanMonths = since ? Math.max(1, monthsBetween(since, today)) : 0;
  const contributed = (g.contributions || []).reduce((s, c) => s + n(c.amount), 0);
  const rate = spanMonths ? contributed / spanMonths : 0, need = left / Math.max(monthsLeft, 1 / 30.4375), projected = saved + rate * monthsLeft;
  if (!spanMonths || (g.contributions || []).length < 1) return { status: 'early', label: 'Just started', left, needPerMonth: Math.round(need * 100) / 100 };
  const status = projected >= target * 1.1 ? 'ahead' : projected >= target * 0.98 ? 'track' : 'risk';
  return { status, label: { ahead: 'Ahead', track: 'On track', risk: 'At risk' }[status], left, needPerMonth: Math.round(need * 100) / 100, perMonth: Math.round(rate * 100) / 100, projected: Math.round(projected) };
}
// the date a goal is reached at the current rate (null if nothing is put in)
export function reachDate(g, today) {
  const st = goalStatus(g, today); if (!st.perMonth || st.status === 'done') return st.status === 'done' ? today : null;
  const months = Math.ceil((n(g.target) - n(g.saved)) / st.perMonth), y = +today.slice(0, 4), m = +today.slice(5, 7) - 1 + months;
  return `${y + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}`;
}
