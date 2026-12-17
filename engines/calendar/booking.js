// Bookable slots (CR-61): a coach, tutor or trainer offers times; others pick one. This is the client side: the slots from the person's free time, a request checked again before it is accepted.
// The public page is made by the server (calendar.booking.publish); only free/busy and the offered windows ever leave the person's account.
import { addDays, weekday } from '../time/civil.js';
import { toMin, fromMin } from './dates.js';
import { freeGaps } from './findtime.js';

export const DEFAULT = { on: false, title: 'Book a time with me', minutes: 30, buffer: 10, noticeHours: 12, days: 14, windows: { 1: [['09:00', '12:00'], ['14:00', '17:00']], 2: [['09:00', '12:00'], ['14:00', '17:00']], 3: [['09:00', '12:00'], ['14:00', '17:00']], 4: [['09:00', '12:00'], ['14:00', '17:00']], 5: [['09:00', '12:00']] }, zone: null };
export const cfg = (c) => ({ ...DEFAULT, ...(c || {}), windows: { ...DEFAULT.windows, ...((c && c.windows) || {}) } });
// the offered slots by day. busyOn(date) -> [{start,end}] in minutes; nowAbs = {date, min}
export function slots(c0, busyOn, today, nowMin) {
  const c = cfg(c0), out = [], step = Math.max(15, c.minutes >= 60 ? 30 : 15), first = c.noticeHours * 60;
  for (let i = 0; i < c.days; i++) {
    const date = addDays(today, i), wins = c.windows[weekday(date)] || [], list = [];
    for (const [a, b] of wins) for (const g of freeGaps(busyOn(date) || [], toMin(a), toMin(b), c.buffer)) for (let s = Math.ceil(g.start / step) * step; s + c.minutes <= g.end; s += step) { if (i * 1440 + s < nowMin + first) continue; list.push({ date, time: fromMin(s), minutes: c.minutes }); }
    if (list.length) out.push({ date, slots: list });
  }
  return out;
}
// is a requested slot still free (a second request for the same time, or a new event, may have taken it)
export const stillFree = (req, busyOn, c0) => { const c = cfg(c0), s = toMin(req.time), e = s + (req.minutes || c.minutes); return !(busyOn(req.date) || []).some((b) => s < b.end + c.buffer && e > b.start - c.buffer); };
export const eventFor = (req, title) => ({ title: (title || 'Booking') + ' \u2013 ' + req.name, date: req.date, time: req.time, minutes: req.minutes, invitees: req.email ? [{ email: req.email, name: req.name, status: 'yes' }] : [], notes: req.note || '', kind: 'appointment' });
export function summary(c0) { const c = cfg(c0), days = Object.keys(c.windows).filter((d) => c.windows[d].length).length; return c.minutes + ' min, ' + days + ' days a week, ' + c.days + ' days ahead'; }
