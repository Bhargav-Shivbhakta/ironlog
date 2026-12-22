// Other calendars (Google, Microsoft, iCloud): read first, write back only when the person switches it on, with a preview and an Undo. The server holds the keys and talks to the providers
// (OAuth for Google and Microsoft, CalDAV with an app password for iCloud); this file is the client side: the calls, the answers checked, and the merge into our records.
// Rules (calendar-ten §5.2): one record per outside event (source.externalId), a re-sync never makes a copy, deleting here never deletes there unless write-back is on, changes made here win until pushed.
import { ask, fail, strip, isDate, isTime, gate } from './call.js';
import { t as tr } from './strings.js';
import { niceDate } from './fmt.js';
import { rrule, parse as parseIcs, toIcs } from './ics.js';

export const PROVIDERS = [
  { id: 'google', name: 'Google Calendar', icon: 'calendar-days', how: 'Sign in with Google. Read only at first.', writeScope: 'Sending changes back stays off until you choose.' },
  { id: 'microsoft', name: 'Outlook or Microsoft 365', icon: 'calendar-days', how: 'Sign in with Microsoft. Read only at first.', writeScope: 'Sending changes back stays off until you choose.' },
  { id: 'icloud', name: 'iCloud Calendar', icon: 'calendar-days', how: 'Make an app password at appleid.apple.com, then enter it.', writeScope: 'Sending changes back stays off until you choose.', password: true },
];
export const FALLBACK = 'Subscribe to the calendar with its private link instead, or import a file.';
export function createSyncClient({ call, enabled = () => true, opts = {} } = {}) {
  const g0 = () => gate(enabled, FALLBACK);
  return {
    async accounts() { const g = g0(); if (g) return g; const r = await ask(call, 'calendar.sync.accounts', {}, opts); if (!r.ok) return { ...r, fallback: FALLBACK }; return { ok: true, accounts: ((r.data && r.data.accounts) || []).filter((a) => a && a.id && PROVIDERS.some((p) => p.id === a.provider)).map((a) => ({ id: String(a.id), provider: a.provider, label: strip(a.label).slice(0, 80), status: ['ok', 'needs-login', 'error'].includes(a.status) ? a.status : 'ok', lastSync: a.lastSync || null, calendars: (a.calendars || []).filter((c) => c && c.id).map((c) => ({ id: String(c.id), name: strip(c.name).slice(0, 80), color: c.color || null })) })) }; },
    async connect(provider, { username, appPassword, redirect, write = false } = {}) {
      const g = g0(); if (g) return g; const p = PROVIDERS.find((x) => x.id === provider); if (!p) return fail('invalid', FALLBACK);
      if (p.password && (!strip(username) || !strip(appPassword))) return { ...fail('invalid'), message: tr('Enter your Apple ID and the app-specific password.') };
      const r = await ask(call, 'calendar.sync.connect', { provider, ...(p.password ? { username: strip(username), appPassword: String(appPassword) } : { redirect, ...(write ? { write: true } : {}) }) }, opts); if (!r.ok) return { ...r, fallback: FALLBACK };
      const d = r.data || {}; if (d.authUrl) return /^https:\/\//.test(d.authUrl) ? { ok: true, authUrl: d.authUrl } : { ...fail('bad-response'), fallback: FALLBACK }; return d.accountId ? { ok: true, accountId: String(d.accountId), label: strip(d.label) } : { ...fail('bad-response'), fallback: FALLBACK };
    },
    async pull({ accountId, calendarIds, from, to, syncToken }) {
      const g = g0(); if (g) return g; if (!accountId || !isDate(from) || !isDate(to)) return fail('invalid');
      const r = await ask(call, 'calendar.sync.pull', { accountId, calendarIds: (calendarIds || []).slice(0, 30), from, to, ...(syncToken ? { syncToken } : {}) }, { ...opts, timeoutMs: 30000 }); if (!r.ok) return { ...r, fallback: FALLBACK };
      const d = r.data || {}; return { ok: true, ...foldSeries((d.events || []).concat((d.ics || []).flatMap(fromIcsItem))), deleted: (d.deleted || []).map(String), full: !!d.full, syncToken: d.nextSyncToken || null };
    },
    async busy({ accountId, from, to }) { const g = g0(); if (g) return g; const r = await ask(call, 'calendar.sync.busy', { accountId, from, to }, opts); if (!r.ok) return r; return { ok: true, busy: ((r.data && r.data.busy) || []).filter((b) => b && b.start && isDate(b.start.date) && isTime(b.start.time) && b.end && isDate(b.end.date) && isTime(b.end.time)) }; },
    async push({ accountId, calendarId, changes }) { const g = g0(); if (g) return g; if (!changes.length) return { ok: true, results: [] }; const r = await ask(call, 'calendar.sync.push', { accountId, calendarId, changes: changes.slice(0, 50) }, { ...opts, timeoutMs: 30000, retries: 0 }); if (!r.ok) return { ...r, fallback: FALLBACK }; return { ok: true, results: ((r.data && r.data.results) || []).map((x) => ({ id: String(x.id), externalId: x.externalId || null, etag: x.etag || null, ok: x.ok !== false, error: x.error ? strip(x.error).slice(0, 100) : null })) }; },
    async disconnect(accountId) { const g = g0(); if (g) return g; const r = await ask(call, 'calendar.sync.disconnect', { accountId }, opts); return r.ok ? { ok: true } : r; },
  };
}
// iCloud answers in calendar-file text: one file per event, its first entry read like an imported file
export function fromIcsItem(x) {
  const ev = x && x.text ? parseIcs(String(x.text), {}).events[0] : null; if (!ev) return [];
  return [{ ...ev, externalId: x.externalId, calendarId: x.calendarId, etag: x.etag, provider: 'icloud' }];
}
// Single-day changes of a repeat arrive as their own entries (seriesId + the day they replace). Fold them into the series; those whose series did not come this time are kept for the records we already hold.
export function foldSeries(list) {
  const events = [], byId = new Map(), loose = [];
  for (const x of list) { if (x && x.seriesId) continue; const r = fromRemote(x); if (r) { events.push(r); byId.set(r.source.externalId, r); } }
  for (const x of list) { if (!x || !x.seriesId || !isDate(x.originalDate)) continue; const master = byId.get(String(x.seriesId)), r = x.cancelled ? null : fromRemote(x), ch = { seriesId: String(x.seriesId), date: x.originalDate, override: r ? { title: r.title, start: r.start, end: r.end, place: r.place } : null };
    if (master) applyChange(master, ch); else loose.push(ch); }
  return { events: events.slice(0, 2000), changes: loose };
}
export function applyChange(e, ch) { if (ch.override) e.overrides = { ...(e.overrides || {}), [ch.date]: ch.override }; else e.skip = [...new Set([...(e.skip || []), ch.date])]; return e; }
// a server answer -> an event record, or null when it is not usable
export function fromRemote(x) {
  if (!x || !x.externalId || !x.start || !isDate(x.start.date)) return null; const allDay = !x.start.time || x.allDay, end = x.end && isDate(x.end.date) ? x.end : x.start;
  const rep = x.repeat && x.repeat.freq ? x.repeat : x.rrule ? rrule(String(x.rrule).replace(/^RRULE:/i, '')) : null;
  return { title: strip(x.title).slice(0, 200) || '(no title)', kind: 'event', start: allDay ? { date: x.start.date, time: null } : { date: x.start.date, time: isTime(x.start.time) ? x.start.time : '09:00', ...(x.start.tz ? { tz: x.start.tz } : {}) }, end: allDay ? { date: end.date, time: null } : { date: end.date, time: isTime(end.time) ? end.time : x.start.time }, allDay: !!allDay,
    place: strip(x.place).slice(0, 200), url: String(x.url || '').slice(0, 300), notes: strip(x.notes).slice(0, 4000), repeat: rep, skip: (x.skip || []).filter(isDate), overrides: x.overrides || {}, alerts: (x.alerts || []).filter(Number.isFinite).slice(0, 3), invitees: [],
    busy: x.busy !== false, source: { provider: x.provider || null, externalId: String(x.externalId), calendarId: x.calendarId ? String(x.calendarId) : null, etag: x.etag || null, uid: x.uid || null, updated: x.updated || null, readOnly: true }, color: x.color || null, deleted: !!x.deleted };
}
// what a pull changes: remote events against our records of that account. `local` = records with source.accountId.
// -> {create:[record], update:[{id, fields}], remove:[id], keep: n}; a record the person deleted here stays deleted (tombstone); one they edited while write-back is on is kept and queued.
// With `full` (the provider sent everything in [from, to]) an event of that window that did not come back was removed there.
export function merge(local, remote, deletedIds, { accountId, provider, writeBack = false, full = false, from = null, to = null, calendarIds = [] } = {}) {
  const byExt = new Map(local.filter((l) => l.source && l.source.externalId).map((l) => [l.source.externalId, l])), out = { create: [], update: [], remove: [], keep: 0 };
  for (const r of remote) {
    const have = byExt.get(r.source.externalId); const src = { ...r.source, provider, accountId, readOnly: !writeBack };
    if (!have) { if (!r.deleted) out.create.push({ ...r, source: src }); continue; }
    if (have.deleted) { out.keep++; continue; }                                                          // the person removed it here: stays removed
    if (r.deleted) { out.remove.push(have.id); continue; }
    if (have.source.etag && r.source.etag && have.source.etag === r.source.etag) { out.keep++; continue; }
    if (writeBack && have.dirty) { out.keep++; continue; }                                                // our change waits to be pushed
    const f = {}; for (const k of ['title', 'start', 'end', 'allDay', 'place', 'url', 'notes', 'repeat', 'skip', 'overrides', 'alerts', 'busy']) if (JSON.stringify(have[k]) !== JSON.stringify(r[k])) f[k] = r[k] === undefined ? null : r[k];
    f.source = { ...have.source, etag: r.source.etag, updated: r.source.updated, calendarId: r.source.calendarId || have.source.calendarId }; out.update.push({ id: have.id, fields: f });
  }
  for (const id of deletedIds || []) { const have = byExt.get(id); if (have && !have.deleted) out.remove.push(have.id); }
  if (full && from && to) { const here = new Set(remote.map((r) => r.source.externalId));
    for (const [ext, have] of byExt) { if (have.deleted || here.has(ext) || (writeBack && have.dirty) || out.remove.includes(have.id)) continue; if (calendarIds.length && have.source.calendarId && !calendarIds.includes(have.source.calendarId)) continue;
      if (have.repeat ? !have.repeat.until || have.repeat.until >= from : have.start.date >= from && have.start.date <= to) { if (!have.repeat || have.start.date <= to) out.remove.push(have.id); } } }
  return out;
}
// ---- duplicates from sync (C-24): the same event arriving from two places ----
const norm = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const dupKey = (e) => [norm(e.title), e.start.date, e.start.time || 'all', e.end && e.end.time || ''].join('|');
// groups of two or more live records with the same key where at least one came from outside; the one to keep is first
export function duplicates(events) {
  const g = new Map(); for (const e of events) { if (e.deleted || e.repeat || (e.invitees || []).length > 1) continue; const k = dupKey(e); (g.get(k) || g.set(k, []).get(k)).push(e); }
  const rank = (e) => (!e.source ? 0 : e.source.provider ? 2 : 1) + (e.notes ? -0.1 : 0) + (e.invitees && e.invitees.length ? -0.2 : 0);
  return [...g.values()].filter((x) => x.length > 1 && x.some((e) => e.source && e.source.provider)).map((x) => x.slice().sort((a, b) => rank(a) - rank(b)));
}
// ---- write-back (opt-in): what would be sent, in plain words, for a preview ----
export function pushPlan(local, { writeBack, calendarId }) {
  if (!writeBack) return [];
  const out = [];
  for (const e of local) {
    const ext = e.source && e.source.externalId;
    if (e.deleted && e.dirty && ext) out.push({ id: e.id, op: 'delete', externalId: ext, text: tr('Remove "{title}" from that calendar', { title: e.title }) });
    else if (!e.deleted && ext && e.dirty) out.push({ id: e.id, op: 'update', externalId: ext, event: e, text: tr('Change "{title}" on {date}', { title: e.title, date: niceDate(e.start.date) }) });
    else if (!e.deleted && !ext && e.pushTo === calendarId) out.push({ id: e.id, op: 'create', event: e, text: tr('Add "{title}" on {date}', { title: e.title, date: niceDate(e.start.date) }) });
  }
  return out;
}
export const payload = (p, provider = null) => ({ id: p.id, op: p.op, ...(p.externalId ? { externalId: p.externalId } : {}), ...(p.event && p.event.source && p.event.source.etag && p.op !== 'create' ? { etag: p.event.source.etag } : {}),
  ...(p.event ? { event: { title: p.event.title, start: p.event.start, end: p.event.end, allDay: !!p.event.allDay, place: p.event.place || '', notes: p.event.notes || '', repeat: p.event.repeat || null, skip: p.event.skip || [] }, ...(provider === 'icloud' ? { ics: toIcs([p.event], { name: p.event.title }) } : {}) } : {}) });
