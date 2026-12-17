import { createCalendar } from './engine.js';
import { createCalAutomations } from './automations.js';
export { createCalendar } from './engine.js';
export * as dates from './dates.js';
export * as repeat from './repeat.js';
export * as model from './model.js';
export * as expand from './expand.js';
export * as sources from './sources.js';
export * as views from './views.js';
export * as occasions from './occasions.js';
export * as parse from './parse.js';
export * as zones from './zones.js';
export * as ics from './ics.js';
export * as findtime from './findtime.js';
export * as invites from './invites.js';
export * as plan from './plan.js';
export * as trips from './trips.js';
export * as external from './external.js';
export * as subs from './subs.js';
export * as reminders from './reminders.js';
export * as booking from './booking.js';
export * as backup from './backup.js';
export * as adapters from './adapters.js';
export * as strings from './strings.js';
export { SWITCH_TEXT } from './config.js';
// createCalendarApp({store, bus, today, nowMin, me, people, partnerId, hasHousehold, ports, call, kv, tz, locale}) -> the engine with `automations` and the bus listeners on
export function createCalendarApp(d) {
  const E = createCalendar(d); E.automations = createCalAutomations(E.__c, E, E.links); return E;
}
export * as grid from './grid.js';
export * as milestones from './milestones.js';
