// A routine anyone builds: sections (morning, night, body, anything) made of steps; a step may be daily, every other day, every N days, on weekdays,
// on a repeating cycle, or on listed dates. Replaces the owners' fixed plan: the live app's day-by-day tables are data, this is the rule engine.
// step = {id, name, product?, amount?, weight?: 1, optional?, wait?: minutes, how?, freq?, phases?: [phaseKey], active?: [ingredient group]}
// freq = {t:'daily'} | {t:'alt', anchor?} | {t:'every', n, anchor?} | {t:'weekdays', days:[0..6]} | {t:'cycle', len, on:[0..len-1], anchor?} | {t:'dates', dates:[...]}
// anchor defaults to the plan start. Moving the start shifts every anchored rule and every listed date by the same days (the live rule, rebuildProgramCalendar).
import { addDays, daysBetween, weekday } from './civil.js';

export const FREQ = ['daily', 'alt', 'every', 'weekdays', 'cycle', 'dates'];
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const weekdayName = (i) => WD[i];
const mod = (a, n) => ((a % n) + n) % n;

// plan = {start?: 'YYYY-MM-DD', templateStart?: ...}; shift = days between templateStart and start (0 when there is none)
export const shiftOf = (plan) => (plan && plan.start && plan.templateStart ? daysBetween(plan.templateStart, plan.start) : 0);
export function isDue(step, date, plan = {}) {
  const f = step.freq || { t: 'daily' }, anchor = f.anchor || plan.start || '1970-01-05', gap = daysBetween(anchor, date);
  switch (f.t) {
    case 'alt': return mod(gap, 2) === 0;
    case 'every': return mod(gap, Math.max(1, f.n | 0)) === 0;
    case 'weekdays': return (f.days || []).includes(weekday(date));
    case 'cycle': return (f.on || []).includes(mod(gap, Math.max(1, f.len | 0)));
    case 'dates': { const s = shiftOf(plan); return (f.dates || []).some((x) => addDays(x, s) === date); }
    default: return true;
  }
}
// the next date a step is due, looking ahead up to 400 days; null when never
export function nextDue(step, from, plan = {}) { for (let i = 0; i < 400; i++) { const d = addDays(from, i); if (isDue(step, d, plan)) return d; } return null; }
const dayWord = (n) => (n === 1 ? 'tomorrow' : 'in ' + n + ' days');
export function freqLabel(step) {
  const f = step.freq || { t: 'daily' };
  if (f.t === 'alt') return 'Alternate nights'; if (f.t === 'every') return 'Every ' + f.n + ' days';
  if (f.t === 'weekdays') return f.days.length === 7 ? 'Every day' : f.days.length === 1 ? 'Every ' + WD[f.days[0]] : f.days.length + ' days a week';
  if (f.t === 'cycle') return f.on.length + ' in every ' + f.len + ' days'; if (f.t === 'dates') return 'On set days'; return 'Every day';
}
// "Alternate nights · due tonight", "Twice a week · next Wednesday" (the widget's sub-line); empty for a daily step
export function dueNote(step, date, plan = {}, today = date) {
  if (!step.freq || step.freq.t === 'daily') return '';
  if (isDue(step, date, plan)) return freqLabel(step) + ' · due ' + (date === today ? 'today' : 'this day');
  const nx = nextDue(step, addDays(date, 1), plan); if (!nx) return freqLabel(step) + ' · no more days';
  const n = daysBetween(date, nx); return freqLabel(step) + ' · next ' + (n === 1 ? 'tomorrow' : WD[weekday(nx)] + ', ' + dayWord(n));
}
// phases: plan.phases = [{key, from, to}] (dates). A step or a whole routine with `phases` only runs while one of those phases is on.
export const phaseOn = (plan, keys, date) => !keys || !keys.length || !(plan.phases && plan.phases.length) || plan.phases.some((p) => keys.includes(p.key) && date >= p.from && date <= p.to);

// The day's sections. over = the day's accepted changes (adaptive): {skip: [stepId], add: [{section, step}], swap: {stepId: step}}
// Each step comes back with `due`, `skipped`, `swapped`, `added`. Sections with no due step and no off steps are left out.
export function sectionsFor(plan, date, over = {}) {
  const out = [];
  for (const r of plan.routines || []) {
    if (r.off || !phaseOn(plan, r.phases, date)) continue;
    const steps = [];
    for (const s0 of r.steps || []) {
      if (!phaseOn(plan, s0.phases, date)) continue;
      const sw = over.swap && over.swap[s0.id], s = sw ? { ...s0, ...sw, id: s0.id, swapped: true } : s0;
      const skipped = !!(over.skip && over.skip.includes(s0.id));
      steps.push({ ...s, due: isDue(s0, date, plan) && !skipped, skipped, scheduled: isDue(s0, date, plan) });
    }
    for (const a of over.add || []) if (a.section === r.id) steps.push({ ...a.step, due: true, added: true, scheduled: true });
    if (steps.length) out.push({ key: r.id, id: r.id, name: r.name, slot: r.slot || 'custom', time: r.time || '', steps });
  }
  return out;
}
// required keys of a day: due steps that are not optional (the live requiredStepKeysFor rule)
export const stepKey = (date, section, step) => date + ':' + section + ':' + step;
export function requiredKeys(sections) { const k = []; for (const s of sections || []) for (const st of s.steps) if (st.due && !st.optional) k.push(stepKey('', s.key, st.id)); return k; }
export const keysOf = (date, sections) => requiredKeys(sections).map((k) => date + k);
// rough minutes for the player card ("4 steps, 3 min"): a step's seconds, else 30 s; waits count
export const stepSeconds = (st) => (st.wait ? st.wait * 60 : st.seconds || 30);
export const sectionMinutes = (sec) => Math.max(1, Math.round(sec.steps.filter((s) => s.due).reduce((a, s) => a + stepSeconds(s), 0) / 60));
