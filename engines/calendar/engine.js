// The Calendar engine on the store and the bus. ONE RECORD PER EVENT (`events`, personal or household): a change writes only the fields that changed on that record; a shared event is one record both people see.
// Deleting is soft (30 days in the bin). Every write returns {msg, undo}. Events from Schedule's older shape are read as they are and written back in both shapes so Schedule stays right.
// deps: {store, bus, today, nowMin, me, people, partnerId, hasHousehold, ports, call, kv, nowMs, tz, locale}
import { addDays } from '../time/civil.js';
import { build, normalize, DEFAULT_ALERT, minutesOf, endFor } from './model.js';
import { toMin, fromMin } from './dates.js';
import { merge as mergeSettings, RULES } from './config.js';
import { parseEvent } from './parse.js';
import { clashes, freeFrom } from './conflicts.js';
import { createMore } from './engine-more.js';
import { createLinks } from './engine-links.js';

const STAMPS = new Set(['id', 'createdAt', 'createdBy', 'updatedAt', 'updatedBy', 'v', 'owner', 'deleted', 'lastChangeId', 'before']);
const same = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
export const msOf = (x) => (x == null ? 0 : typeof x === 'number' ? x : x instanceof Date ? x.getTime() : typeof x.toMillis === 'function' ? x.toMillis() : x.seconds != null ? x.seconds * 1000 : Date.parse(x) || 0);
const flat = (L) => Object.fromEntries(Object.entries(L).filter(([k]) => !['outside'].includes(k)));
export function createCalendar(d) {
  const { store, bus } = d, today = d.today, nowMin = d.nowMin || (() => 0), nowMs = d.nowMs || Date.now, me = () => (typeof d.me === 'function' ? d.me() : d.me), ports = d.ports || {}, kv = d.kv || null;
  const people = typeof d.people === 'function' ? d.people : () => (Array.isArray(d.people) ? d.people : []), partnerId = typeof d.partnerId === 'function' ? d.partnerId : () => (typeof d.partnerId === 'string' && d.partnerId) || null, emit = (t, x) => { try { return bus && bus.emit(t, x); } catch { return null; } }, tz = () => (typeof d.tz === 'function' ? d.tz() : d.tz) || 'UTC';
  const S = { events: [], occasions: [], cats: [], settings: mergeSettings(null), loaded: false, partner: [], bin: [] }, c = { S, store, tryQ: (...a) => tryQ(...a), bus, d, today, nowMin, nowMs, me, ports, kv, people, partnerId, emit, tz };
  const live = () => S.events.filter((e) => !e.deleted), byId = (id) => S.events.find((e) => e.id === id) || S.partner.find((e) => e.id === id) || null;
  const ref = (e) => ({ kind: 'events', id: e.id, owner: e.owner === undefined ? undefined : e.owner });
  Object.assign(c, { live, byId, ref });
  // ---- load ----
  const tryQ = async (kind, where, o) => { try { return await store.query(kind, where, o); } catch (e) { if (['failed-precondition', 'permission-denied'].includes(e.code)) return []; throw e; } };
  async function load() {
    const gone = [['deleted', '==', true]], cutoff = nowMs() - RULES.binDays * 86400000;
    // only the recent and coming events and every repeating one are read on open; older days load when you page back to them (range)
    S.since = addDays(today(), -RULES.loadDays); const win = (o) => Promise.all([tryQ('events', [['start.date', '>=', addDays(S.since, -30)]], o), tryQ('events', [['repeat.freq', '>=', '']], o)]).then(([a, b]) => { const seen = new Set(a.map((x) => x.id)); return a.concat(b.filter((x) => !seen.has(x.id))); });
    const [mine, hh, ob, oc, set, b1, b2] = await Promise.all([win(undefined), win({ owner: null }), tryQ('occasions', []), tryQ('occasionCategories', []), store.get({ kind: 'settings', id: 'calendar' }).catch(() => null), tryQ('events', gone, { includeDeleted: true }), tryQ('events', gone, { owner: null, includeDeleted: true })]);
    S.events = [...mine, ...hh].map(normalize).filter(Boolean); S.bin = [...b1, ...b2].filter((r) => msOf(r.updatedAt) >= cutoff).map(normalize).filter(Boolean);
    S.settings = mergeSettings(set); S.occasions = [...ob.filter((x) => !x.deleted).map((x) => ({ ...x, scope: 'home' })), ...(S.settings.personalDays || []).map((x) => ({ ...x, scope: 'me' }))]; S.cats = oc.filter((x) => !x.deleted); S.settings = mergeSettings(set); S.loaded = true;
    S.partner = partnerId() ? (await win({ owner: partnerId() })).map(normalize).filter(Boolean) : [];
    return S;
  }
  const need = () => { if (!S.loaded) throw new Error('Calendar: call load() first'); return S; };
  function watch(cb) { const offs = [], apply = (res) => { if (res.ended) return; for (const ch of res.changes || []) { const r = normalize(ch.record); if (!r) continue; const i = S.events.findIndex((x) => x.id === r.id); if (ch.type === 'removed') { if (i >= 0) S.events.splice(i, 1); } else if (i >= 0) S.events[i] = r; else S.events.push(r); } emit('agenda.changed', { dates: [] }); cb && cb(); }; try { offs.push(store.watch('events', [], apply)); } catch { /* no session */ } try { offs.push(store.watch('events', [], apply, { owner: null })); } catch { /* no household */ } return () => offs.forEach((f) => f && f()); }
  // ---- writes ----
  const legacyOf = (e, f) => { if (!e.legacy) return {}; const o = {}, s = f.start || e.start, en = f.end || e.end; if (f.title != null) o.title = f.title; if (f.start || f.end) { o.date = s.date; o.time = s.time || ''; o.endTime = (en && en.time) || ''; if (e.recurring) o.startDate = s.date; } if (f.place != null) o.location = f.place; if (f.url != null) o.link = f.url; if (f.notes != null) o.notes = f.notes; if (f.shared != null) o.shared = f.shared; return o; };
  const toFields = (old, nw) => { const o = {}; for (const k of new Set([...Object.keys(old), ...Object.keys(nw)])) { if (STAMPS.has(k) || k[0] === '_' || k === 'legacy' || k === 'dirty') continue; if (!same(old[k], nw[k])) o[k] = nw[k] === undefined ? null : nw[k]; } return o; };
  async function put(e, fields) { const f = { ...fields, ...legacyOf(e, fields) }, old = {}; for (const k of Object.keys(f)) old[k] = e[k] === undefined ? null : e[k]; if (e.source && e.source.accountId && !e.source.readOnly) f.dirty = true; await store.update(ref(e), f); Object.assign(e, f); emit('event.saved', { ref: e.id }); emit('agenda.changed', { dates: [e.start.date] }); return old; }
  const undoPut = (e, old) => async () => { await store.update(ref(e), old); Object.assign(e, old); emit('agenda.changed', { dates: [e.start.date] }); };
  const wantsHousehold = (v, o) => (o.shared != null ? o.shared : !!v.shared) && (d.hasHousehold ? d.hasHousehold() : true);
  const withDefaults = (draft) => { if (draft.alert === undefined && draft.alerts === undefined && S.settings.reminders.defaults !== false && !draft.allDay) { const k = DEFAULT_ALERT[draft.kind || 'event']; return { ...draft, alerts: k != null ? [k] : [] }; } return draft; };
  // draft -> a saved event. {ok, id, msg, undo} or {error, message}
  async function add(draft, o = {}) {
    need(); draft = await c.named(draft); const r = build(withDefaults(draft), { me: me(), tz: draft.tz || null }); if (r.error) return r;
    const shared = wantsHousehold(draft, o), data = { ...r.value, ...(shared ? { shared: true } : {}) }, rf = await store.create('events', data, shared ? { owner: null } : {}), rec = normalize({ id: rf.id, owner: shared ? null : me(), createdBy: me(), ...data });
    S.events.push(rec); const sh = await c.shareMilestone(rec); emit('event.saved', { ref: rf.id }); emit('agenda.changed', { dates: [rec.start.date] });
    const undo = async () => { await store.softDelete(ref(rec)); rec.deleted = true; S.events = S.events.filter((x) => x.id !== rec.id); emit('event.removed', { ref: rec.id }); emit('agenda.changed', { dates: [rec.start.date] }); };
    return { ok: true, id: rec.id, event: rec, msg: 'Added ' + rec.title + ' \u00b7 ' + rec.start.date + (rec.start.time ? ', ' + rec.start.time : '') + (sh && sh.note ? ' \u00b7 ' + sh.note : ''), undo: async () => { await c.unshareMilestone(rec); await undo(); } };
  }
  // a draft edit of an existing event: fields from the sheet; invitees are told when it moves
  async function update(id, draft) {
    need(); draft = await c.named(draft); const e = byId(id); if (!e) return { error: 'gone', message: 'That event is gone.' }; if (e.source && e.source.readOnly) return { error: 'readonly', message: 'This event comes from another calendar and cannot be changed here. Turn on changes in settings first.' };
    const r = build({ ...e.start, ...draft, date: draft.date || e.start.date, repeat: draft.repeat === undefined ? e.repeat : draft.repeat, invitees: draft.invitees === undefined ? e.invitees : draft.invitees, skip: e.skip, overrides: e.overrides, source: e.source, milestone: draft.milestone === undefined ? e.milestone : draft.milestone }, { me: me(), tz: draft.tz || e.start.tz }); if (r.error) return r; if (draft.milestone === null) r.value.milestone = null;
    const f = toFields(e, { ...e, ...r.value }); delete f.who; if (!Object.keys(f).length) return { ok: true, msg: 'No changes', undo: async () => {} };
    const before = { ...e, start: e.start, end: e.end }, old = await put(e, f); const told = await c.tellMoved(before, e); const sh = f.milestone !== undefined ? await c.shareMilestone(e, before.milestone) : null;
    return { ok: true, id, event: e, msg: 'Saved ' + e.title + (told ? ' \u00b7 invitees told' : '') + (sh && sh.note ? ' \u00b7 ' + sh.note : ''), undo: async () => { await undoPut(e, old)(); if (f.milestone !== undefined) await c.shareMilestone(e, e.milestone); } };
  }
  async function remove(id) { need(); const e = byId(id); if (!e) return null; if (e.source && e.source.readOnly) return { error: 'readonly', message: 'This event comes from another calendar. Hide it from the filter, or turn on changes to remove it there too.' }; await store.softDelete(ref(e)); e.deleted = true; S.bin.push(e); S.events = S.events.filter((x) => x.id !== id); emit('event.removed', { ref: id }); emit('agenda.changed', { dates: [e.start.date] }); const told = await c.tellCancelled(e); return { ok: true, msg: 'Deleted ' + e.title + (told ? ' \u00b7 invitees told' : ''), undo: async () => { await store.restore(ref(e)); e.deleted = false; S.bin = S.bin.filter((x) => x.id !== id); S.events.push(e); emit('agenda.changed', { dates: [e.start.date] }); } }; }
  // cancel one occurrence of a repeat (CR-74); invitees are told
  async function cancelOne(id, date) { need(); const e = byId(id); if (!e || !e.repeat) return remove(id); if (e.source && e.source.readOnly) return { error: 'readonly', message: 'This event comes from another calendar.' }; const old = await put(e, { skip: [...new Set([...(e.skip || []), date])] }); const told = await c.tellCancelled(e, date); return { ok: true, msg: 'Cancelled ' + e.title + ' on ' + date + (told ? ' \u00b7 invitees told' : ''), undo: undoPut(e, old) }; }
  async function restore(id) { const e = S.bin.find((x) => x.id === id); if (!e) return null; await store.restore(ref(e)); e.deleted = false; S.bin = S.bin.filter((x) => x.id !== id); S.events.push(e); emit('agenda.changed', { dates: [e.start.date] }); return { ok: true, msg: 'Restored ' + e.title }; }
  // move: {date, time?} exactly, or {by: 'hour'|'day'|'week'}; for a repeat with `occ`, only that day moves (CR-71)
  async function move(id, to, { occ = null } = {}) {
    need(); const e = byId(id); if (!e) return null; if (e.source && e.source.readOnly) return { error: 'readonly', message: 'This event comes from another calendar and cannot be moved here.' };
    const cur = e.start, base = occ && e.repeat ? { date: occ, time: cur.time } : cur; let date = to.date || base.date, time = to.time !== undefined ? to.time : base.time;
    if (to.by === 'hour' && time) { const t = toMin(time) + 60; time = fromMin(t); if (t >= 1440) date = addDays(date, 1); } else if (to.by === 'day') date = addDays(date, 1); else if (to.by === 'week') date = addDays(date, 7);
    const len = to.minutes != null ? Math.max(5, Math.min(1440, Math.round(+to.minutes))) : minutesOf(e), end = time ? endFor({ date, time }, len) : { date: addDays(date, Math.max(0, (Date.parse(e.end.date) - Date.parse(cur.date)) / 864e5)), time: null }, before = { ...e };
    const fields = occ && e.repeat ? { overrides: { ...(e.overrides || {}), [occ]: { ...((e.overrides || {})[occ] || {}), start: { ...cur, date, time }, end } } } : { start: { ...cur, date, time }, end };
    const old = await put(e, fields), told = await c.tellMoved(before, { ...e, start: { ...cur, date, time } });
    return { ok: true, msg: (to.minutes != null && date === base.date && time === base.time ? 'Changed length of ' + e.title + ' to ' + len + ' min' : 'Moved ' + e.title + ' to ' + date + (time ? ', ' + time : '')) + (told ? ' \u00b7 invitees told' : ''), date, time, undo: undoPut(e, old) };
  }
  // ---- checks ----
  async function clashesFor(draft) {
    const date = draft.date; if (!date || draft.allDay) return { hard: [], free: null }; const items = await c.range(date, date, { own: true }), st = typeof draft.startTime === 'string' ? draft.startTime : draft.time, m = toMin(st); if (m == null) return { hard: [], free: null };
    const len = draft.minutes != null ? +draft.minutes : 60, ex = draft.id || null, list = items.filter((i) => i.ref !== ex && i.t != null && (i.src === 'event' || i.src === 'routine')).map((i) => ({ id: i.id, title: i.title, time: fromMin(i.t), endTime: fromMin(Math.min(1439, i.t + (i.dur || 45))) }));
    const hard = clashes(st, fromMin(Math.min(1439, m + len)), { items: list, excludeId: ex, toMin }), busy = items.filter((i) => i.t != null && (i.src === 'event' || i.src === 'routine')).map((i) => ({ start: i.t, end: i.t + (i.dur || 45) }));
    return { hard, free: hard.length ? freeFrom(m, len, busy) : null };
  }
  // ---- plain words ----
  const parseCtx = () => ({ today: today(), nowMin: nowMin(), people: people(), cities: Object.fromEntries((S.settings.cities || []).map((x) => [String(x.label).toLowerCase(), x.tz])) });
  const quick = (text) => parseEvent(text, parseCtx());
  async function addQuick(preview) { if (!preview || preview.empty) return { error: 'empty', message: 'Type what you want to add.' }; if (preview.type === 'reminder') return c.addOccasion(preview.draft); return add(preview.draft); }
  Object.assign(c, { put, undoPut, toFields, add, update, remove, restore, move, cancelOne, clashesFor, quick, addQuick, parseCtx, withDefaults });
  const E = { load, watch, state: () => S, settings: () => S.settings, ctx: () => ({ today: today(), nowMin: nowMin(), me: me(), people: people() }), events: () => live().slice(), partnerEvents: () => S.partner.slice(), bin: () => S.bin.slice(), byId, add, update, remove, restore, move, cancelOne, clashes: clashesFor, quick, addQuick };
  Object.assign(E, createMore(c)); Object.assign(c, { range: E.range, addOccasion: E.addOccasion }); const links = createLinks(c, E); Object.assign(E, { links }, flat(links)); E.__c = c;
  return E;
}
