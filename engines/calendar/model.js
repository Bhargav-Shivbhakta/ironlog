// The event record (kind `events`). One record per event; a shared event is ONE record in the household space. Old Schedule events ({date, time, endTime, recurring, startDate, repeat}) read through `fromLegacy`.
//   {title, start:{date, time|null, tz?}, end:{date, time|null}, allDay, place, url, notes, note (private), color, category, repeat (rule), skip:[dates], overrides:{date:{fields}}, rotation,
//    alerts:[minutes before], invitees:[{email, name?, status}], travel:{minutes, buffer}, progress, countdown, source:{provider, externalId, accountId, uid, etag, readOnly}, kind}
import { addDays, weekday } from '../time/civil.js';
import { okTime } from '../schedule/clock.js';
import { toMin, fromMin, at } from './dates.js';
import { fromLive } from './repeat.js';

export const LIMITS = { title: 200, place: 200, notes: 4000, note: 2000, invitees: 50, alerts: 5, maxMinutes: 14 * 1440 };
export const KINDS = ['event', 'meeting', 'trip', 'flight', 'meal', 'appointment', 'block', 'deadline'];
// the colours an event can wear (the old app's swatches; no colour = the Calendar's own)
export const COLORS = [['', 'Default'], ['#4A7CF6', 'Blue'], ['#E0574E', 'Red'], ['#2FA86B', 'Green'], ['#B8493F', 'Brown'], ['#8A5CF6', 'Purple'], ['#F0A93B', 'Amber']];
export const hexColor = (v) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v) : '');
// default alert in minutes before, by kind (calendar-ten C-05: meeting 15 min, birthday morning, flight 3 h)
export const DEFAULT_ALERT = { event: 10, meeting: 15, trip: 1440, flight: 180, meal: 30, appointment: 60, block: 5, deadline: 1440 };
export const ALERT_CHOICES = [['none', 'None'], [0, 'At the start'], [5, '5 min before'], [10, '10 min before'], [15, '15 min before'], [30, '30 min before'], [60, '1 hour before'], [1440, '1 day before']];
const str = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const isLink = (s) => /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?$/.test(String(s || '').trim()) && !/\s/.test(String(s || '').trim());
export const looksLikeLink = isLink;
export const urlOf = (s) => (/^https?:\/\//i.test(s) ? s : 'https://' + s);
const dur = (start, end) => (start.time && end.time ? Math.max(0, (end.date === start.date ? 0 : 1440 * Math.round((Date.parse(end.date) - Date.parse(start.date)) / 864e5)) + toMin(end.time) - toMin(start.time)) : 0);
export const minutesOf = (e) => (e.allDay || !e.start.time ? 0 : dur(e.start, e.end || e.start));
// the end of an event given its start and a length in minutes
export const endFor = (start, minutes) => { const a = at(start.date, toMin(start.time) + minutes); return { date: a.date, time: a.time }; };
// a draft from the sheet -> {ok, value} or {error, message}
export function build(d, { me = null, tz = null } = {}) {
  const title = str(d.title, LIMITS.title); if (!title) return { error: 'title', message: 'Add a title to save.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date || '')) return { error: 'date', message: 'Pick a day.' };
  const allDay = !!d.allDay || (d.start == null && d.time == null && !d.startTime);
  let startTime = null, end = { date: d.date, time: null };
  if (!allDay) {
    const raw = d.startTime != null ? d.startTime : d.time; const m = typeof raw === 'number' ? raw : toMin(raw) != null ? toMin(raw) : null;
    if (m == null || m < 0 || m > 1439) return { error: 'start', message: 'Type a time like 16:00 or 4pm.' };
    startTime = fromMin(m); end = endFor({ date: d.date, time: startTime }, Math.max(0, Math.min(LIMITS.maxMinutes, Math.round(+d.minutes) >= 0 && d.minutes != null ? +d.minutes : 60)));
  } else if (d.endDate && d.endDate > d.date) end = { date: d.endDate, time: null };
  const place = str(d.place, LIMITS.place), url = d.url ? str(d.url, 300) : '';
  const placeIsLink = !url && isLink(place);
  const alerts = Array.isArray(d.alerts) ? d.alerts.filter((x) => Number.isFinite(+x) && +x >= 0).map(Number).slice(0, LIMITS.alerts) : d.alert === 'none' || d.alert === null ? [] : d.alert != null ? [Number(d.alert)] : [];
  const out = {
    title, kind: KINDS.includes(d.kind) ? d.kind : 'event', start: { date: d.date, time: startTime, ...(d.tz || tz ? { tz: d.tz || tz } : {}) }, end, allDay,
    place: placeIsLink ? '' : place, url: placeIsLink ? urlOf(place) : url, notes: str(d.notes, LIMITS.notes), note: str(d.note, LIMITS.note), color: d.color || null, category: d.category || null,
    repeat: d.repeat && d.repeat.freq ? d.repeat : null, skip: d.skip || [], overrides: d.overrides || {}, rotation: d.rotation || null, alerts, invitees: normInvitees(d.invitees), travel: d.travel || null,
    ...(d.noAlert !== undefined ? { noAlert: !!d.noAlert } : {}), progress: d.progress || null, countdown: !!d.countdown, mapPlace: d.mapPlace || null, who: d.who || me,
  };
  if (d.milestone && d.milestone.circleId) out.milestone = { circleId: str(d.milestone.circleId, 80), name: str(d.milestone.name || '', 80) };
  if (d.source) out.source = d.source; if (d.private) out.private = true; if (d.endTz) out.end.tz = d.endTz;
  return { ok: true, value: out };
}
export function normInvitees(list) {
  const seen = new Set(), out = [];
  for (const x of list || []) { const email = str(x && (x.email || x), 160).toLowerCase(), uid = x && x.uid ? String(x.uid) : null; if (!uid && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) continue; const key = uid || email; if (seen.has(key)) continue; seen.add(key); out.push({ ...(uid ? { uid } : { email }), ...(str(x && x.name, 80) ? { name: str(x && x.name, 80) } : {}), status: ['yes', 'maybe', 'no'].includes(x && x.status) ? x.status : 'pending' }); }
  return out.slice(0, LIMITS.invitees);
}
// an old Schedule/Calendar event -> the new shape (read only; the old record is never changed)
export function fromLegacy(o) {
  if (o && o.start && o.start.date) return o;
  const date = o.recurring ? o.startDate || o.date : o.date; if (!date) return null;
  const allDay = !o.time, endT = o.endTime && toMin(o.endTime) > toMin(o.time || '0:00') ? o.endTime : o.time ? fromMin(toMin(o.time) + 45) : null;
  const rep = o.recurring ? fromLive(o.repeat || { type: 'weekly' }) : null;
  const rule = rep && o.weekday != null && rep.freq === 'weekly' ? { ...rep, days: [o.weekday] } : rep;
  return { ...o, title: o.title, kind: o.kind || 'event', start: { date, time: o.time || null }, end: { date, time: endT }, allDay, place: o.location || '', url: o.link || '', notes: o.notes || '', repeat: rule,
    alerts: o.reminderMinutes != null && o.reminderMinutes >= 0 ? [o.reminderMinutes] : [], legacy: true, shared: !!o.shared };
}
// An old event as it is STORED in the new app (the release copier, app/old-writes-core.js): the old fields stay (the new Schedule
// reads date / time / recurring / repeat.type) and the new shape is added beside them (the Calendar only loads records that have
// start.date or repeat.freq). `legacy: true` makes a Calendar edit write both. `shared` = it was a shared event. null = it has no day.
export function copiedShape(o, shared = !!o.shared) {
  const n = fromLegacy({ ...o, start: undefined }); if (!n) return null;
  let { start, end, repeat } = n;
  if (repeat) repeat = { ...(o.repeat || { type: 'weekly' }), ...repeat };
  // a weekly event kept its own weekday: it starts on the first such day (the old app never showed it before that)
  if (repeat && repeat.freq === 'weekly' && o.weekday != null) { const d = addDays(start.date, (o.weekday - weekday(start.date) + 7) % 7); start = { ...start, date: d }; end = { ...end, date: d }; }
  if (start.time && end.time && toMin(end.time) < toMin(start.time)) end = { ...end, time: '23:59' };          // no end time, late at night
  return { ...o, kind: n.kind, start, end, allDay: n.allDay, place: n.place, url: n.url, notes: n.notes, repeat: repeat || null, alerts: n.alerts, legacy: true, shared };
}
export const normalize = (r) => { const e = r && r.start && r.start.date ? r : fromLegacy(r); if (!e) return null; return { skip: [], overrides: {}, alerts: [], invitees: [], ...e }; };
export const lastDay = (e) => (e.repeat ? (e.repeat.until || null) : e.end.date);
export { addDays };
