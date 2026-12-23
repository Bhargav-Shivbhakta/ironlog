// The view model: the engine's tasks in the shape the mockup's views use (day offsets from today, short field names), plus the labels
// that need the real calendar. Nothing here writes; views and sheets read it.
import { daysBetween, addDays, weekday, MON3, toMin, fromMin, timeShort } from '../../engines/todo/dates.js';
import { describe as describeRepeat } from '../../engines/todo/repeat.js';
import { stepDepth } from '../../engines/todo/actions.js';

const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DAYN = WD;
export const VIEWN = { today: 'Today', upcoming: 'Upcoming', week: 'Week', pending: 'Pending', all: 'All', done: 'Done' };
export const dateOf = (today, o) => (o == null ? null : addDays(today, o));
export const offOf = (today, d) => (d ? daysBetween(today, d) : null);
const dnum = (k) => +k.slice(8), dmon = (k) => MON3[+k.slice(5, 7) - 1];
// the mockup's dLabel(o) / dShort(o) with real dates
export function dLabel(today, o) {
  if (o == null) return 'Someday'; if (o === -1) return 'Yesterday'; if (o < 0) return -o + ' days ago'; if (o === 0) return 'Today'; if (o === 1) return 'Tomorrow';
  const k = addDays(today, o), w = WD[weekday(k)]; return o < 7 ? w : w.slice(0, 3) + ' ' + dnum(k) + ' ' + dmon(k);
}
export function dShort(today, o) { if (o == null) return 'Someday'; if (o === 0) return 'Today'; if (o === 1) return 'Tomorrow'; const k = addDays(today, o); return WD[weekday(k)].slice(0, 3) + ' ' + dnum(k); }
export const longDay = (k) => WD[weekday(k)] + ' ' + dnum(k);
export const fmt = (m) => timeShort(fromMin(m));
export const hhmm = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : timeShort(d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0')); };   // follows the 12/24-hour setting

// one task, mockup shape. `who`: 'to' = I gave it, 'from' = it was given to me.
export function rowOf(t, ctx) {
  const { today, me, nameOf, listName, byId } = ctx, mine = (t.assignees || []).includes(me), other = (t.assignees || []).find((a) => a !== me);
  const who = t.givenBy && t.givenBy !== me && mine ? 'from' : other ? 'to' : '';
  const by = t.done && t.doneBy ? (t.doneBy === me ? 'You' : nameOf(t.doneBy)) : '';
  return { id: t.id, n: t.title, due: offOf(today, t.due), time: t.dueTime || '', list: listName(t.listId), listId: t.listId, tags: t.tags || [], pri: t.priority || 0, rep: t.repeat ? describeRepeat(t.repeat) : '', repRule: t.repeat || null,
    link: t.link || '', notes: t.notes || '', subs: (t.subtasks || []).map((s) => ({ id: s.id, n: s.title, d: !!s.done, lv: stepDepth(t.subtasks, s), parent: s.parent || null })), deps: (t.dependsOn || []).filter((id) => byId(id)), blocks: (t.blockRefs || []).map((b) => b.label || String(b)),
    who, whoName: who === 'to' ? nameOf(other) : who === 'from' ? nameOf(t.givenBy) : '', done: !!t.done, by, at: t.done && t.doneAt ? hhmm(t.doneAt) : '', est: t.est || 0, comments: t.comments || [], attachments: t.attachments || [], focusMin: t.focusMin || 0,
    snoozed: !!(t.snoozedUntil && t.snoozedUntil.date >= today), shared: t.owner === null, remind: t.remindMinutes, nag: t.nag || null, place: t.place || null, raw: t };
}
export function viewOf(engine, ui, extra = {}) {
  const today = engine.ctx().today, nowMin = engine.ctx().nowMin, me = engine.ctx().me, people = engine.ctx().people || [], partner = extra.partner !== undefined ? extra.partner : (people.find((p) => p.id !== me) || null);
  const nameOf = (id) => (id === me ? 'You' : (people.find((p) => p.id === id) || {}).name || 'Someone'), listName = (id) => engine.listName(id), byId = (id) => engine.byId(id);
  const cx = { today, me, nameOf, listName, byId }, rows = engine.tasks().map((t) => rowOf(t, cx)), row = new Map(rows.map((r) => [r.id, r]));
  const lists = engine.lists().map((l) => l.name), tags = engine.tags().map((x) => x.tag);
  const blockedBy = (r) => { for (const id of r.deps) { const d = row.get(id); if (d && !d.done) return d; } return null; };
  const blocking = (r) => rows.filter((x) => x.deps.includes(r.id));
  return { today, nowMin, me, people, partner, partnerName: partner ? partner.name : '', rows, row, byId: (id) => row.get(id) || null, lists, tags, blocks: extra.blocks || [], blockedBy, blocking, ui, engine, up: extra.up || null, settings: engine.settings(),
    focus: engine.focusState(), focusLeft: engine.focusLeft(), cx, listId: (name) => (engine.lists().find((l) => l.name === name) || {}).id || null, status: extra.status || {}, digest: extra.digest || null, streak: (engine.stats && engine.stats().streak) || 0 };
}
export const toMinutes = toMin;
