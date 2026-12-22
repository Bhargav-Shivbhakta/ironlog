'use strict';
// Google Calendar, Microsoft Graph and iCloud (CalDAV), two-way. Sources (public reference pages; NOT run against a real account, check each once before switching on):
//   https://developers.google.com/calendar/api/v3/reference/events  https://developers.google.com/identity/protocols/oauth2/web-server
//   https://learn.microsoft.com/graph/api/calendar-list-calendarview  https://learn.microsoft.com/entra/identity-platform/v2-oauth2-auth-code-flow
//   RFC 4791 (CalDAV), RFC 6578 is not used: iCloud is read in full for the window each time.
// Every provider answers the same shape: list(ctx, auth) -> [{id,name,color}]; pull(ctx, auth, {calendarIds, from, to, token}) -> {events?, ics?, deleted, full, token};
// push(ctx, auth, {calendarId, changes}) -> [{id, ok, externalId?, etag?, error?}]. An externalId is "<calendarId>|<eventId>" (Google, Microsoft) or the event's https address (iCloud).
const { fail, isApp } = require('../lib/errors');
const http = require('../lib/http');
const base = require('../adapters/base');
const { localDay, localHm, okTz } = require('../push/tz');

const special = (r) => (r.status === 401 || (r.json && r.json.error === 'invalid_grant') ? 'calendar.reauth' : r.status === 412 ? 'calendar.badRequest' : null);
async function api(ctx, auth, url, o = {}) {
  const r = await http.call(ctx, { url, method: o.method, json: o.json, body: o.body, headers: { authorization: auth, accept: 'application/json', ...(o.headers || {}) }, retries: o.method ? 0 : 1, timeoutMs: 15000 });
  if (o.allow && o.allow.includes(r.status)) return r;
  base.check(ctx, 'calendar', 'calendarSync', r.status === 204 ? { ...r, json: {} } : o.text ? { ...r, json: {} } : r, special);
  return r;
}
const pad = (n) => String(n).padStart(2, '0');
const addDay = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const zoned = (ms, tz) => { const z = tz && okTz(tz) === tz ? tz : 'UTC'; return { date: localDay(ms, z), time: localHm(ms, z), tz: z }; };
const split = (x) => { const i = String(x).indexOf('|'); return [String(x).slice(0, i), String(x).slice(i + 1)]; };
const rruleText = (r) => {
  if (!r || !r.freq) return ''; const f = { daily: 'DAILY', weekly: 'WEEKLY', weekdays: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY' }[r.freq]; if (!f) return '';
  const p = ['FREQ=' + f]; if (r.every > 1) p.push('INTERVAL=' + Math.floor(r.every));
  const D = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']; if (r.freq === 'weekdays') p.push('BYDAY=MO,TU,WE,TH,FR'); else if (r.days && r.days.length) p.push('BYDAY=' + r.days.map((d) => D[d]).filter(Boolean).join(','));
  if (/^\d{4}-\d{2}-\d{2}$/.test(r.until || '')) p.push('UNTIL=' + r.until.replace(/-/g, '') + 'T235959Z'); if (r.count) p.push('COUNT=' + Math.floor(r.count)); return 'RRULE:' + p.join(';');
};

// ---- Google ----
const G = 'https://www.googleapis.com/calendar/v3';
const gTime = (x, calTz) => (x.date ? { date: x.date, time: null } : zoned(Date.parse(x.dateTime), x.timeZone || calTz));
function fromGoogle(calId, e, calTz) {
  if (!e.start || !(e.start.date || e.start.dateTime)) return null;
  const start = gTime(e.start, calTz), end = e.end ? gTime(e.end, calTz) : start; if (e.start.date && end.date > start.date) end.date = addDay(end.date, -1);
  const rec = e.recurrence || [], rr = rec.find((l) => l.startsWith('RRULE:'));
  const skip = rec.filter((l) => l.startsWith('EXDATE')).flatMap((l) => l.slice(l.indexOf(':') + 1).split(',')).map((v) => v.replace(/^(\d{4})(\d{2})(\d{2}).*/, '$1-$2-$3'));
  const m = e.originalStartTime && gTime(e.originalStartTime, calTz);
  return { externalId: `${calId}|${e.id}`, etag: e.etag || null, uid: e.iCalUID || null, calendarId: calId, provider: 'google', title: e.summary || '', start, end, allDay: !!e.start.date, rrule: rr || null, skip,
    place: e.location || '', url: e.hangoutLink || '', notes: e.description || '', busy: e.transparency !== 'transparent', updated: e.updated || null,
    ...(e.recurringEventId ? { seriesId: `${calId}|${e.recurringEventId}`, originalDate: m ? m.date : start.date } : {}) };
}
const google = {
  secrets: ['GOOGLE_CAL_CLIENT_ID', 'GOOGLE_CAL_CLIENT_SECRET', 'CALENDAR_REDIRECT_URI'], flag: 'calendarGoogle',
  authUrl: 'https://accounts.google.com/o/oauth2/v2/auth', tokenUrl: 'https://oauth2.googleapis.com/token',
  scope: (write) => (write ? 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.calendarlist.readonly' : 'https://www.googleapis.com/auth/calendar.readonly'),
  extra: { access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true' },
  id: ['GOOGLE_CAL_CLIENT_ID', 'GOOGLE_CAL_CLIENT_SECRET'],
  async revoke(ctx, token) { await http.call(ctx, { url: 'https://oauth2.googleapis.com/revoke', method: 'POST', form: { token }, timeoutMs: 8000 }); },
  async list(ctx, auth) { const r = await api(ctx, auth, `${G}/users/me/calendarList?maxResults=100`); const items = (r.json && r.json.items) || []; return { label: (items.find((c) => c.primary) || {}).id || 'Google', calendars: items.map((c) => ({ id: c.id, name: c.summaryOverride || c.summary || c.id, color: c.backgroundColor || null, primary: !!c.primary, tz: c.timeZone || null })) }; },
  async pull(ctx, auth, { calendars, from, to, token }) {
    const prev = token || {}, next = {}, events = [], deleted = []; let full = !token;
    for (const cal of calendars) {
      let page = null, sync = prev[cal.id] || null;
      for (let i = 0; i < 20; i++) {
        const q = new URLSearchParams({ maxResults: '250', showDeleted: 'true', singleEvents: 'false' });
        if (sync) q.set('syncToken', sync); else { q.set('timeMin', from + 'T00:00:00Z'); q.set('timeMax', to + 'T23:59:59Z'); }
        if (page) q.set('pageToken', page);
        const r = await api(ctx, auth, `${G}/calendars/${encodeURIComponent(cal.id)}/events?${q}`, { allow: [410] });
        if (r.status === 410) { sync = null; page = null; full = true; continue; }        // the token is too old: read this calendar again
        for (const e of (r.json && r.json.items) || []) {
          const x = fromGoogle(cal.id, e, cal.tz);
          if (e.status === 'cancelled') { if (e.recurringEventId && e.originalStartTime) events.push({ externalId: `${cal.id}|${e.id}`, seriesId: `${cal.id}|${e.recurringEventId}`, originalDate: gTime(e.originalStartTime, cal.tz).date, cancelled: true }); else deleted.push(`${cal.id}|${e.id}`); } else if (x) events.push(x);
        }
        page = r.json && r.json.nextPageToken; if (!page) { if (r.json && r.json.nextSyncToken) next[cal.id] = r.json.nextSyncToken; break; }
      }
    }
    return { events, deleted, full, token: next };
  },
  body(e, patch) {
    const tz = e.start.tz || 'UTC', allDay = e.allDay || !e.start.time, end = e.end || e.start;
    const at = (x, plus) => (allDay ? { date: plus ? addDay(x.date, 1) : x.date, ...(patch ? { dateTime: null } : {}) } : { dateTime: `${x.date}T${x.time || e.start.time}:00`, timeZone: tz, ...(patch ? { date: null } : {}) });
    const rec = [rruleText(e.repeat)].filter(Boolean); if (rec.length && (e.skip || []).length) rec.push(allDay ? 'EXDATE;VALUE=DATE:' + e.skip.map((d) => d.replace(/-/g, '')).join(',') : `EXDATE;TZID=${tz}:` + e.skip.map((d) => d.replace(/-/g, '') + 'T' + e.start.time.replace(':', '') + '00').join(','));
    return { summary: e.title, location: e.place || '', description: e.notes || '', start: at(e.start), end: at(end, true), ...(patch || rec.length ? { recurrence: rec } : {}) };
  },
  async push(ctx, auth, calendarId, c) {
    if (c.op === 'create') { const r = await api(ctx, auth, `${G}/calendars/${encodeURIComponent(calendarId)}/events`, { method: 'POST', json: this.body(c.event) }); return { externalId: `${calendarId}|${r.json.id}`, etag: r.json.etag }; }
    const [cal, ev] = split(c.externalId), url = `${G}/calendars/${encodeURIComponent(cal)}/events/${encodeURIComponent(ev)}`, headers = c.etag ? { 'if-match': c.etag } : {};
    if (c.op === 'delete') { await api(ctx, auth, url, { method: 'DELETE', headers, allow: [404, 410] }); return {}; }
    const r = await api(ctx, auth, url, { method: 'PATCH', headers, json: this.body(c.event, true) }); return { externalId: c.externalId, etag: r.json.etag };
  },
};

// ---- Microsoft ----
const M = 'https://graph.microsoft.com/v1.0';
function fromGraph(calId, e) {
  if (!e.start || !e.start.dateTime) return null;
  const allDay = !!e.isAllDay, at = (x) => (allDay ? { date: x.dateTime.slice(0, 10), time: null } : { date: x.dateTime.slice(0, 10), time: x.dateTime.slice(11, 16), tz: 'UTC' });
  const start = at(e.start), end = at(e.end || e.start); if (allDay && end.date > start.date) end.date = addDay(end.date, -1);
  return { externalId: `${calId}|${e.id}`, etag: e['@odata.etag'] || e.changeKey || null, uid: e.iCalUId || null, calendarId: calId, provider: 'microsoft', title: e.subject || '', start, end, allDay, rrule: null, skip: [],
    place: (e.location && e.location.displayName) || '', url: (e.onlineMeeting && e.onlineMeeting.joinUrl) || '', notes: e.bodyPreview || '', busy: e.showAs !== 'free', updated: e.lastModifiedDateTime || null };
}
const microsoft = {
  secrets: ['MS_CAL_CLIENT_ID', 'MS_CAL_CLIENT_SECRET', 'CALENDAR_REDIRECT_URI'], flag: 'calendarMicrosoft',
  authUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize', tokenUrl: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
  scope: (write) => `offline_access User.Read ${write ? 'Calendars.ReadWrite' : 'Calendars.Read'}`, extra: {}, id: ['MS_CAL_CLIENT_ID', 'MS_CAL_CLIENT_SECRET'],
  async revoke() {},   // Microsoft has no per-token revoke for this flow: the tokens are erased here; the person can remove the app at account.live.com/consent/Manage
  async list(ctx, auth) { const r = await api(ctx, auth, `${M}/me/calendars?$top=100`); const items = (r.json && r.json.value) || []; const d = items.find((c) => c.isDefaultCalendar) || items[0] || {}; return { label: (d.owner && d.owner.address) || 'Outlook', calendars: items.map((c) => ({ id: c.id, name: c.name, color: c.hexColor || null, primary: !!c.isDefaultCalendar })) }; },
  // the window is read in full each time (occurrences already expanded by Microsoft), so a removed event is one that no longer comes back
  async pull(ctx, auth, { calendars, from, to }) {
    const events = [];
    for (const cal of calendars) {
      let url = `${M}/me/calendars/${encodeURIComponent(cal.id)}/calendarView?${new URLSearchParams({ startDateTime: from + 'T00:00:00Z', endDateTime: to + 'T23:59:59Z', $top: '200' })}`;
      for (let i = 0; url && i < 20; i++) {
        const r = await api(ctx, auth, url, { headers: { prefer: 'outlook.timezone="UTC"' } });
        for (const e of (r.json && r.json.value) || []) { if (e.isCancelled) continue; const x = fromGraph(cal.id, e); if (x) events.push(x); }
        url = r.json && /^https:\/\/graph\.microsoft\.com\//.test(r.json['@odata.nextLink'] || '') ? r.json['@odata.nextLink'] : null;
      }
      if (url) fail('calendar.badRequest');   // more than 4,000 events: a partial list must never look like deletions
    }
    return { events, deleted: [], full: true, token: null };
  },
  body(e) {
    const allDay = e.allDay || !e.start.time, tz = allDay ? 'UTC' : e.start.tz || 'UTC', end = e.end || e.start;
    const at = (x, plus) => ({ dateTime: allDay ? `${plus ? addDay(x.date, 1) : x.date}T00:00:00` : `${x.date}T${x.time || e.start.time}:00`, timeZone: tz });
    const out = { subject: e.title, body: { contentType: 'text', content: e.notes || '' }, location: { displayName: e.place || '' }, start: at(e.start), end: at(end, true), isAllDay: allDay };
    const r = e.repeat; if (r && r.freq) {
      const d = new Date(e.start.date + 'T00:00:00Z'), W = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], n = Math.max(1, r.every || 1);
      const pattern = r.freq === 'daily' ? { type: 'daily', interval: n } : r.freq === 'weekly' || r.freq === 'weekdays' ? { type: 'weekly', interval: n, daysOfWeek: (r.freq === 'weekdays' ? [1, 2, 3, 4, 5] : r.days && r.days.length ? r.days : [d.getUTCDay()]).map((i) => W[i]) } : r.freq === 'monthly' ? { type: 'absoluteMonthly', interval: n, dayOfMonth: d.getUTCDate() } : { type: 'absoluteYearly', interval: n, dayOfMonth: d.getUTCDate(), month: d.getUTCMonth() + 1 };
      out.recurrence = { pattern, range: r.until ? { type: 'endDate', startDate: e.start.date, endDate: r.until } : r.count ? { type: 'numbered', startDate: e.start.date, numberOfOccurrences: r.count } : { type: 'noEnd', startDate: e.start.date } };
    }
    return out;
  },
  async push(ctx, auth, calendarId, c) {
    if (c.op === 'create') { const r = await api(ctx, auth, `${M}/me/calendars/${encodeURIComponent(calendarId)}/events`, { method: 'POST', json: this.body(c.event) }); return { externalId: `${calendarId}|${r.json.id}`, etag: r.json['@odata.etag'] }; }
    const [, ev] = split(c.externalId), url = `${M}/me/events/${encodeURIComponent(ev)}`, headers = c.etag ? { 'if-match': c.etag } : {};
    if (c.op === 'delete') { await api(ctx, auth, url, { method: 'DELETE', headers, allow: [404] }); return {}; }
    const r = await api(ctx, auth, url, { method: 'PATCH', headers, json: this.body(c.event) }); return { externalId: c.externalId, etag: r.json['@odata.etag'] };
  },
};

// ---- iCloud (CalDAV with an app-specific password). The app reads and writes the .ics text; this only moves it. ----
const okDav = (u) => { try { const x = new URL(u); return x.protocol === 'https:' && !x.port && !x.username && /^([a-z0-9-]+\.)?caldav\.icloud\.com$|^p\d+-caldav\.icloud\.com$/.test(x.hostname); } catch { return false; } };
const unxml = (s) => String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#13;/g, '').replace(/&amp;/g, '&');
const tag = (xml, name) => { const m = new RegExp(`<(?:[\\w-]+:)?${name}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w-]+:)?${name}>`, 'i').exec(xml); return m ? m[1] : null; };
const responses = (xml) => String(xml || '').match(/<(?:[\w-]+:)?response[\s>][\s\S]*?<\/(?:[\w-]+:)?response>/gi) || [];
async function dav(ctx, auth, url, method, body, depth, o = {}) {
  if (!okDav(url)) fail('calendar.badRequest');
  return api(ctx, auth, url, { method, body, text: true, headers: { 'content-type': o.type || 'application/xml; charset=utf-8', ...(depth == null ? {} : { depth: String(depth) }), ...(o.headers || {}) }, allow: o.allow });
}
const propfind = (props) => `<?xml version="1.0"?><d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:a="http://apple.com/ns/ical/"><d:prop>${props}</d:prop></d:propfind>`;
const href = (xml, prop, from) => { const p = tag(xml, prop), h = p && tag(p, 'href'); return h ? new URL(unxml(h).trim(), from).href : null; };
const icloud = {
  secrets: [], flag: 'calendarICloud',
  async list(ctx, auth) {
    const root = 'https://caldav.icloud.com/';
    const a = await dav(ctx, auth, root, 'PROPFIND', propfind('<d:current-user-principal/>'), 0); const principal = href(a.text, 'current-user-principal', root); if (!principal) fail('calendar.malformed');
    const b = await dav(ctx, auth, principal, 'PROPFIND', propfind('<c:calendar-home-set/>'), 0); const home = href(b.text, 'calendar-home-set', principal); if (!home) fail('calendar.malformed');
    const c = await dav(ctx, auth, home, 'PROPFIND', propfind('<d:displayname/><d:resourcetype/><a:calendar-color/><c:supported-calendar-component-set/>'), 1);
    const calendars = responses(c.text).filter((r) => /<(?:[\w-]+:)?calendar(?![\w-])/i.test(tag(r, 'resourcetype') || '') && !/name=["']VTODO["'](?![\s\S]*VEVENT)/i.test(r))
      .map((r) => ({ id: new URL(unxml(tag(r, 'href') || '').trim(), home).href, name: unxml(tag(r, 'displayname') || 'Calendar').trim(), color: (tag(r, 'calendar-color') || '').trim().slice(0, 7) || null })).filter((x) => okDav(x.id));
    return { label: 'iCloud', calendars };
  },
  async pull(ctx, auth, { calendars, from, to }) {
    const ics = [], z = (d, t) => d.replace(/-/g, '') + 'T' + t + 'Z';
    const q = `<?xml version="1.0"?><c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><d:getetag/><c:calendar-data/></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"><c:time-range start="${z(from, '000000')}" end="${z(to, '235959')}"/></c:comp-filter></c:comp-filter></c:filter></c:calendar-query>`;
    for (const cal of calendars) {
      const r = await dav(ctx, auth, cal.id, 'REPORT', q, 1);
      for (const x of responses(r.text)) { const data = tag(x, 'calendar-data'), h = tag(x, 'href'); if (data && h) ics.push({ externalId: new URL(unxml(h).trim(), cal.id).href, calendarId: cal.id, etag: unxml(tag(x, 'getetag') || '').trim() || null, text: unxml(data).slice(0, 100000) }); }
    }
    if (ics.length > 3000) fail('calendar.badRequest');
    return { ics, deleted: [], full: true, token: null };
  },
  async push(ctx, auth, calendarId, c) {
    if (c.op === 'delete') { await dav(ctx, auth, c.externalId, 'DELETE', undefined, null, { headers: c.etag ? { 'if-match': c.etag } : {}, allow: [404] }); return {}; }
    if (typeof c.ics !== 'string' || !/^BEGIN:VCALENDAR/.test(c.ics) || c.ics.length > 100000) fail('input.invalid');
    const url = c.op === 'create' ? new URL(`${String(c.id).replace(/[^\w-]/g, '')}-hub.ics`, calendarId.replace(/\/?$/, '/')).href : c.externalId;
    const r = await dav(ctx, auth, url, 'PUT', c.ics, null, { type: 'text/calendar; charset=utf-8', headers: c.op === 'create' ? { 'if-none-match': '*' } : c.etag ? { 'if-match': c.etag } : {} });
    return { externalId: url, etag: (r.headers && r.headers.get('etag')) || null };
  },
};
module.exports = { google, microsoft, icloud, fromGoogle, fromGraph, rruleText, okDav, pad, isApp };
