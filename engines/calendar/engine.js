// The Calendar engine on the store and the bus. ONE RECORD PER EVENT (`events`, personal or household): a change writes only the fields that changed on that record; a shared event is one record both people see.
// Deleting is soft (30 days in the bin). Every write returns {msg, undo}. Events from Schedule's older shape are read as they are and written back in both shapes so Schedule stays right.
// The first screen needs only this file and engine-more.js. The outside world (engine-links.js), the words parser and the automations are fetched right after `load()` (or on the first write): `await E.ready()`.
// deps: {store, bus, today, nowMin, me, people, partnerId, hasHousehold, mayEditPartner?: () => bool, ports, call, kv, nowMs, tz, locale, onReady?(E)}
import { addDays, msOf } from '../time/civil.js';
import { build, normalize, DEFAULT_ALERT, minutesOf, endFor } from './model.js';
import { toMin, fromMin } from './dates.js';
import { merge as mergeSettings, RULES } from './config.js';
import { clashes, freeFrom } from './conflicts.js';
import { createMore } from './engine-more.js';
import { t as tr } from './strings.js';
import { niceDate, niceWhen } from './fmt.js';

const STAMPS = new Set(['id', 'createdAt', 'createdBy', 'updatedAt', 'updatedBy', 'v', 'owner', 'deleted', 'lastChangeId', 'before']);
const same = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
export { msOf };
const flat = (L) => Object.fromEntries(Object.entries(L).filter(([k]) => !['outside'].includes(k)));
export function createCalendar(d) {
  const { store, bus } = d, today = d.today, nowMin = d.nowMin || (() => 0), nowMs = d.nowMs || Date.now, me = () => (typeof d.me === 'function' ? d.me() : d.me), ports = d.ports || {}, kv = d.kv || null;
  const people = typeof d.people === 'function' ? d.people : () => (Array.isArray(d.people) ? d.people : []), partnerId = typeof d.partnerId === 'function' ? d.partnerId : () => (typeof d.partnerId === 'string' && d.partnerId) || null, emit = (t, x) => { try { return bus && bus.emit(t, x); } catch { return null; } }, tz = () => (typeof d.tz === 'function' ? d.tz() : d.tz) || 'UTC';
  const S = { events: [], occasions: [], cats: [], settings: mergeSettings(null), loaded: false, partner: [], bin: [] }, c = { S, store, tryQ: (...a) => tryQ(...a), bus, d, today, nowMin, nowMs, me, ports, kv, people, partnerId, emit, tz };
  // the partner's own calendar is changed only when they let me (R-9); the store refuses the write anyway, this keeps the screen from offering it
  const canEditPartner = () => (d.mayEditPartner ? !!d.mayEditPartner() : true), mayChange = (e) => !e || !e.owner || e.owner !== partnerId() || e.owner === me() || canEditPartner();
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
  // live changes, for the same window that is read on open (recent and coming days, and every repeating event): never the whole history
  function watch(cb) {
    const offs = [], since = addDays(S.since || addDays(today(), -RULES.loadDays), -30);
    const drop = (id) => { const i = S.events.findIndex((x) => x.id === id); if (i >= 0) S.events.splice(i, 1); };
    // an event added and then undone here: its 'removed' can come while the delete is still being written, so it is dropped without asking the store;
    // an older copy from a listener is checked with the store before it is held again
    const keep = (r) => { if (undone.has(r.id) && !r.deleted) { gone(r); return; } const i = S.events.findIndex((x) => x.id === r.id); if (i >= 0) S.events[i] = r; else S.events.push(r); };
    const done = () => { emit('agenda.changed', { dates: [] }); cb && cb(); };
    // 'removed' means "left this window": deleted, or only moved to an older day (or no longer repeating). Ask before forgetting it.
    const gone = async (rec) => { let now = null; try { now = await store.get(ref(rec)); } catch { now = null; } if (now && !now.deleted) { undone.delete(rec.id); keep(normalize(now)); } else drop(rec.id); done(); };
    const apply = (res) => { if (res.ended) return; let changed = false; for (const ch of res.changes || []) { const r = normalize(ch.record); if (!r) continue; if (ch.type === 'removed') { if (undone.has(r.id)) { drop(r.id); changed = true; } else gone(r); continue; } keep(r); changed = true; } if (changed) done(); };
    for (const o of [undefined, { owner: null }]) for (const where of [[['start.date', '>=', since]], [['repeat.freq', '>=', '']]]) { try { offs.push(store.watch('events', where, apply, o)); } catch { /* no session, or no household */ } }
    return () => offs.forEach((f) => f && f());
  }
  // ---- writes ----
  // The store's live listener can hand us a record before the write that made it returns: each record is held once.
  const undone = new Set();      // ids of events added and then undone on this device (watch, add)
  const into = (list, r) => { const i = list.findIndex((x) => x.id === r.id); if (i >= 0) list[i] = r; else list.push(r); };
  const legacyOf = (e, f) => { if (!e.legacy) return {}; const o = {}, s = f.start || e.start, en = f.end || e.end; if (f.title != null) o.title = f.title; if (f.start || f.end) { o.date = s.date; o.time = s.time || ''; o.endTime = (en && en.time) || ''; if (e.recurring) o.startDate = s.date; } if (f.place != null) o.location = f.place; if (f.url != null) o.link = f.url; if (f.notes != null) o.notes = f.notes; if (f.shared != null) o.shared = f.shared; return o; };
  const toFields = (old, nw) => { const o = {}; for (const k of new Set([...Object.keys(old), ...Object.keys(nw)])) { if (STAMPS.has(k) || k[0] === '_' || k === 'legacy' || k === 'dirty') continue; if (!same(old[k], nw[k])) o[k] = nw[k] === undefined ? null : nw[k]; } return o; };
  async function put(e, fields) { const f = { ...fields, ...legacyOf(e, fields) }, old = {}; for (const k of Object.keys(f)) old[k] = e[k] === undefined ? null : e[k]; if (e.source && e.source.accountId && !e.source.readOnly) f.dirty = true; await store.update(ref(e), f); Object.assign(e, f); emit('event.saved', { ref: e.id }); emit('agenda.changed', { dates: [e.start.date] }); return old; }
  const undoPut = (e, old) => async () => { await store.update(ref(e), old); Object.assign(e, old); emit('agenda.changed', { dates: [e.start.date] }); };
  const wantsHousehold = (v, o) => (o.shared != null ? o.shared : !!v.shared) && (d.hasHousehold ? d.hasHousehold() : true);
  const withDefaults = (draft) => { if (draft.alert === undefined && draft.alerts === undefined && S.settings.reminders.defaults !== false && !draft.allDay) { const k = DEFAULT_ALERT[draft.kind || 'event']; return { ...draft, alerts: k != null ? [k] : [] }; } return draft; };
  // whose calendar a new or moved event sits on: a shared one is one household record; else mine, or the partner's when asked (the store checks that I may)
  const listOf = (e) => (e.owner && e.owner !== me() && e.owner === partnerId() ? S.partner : S.events);
  const forget = (rec) => { S.events = S.events.filter((x) => x.id !== rec.id); S.partner = S.partner.filter((x) => x.id !== rec.id); };
  const nameOf = (id) => (people().find((p) => p.id === id) || {}).name || tr('Partner');
  const denied = (e) => { if (e && e.code === 'permission-denied') return { error: 'denied', message: tr('You cannot change {name}\u2019s calendar. Ask them to let you edit it.', { name: nameOf(partnerId()) }) }; throw e; };
  // draft -> a saved event. {ok, id, msg, undo} or {error, message}
  async function add(draft, o = {}) {
    need(); await ready(); draft = await c.named(draft); const theirs = draft.whose === 'partner' && partnerId() ? partnerId() : null, r = build(withDefaults(draft), { me: me(), tz: draft.tz || null }); if (r.error) return r;
    const shared = wantsHousehold(draft, o), owner = shared ? null : theirs || me(), data = { ...r.value, ...(theirs ? { who: theirs } : {}), ...(shared ? { shared: true } : {}) };
    const out = !shared && !theirs && Object.values(S.settings.accounts || {}).find((a) => a.writeBack && a.sendNew && a.calendarIds && a.calendarIds[0]); if (out) data.pushTo = out.calendarIds[0];   // "put my new events there too"
    let rf; try { rf = await store.create('events', data, shared ? { owner: null } : theirs ? { owner: theirs } : {}); } catch (x) { return denied(x); }
    const rec = normalize({ id: rf.id, owner, createdBy: me(), ...data }); into(listOf(rec), rec); const sh = await c.shareMilestone(rec); emit('event.saved', { ref: rf.id }); emit('agenda.changed', { dates: [rec.start.date] });
    const undo = async () => { undone.add(rec.id); await store.softDelete(ref(rec)); rec.deleted = true; forget(rec); emit('event.removed', { ref: rec.id }); emit('agenda.changed', { dates: [rec.start.date] }); };
    return { ok: true, id: rec.id, event: rec, msg: tr('Added {title} \u00b7 {when}', { title: rec.title, when: niceWhen(rec.start.date, rec.start.time, today()) }) + (sh && sh.note ? ' \u00b7 ' + sh.note : ''), undo: async () => { await c.unshareMilestone(rec); await undo(); } };
  }
  // a draft edit of an existing event: fields from the sheet; invitees are told when it moves. Sharing it, or handing it to the other calendar, moves the record.
  async function update(id, draft) {
    need(); await ready(); draft = await c.named(draft); const e = byId(id); if (!e) return { error: 'gone', message: tr('That event is gone.') }; if (e.source && e.source.readOnly) return { error: 'readonly', message: tr('From another calendar. Turn on sending changes to edit it.') };
    const r = build({ ...e.start, ...draft, date: draft.date || e.start.date, color: draft.color === undefined ? e.color : draft.color, category: draft.category === undefined ? e.category : draft.category, repeat: draft.repeat === undefined ? e.repeat : draft.repeat, invitees: draft.invitees === undefined ? e.invitees : draft.invitees, skip: e.skip, overrides: e.overrides, source: e.source, milestone: draft.milestone === undefined ? e.milestone : draft.milestone }, { me: me(), tz: draft.tz || e.start.tz }); if (r.error) return r; if (draft.milestone === null) r.value.milestone = null; if (draft.color !== undefined) r.value.color = draft.color || null;   // back to the default colour
    const f = toFields(e, { ...e, ...r.value }); delete f.who;
    const isShared = e.owner === null || !!e.shared, share = draft.shared === undefined ? isShared : !!draft.shared && (d.hasHousehold ? d.hasHousehold() : true);
    const to = share ? null : draft.whose === 'partner' && partnerId() ? partnerId() : draft.whose === 'me' || isShared ? me() : e.owner || me(), from = isShared ? null : e.owner || me();
    const rehome = (draft.shared !== undefined || draft.whose !== undefined) && to !== from && !e.source;
    if (!Object.keys(f).length && !rehome) return { ok: true, msg: tr('No changes'), undo: async () => {} };
    let old = {}; const before = { ...e, start: e.start, end: e.end };
    try { if (Object.keys(f).length) old = await put(e, f); } catch (x) { return denied(x); }
    const told = await c.tellMoved(before, e); const sh = f.milestone !== undefined ? await c.shareMilestone(e, before.milestone) : null;
    let rec = e, moved = null;
    if (rehome) { try { moved = await moveHome(e, to); } catch (x) { return denied(x); } rec = moved.rec; }
    return { ok: true, id: rec.id, event: rec, msg: tr('Saved {title}', { title: rec.title }) + (told ? ' \u00b7 ' + tr('invitees told') : '') + (sh && sh.note ? ' \u00b7 ' + sh.note : ''), undo: async () => { if (moved) await moved.undo(); if (Object.keys(f).length) { await undoPut(e, old)(); if (f.milestone !== undefined) await c.shareMilestone(e, e.milestone); } } };
  }
  async function moveHome(e, to) {
    const data = Object.fromEntries(Object.entries(e).filter(([k, v]) => !STAMPS.has(k) && k[0] !== '_' && k !== 'legacy' && k !== 'dirty' && v !== undefined));
    data.who = to || me(); data.shared = to === null;
    const rf = await store.create('events', JSON.parse(JSON.stringify(data)), to === null ? { owner: null } : to === me() ? {} : { owner: to }), rec = normalize({ id: rf.id, owner: to, createdBy: me(), ...data });
    await store.softDelete(ref(e)); e.deleted = true; forget(e); into(listOf(rec), rec); emit('event.removed', { ref: e.id }); emit('event.saved', { ref: rec.id }); emit('agenda.changed', { dates: [rec.start.date] });
    return { rec, undo: async () => { await store.softDelete(ref(rec)); rec.deleted = true; forget(rec); await store.restore(ref(e)); e.deleted = false; into(listOf(e), e); emit('agenda.changed', { dates: [e.start.date] }); } };
  }
  const outside = () => tr('This event comes from another calendar.');
  async function remove(id) {
    need(); await ready(); const e = byId(id); if (!e) return null; if (e.source && e.source.readOnly) return { error: 'readonly', message: tr('From another calendar. Hide it, or turn on sending changes.') };
    try { if (e.source && e.source.accountId) { await store.update(ref(e), { dirty: true }); e.dirty = true; } await store.softDelete(ref(e)); } catch (x) { return denied(x); } e.deleted = true; S.bin.push(e); forget(e); emit('event.removed', { ref: id }); emit('agenda.changed', { dates: [e.start.date] }); const told = await c.tellCancelled(e);
    return { ok: true, msg: tr('Deleted {title}', { title: e.title }) + (told ? ' \u00b7 ' + tr('invitees told') : ''), undo: async () => { await store.restore(ref(e)); e.deleted = false; S.bin = S.bin.filter((x) => x.id !== id); into(listOf(e), e); emit('agenda.changed', { dates: [e.start.date] }); } };
  }
  // cancel one occurrence of a repeat (CR-74); invitees are told
  async function cancelOne(id, date) { need(); await ready(); const e = byId(id); if (!e || !e.repeat) return remove(id); if (e.source && e.source.readOnly) return { error: 'readonly', message: outside() }; let old; try { old = await put(e, { skip: [...new Set([...(e.skip || []), date])] }); } catch (x) { return denied(x); } const told = await c.tellCancelled(e, date); return { ok: true, msg: tr('Cancelled {title} on {date}', { title: e.title, date: niceDate(date, today()) }) + (told ? ' \u00b7 ' + tr('invitees told') : ''), undo: undoPut(e, old) }; }
  async function restore(id) { const e = S.bin.find((x) => x.id === id); if (!e) return null; await ready(); await store.restore(ref(e)); e.deleted = false; S.bin = S.bin.filter((x) => x.id !== id); into(listOf(e), e); emit('agenda.changed', { dates: [e.start.date] }); return { ok: true, msg: tr('Restored {title}', { title: e.title }) }; }
  // move: {date, time?} exactly, or {by: 'hour'|'day'|'week'}; for a repeat with `occ`, only that day moves (CR-71)
  async function move(id, to, { occ = null } = {}) {
    need(); await ready(); const e = byId(id); if (!e) return null; if (e.source && e.source.readOnly) return { error: 'readonly', message: tr('This event comes from another calendar and cannot be moved here.') };
    const cur = e.start, base = occ && e.repeat ? { date: occ, time: cur.time } : cur; let date = to.date || base.date, time = to.time !== undefined ? to.time : base.time;
    if (to.by === 'hour' && time) { const t = toMin(time) + 60; time = fromMin(t); if (t >= 1440) date = addDays(date, 1); } else if (to.by === 'day') date = addDays(date, 1); else if (to.by === 'week') date = addDays(date, 7);
    const len = to.minutes != null ? Math.max(5, Math.min(1440, Math.round(+to.minutes))) : minutesOf(e), end = time ? endFor({ date, time }, len) : { date: addDays(date, Math.max(0, (Date.parse(e.end.date) - Date.parse(cur.date)) / 864e5)), time: null }, before = { ...e };
    const fields = occ && e.repeat ? { overrides: { ...(e.overrides || {}), [occ]: { ...((e.overrides || {})[occ] || {}), start: { ...cur, date, time }, end } } } : { start: { ...cur, date, time }, end };
    let old; try { old = await put(e, fields); } catch (x) { return denied(x); } const told = await c.tellMoved(before, { ...e, start: { ...cur, date, time } });
    const said = to.minutes != null && date === base.date && time === base.time ? tr('Changed length of {title} to {n} min', { title: e.title, n: len }) : tr('Moved {title} to {when}', { title: e.title, when: niceWhen(date, time, today()) });
    return { ok: true, msg: said + (told ? ' \u00b7 ' + tr('invitees told') : ''), date, time, undo: undoPut(e, old) };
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
  let parser = null; const quick = (text) => (parser ? parser(text, parseCtx()) : null);
  async function addQuick(preview) { if (!preview || preview.empty) return { error: 'empty', message: tr('Type what you want to add.') }; if (preview.type === 'reminder') return c.addOccasion(preview.draft); return add(preview.draft); }
  // the rest of the engine, fetched once
  let loadingRest = null;
  const ready = () => loadingRest || (loadingRest = Promise.all([import('./engine-links.js'), import('./parse.js')]).then(async ([l, p]) => { parser = p.parseEvent; const links = l.createLinks(c, E); Object.assign(E, { links }, flat(links)); once(['addQuick', 'acceptProposals', 'importApply', 'subscribe', 'addHolidays', 'invite', 'decideBooking']); if (d.onReady) await d.onReady(E); return E; }).catch((x) => { loadingRest = null; throw x; }));
  Object.assign(c, { into, ready, put, undoPut, toFields, add, update, remove, restore, move, cancelOne, clashesFor, quick, addQuick, parseCtx, withDefaults });
  const E = { canEditPartner, mayChange, ready, load: async (o = {}) => { await load(); if (o.rest !== false) ready().catch(() => {}); return S; }, watch, state: () => S, settings: () => S.settings, ctx: () => ({ today: today(), nowMin: nowMin(), me: me(), people: people() }), events: () => live().slice(), partnerEvents: () => S.partner.slice(), bin: () => S.bin.slice(), byId, add, update, remove, restore, move, cancelOne, clashes: clashesFor, quick, addQuick };
  // The same new thing asked for twice while the first is still being written (a double tap, two listeners) is written once and both get that answer.
  const writing = new Map(), once = (names) => { for (const n of names) { const f = E[n]; if (!f || f.once) continue; const g = (...a) => { const k = n + JSON.stringify(a); if (!writing.has(k)) writing.set(k, Promise.resolve(f(...a)).finally(() => writing.delete(k))); return writing.get(k); }; g.once = true; E[n] = g; } };
  Object.assign(E, createMore(c)); once(['add', 'addOccasion', 'addCategory', 'dropTask']); Object.assign(c, { range: E.range, addOccasion: E.addOccasion }); E.__c = c;
  return E;
}
