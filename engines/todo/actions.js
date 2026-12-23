// Pure helpers for changes: what a move, a hand-over, a step, a link or a template does to a task (the engine writes the result).
import { addDays, toMin, fromMin } from './dates.js';
import { wouldLoop, byId } from './logic.js';

// a task given to someone: it is theirs, the giver is kept; taking it back clears the assignee
export const givePatch = (t, to, me) => (to ? { assignees: [to], givenBy: me } : { assignees: [], givenBy: null });
// push to a day, or to a time today ("in 30 minutes")
export function laterTime(nowMin, how, base) {
  const b = Math.max(nowMin, base == null ? nowMin : base);
  if (how === 'eve') return fromMin(Math.max(19 * 60, b));
  const n = Number(how); return Number.isFinite(n) ? fromMin(b + n) : null;
}
// subtasks
// Steps can sit inside steps (gap 4, 2026-12-23): a step may carry `parent` (another step's id), up to STEP_DEPTH levels. The array is in reading
// order: a step's own steps come right after it. Ticking a step ticks the ones inside it; unticking one inside unticks the steps around it.
export const STEP_DEPTH = 3;
const kidsOf = (subs, id) => { const out = [], want = new Set([id]); for (const s of subs) if (s.parent && want.has(s.parent)) { out.push(s); want.add(s.id); } return out; };
export const stepDepth = (subs, s) => { let d = 0, p = s && s.parent; const by = new Map((subs || []).map((x) => [x.id, x])); while (p && by.has(p) && d < 10) { d++; p = by.get(p).parent; } return d; };
const endOf = (subs, id) => { const i = subs.findIndex((x) => x.id === id), k = kidsOf(subs, id); return i + k.length; };   // index of the last step inside `id`
export function addStep(subs, title, id, parent = null) {
  const list = (subs || []).slice(), step = { id, title: String(title).trim().slice(0, 200), done: false };
  const mum = parent && list.find((x) => x.id === parent); if (!mum || stepDepth(list, mum) >= STEP_DEPTH - 1) { list.push(step); return list; }
  step.parent = mum.id; list.splice(endOf(list, mum.id) + 1, 0, step); return list;
}
export function tickStep(subs, id) {
  const list = subs || [], s = list.find((x) => x.id === id); if (!s) return list.slice(); const on = !s.done, inside = new Set(kidsOf(list, id).map((x) => x.id)), up = new Set();
  if (!on) { let p = s.parent; const by = new Map(list.map((x) => [x.id, x])); while (p && by.has(p) && !up.has(p)) { up.add(p); p = by.get(p).parent; } }
  return list.map((x) => (x.id === id ? { ...x, done: on } : on && inside.has(x.id) ? { ...x, done: true } : !on && up.has(x.id) ? { ...x, done: false } : x));
}
export const delStep = (subs, id) => { const gone = new Set([id, ...kidsOf(subs || [], id).map((x) => x.id)]); return (subs || []).filter((s) => !gone.has(s.id)); };
// put a step inside the step above it (at the same level); its own steps go with it
export function indentStep(subs, id) {
  const list = (subs || []).slice(), i = list.findIndex((x) => x.id === id); if (i < 1) return null; const s = list[i];
  let j = i - 1; while (j >= 0 && (list[j].parent || null) !== (s.parent || null)) j--; if (j < 0) return null;
  const deep = Math.max(0, ...kidsOf(list, id).map((k) => stepDepth(list, k) - stepDepth(list, s)));
  if (stepDepth(list, list[j]) + 1 + deep > STEP_DEPTH - 1) return null;
  list[i] = { ...s, parent: list[j].id }; return list;
}
// take a step out one level: it goes right after the step it was in (with its own steps)
export function outdentStep(subs, id) {
  const list = (subs || []).slice(), s = list.find((x) => x.id === id); if (!s || !s.parent) return null; const mum = list.find((x) => x.id === s.parent);
  const block = [s, ...kidsOf(list, id)], rest = list.filter((x) => !block.includes(x)), moved = { ...s }; if (mum && mum.parent) moved.parent = mum.parent; else delete moved.parent;
  const at = mum ? endOf(rest, mum.id) + 1 : rest.length; rest.splice(at, 0, moved, ...block.slice(1)); return rest;
}
export const stepsLine = (t) => { const n = (t.subtasks || []).length; return n ? (t.subtasks.filter((s) => s.done).length + ' of ' + n + ' steps') : ''; };
// "waits on": refuses a loop (cycle protection, TODO-046)
export function linkDep(all, taskId, needsId) {
  if (taskId === needsId) return { ok: false, why: 'A task cannot wait on itself.' };
  const t = byId(all, taskId), n = byId(all, needsId); if (!t || !n) return { ok: false, why: 'That task is gone.' };
  if ((t.dependsOn || []).includes(needsId)) return { ok: true, dependsOn: t.dependsOn };
  if (wouldLoop(all, taskId, needsId)) return { ok: false, why: 'That would make a loop: "' + n.title + '" already waits on this task.' };
  return { ok: true, dependsOn: [...(t.dependsOn || []), needsId] };
}
export const unlinkDep = (t, needsId) => (t.dependsOn || []).filter((d) => d !== needsId);
// the tasks that wait on this one
export const waiting = (all, id) => all.filter((x) => !x.deleted && (x.dependsOn || []).includes(id));
// a schedule block link, by label (and weekday): toggles
export function toggleBlock(refs, b) {
  const same = (x) => x.label === b.label && (x.weekday == null || b.weekday == null || x.weekday === b.weekday) && (x.blockId || '') === (b.blockId || '');
  return (refs || []).some(same) ? refs.filter((x) => !same(x)) : [...(refs || []), b];
}
// a template: {name, listId, dueOffset (days from the day applied, or null), items: [title | {title, est?, priority?}]} -> task data for each item
export function applyTemplate(tpl, { today, order = Date.now(), me }) {
  const due = tpl.dueOffset == null ? null : addDays(today, tpl.dueOffset);
  return (tpl.items || []).map((it, i) => { const o = typeof it === 'string' ? { title: it } : it;
    return { title: String(o.title).slice(0, 200), listId: tpl.listId || null, due, dueTime: null, startDate: null, repeat: null, priority: o.priority || 0, tags: [], est: o.est || null, dependsOn: [], subtasks: [], blockRefs: [], assignees: [], link: '', notes: '', done: false, doneAt: null, completedOn: null, doneBy: null, givenBy: null, order: order + i, addedOn: today, createdFrom: tpl.name }; });
}
export const templateFromTasks = (name, tasks, { listId, today }) => ({ name: String(name).trim().slice(0, 60), listId: listId || null, dueOffset: null, items: tasks.map((t) => ({ title: t.title, est: t.est || null, priority: t.priority || 0 })) , madeOn: today });
// a time typed in the sheet ("6pm", "18:00", "1830") -> "HH:MM" or null
export function parseTime(s) {
  const x = String(s || '').trim().toLowerCase(); if (!x) return '';
  let m = /^(\d{1,2})(?::|\.)?(\d{2})?\s*(am|pm)?$/.exec(x); if (!m) return null;
  let h = +m[1], mi = +(m[2] || 0); if (m[3]) { if (h < 1 || h > 12) return null; h = h % 12 + (m[3] === 'pm' ? 12 : 0); }
  if (h > 23 || mi > 59) return null; return String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0');
}
export { toMin };
