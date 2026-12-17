// A programme: a start date and phases (the live app's "5-month program", now any length and any names). Moving the start shifts everything by the
// same days and keeps the pattern; logged ticks stay where they were (rebuildProgramCalendar). Phases have their own check-in fields and a review date.
import { addDays, daysBetween } from './civil.js';

// phases: [{key, name, days, objective?, fields?: [{key,label,type:'scale'|'text'}]}] laid end to end from `start`
export function layout(start, phases) {
  let d = start; return (phases || []).map((p) => { const from = d, to = addDays(d, Math.max(1, p.days | 0) - 1); d = addDays(to, 1); return { key: p.key, name: p.name, objective: p.objective || '', fields: p.fields || [], from, to, reviewOn: to }; });
}
// the same phases with every date moved: exactly what the live shift does to ranges, plan dates and review dates
export const shiftDates = (dates, offset) => dates.map((x) => addDays(x, offset));
export const shiftMap = (map, offset) => { const o = {}; for (const k of Object.keys(map)) o[addDays(k, offset)] = map[k]; return o; };
export const offsetOf = (templateStart, start) => daysBetween(templateStart, start);
export const phaseFor = (laid, date) => laid.find((p) => date >= p.from && date <= p.to) || null;
// the banner: where the programme is on a date
export function banner(laid, date) {
  if (!laid.length) return { state: 'none' };
  const p = phaseFor(laid, date);
  if (p) return { state: 'in', phase: p, dayInPhase: daysBetween(p.from, date) + 1, of: daysBetween(p.from, p.to) + 1 };
  if (date < laid[0].from) return { state: 'before', starts: laid[0].from, inDays: daysBetween(date, laid[0].from) };
  return { state: 'done', ended: laid[laid.length - 1].to };
}
// a review is due on the last day of a phase and for 7 days after, until saved
export const reviewDue = (laid, date, saved = {}) => laid.filter((p) => !saved[p.key] && date >= p.reviewOn && date <= addDays(p.reviewOn, 7));
// only scale fields can be reviewed Better / Same / Worse (monthReviewFieldsFor)
export const reviewFields = (phase) => (phase && phase.fields ? phase.fields : []).filter((f) => f.type === 'scale').map((f) => f.label);
export const allScaleMetrics = (laid) => { const seen = {}, out = []; for (const p of laid) for (const f of p.fields) if (f.type === 'scale' && !seen[f.key]) { seen[f.key] = 1; out.push([f.key, f.label]); } return out; };
