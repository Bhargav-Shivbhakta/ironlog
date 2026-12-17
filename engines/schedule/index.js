import { createSchedule } from './engine.js';
import { createSchedAutomations } from './rules.js';
import { createPort } from './port.js';
export { createSchedule } from './engine.js';
export * as blocks from './blocks.js';
export * as agenda from './agenda.js';
export * as categories from './categories.js';
export * as links from './links.js';
export * as replan from './replan.js';
export * as timeline from './timeline.js';
export * as parse from './parse.js';
export * as travel from './travel.js';
export * as both from './both.js';
export * as busy from './busy.js';
export * as review from './review.js';
export * as routines from './routines.js';
export * as remind from './remind.js';
export * as clock from './clock.js';
export { SCHEDULE_DEFS, insightData, tomorrowLoad } from './insights.js';
// createScheduleApp({store, bus, today, hhmm, now?, me, kv, deps}) -> the engine with `automations`, `port` and the bus listeners on (pass wire: false to leave them off)
export function createScheduleApp(d) {
  const S = createSchedule(d); S.automations = createSchedAutomations(S); S.port = createPort(S);
  S.off = d.wire === false || !d.bus ? () => {} : S.automations.wire(d.bus);
  return S;
}
export * as extras from './extras.js';
