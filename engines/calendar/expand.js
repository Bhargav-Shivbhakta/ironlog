// Events -> the items of a day. An event is expanded by its repeat (skipped days, single-day changes, rotation), its time zone is shown in the viewer's zone, and a
// multi-day event shows on every day it covers. An item is the one shape every view draws:
//   {id, ref, src, title, date, t (minutes | null), dur, who: 'me'|'partner'|'both', place, link, sub, kind, repeat, ...}
import { addDays, daysBetween, weekday } from '../time/civil.js';
import { toMin } from './dates.js';
import { occursOn, rotationOn, describe } from './repeat.js';
import { inZone } from '../schedule/zones.js';
import { minutesOf } from './model.js';

// who an event belongs to, from its space
export const whoOf = (e, me, partner) => (e.owner === null || e.shared ? 'both' : e.owner && e.owner === partner ? 'partner' : 'me');
// the dates (in the event's own zone) an event happens on within [from, to]
export function datesOf(e, from, to) {
  const s = e.start.date, spanDays = Math.max(0, daysBetween(s, (e.end && e.end.date) || s)), out = [];
  const lo = addDays(from, -spanDays);
  if (!e.repeat) { if (s >= lo && s <= to && !(e.skip || []).includes(s)) out.push(s); }       // one day only: no need to walk the window (5 years of events x a month of days was the slow part)
  else if (e.repeat.freq === 'weekly') {       // only the days of the week that can match (a weekly event over 240 days: 35 checks, not 240)
    const days = e.repeat.days && e.repeat.days.length ? e.repeat.days : [weekday(s)], k0 = lo < s ? s : lo, w0 = weekday(k0), n = k0 > to ? -1 : daysBetween(k0, to);
    for (let i = 0; i <= n; i++) { if (!days.includes((w0 + i) % 7)) continue; const k = addDays(k0, i); if (occursOn(s, e.repeat, k, { skip: e.skip || [] }) && rotationOn(e.rotation, k)) out.push(k); }
  } else for (let k = lo < s ? s : lo; k <= to; k = addDays(k, 1)) {
    if (e.repeat ? occursOn(s, e.repeat, k, { skip: e.skip || [] }) && rotationOn(e.rotation, k) : k === s && !(e.skip || []).includes(k)) out.push(k);
  }
  for (const [k, ov] of Object.entries(e.overrides || {})) if (!out.includes(k) && ov && ov.start && ov.start.date >= from && ov.start.date <= to && k >= s && !(e.skip || []).includes(k)) out.push(k);
  return out;
}
// the occurrences of one event in a window, as items in the viewer's zone
export function items(e, from, to, o = {}) {
  const { me = null, partner = null, tz = null } = o, out = [], ez = e.start.tz || null, vz = tz || ez, span = Math.max(0, daysBetween(e.start.date, (e.end && e.end.date) || e.start.date));
  for (const d0 of datesOf(e, from, to)) {
    const ov = (e.overrides && e.overrides[d0]) || {}, od = ov.start && ov.start.date ? ov.start.date : d0, ot = ov.start && ov.start.time !== undefined ? ov.start.time : e.start.time, base = { ...e, ...ov, start: { ...e.start, ...(ov.start || {}), date: od }, end: ov.end || e.end };
    const len = ov.start && ov.end ? minutesOf({ start: ov.start, end: ov.end, allDay: e.allDay }) : minutesOf(e), timed = !e.allDay && ot;
    const shown = timed && ez && vz && ez !== vz ? inZone(od, ot, ez, vz) : { date: od, time: ot };
    for (let i = 0; i <= (timed ? 0 : span); i++) {
      const date = addDays(shown.date, i); if (date < from || date > to) continue;
      const t = timed ? toMin(shown.time) : null;
      out.push({ id: e.id + (e.repeat ? '@' + d0 : span ? '@' + date : ''), ref: e.id, occ: d0, src: 'event', kind: e.kind || 'event', title: base.title, date, t, dur: timed ? len : 0, who: whoOf(e, me, partner), place: base.place || '', link: base.url || '',
        repeat: e.repeat ? describe(e.repeat) : '', alerts: base.alerts || [], ...(base.noAlert ? { noAlert: true } : {}), shared: e.owner === null || !!e.shared, invitees: e.invitees || [], tz: ez, shownIn: timed && ez && vz && ez !== vz ? vz : null, home: timed && ez ? { date: od, time: ot, tz: ez } : null,
        color: base.color || null, category: base.category || null, note: base.note || '', notes: base.notes || '', travel: base.travel || null, progress: base.progress || null, countdown: !!e.countdown, milestone: e.milestone || null, source: e.source || null, readOnly: !!(e.source && e.source.readOnly), day: span ? i + 1 : 0, days: span ? span + 1 : 0, allDay: !timed, deleted: !!e.deleted });
    }
  }
  return out;
}
export const sortItems = (a, b) => (a.t == null ? 1e4 : a.t) - (b.t == null ? 1e4 : b.t) || String(a.title).localeCompare(String(b.title));
