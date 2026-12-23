// The task record (DATA-MODEL §3.3), one per task. Builders and the pure parts of ticking, so the engine only reads and writes.
// Fields: title, listId, assignees[uid], due, dueTime, startDate, deadline, repeat{freq,every}, priority 0-3, tags[], est (minutes), dependsOn[], subtasks[{id,title,done,parent?}],
// blockRefs[{label, weekday?, blockId?, uid?}], link, notes, done, doneAt (ISO), completedOn (date), doneBy (uid), givenBy (uid), spawnedFrom, spawnedId, order, addedOn (date),
// section, remindMinutes, from {app, ref} (made by another app), comments[], attachments[], focusMin.
import { nextAfterDone, repeatOf, fromLive as repeatFromLive, ruleFor, firstOn } from './repeat.js';
import { parse } from './parse.js';

export const CAPS = { title: 200, notes: 4000, comments: 50, subtasks: 60, tags: 12, attachments: 5 };
export const PRIORITIES = [[0, 'None'], [1, 'Low'], [2, 'Medium'], [3, 'High']];
const arr = (x) => (Array.isArray(x) ? x : []);
const str = (x, n) => String(x == null ? '' : x).slice(0, n);
let seq = 0;
export const newTaskId = (now = Date.now()) => 'tk' + now.toString(36) + (seq++ % 1296).toString(36) + Math.random().toString(36).slice(2, 5);

// whatever is stored (this model, or a record written by an older build) -> the shape the rules above work on
export function normalize(r) {
  const t = { ...r };
  t.title = str(t.title, CAPS.title); t.notes = str(t.notes, CAPS.notes); t.link = str(t.link, 500);
  t.priority = Math.max(0, Math.min(3, Math.floor(Number(t.priority)) || 0));
  t.tags = arr(t.tags).map((x) => String(x).toLowerCase()).slice(0, CAPS.tags);
  t.dependsOn = arr(t.dependsOn); t.subtasks = arr(t.subtasks).map((s, i) => ({ id: s.id || 's' + i, title: str(s.title != null ? s.title : s.n, 200), done: !!(s.done != null ? s.done : s.d), ...(s.parent ? { parent: String(s.parent) } : {}) }));
  t.blockRefs = arr(t.blockRefs); t.comments = arr(t.comments); t.attachments = arr(t.attachments);
  t.assignees = arr(t.assignees); t.done = !!t.done; t.due = t.due || null; t.dueTime = t.dueTime || null; t.startDate = t.startDate || null;
  const rule = repeatOf(t); t.repeat = rule; delete t.freqDays;
  return t;
}
// the live app's record (todo-profiles/.../tasks, todo-shared/tasks) -> this model. ctx: {people: {name: uid}, me, shared}
export function fromLive(o, ctx = {}) {
  const uid = (n) => (n && ctx.people && ctx.people[n]) || null, t = {
    title: o.title, listId: o.listId || null, assignees: o.assignees || (o.a ? [uid(o.a)].filter(Boolean) : []), due: o.due || null, dueTime: o.dueTime || null, startDate: o.startDate || null,
    repeat: typeof o.repeat === 'object' && o.repeat ? o.repeat : repeatFromLive(o.repeat, o.freqDays), priority: o.priority || 0, tags: o.tags || [], est: o.est || null, dependsOn: o.dependsOn || [],
    subtasks: (o.subtasks || []).map((s) => ({ id: s.id, title: s.title, done: !!s.done, ...(s.parent ? { parent: s.parent } : {}) })), blockRefs: (o.blockRefs || [].concat(o.scheduleBlock ? [o.scheduleBlock] : [], o.scheduleBlocks || [])).map((b) => (b.label ? { label: b.label, weekday: b.weekday != null ? b.weekday : b.wd } : b)),
    link: o.link || '', notes: o.notes || '', done: !!o.done, doneAt: o.doneAt || o.completedAt || null, completedOn: o.completedOn || null, doneBy: o.doneBy ? uid(o.doneBy) || o.doneBy : null, givenBy: o.by ? uid(o.by) || o.by : null,
    spawnedId: o.spawnedId || null, order: o.order || 0, addedOn: o.createdAt ? String(o.createdAt).slice(0, 10) : null,
  };
  if (o.focus) t.focusMin = Math.round((o.focus.minutes || o.focus) || 0) || null;
  return normalize(t);
}
// check that a copy lost nothing (T-30: old count equals new count, every title and date still there)
export function migrationCheck(oldTasks, newTasks) {
  const key = (t) => [t.title, t.due || '', t.dueTime || '', t.done ? 1 : 0].join('|'), want = new Map();
  for (const t of oldTasks) want.set(key(t), (want.get(key(t)) || 0) + 1);
  for (const t of newTasks) want.set(key(t), (want.get(key(t)) || 0) - 1);
  const missing = [...want].filter(([, n]) => n > 0).map(([k]) => k), extra = [...want].filter(([, n]) => n < 0).map(([k]) => k);
  return { oldCount: oldTasks.length, newCount: newTasks.length, ok: !missing.length && !extra.length, missing, extra };
}

