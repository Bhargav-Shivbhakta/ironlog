// Schedule's insight cards (docs/product/analytics-ten.md section 3.7): K1 "Is tomorrow too full?" comes from engines/insights (defs/other.js); this builds its data
// and adds one local card in the same shape: S1 "Which block keeps slipping?". Plain advice first; the numbers sit behind Why?.
import { K1 } from '../insights/defs/other.js';
import { hm } from './clock.js';
const act = (id, label, params) => ({ id, label, params: params || {} });
// planned = minutes of timed items (blocks, events) of that day; free = minutes left between wake and sleep
export function tomorrowLoad(day) {
  const span = Math.max(0, day.bounds.dayEnd - day.bounds.dayStart);
  const busy = day.items.filter((i) => (i.type === 'block' || i.type === 'event') && i.cat !== 'sleep' && i.cat !== 'free').reduce((s, i) => s + Math.max(0, Math.min(i.end, day.bounds.dayEnd) - Math.max(i.start, day.bounds.dayStart)), 0);
  const planned = Math.min(span, busy); return { plannedMin: planned, freeMin: Math.max(0, span - planned) };
}
// data.slips = {weeks, blocks:[{title, missed, planned, usualStart}]}
export const S1 = {
  id: 'S1', app: 'schedule', topic: 'Routine', question: 'Which block keeps slipping?', inputs: [{ key: 'slips', kinds: ['routines', 'blockDone'] }], privacy: { partner: 'view' }, min: { weeks: 2 },
  measure(data) {
    const s = data.slips; if (!s || !s.blocks || !s.blocks.length) return { needs: 'A few days of ticks' };
    if (s.weeks < 2) return { needs: (2 - s.weeks) + ' more week of ticks' };
    const worst = s.blocks.filter((b) => b.planned >= 4).sort((a, b) => b.missed / b.planned - a.missed / a.planned)[0];
    return worst ? { s, worst, rate: worst.missed / worst.planned, n: s.weeks } : { needs: 'A block that repeats at least 4 times' };
  },
  outcomes: [
    { id: 'slips', when: (f) => f.rate >= 0.5, headline: (f) => f.worst.title.slice(0, 28) + ' keeps slipping.', support: 'A different time may suit it better.', action: act('schedule.editBlock', 'Change its time', { title: 'x' }) },
    { id: 'fine', when: () => true, headline: 'Your routine mostly holds.', support: 'No block stands out.', action: act('schedule.open', 'Open your plan') },
  ],
  why: (f) => ({ numbers: [{ label: f.worst.title.slice(0, 28), value: f.worst.missed + ' of ' + f.worst.planned, app: 'schedule' }], tables: [{ title: 'Blocks', cols: ['Block', 'Missed', 'Planned'], rows: f.s.blocks.slice(0, 6).map((b) => [b.title.slice(0, 28), b.missed, b.planned]) }], note: f.worst.usualStart != null ? 'It is usually at ' + hm(f.worst.usualStart) + '.' : '' }),
  basis: (f) => 'From ' + f.n + ' weeks of ticks.',
};
export const SCHEDULE_DEFS = [K1, S1];
// engine data for the Insights engine: {tomorrow, slips}. `weeks` of history are read from the day views (ticks are in blockDone).
export async function insightData(S, weeks = 4) {
  const today = S.rnow().date, tomorrow = await S.day((await import('../time/civil.js')).addDays(today, 1)), by = new Map(); let counted = 0;
  const { addDays } = await import('../time/civil.js');
  for (const { blocks } of await S.blocksRange(addDays(today, -weeks * 7), addDays(today, -1))) { if (blocks.length) counted++; for (const b of blocks) { const o = by.get(b.title) || { title: b.title, missed: 0, planned: 0, starts: [] }; o.planned++; if (!b.done) { o.missed++; o.starts.push(b.base ? b.base.start : b.start); } by.set(b.title, o); } }
  return { tomorrow: tomorrowLoad(tomorrow), slips: { weeks: Math.floor(counted / 7), blocks: [...by.values()].map((o) => ({ title: o.title, missed: o.missed, planned: o.planned, usualStart: o.starts.length ? o.starts.sort((a, b) => a - b)[Math.floor(o.starts.length / 2)] : null })) } };
}
