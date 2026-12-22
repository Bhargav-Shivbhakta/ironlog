// iCalendar (RFC 5545): read a feed or a file into events, and write events out. No library; unfolding, escapes, DATE and DATE-TIME (UTC, floating, TZID), RRULE (DAILY..YEARLY,
// INTERVAL, COUNT, UNTIL, BYDAY with ordinals, BYMONTHDAY), EXDATE, RECURRENCE-ID changes, VALARM, ATTENDEE, CANCELLED. Used for subscribed calendars, imports, "add to my calendar" and the private feed.
import { addDays, toZone, zonedToEpoch, isZone } from '../time/civil.js';
import { toMin, fromMin } from './dates.js';
import { BRAND } from '../../core/brand.js';

const WIN = { 'Pacific Standard Time': 'America/Los_Angeles', 'Mountain Standard Time': 'America/Denver', 'Central Standard Time': 'America/Chicago', 'Eastern Standard Time': 'America/New_York', 'GMT Standard Time': 'Europe/London', 'W. Europe Standard Time': 'Europe/Berlin', 'Romance Standard Time': 'Europe/Paris', 'India Standard Time': 'Asia/Kolkata', 'Tokyo Standard Time': 'Asia/Tokyo', 'AUS Eastern Standard Time': 'Australia/Sydney', 'UTC': 'UTC' };
const DAY = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 }, DAYC = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
export const LIMITS = { bytes: 5 * 1024 * 1024, events: 5000 };
export const unfold = (t) => String(t).replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n[ \t]/g, '');
const unesc = (s) => String(s).replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
const esc = (s) => String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function line(l) { const i = (() => { let q = false; for (let k = 0; k < l.length; k++) { if (l[k] === '"') q = !q; else if (l[k] === ':' && !q) return k; } return -1; })(); if (i < 0) return null; const head = l.slice(0, i), value = l.slice(i + 1), parts = head.split(';'), name = parts[0].toUpperCase(), params = {}; for (const p of parts.slice(1)) { const e = p.indexOf('='); if (e > 0) params[p.slice(0, e).toUpperCase()] = p.slice(e + 1).replace(/^"|"$/g, ''); } return { name, params, value }; }
export function components(text) {
  const root = { type: 'ROOT', props: [], kids: [] }, stack = [root];
  for (const raw of unfold(text).split('\n')) { const l = raw.trimEnd(); if (!l) continue; const p = line(l); if (!p) continue;
    if (p.name === 'BEGIN') { const c = { type: p.value.toUpperCase(), props: [], kids: [] }; stack[stack.length - 1].kids.push(c); stack.push(c); } else if (p.name === 'END') { if (stack.length > 1) stack.pop(); } else stack[stack.length - 1].props.push(p); }
  return root;
}
const get = (c, n) => c.props.find((p) => p.name === n), all = (c, n) => c.props.filter((p) => p.name === n);
// one DTSTART/DTEND property -> {date, time|null, tz}
export function when(p, defaultTz) {
  if (!p) return null; const v = p.value.trim();
  if (p.params.VALUE === 'DATE' || /^\d{8}$/.test(v)) return { date: `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}`, time: null };
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/.exec(v); if (!m) return null;
  const date = `${m[1]}-${m[2]}-${m[3]}`, time = `${m[4]}:${m[5]}`;
  if (m[7]) return { date, time, tz: 'UTC' };
  const tzid = p.params.TZID && (isZone(p.params.TZID) ? p.params.TZID : WIN[p.params.TZID]);
  return { date, time, ...(tzid ? { tz: tzid } : defaultTz ? { tz: defaultTz } : {}) };
}
export function rrule(v) {
  const o = {}; for (const kv of String(v).split(';')) { const [k, val] = kv.split('='); if (k) o[k.toUpperCase()] = val; }
  const freq = { DAILY: 'daily', WEEKLY: 'weekly', MONTHLY: 'monthly', YEARLY: 'yearly' }[o.FREQ]; if (!freq) return null;
  const r = { freq, every: Math.max(1, +o.INTERVAL || 1) };
  if (o.UNTIL) { const u = when({ params: {}, value: o.UNTIL }); if (u) r.until = u.date; }
  if (o.COUNT) r.count = Math.min(400, +o.COUNT);
  if (o.BYDAY) { const ds = o.BYDAY.split(',').map((d) => /^([+-]?\d)?(SU|MO|TU|WE|TH|FR|SA)$/.exec(d.trim())).filter(Boolean);
    if (freq === 'weekly') { r.days = ds.map((m) => DAY[m[2]]); if (r.days.length === 5 && [1, 2, 3, 4, 5].every((d) => r.days.includes(d)) && r.every === 1) { r.freq = 'weekdays'; delete r.days; } }
    else if (freq === 'monthly' && ds.length === 1 && ds[0][1]) r.nth = { n: +ds[0][1], weekday: DAY[ds[0][2]] }; }
  return r;
}
const alarmOf = (c) => { for (const a of c.kids.filter((k) => k.type === 'VALARM')) { const t = get(a, 'TRIGGER'); const m = t && /^-?P?T?(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?$/.exec(t.value.replace(/^-/, '').replace(/^P/, 'P')); if (m && /^-/.test(t.value)) return (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0); if (t && t.value === 'PT0S') return 0; } return null; };
// text -> {events:[...], name, errors:[...]}; events are in the record shape (start/end/allDay/repeat/skip/overrides); RECURRENCE-ID changes become overrides of the series
export function parse(text, { tz = null, max = LIMITS.events } = {}) {
  if (typeof text !== 'string' || !/BEGIN:VCALENDAR/i.test(text)) return { events: [], errors: ['not-ics'] };
  if (text.length > LIMITS.bytes) return { events: [], errors: ['too-big'] };
  const root = components(text), cal = root.kids.find((k) => k.type === 'VCALENDAR') || root, out = [], errors = [], series = new Map(), changes = [];
  const nameP = get(cal, 'X-WR-CALNAME');
  for (const c of cal.kids.filter((k) => k.type === 'VEVENT')) {
    if (out.length + changes.length >= max) { errors.push('too-many'); break; }
    const s = when(get(c, 'DTSTART'), tz), uid = (get(c, 'UID') || {}).value; if (!s || !uid) { errors.push('skipped'); continue; }
    let e = when(get(c, 'DTEND'), tz); const dur = get(c, 'DURATION');
    const allDay = s.time == null;
    if (allDay) { const last = e ? addDays(e.date, -1) : s.date; e = { date: last < s.date ? s.date : last, time: null }; }
    else if (!e && dur) { const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/.exec(dur.value); const mins = m ? (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0) : 60; const t = toMin(s.time) + mins; e = { date: addDays(s.date, Math.floor(t / 1440)), time: fromMin(t) }; }
    else if (!e) e = { date: s.date, time: fromMin(toMin(s.time) + 60) };
    else if (e.tz && s.tz && e.tz !== s.tz) { const ee = toZone(zonedToEpoch(e.date, e.time, e.tz), s.tz); e = { date: ee.date, time: ee.time }; }
    else e = { date: e.date, time: e.time };
    const att = all(c, 'ATTENDEE').map((a) => ({ email: a.value.replace(/^mailto:/i, '').toLowerCase(), name: a.params.CN || undefined, status: { ACCEPTED: 'yes', TENTATIVE: 'maybe', DECLINED: 'no' }[a.params.PARTSTAT] || 'pending' }));
    const ev = { title: unesc((get(c, 'SUMMARY') || { value: '(no title)' }).value).slice(0, 200), kind: 'event', start: allDay ? { date: s.date, time: null } : { date: s.date, time: s.time, ...(s.tz ? { tz: s.tz } : {}) }, end: e, allDay, place: unesc((get(c, 'LOCATION') || { value: '' }).value).slice(0, 200), url: (get(c, 'URL') || { value: '' }).value, notes: unesc((get(c, 'DESCRIPTION') || { value: '' }).value).slice(0, 4000), repeat: null, skip: [], overrides: {}, alerts: alarmOf(c) != null ? [alarmOf(c)] : [], invitees: att, source: { uid }, cancelled: /CANCELLED/i.test((get(c, 'STATUS') || {}).value || ''), busy: !/TRANSPARENT/i.test((get(c, 'TRANSP') || {}).value || '') };
    const rr = get(c, 'RRULE'); if (rr) ev.repeat = rrule(rr.value);
    for (const x of all(c, 'EXDATE')) for (const v of x.value.split(',')) { const w = when({ params: x.params, value: v }, tz); if (w) ev.skip.push(w.date); }
    const rid = get(c, 'RECURRENCE-ID'); if (rid) { const w = when(rid, tz); if (w) changes.push({ uid, date: w.date, ev }); continue; }
    out.push(ev); series.set(uid, ev);
  }
  for (const ch of changes) { const base = series.get(ch.uid); if (!base) { out.push(ch.ev); continue; } if (ch.ev.cancelled) { base.skip.push(ch.date); continue; } base.overrides[ch.date] = { title: ch.ev.title, place: ch.ev.place, start: ch.ev.start, end: ch.ev.end, notes: ch.ev.notes }; }
  return { events: out.filter((x) => !x.cancelled), name: nameP ? unesc(nameP.value) : null, errors };
}
// ---- writing ----
const byteLen = (s) => new TextEncoder().encode(s).length;
const fold = (l) => { const out = []; let s = l; while (byteLen(s) > 74 && s.length > 40) { let n = 74; while (byteLen(s.slice(0, n)) > 74) n--; out.push(s.slice(0, n)); s = ' ' + s.slice(n); } out.push(s); return out.join('\r\n'); };
const ymd = (d) => d.replace(/-/g, ''), stampOf = (ms) => { const z = toZone(ms, 'UTC'); return ymd(z.date) + 'T' + z.time.replace(':', '') + '00Z'; };
const utc = (date, time, tz) => stampOf(zonedToEpoch(date, time, tz || 'UTC'));
const RR = { daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY', weekdays: 'WEEKLY' };
export function rruleText(r) {
  if (!r || !RR[r.freq]) return ''; const p = ['FREQ=' + RR[r.freq]]; if (r.every > 1) p.push('INTERVAL=' + r.every);
  if (r.freq === 'weekdays') p.push('BYDAY=MO,TU,WE,TH,FR'); else if (r.days && r.days.length) p.push('BYDAY=' + r.days.map((d) => DAYC[d]).join(',')); else if (r.nth) p.push('BYDAY=' + r.nth.n + DAYC[r.nth.weekday]);
  if (r.until) p.push('UNTIL=' + ymd(r.until) + 'T235959Z'); if (r.count) p.push('COUNT=' + r.count); return p.join(';');
}
// events (record shape, with id) -> text. `opts.private: false` leaves notes and private notes out (busy-only feeds); `opts.alarms` writes VALARM.
export function toIcs(events, { name = BRAND.name, now = 0, prodid = `-//${BRAND.name}//Calendar//EN`, detail = true, alarms = true } = {}) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:' + prodid, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + esc(name)], st = stampOf(now || 0);
  for (const e of events) {
    if (e.deleted) continue; const tz = e.start.tz || null;
    L.push('BEGIN:VEVENT', 'UID:' + esc((e.source && e.source.uid) || e.id) + (e.source && e.source.uid ? '' : '@homehub'), 'DTSTAMP:' + st);
    if (e.allDay || !e.start.time) L.push('DTSTART;VALUE=DATE:' + ymd(e.start.date), 'DTEND;VALUE=DATE:' + ymd(addDays((e.end && e.end.date) || e.start.date, 1)));
    else if (e.repeat && tz) L.push(`DTSTART;TZID=${tz}:${ymd(e.start.date)}T${e.start.time.replace(':', '')}00`, `DTEND;TZID=${tz}:${ymd(e.end.date)}T${(e.end.time || e.start.time).replace(':', '')}00`);
    else L.push('DTSTART:' + utc(e.start.date, e.start.time, tz), 'DTEND:' + utc(e.end.date, e.end.time || e.start.time, e.end.tz || tz));
    L.push('SUMMARY:' + esc(detail ? e.title : 'Busy'));
    if (detail) { if (e.place) L.push('LOCATION:' + esc(e.place)); if (e.notes) L.push('DESCRIPTION:' + esc(e.notes)); if (e.url) L.push('URL:' + e.url); }
    if (!detail) L.push('TRANSP:OPAQUE'); const rr = rruleText(e.repeat); if (rr) L.push('RRULE:' + rr);
    for (const d of e.skip || []) L.push(e.allDay || !e.start.time ? 'EXDATE;VALUE=DATE:' + ymd(d) : e.repeat && tz ? `EXDATE;TZID=${tz}:${ymd(d)}T${e.start.time.replace(':', '')}00` : 'EXDATE:' + utc(d, e.start.time, tz));
    if (detail) for (const a of e.invitees || []) if (a.email) L.push(`ATTENDEE;CN=${esc(a.name || a.email)};PARTSTAT=${{ yes: 'ACCEPTED', maybe: 'TENTATIVE', no: 'DECLINED' }[a.status] || 'NEEDS-ACTION'}:mailto:${a.email}`);
    if (alarms && detail) for (const m of (e.alerts || []).slice(0, 2)) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(e.title), 'TRIGGER:-PT' + m + 'M', 'END:VALARM');
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR'); return L.map(fold).join('\r\n') + '\r\n';
}
// a yearly day (birthday) as an all-day yearly event in a file
export const occasionEvent = (o, id) => ({ id, title: o.title || o.name, start: { date: o.date, time: null }, end: { date: o.date, time: null }, allDay: true, repeat: { freq: 'yearly', every: 1 }, skip: [], invitees: [], alerts: [] });
// links that add one event to a calendar (no file needed): Google and Outlook web
export function addLinks(e) {
  const t = encodeURIComponent(e.title), loc = encodeURIComponent(e.place || ''), det = encodeURIComponent(e.notes || '');
  const s = e.allDay || !e.start.time ? ymd(e.start.date) : utc(e.start.date, e.start.time, e.start.tz).replace(/[:-]/g, ''), en = e.allDay || !e.start.time ? ymd(addDays((e.end && e.end.date) || e.start.date, 1)) : utc(e.end.date, e.end.time || e.start.time, e.end.tz || e.start.tz);
  return { google: `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${t}&dates=${s}/${en}&location=${loc}&details=${det}`, outlook: `https://outlook.live.com/calendar/0/deeplink/compose?subject=${t}&startdt=${encodeURIComponent(e.start.date + (e.start.time ? 'T' + e.start.time + ':00' : ''))}&enddt=${encodeURIComponent(((e.end && e.end.date) || e.start.date) + (e.end && e.end.time ? 'T' + e.end.time + ':00' : ''))}&location=${loc}&body=${det}` };
}
