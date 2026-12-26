// The rest of the engine: moving and resizing, events, replan, the reviews, "find a time for both", sharing, travel, exports, search, copy and the one-time import.
import { addDays, weekday, startOfWeek } from '../time/civil.js';
import { toMin, hm, okTime, isoOf } from './clock.js';
import { WEEK_ORDER, dayName, migrateOld, withIds, legacyTicks, resolveDay } from './blocks.js';
import { conflicts } from './agenda.js';
import { overlapping, warning, ripple } from './timeline.js';
import * as R from './replan.js';
import * as V from './review.js';
import * as P from './parse.js';
import * as TR from './travel.js';
import * as BO from './both.js';
import * as BU from './busy.js';
import * as RO from './routines.js';
import * as ST from './stats.js';
import * as IC from './ics.js';
import { categorize } from './categories.js';

const minOf = (t) => (typeof t === 'number' ? t : toMin(t));
export function createMore(S) {
  const { store, kv, put, emit, clean, deps } = S, apps = deps.apps || {};
  const M = {};

  // ---- move and resize (drag, the time chips, Move to ...) ----
  // to: {date?, start, end?} (minutes or 'HH:MM'). One block moves on that date only; the routine is untouched. An event is edited.
  M.moveBlock = async (date, id, to) => {
    const day = await S.day(date), it = day.items.find((x) => x.id === id); if (!it) return { error: 'missing' };
    const len = it.end - it.start, s = minOf(to.start), e = to.end != null ? minOf(to.end) : s + len, tdate = to.date || date;
    if (!(e > s) || s < 0) return { error: 'bad-time', message: 'The end must be after the start.' };
    const others = (tdate === date ? day : await S.day(tdate)).items, over = overlapping({ start: s, end: e }, others.filter((x) => x.type !== 'source' || true), id);
    if (it.type === 'event') {
      const prev = { date: it.raw.date, time: it.raw.time, endTime: it.raw.endTime };
      await put('events', it.id, { date: tdate, time: hm(s), endTime: hm(e), ...(it.raw.recurring && tdate !== date ? { startDate: tdate, recurring: false } : {}) }, it.raw.owner);
      const token = { kind: 'event', id: it.id, prev, owner: it.raw.owner };
      return { msg: it.title + ' moved to ' + hm(s), overlap: over, warning: warning(over), token, undo: () => M.restore(token) };
    }
    if (it.type !== 'block') return { error: 'fixed' };
    const rec = (await store.get({ kind: 'blockDone', id: `${it.origin || date}_${id}` })) || {}, od = it.origin || date, prev = { moveTo: rec.moveTo || null, moveStart: rec.moveStart || null, moveEnd: rec.moveEnd || null, moves: rec.moves || 0 };
    const same = tdate === od && s === it.base.start && e === it.base.end, next = same ? { moveTo: null, moveStart: null, moveEnd: null, moves: prev.moves } : { moveTo: tdate, moveStart: hm(s % 1440), moveEnd: hm(e % 1440), moves: (to.count === false ? prev.moves : prev.moves + 1) };
    await put('blockDone', `${od}_${id}`, { date: od, blockId: id, done: !!rec.done, source: rec.source || 'manual', ...next });
    emit('agenda.changed', { dates: [...new Set([od, tdate, date])] });
    const token = { kind: 'block', od, id, td: tdate, done: !!rec.done, source: rec.source || 'manual', prev };
    return { msg: it.title + ' moved to ' + (tdate === date ? '' : (tdate === addDays(date, 1) ? 'tomorrow ' : tdate + ' ')) + hm(s % 1440), overlap: over, warning: warning(over), token, undo: () => M.restore(token) };
  };
  // put back what a move changed (a token is plain data, so it survives a reload: the automations keep it for their Undo)
  M.restore = async (t) => {
    if (t.kind === 'event') await put('events', t.id, t.prev, t.owner);
    else { await put('blockDone', `${t.od}_${t.id}`, { date: t.od, blockId: t.id, done: t.done, source: t.source, ...t.prev }); emit('agenda.changed', { dates: [t.od, t.td] }); }
  };
  // move one block and slide the ones after it that it now sits on (ripple); one Undo puts every one back
  M.moveAndPush = async (date, id, to) => {
    const day = await S.day(date), it = day.items.find((x) => x.id === id); if (!it) return { error: 'missing' };
    const len = it.end - it.start, s = minOf(to.start), e = to.end != null ? minOf(to.end) : s + len;
    const plan = ripple({ id, start: s, end: e }, day.items); if (!plan.pushes.length) return { error: 'nothing', message: plan.blockedBy ? plan.blockedBy + ' stays put, so nothing can slide.' : 'Nothing after it needs to move.' };
    const done = []; const r0 = await M.moveBlock(date, id, { start: s, end: e, count: false }); if (r0.error) return r0; done.push(r0);
    for (const p of plan.pushes) { const r = await M.moveBlock(date, p.id, { start: p.to.start, end: p.to.end, count: false }); if (!r.error) done.push(r); }
    const n = done.length - 1;
    return { msg: it.title + ' at ' + hm(s % 1440) + (n ? ', ' + n + (n === 1 ? ' block' : ' blocks') + ' later' : '') + (plan.blockedBy ? ' (' + plan.blockedBy + ' stays put)' : ''), pushes: plan.pushes, undo: async () => { for (const r of done.slice().reverse()) await r.undo(); } };
  };
  M.resizeBlock = (date, id, start, end) => M.moveBlock(date, id, { start, end, count: false });
  // a missed block the person chooses to skip today: it is not offered again
  M.skip = async (date, ids) => {
    const prev = []; for (const id of ids) { const r = (await store.get({ kind: 'blockDone', id: `${date}_${id}` })) || {}; prev.push([id, !!r.skipped]); await put('blockDone', `${date}_${id}`, { date, blockId: id, done: !!r.done, source: r.source || 'manual', skipped: true }); }
    return { msg: ids.length === 1 ? 'Skipped for today' : ids.length + ' skipped for today', undo: async () => { for (const [id, was] of prev) await put('blockDone', `${date}_${id}`, { date, blockId: id, skipped: was }); } };
  };

  // ---- events ----
  const timeOk = (f) => (!f.start && !f.end) || (okTime(f.start) && (!f.end || okTime(f.end)));
  function eventRecord(f) {
    const rep = f.repeat && f.repeat !== 'once' ? (typeof f.repeat === 'string' ? { type: f.repeat.toLowerCase() } : f.repeat) : null;
    return clean({ kind: 'event', title: f.title.trim(), date: f.date, time: f.start || '', endTime: f.end || '', location: f.location || '', notes: f.notes || '', url: f.url || '', category: f.category || null, tz: f.tz || null, private: !!f.private, shared: !!f.shared, attendees: f.attendees || [], travel: f.travel || null,
      ...(rep ? { recurring: true, startDate: f.date, repeat: { type: rep.type, until: rep.until || null } } : { recurring: false }) });
  }
  M.addEvent = async (f, o = {}) => {
    if (!f || !String(f.title || '').trim()) return { error: 'title', message: 'Type a name first.' };
    if (!f.date) return { error: 'date', message: 'Pick a day.' };
    if (!timeOk(f)) return { error: 'time', message: 'Check the times (like 14:00).' };
    if (f.start && f.end && toMin(f.end) <= toMin(f.start)) return { error: 'order', message: 'The end must be after the start.' };
    const day = await S.day(f.date), clash = f.start ? conflicts(f.date, f.start, f.end || '', null, { events: day.items.filter((i) => i.type === 'event').map((i) => ({ time: i.startHM, endTime: i.endHM, title: i.title, id: i.id })), blocks: day.items.filter((i) => i.type === 'block').map((i) => ({ start: i.startHM, end: i.endHM, activity: i.title })), tasks: [] }) : { hard: [], routine: [] };
    if (clash.hard.length && o.strict) return { error: 'clash', clash };
    const rec = eventRecord(f), r = await store.create('events', rec, f.shared ? { owner: null } : {}), id = r && r.id ? r.id : r;
    emit('event.saved', { ref: { kind: 'events', id: String(id && id.id ? id.id : id) } });
    return { id, clash, msg: f.title.trim() + ' added', undo: async () => { await store.softDelete({ kind: 'events', id: String(id && id.id ? id.id : id), ...(f.shared ? { owner: null } : {}) }); emit('event.removed', { ref: { kind: 'events', id: String(id) } }); } };
  };
  M.updateEvent = async (id, f, owner) => {
    const old = (await store.get({ kind: 'events', id, ...(owner !== undefined ? { owner } : {}) })); if (!old) return { error: 'missing' };
    if (f.title != null && !String(f.title).trim()) return { error: 'title', message: 'Type a name first.' };
    if (!timeOk({ start: f.start ?? old.time, end: f.end ?? old.endTime })) return { error: 'time', message: 'Check the times (like 14:00).' };
    const rec = eventRecord({ title: f.title ?? old.title, date: f.date ?? old.date, start: f.start ?? old.time, end: f.end ?? old.endTime, repeat: f.repeat !== undefined ? f.repeat : (old.recurring ? old.repeat : 'once'), location: f.location ?? old.location, notes: f.notes ?? old.notes, url: f.url ?? old.url, category: f.category ?? old.category, tz: f.tz ?? old.tz, private: f.private ?? old.private, shared: f.shared ?? old.shared, attendees: f.attendees ?? old.attendees, travel: f.travel !== undefined ? f.travel : old.travel });
    const prev = clean(old); await put('events', id, rec, owner); emit('event.saved', { ref: { kind: 'events', id } });
    return { msg: rec.title + ' saved', undo: async () => { await put('events', id, prev, owner); } };
  };
  M.removeEvent = async (id, owner) => { const ev = await store.get({ kind: 'events', id, ...(owner !== undefined ? { owner } : {}) }); if (!ev) return { error: 'missing' }; await store.softDelete({ kind: 'events', id, ...(owner !== undefined ? { owner } : {}) }); emit('event.removed', { ref: { kind: 'events', id } }); return { msg: ev.title + ' deleted', undo: async () => { await store.restore({ kind: 'events', id, ...(owner !== undefined ? { owner } : {}) }); } }; };

  // ---- plain-language add with travel ----
  M.travel = TR.createTravel({ call: deps.call || null, flags: deps.flags, kv, now: S.now, geocode: deps.geocode || null, enabled: () => M._travelOn !== false });
  M.preview = async (text, o = {}) => {
    const { cats } = await S.categories(), p = P.parseEvent(text, { today: o.date || S.today(), nowMin: S.rnow().minutes, cats }); if (!p) return null;
    const out = { parsed: p, clash: { hard: [], routine: [] }, travel: null };
    if (p.start) { const day = await S.day(p.date); out.clash = conflicts(p.date, p.start, p.end, null, { events: day.items.filter((i) => i.type === 'event').map((i) => ({ time: i.startHM, endTime: i.endHM, title: i.title })), blocks: day.items.filter((i) => i.type === 'block').map((i) => ({ start: i.startHM, end: i.endHM, activity: i.title })), tasks: [] }); }
    if (p.travelWanted && o.travel !== false) out.travel = await M.travelPreview(p, o);
    return out;
  };
  M.travelPreview = async (p, o = {}) => {
    const st = await S.settings(); if (!st.travel || !st.travel.on) return { state: 'off', note: 'Travel times are off. Turn them on in Settings.' };
    const places = st.places || [], to = await M.travel.resolve(p.location, places);
    if (to.needs) return { state: 'manual', note: to.note, minutes: o.minutes || null };
    const home = places.find((x) => /home/i.test(x.name)) || places[0], from = o.from || home; if (!from) return { state: 'manual', note: 'Save a place for Home to get a travel time.', minutes: o.minutes || null };
    const r = await M.travel.route(from, to.place, st.travel.mode || 'driving');
    if (r.needs) return { state: 'manual', note: r.note, minutes: null };
    return { state: r.estimate ? 'estimate' : 'ok', minutes: r.minutes, mode: r.mode, note: r.note || null, block: TR.travelBlock({ id: null, title: p.title, location: p.location, start: p.start, date: p.date }, r.minutes), retry: !!r.retry };
  };
  M.addFromPreview = async (pv, o = {}) => {
    const p = pv.parsed, tr = pv.travel && (pv.travel.state === 'ok' || pv.travel.state === 'estimate' || o.minutes) ? { minutes: o.minutes || pv.travel.minutes, mode: (await S.settings()).travel.mode, buffer: TR.BUFFER, estimate: pv.travel.state === 'estimate' } : null;
    return M.addEvent({ title: p.title, date: p.date, start: p.start, end: p.end, location: p.location, repeat: p.repeat ? p.repeat.type : 'once', category: p.category, travel: tr, shared: o.shared, attendees: o.attendees });
  };

  // ---- replan ----
  const planItems = (day) => day.items.filter((i) => i.type !== 'source').map((i) => ({ id: i.id, title: i.title, start: i.start, end: i.end, movable: i.type === 'block' && i.movable, fixed: i.fixed || i.type !== 'block', done: i.done || i.type !== 'block' && i.state === 'past' && false, moves: i.moves || 0 }));
  M.replan = async (date) => {
    const day = await S.day(date || S.today()), r = S.rnow(); if (day.date !== r.date) return { moves: [], skipped: [], card: null };
    const tomorrow = await S.day(addDays(day.date, 1)), skipped = await Promise.all(day.blocks.filter((b) => b.state === 'missed').map(async (b) => [b.id, ((await store.get({ kind: 'blockDone', id: `${day.date}_${b.id}` })) || {}).skipped]));
    const sk = new Set(skipped.filter((x) => x[1]).map((x) => x[0])), moved = Object.fromEntries(day.blocks.map((b) => [b.id, b.moves || 0]));
    const items = planItems(day).filter((i) => !sk.has(i.id)), res = R.plan({ date: day.date, items, dayStart: day.bounds.dayStart, dayEnd: day.bounds.dayEnd }, r.minutes, { moved, tomorrow: { date: tomorrow.date, items: planItems(tomorrow), dayStart: tomorrow.bounds.dayStart, dayEnd: tomorrow.bounds.dayEnd } });
    const title = (id) => (day.items.find((x) => x.id === id) || {}).title || 'Block';
    return { ...res, date: day.date, card: R.cardText(res, title), titleOf: title };
  };
  // apply every move in a proposal: ONE undo for all. Never called without a person's tap or an accepted proposal.
  M.applyMoves = async (moves) => {
    const tokens = []; let first = null;
    for (const m of moves) { const r = await M.moveBlock(m.from.date, m.id, { date: m.to.date, start: m.to.start, end: m.to.end, count: m.kind !== 'push' }); if (r.error) continue; tokens.push(r.token); first = first || r; }
    return { msg: moves.length === 1 ? (first ? first.msg : 'Moved') : moves.length + ' blocks moved', tokens, undo: async () => { for (const t of tokens.slice().reverse()) await M.restore(t); } };
  };

  // ---- reviews and cards ----
  const asReview = (day) => day.items.filter((i) => i.type === 'block' || i.type === 'event').map((i) => ({ id: i.id, title: i.title, start: i.start, end: i.end, cat: i.cat, done: i.done, movable: i.movable, type: i.type }));
  M.morning = async (date, o = {}) => V.morning(asReview(await S.day(date || S.today())), { fit: o.fit || null });
  M.evening = async (date) => V.evening(asReview(await S.day(date || S.today())));
  M.eveningMove = async (ids, date) => {
    const d = date || S.today(), tom = addDays(d, 1), day = await S.day(d), moves = []; const tomorrow = await S.day(tom), busy = tomorrow.items.map((i) => ({ start: i.start, end: i.end }));
    for (const id of ids) { const it = day.items.find((x) => x.id === id); if (!it) continue; const len = it.end - it.start, w = R.windows(busy, tomorrow.bounds.dayStart, tomorrow.bounds.dayEnd), same = w.find((x) => x.start <= it.start && x.end >= it.start + len), any = w.find((x) => x.end - x.start >= len), s = same ? it.start : any && any.start; if (s == null) continue; busy.push({ start: s, end: s + len }); moves.push({ id, kind: 'tomorrow', from: { date: d, start: it.start, end: it.end }, to: { date: tom, start: s, end: s + len } }); }
    return M.applyMoves(moves);
  };
  M.weekly = async (date) => {
    const mon = startOfWeek(date || S.today()), days = [];          // the week the review covers starts on the person's first day (Language and region) const { cats } = await S.categories();
    for (let i = 0; i < 7; i++) { const d = addDays(mon, i); if (d > S.rnow().date) break; days.push({ date: d, items: asReview(await S.day(d)) }); }
    return V.weekly(days, (k) => ({ label: (cats.find((c) => c.key === k) || { label: k }).label }));
  };

  // ---- find a time for both ----
  const busyMap = (day, map) => { (map[day.date] = map[day.date] || []).push(...day.items.filter((i) => i.type !== 'source' || true).filter((i) => i.cat !== 'sleep' && i.cat !== 'free').map((i) => ({ start: i.start, end: i.end }))); };
  M.findBoth = async (o = {}) => {
    const from = o.from || S.today(), days = o.days || 14, mine = {}; for (let i = 0; i < days; i++) busyMap(await S.day(addDays(from, i)), mine);
    const theirs = deps.partner && deps.partner.busy ? await deps.partner.busy(from, addDays(from, days - 1)) : null;
    if (!theirs) return { error: 'no-partner', message: 'Sam has not shared their times with you yet. Ask them to share busy times.', slots: [] };
    return { slots: BO.findBoth(mine, theirs, { ...o, from, days, now: S.rnow() }) };
  };
  M.inviteBoth = async (slot, o) => {
    const ev = BO.sharedEvent(slot, { title: o.title, attendees: o.attendees, location: o.location, createdBy: S.me ? S.me() : null });
    if (o.outside) { if (deps.inbox && deps.inbox.send) await deps.inbox.send(o.to, BO.proposalFor(slot, ev)); return { msg: 'Asked ' + (o.name || 'them') + '. It is added when they accept.', sent: true }; }
    return M.addEvent({ title: ev.title, date: ev.date, start: ev.time, end: ev.endTime, shared: true, attendees: ev.attendees, location: ev.location, repeat: 'once' });
  };

  // ---- sharing ----
  M.shareLevels = async () => (await S.settings()).share || {};
  M.setShare = async (person, level) => { const st = await S.settings(), prev = (st.share || {})[person] || 'none'; await S.saveSettings({ share: { ...(st.share || {}), [person]: level } }); if (deps.sharing && deps.sharing.setLevel) await deps.sharing.setLevel(person, level); return { msg: BU.LEVEL_WORDS[level], undo: async () => { await M.setShare(person, prev); } }; };
  M.pauseShare = async (hours = 24) => { const st = await S.settings(), prev = st.pausedUntil || 0; await S.saveSettings({ pausedUntil: S.now() + hours * 3600e3 }); return { msg: 'Sharing paused for ' + hours + ' hours', undo: async () => { await S.saveSettings({ pausedUntil: prev }); } }; };
  M.sharePreview = async (level, name, from) => {
    const items = []; for (let i = 0; i < 7; i++) { const d = await S.day(addDays(from || S.today(), i)); d.items.filter((x) => x.type === 'block' || x.type === 'event').forEach((x) => items.push({ date: d.date, start: x.startHM, end: x.endHM, title: x.title, kind: x.type, cat: x.cat, private: x.private })); }
    return { seen: BU.viewAs(level, items), sentence: BU.sentence(name, level, items) };
  };

  // ---- routine tools ----
  M.copyDay = async (from, targets) => { const week = await S.week(), prev = {}; for (const t of targets) prev[t] = week[t]; const next = RO.copyDay(Object.fromEntries(WEEK_ORDER.map((d) => [d, week[d].blocks])), from, targets); for (const t of targets) await S.saveDay(t, next[t]); return { msg: 'Copied ' + from + ' to ' + targets.length + (targets.length === 1 ? ' day' : ' days'), undo: async () => { for (const t of targets) await S.saveDay(t, prev[t].blocks, prev[t].variants); } }; };
  M.applyStarter = async (id) => { const s = RO.starter(id); if (!s) return { error: 'missing' }; const prev = await S.week(); await S.saveWeek(Object.fromEntries(WEEK_ORDER.map((d) => [d, { blocks: s.days[d] }]))); return { msg: s.name + ' is your routine now', undo: async () => { await S.saveWeek(prev); } }; };
  M.copyLastWeek = async () => { const today = S.rnow().date, mon = addDays(today, -((weekday(today) + 6) % 7) - 7), by = {}; for (let i = 0; i < 7; i++) { const d = await S.day(addDays(mon, i)); by[d.date] = d.items.filter((x) => x.type === 'block').map((x) => ({ start: x.base ? hm(x.base.start % 1440) : x.startHM, end: x.base ? hm(x.base.end % 1440) : x.endHM, activity: x.title, category: x.cat })); } const prev = await S.week(), w = RO.copyWeek(by); await S.saveWeek(Object.fromEntries(WEEK_ORDER.map((d) => [d, { blocks: w[d] }]))); return { msg: 'Last week is your routine now', undo: async () => { await S.saveWeek(prev); } }; };
  M.suggestRoutine = async (entries) => RO.suggest(entries || (deps.history ? await deps.history() : (await S.eventsAll()).flatMap((e) => (e.recurring ? [] : [{ date: e.date, title: e.title, start: e.time, end: e.endTime }]))), S.rnow().date);
  M.acceptSuggestions = async (list) => { const week = await S.week(), prev = JSON.parse(JSON.stringify(week)); for (const s of list) { const b = week[s.weekday]; b.blocks = withIds([...b.blocks, { start: s.start, end: s.end, activity: s.activity, category: null, link: s.app ? { app: s.app } : null }]); await S.saveDay(s.weekday, b.blocks, b.variants); } return { msg: list.length + (list.length === 1 ? ' block added' : ' blocks added'), undo: async () => { await S.saveWeek(prev); } }; };
  M.stats = async () => { const week = await S.week(), { cats, pins } = await S.categories(), days = []; const today = S.rnow().date; for (let i = 6; i >= 0; i--) { const d = addDays(today, -i), day = await S.day(d); days.push({ d, label: ST.SHORT[weekday(d)], pct: day.progress.total ? Math.round((100 * day.progress.done) / day.progress.total) : null }); } return ST.summary(Object.fromEntries(WEEK_ORDER.map((k) => [k, week[k].blocks])), days, (a) => categorize(a, cats, pins)); };
  M.focusToday = async () => { const rows = await store.query('focusSessions', [['date', '==', S.rnow().date]]).catch(() => []); return rows.filter((r) => !r.deleted).reduce((s, r) => s + (Number(r.minutes) || 0), 0); };

  // ---- search ----  (sub: the old one-line text, 24-hour; lead + time: for screens, which write the time in the person's own format)
  M.search = async (q) => {
    const t = String(q || '').trim().toLowerCase(); if (!t) return [];
    const out = [], week = await S.week(), today = S.rnow().date;
    for (const day of WEEK_ORDER) for (const b of week[day].blocks) if ((b.activity || '').toLowerCase().includes(t)) out.push({ kind: 'block', id: b.id, title: b.activity, sub: 'Routine \u00b7 ' + day + ' ' + b.start, lead: 'Routine \u00b7 ' + day, time: b.start, day });
    for (const e of await S.eventsAll()) if (((e.title || '') + ' ' + (e.location || '')).toLowerCase().includes(t)) out.push({ kind: 'event', id: e.id, date: e.date, title: e.title, sub: 'Event \u00b7 ' + e.date + (e.time ? ' ' + e.time : ''), lead: 'Event \u00b7 ' + e.date, time: e.time || '' });
    for (const [k, a] of Object.entries(apps)) if (a && a.search) for (const r of (await a.search(t)) || []) out.push({ kind: k, ...r });
    return out.slice(0, 30).map((r) => ({ ...r, today }));
  };

  // ---- export, backup, one-time import ----
  M.exportIcs = async (from, days = 14) => { const items = []; for (let i = 0; i < days; i++) { const d = await S.day(addDays(from, i)); d.items.filter((x) => x.type === 'block' || x.type === 'event').forEach((x) => items.push({ id: x.id + '-' + d.date, date: d.date, title: x.title, start: x.startHM, end: x.endHM, location: x.where, notes: x.notes })); } return IC.toIcs(items, { name: 'Schedule' }); };
  M.exportJson = async () => IC.toJson({ routines: await S.week(), events: await S.eventsAll(), categories: (await S.categories()).saved, ticks: (await store.query('blockDone', [])).filter((t) => !t.deleted) });
  M.importJson = async (text) => { const r = IC.fromJson(text); if (r.error) return r; await S.saveWeek(r.routines); for (const e of r.events) { const { id, createdAt, createdBy, updatedAt, updatedBy, v, owner, deleted, ...rest } = e; await put('events', id, rest); } return { msg: 'Backup restored', counts: { events: r.events.length } }; };
  // the live app's data (dayTemplates, templateLog, events, categories, autoConfig) -> the new records, once
  M.importLegacy = async (L) => {
    const tpl = migrateOld(L.dayTemplates || {}), week = {}; for (const d of WEEK_ORDER) week[d] = { blocks: withIds((tpl[d] || []).map((b) => ({ start: b.start, end: b.end, activity: b.activity, category: b.category || null, link: b.link && b.link.url ? { app: 'url', url: b.link.url, label: b.link.label } : null }))) };
    await S.saveWeek(week);
    const blocksFor = (date) => week[dayName(date)].blocks, lt = legacyTicks(L.templateLog || {}, blocksFor); for (const t of lt.ticks) await put('blockDone', tickIdOf(t), { ...t, at: isoOf(S.now()) });
    let n = 0; for (const e of L.events || []) { if (e.kind === 'task') continue; const { id, ...rest } = e; await put('events', 'imp-' + (id || ++n), { kind: 'event', ...rest }); }
    if (L.autoConfig) await S.saveSettings({ auto: { workoutsOn: !!L.autoConfig.workoutsOn, groceryOn: !!L.autoConfig.groceryOn, groceryWeekday: L.autoConfig.groceryWeekday == null ? 6 : L.autoConfig.groceryWeekday } });
    return { blocks: WEEK_ORDER.reduce((s, d) => s + week[d].blocks.length, 0), ticks: lt.ticks.length, unmapped: lt.unmapped.length, events: (L.events || []).filter((e) => e.kind !== 'task').length };
  };
  const tickIdOf = (t) => `${t.date}_${t.blockId}`;
  return M;
}
