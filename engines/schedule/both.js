// "Find a time for both" (S-27): three slots when two people are free at once, with the reason for each. Pure.
// busy: {YYYY-MM-DD: [{start, end}]} in minutes for each person (a household partner's routines and events, or a circle member's busy times).
import { addDays, weekday } from '../time/civil.js';
import { mergeIntervals } from './agenda.js';
import { hm } from './clock.js';

const up = (m, s) => Math.ceil(m / s) * s;
const DAYW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PART = { morning: [360, 720], afternoon: [720, 1080], evening: [1080, 1320] };
// opts: {from: date, days: 14, minutes: 60, dayStart: 420, dayEnd: 1290, prefer: 'morning'|'afternoon'|'evening'|null, meals: true (keep lunch and dinner clear), weekdays?: [0..6], now?: {date, minutes}}
export function findBoth(a, b, o = {}) {
  const minutes = o.minutes || 60, dayStart = o.dayStart == null ? 420 : o.dayStart, dayEnd = o.dayEnd == null ? 1290 : o.dayEnd, out = [];
  for (let i = 0; i < (o.days || 14); i++) {
    const date = addDays(o.from, i), wd = weekday(date); if (o.weekdays && !o.weekdays.includes(wd)) continue;
    const lo = o.now && o.now.date === date ? Math.max(dayStart, up(o.now.minutes + 15, 5)) : dayStart; if (o.now && date < o.now.date) continue;
    const busy = mergeIntervals([...(a[date] || []), ...(b[date] || [])].map((x) => ({ start: x.start, end: x.end }))); let c = lo; const free = [];
    for (const x of busy) { if (x.start > c) free.push({ start: c, end: Math.min(x.start, dayEnd) }); c = Math.max(c, x.end); }
    if (c < dayEnd) free.push({ start: c, end: dayEnd });
    for (const w of free) {
      if (w.end - w.start < minutes) continue;
      const starts = new Set([up(w.start, 15)]); if (o.prefer && PART[o.prefer]) { const [p0, p1] = PART[o.prefer], s = up(Math.max(w.start, p0), 15); if (s + minutes <= Math.min(w.end, p1 + 60)) starts.add(s); }
      for (const s of starts) {
        if (s + minutes > w.end) continue;
        const gapBefore = s - w.start, gapAfter = w.end - (s + minutes), reasons = ['You are both free'];
        let score = i * 10;                                                                                     // sooner is better
        if (o.meals !== false) { const lunch = s < 810 && s + minutes > 720, dinner = s < 1170 && s + minutes > 1080; if (lunch || dinner) score += 25; }
        if (o.prefer && PART[o.prefer]) { const [p0, p1] = PART[o.prefer]; if (s >= p0 && s + minutes <= p1 + 60) { score -= 12; reasons.push('In the ' + o.prefer + ', as you asked'); } else score += 12; }
        if (gapBefore >= 15 && gapAfter >= 15) { score -= 5; reasons.push('Time to spare either side'); }
        if (i === 0) reasons.push('Today'); else if (i === 1) reasons.push('Tomorrow'); else if (wd === 0 || wd === 6) reasons.push('A weekend day');
        out.push({ date, start: s, end: s + minutes, score, reasons, label: DAYW[wd] + ' ' + hm(s) + '\u2013' + hm(s + minutes) });
      }
    }
  }
  out.sort((x, y) => x.score - y.score || x.date.localeCompare(y.date) || x.start - y.start);
  const picks = [], days = new Set();
  for (const s of out) { if (picks.length < 3 && !days.has(s.date)) { picks.push(s); days.add(s.date); } }                // three different days first
  for (const s of out) { if (picks.length < 3 && !picks.includes(s) && !picks.some((p) => p.date === s.date && Math.abs(p.start - s.start) < minutes)) picks.push(s); }
  return picks.sort((x, y) => x.date.localeCompare(y.date) || x.start - y.start).slice(0, 3);
}
// one shared event record, written once (never two copies). attendees are people ids; `owner: null` in the store means the household's space.
export function sharedEvent(slot, { title, attendees, location = null, createdBy }) {
  return { title: String(title || 'Time together').trim() || 'Time together', date: slot.date, time: hm(slot.start), endTime: hm(slot.end), attendees: attendees.slice(), shared: true, location, createdBy, kind: 'event' };
}
// someone outside the household cannot be written to: the proposal goes to their inbox and becomes an event when they accept
export const proposalFor = (slot, ev) => ({ type: 'event.proposal', slot: { date: slot.date, start: hm(slot.start), end: hm(slot.end) }, title: ev.title });
