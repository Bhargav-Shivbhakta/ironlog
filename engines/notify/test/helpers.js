import { createNotify, memoryChannel, createDelivery, newState } from '../index.js';
import { zonedToEpoch } from '../../time/civil.js';

export const DAY = '2026-12-14';          // a Monday, no clock change near it
export const at = (hm, day = DAY, tz = 'UTC') => zonedToEpoch(day, hm, tz);
// a engine with a clock you move: clock.t = at('09:00')
export function make({ t = '09:00', tz = 'UTC', settings = {}, done = new Set(), focus = null, sleep = null, channels } = {}) {
  const clock = { t: at(t, DAY, tz) }, mem = memoryChannel(), state = newState();
  Object.assign(state.settings, settings, { quiet: { ...state.settings.quiet, ...(settings.quiet || {}) } });
  const doneCalls = [];
  const n = createNotify({ now: () => clock.t, tz, state, isDone: (x) => done.has(x.ref && x.ref.id), onDone: (x) => { doneCalls.push(x.id); if (x.ref) done.add(x.ref.id); }, focusAt: () => focus && focus(clock.t), sleepAt: () => sleep, delivery: createDelivery(channels || [mem]) });
  return { n, clock, mem, done, doneCalls, state, go: (hm, day = DAY) => { clock.t = at(hm, day, tz); return n.tick(); } };
}
let k = 0;
export const notice = (o = {}) => ({ app: 'todo', kind: 'task', priority: 'due', title: 'Call the plumber', ref: { id: 't' + ++k }, ...o });
export const sent = (mem) => mem.log.filter((x) => x.op === 'send' || x.op === 'schedule').map((x) => x.m);