// a new task from parse() output. o: {today, me, listId, assignee, defaultToday, order}
export function newTask(p, o = {}) {
  const today = o.today; let due = p.due || null;
  if (!due && !p.nodate && !p.start && o.defaultToday) due = today;
  const rule = p.repRule ? repeatOf({ repeat: p.repRule }) : p.repeat && p.repeat !== 'none' ? repeatFromLive(p.repeat, p.freqDays) : null;
  if (rule && p.repAfterDone) rule.fromDone = true;
  if (!due && rule && (rule.nth != null || rule.freq === 'yearly') && today) due = firstOn(today, rule);
  const t = {
    title: str(p.title, CAPS.title), listId: p.listId || o.listId || null, assignees: p.who ? [p.who] : o.assignee ? [o.assignee] : [], due, dueTime: p.time || null, startDate: p.start || null,
    deadline: !!p.deadline, repeat: rule, priority: p.pri || 0, tags: (p.tags || []).slice(0, CAPS.tags), est: p.est || null, dependsOn: (p.deps || []).slice(), subtasks: [], blockRefs: [], link: '', notes: '',
    done: false, doneAt: null, completedOn: null, doneBy: null, givenBy: (p.who && p.who !== o.me) || o.assignee ? o.me || null : null, order: o.order != null ? o.order : Date.now(), addedOn: today,
  };
  if (p.shared) t.shared = true;
  return t;
}
export const fromText = (text, ctx, o) => newTask(parse(text, ctx), { today: ctx.today, me: ctx.me, ...o });

// ticking. Pure: returns what to write. t = the task record, who = uid, o = {today, nowIso, newId}
export function completion(t, { who, today, nowIso, newId = newTaskId }) {
  const patch = { done: true, completedOn: today, doneBy: who || null, doneAt: nowIso };
  const rule = repeatOf(t), nd = rule && (t.due || rule.fromDone) ? nextAfterDone(t.due, rule, today) : null;
  if (!nd) return { patch, spawn: null };
  const id = newId(), { id: _i, spawnedId, spawnedFrom, doneAt, completedOn, doneBy, deleted, ...rest } = t;
  const spawn = { ...rest, done: false, due: nd, completedOn: null, doneAt: null, doneBy: null, spawnedFrom: t.id, subtasks: (t.subtasks || []).map((s) => ({ ...s, done: false })), comments: [], order: Date.now() };
  patch.spawnedId = id;
  return { patch, spawn, spawnId: id };
}
// un-tick: the next occurrence it made goes away if nobody touched it
export function reopening(t, all) {
  const patch = { done: false, completedOn: null, doneBy: null, doneAt: null };
  let remove = null;
  if (t.spawnedId) { const s = all.find((x) => x.id === t.spawnedId && !x.done && !x.deleted); if (s) remove = s.id; patch.spawnedId = null; }
  return { patch, remove };
}
export { ruleFor };
