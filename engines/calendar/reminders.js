// Alerts that ring with the app closed. This file decides WHAT should ring and WHEN; the server queue sends it (the To-Do push contract: push.schedule {reminders:[{id, kind, date, time, tz, ref}]}).
// Times are wall clock {date, time} plus the event's zone, so 10:00 London stays 10:00 London across a clock change. Defaults by kind (meeting 15 min, flight 3 h), birthdays in the morning,
// a "Join" alert 10 minutes before an online meeting (CR-22). The title stays off the lock screen unless the person turns that on.
import { at, toMin, addDays } from './dates.js';
import { DEFAULT_ALERT } from './model.js';
import * as O from './occasions.js';

export const DEFAULTS = { on: false, defaults: true, showTitle: false, join: true, birthdayAt: '09:00', eveAt: '21:00', days: 7 };
export const cfg = (s) => ({ ...DEFAULTS, ...(s || {}) });
// noAlert is the form's "None"; an empty list is the standard for the kind (older records keep [] for that)
export const leadsOf = (it, s) => { if (it.noAlert) return []; if (it.alerts && it.alerts.length) return it.alerts; return cfg(s).defaults ? [DEFAULT_ALERT[it.kind] != null ? DEFAULT_ALERT[it.kind] : DEFAULT_ALERT.event] : []; };
// The event form's alert choices (several per event): 'default' = the standard for its kind, [] = none, else the chosen leads in minutes
export const MAX_ALERTS = 5;
export const alertsOn = (a) => (a === 'default' || a == null ? null : Array.isArray(a) ? a.map(Number) : a === 'none' ? [] : [Number(a)]);
export const alertList = (a) => { const on = alertsOn(a); return on == null ? null : [...new Set(on.filter((n) => Number.isFinite(n) && n >= 0))].sort((x, y) => x - y); };
// what the event form saves: Standard (new: the kind's default; edit: an empty list), None (noAlert), or the chosen leads
export const alertFields = (a, isEdit) => { const l = alertList(a); return l == null ? (isEdit ? { alerts: [], noAlert: false } : {}) : l.length ? { alerts: l, noAlert: false } : { alerts: [], noAlert: true }; };
export const alertsOfEvent = (e) => (e.noAlert ? [] : e.alerts && e.alerts.length ? e.alerts.slice() : 'default');
// one tap on a chip: Standard and None replace the choice; a lead adds or removes itself (at most MAX_ALERTS; the last one off means None).
// From Standard, a lead is added to the standard one (`std`, minutes, or null when standard alerts are off), so a second alert is one tap.
export function nextAlerts(cur, v, std = null) {
  if (v === 'default') return 'default'; if (v === 'none') return [];
  const n = Number(v); if (!Number.isFinite(n)) return cur; const on = alertList(cur) || (std != null && std !== n ? [std] : []);
  if (on.includes(n)) return on.filter((x) => x !== n);
  return on.length >= MAX_ALERTS ? on : alertList(on.concat(n));
}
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
