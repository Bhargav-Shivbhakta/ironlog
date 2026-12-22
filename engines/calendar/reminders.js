// Alerts that ring with the app closed. This file decides WHAT should ring and WHEN; the server queue sends it (the To-Do push contract: push.schedule {reminders:[{id, kind, date, time, tz, ref}]}).
// Times are wall clock {date, time} plus the event's zone, so 10:00 London stays 10:00 London across a clock change. Defaults by kind (meeting 15 min, flight 3 h), birthdays in the morning,
// a "Join" alert 10 minutes before an online meeting (CR-22). The title stays off the lock screen unless the person turns that on.
import { at, toMin, addDays } from './dates.js';
import { DEFAULT_ALERT } from './model.js';
import * as O from './occasions.js';

export const DEFAULTS = { on: false, defaults: true, showTitle: false, join: true, birthdayAt: '09:00', eveAt: '21:00', days: 7 };
export const cfg = (s) => ({ ...DEFAULTS, ...(s || {}) });
export const leadsOf = (it, s) => { if (it.alerts && it.alerts.length) return it.alerts; return cfg(s).defaults ? [DEFAULT_ALERT[it.kind] != null ? DEFAULT_ALERT[it.kind] : DEFAULT_ALERT.event] : []; };
const mk = (id, kind, f, tz, ref, extra = {}) => ({ id, kind, date: f.date, time: f.time, tz, ref, ...extra });
// items: the expanded timed items in the window (own events); occasions: records; -> reminders that should exist
export function plan(items, occasions, { today, nowMin, tz, settings }) {
  const s = cfg(settings); if (!s.on) return [];
  const last = addDays(today, s.days), out = [], seen = new Set(), future = (f) => f.date > today || (f.date === today && toMin(f.time) >= nowMin);
  for (const it of items) {
    if (it.src !== 'event' || it.deleted || it.date > last || it.date < today || it.t == null || it.readOnly) continue;
    const zone = it.tz || tz;
    for (const lead of leadsOf(it, settings)) { const id = `ev:${it.id}:${lead}`, f = at(it.date, it.t - lead); if (seen.has(id) || !future(f)) continue; seen.add(id); out.push(mk(id, 'event', f, zone, { kind: 'events', id: it.ref }, { occ: it.date, lead })); }
    if (it.travel && it.travel.minutes) { const id = `leave:${it.id}`, f = at(it.date, it.t - it.travel.minutes - (it.travel.buffer || 0)); if (!seen.has(id) && future(f)) { seen.add(id); out.push(mk(id, 'leave', f, zone, { kind: 'events', id: it.ref }, { occ: it.date })); } }
    if (s.join && it.link) { const f = at(it.date, it.t - 10), id = `join:${it.id}`; if (future(f)) out.push(mk(id, 'join', f, zone, { kind: 'events', id: it.ref }, { occ: it.date })); }
  }
  for (const o of occasions) {
    if (o.deleted) continue; const d = O.next(o, today); if (d > addDays(last, 7)) continue;
    const when = o.remind === 'eve' ? { date: addDays(d, -1), time: s.eveAt } : o.remind === 'week' ? { date: addDays(d, -7), time: s.birthdayAt } : { date: d, time: s.birthdayAt };
    if (future(when) && when.date <= last) out.push(mk(`occ:${o.id}:${d}`, 'occasion', when, tz, { kind: 'occasions', id: o.id }, { occ: d }));
  }
  return out.sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
}
// what to send and what to take back, given what the server already holds
export function reconcile(existing, wanted) { const have = new Map(existing.map((r) => [r.id, r])), want = new Map(wanted.map((r) => [r.id, r])), same = (a, b) => a.date === b.date && a.time === b.time && a.tz === b.tz; return { schedule: wanted.filter((r) => !have.has(r.id) || !same(have.get(r.id), r)), cancel: existing.filter((r) => !want.has(r.id)).map((r) => r.id) }; }
const leadText = (m) => (m === 0 ? 'now' : m < 60 ? 'in ' + m + ' min' : m % 1440 === 0 ? 'in ' + m / 1440 + (m === 1440 ? ' day' : ' days') : 'in ' + m / 60 + (m === 60 ? ' hour' : ' hours'));
export function message(r, it, settings) {
  const s = cfg(settings), shown = s.showTitle && it ? it.title : null;
  if (r.kind === 'join') return { title: 'Join now', body: shown ? shown + ' starts in 10 minutes' : 'A meeting starts in 10 minutes', tag: r.id, data: { kind: 'join', ref: r.ref }, actions: [{ id: 'join', label: 'Join' }] };
  if (r.kind === 'leave') return { title: 'Time to leave', body: shown ? shown : 'Set off now for your next event', tag: r.id, data: { kind: 'event', ref: r.ref }, actions: [] };
  if (r.kind === 'occasion') return { title: 'Today', body: shown ? shown : 'A birthday or yearly day', tag: r.id, data: { kind: 'occasion', ref: r.ref }, actions: [] };
  return { title: 'Coming up', body: shown ? shown + ' ' + leadText(r.lead || 0) : 'An event ' + leadText(r.lead || 0), tag: r.id, data: { kind: 'event', ref: r.ref }, actions: [{ id: 'snooze', label: 'Snooze 10 min' }] };
}
