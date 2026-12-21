// routine.js: the part that first-paint code needs, kept in its own file so a first paint does not carry the rest of the module (the original re-exports it).
import { addDays, daysBetween, weekday } from './civil.js';
export const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const mod = (a, n) => ((a % n) + n) % n;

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
export function nextDue(step, from, plan = {}) { for (let i = 0; i < 400; i++) { const d = addDays(from, i); if (isDue(step, d, plan)) return d; } return null; }
export const dayWord = (n) => (n === 1 ? 'tomorrow' : 'in ' + n + ' days');
export function freqLabel(step) {
  const f = step.freq || { t: 'daily' };
  if (f.t === 'alt') return 'Alternate nights'; if (f.t === 'every') return 'Every ' + f.n + ' days';
  if (f.t === 'weekdays') return f.days.length === 7 ? 'Every day' : f.days.length === 1 ? 'Every ' + WD[f.days[0]] : f.days.length + ' days a week';
  if (f.t === 'cycle') return f.on.length + ' in every ' + f.len + ' days'; if (f.t === 'dates') return 'On set days'; return 'Every day';
}
export function dueNote(step, date, plan = {}, today = date) {
  if (!step.freq || step.freq.t === 'daily') return '';
  if (isDue(step, date, plan)) return freqLabel(step) + ' · due ' + (date === today ? 'today' : 'this day');
  const nx = nextDue(step, addDays(date, 1), plan); if (!nx) return freqLabel(step) + ' · no more days';
  const n = daysBetween(date, nx); return freqLabel(step) + ' · next ' + (n === 1 ? 'tomorrow' : WD[weekday(nx)] + ', ' + dayWord(n));
}
export const phaseOn = (plan, keys, date) => !keys || !keys.length || !(plan.phases && plan.phases.length) || plan.phases.some((p) => keys.includes(p.key) && date >= p.from && date <= p.to);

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
export const stepKey = (date, section, step) => date + ':' + section + ':' + step;
export function requiredKeys(sections) { const k = []; for (const s of sections || []) for (const st of s.steps) if (st.due && !st.optional) k.push(stepKey('', s.key, st.id)); return k; }
export const keysOf = (date, sections) => requiredKeys(sections).map((k) => date + k);
