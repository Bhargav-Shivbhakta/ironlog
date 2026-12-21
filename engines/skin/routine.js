// A routine anyone builds: sections (morning, night, body, anything) made of steps; a step may be daily, every other day, every N days, on weekdays,
// on a repeating cycle, or on listed dates. Replaces the owners' fixed plan: the live app's day-by-day tables are data, this is the rule engine.
// step = {id, name, product?, amount?, weight?: 1, optional?, wait?: minutes, how?, freq?, phases?: [phaseKey], active?: [ingredient group]}
// freq = {t:'daily'} | {t:'alt', anchor?} | {t:'every', n, anchor?} | {t:'weekdays', days:[0..6]} | {t:'cycle', len, on:[0..len-1], anchor?} | {t:'dates', dates:[...]}
// anchor defaults to the plan start. Moving the start shifts every anchored rule and every listed date by the same days (the live rule, rebuildProgramCalendar).
import { addDays, daysBetween, weekday } from './civil.js';
import { WD, mod, shiftOf, isDue, nextDue, dayWord, freqLabel, dueNote, phaseOn, sectionsFor, stepKey, requiredKeys, keysOf } from './routine-core.js';
export { shiftOf, isDue, nextDue, freqLabel, dueNote, phaseOn, sectionsFor, stepKey, requiredKeys, keysOf } from './routine-core.js';

export const FREQ = ['daily', 'alt', 'every', 'weekdays', 'cycle', 'dates'];
export const weekdayName = (i) => WD[i];
// plan = {start?: 'YYYY-MM-DD', templateStart?: ...}; shift = days between templateStart and start (0 when there is none)
// the next date a step is due, looking ahead up to 400 days; null when never
// "Alternate nights · due tonight", "Twice a week · next Wednesday" (the widget's sub-line); empty for a daily step
// phases: plan.phases = [{key, from, to}] (dates). A step or a whole routine with `phases` only runs while one of those phases is on.
// The day's sections. over = the day's accepted changes (adaptive): {skip: [stepId], add: [{section, step}], swap: {stepId: step}}
// Each step comes back with `due`, `skipped`, `swapped`, `added`. Sections with no due step and no off steps are left out.
// required keys of a day: due steps that are not optional (the live requiredStepKeysFor rule)
// rough minutes for the player card ("4 steps, 3 min"): a step's seconds, else 30 s; waits count
export const stepSeconds = (st) => (st.wait ? st.wait * 60 : st.seconds || 30);
export const sectionMinutes = (sec) => Math.max(1, Math.round(sec.steps.filter((s) => s.due).reduce((a, s) => a + stepSeconds(s), 0) / 60));
