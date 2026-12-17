// Task rules ported from assets/todo-core.js (golden tests run the live functions on the same inputs): waiting on other tasks, which tasks a view shows,
// the "smart" order, who a task belongs to, the tasks you add most, the week load, the longest chain. Pure; dates are keys; tasks are plain objects.
import { addDays, daysBetween } from './dates.js';

const byId = (all, id) => { for (const t of all) if (t.id === id) return t; return null; };
export { byId };
export const openDeps = (t, all) => (t.dependsOn || []).map((d) => byId(all, d)).filter((d) => d && !d.done);
export const isBlocked = (t, all) => openDeps(t, all).length > 0;
export const unlocks = (t, all) => all.filter((x) => !x.done && (x.dependsOn || []).includes(t.id)).length;
function reaches(all, from, target, seen = {}) {
  if (from === target) return true; if (seen[from]) return false; seen[from] = 1;
  const t = byId(all, from); return !!t && (t.dependsOn || []).some((d) => reaches(all, d, target, seen));
}
// would "task waits on needs" make a loop?
export const wouldLoop = (all, task, needs) => task === needs || reaches(all, needs, task);
export function level(all, id, memo = {}, seen = {}) {
  if (memo[id] != null) return memo[id]; if (seen[id]) return 0; seen[id] = 1;
  const t = byId(all, id); let l = 0;
  if (t) for (const d of t.dependsOn || []) if (byId(all, d)) l = Math.max(l, level(all, d, memo, seen) + 1);
  memo[id] = l; return l;
}
// longest chain of open tasks (ids), for the order map
export function longest(all) {
  const best = {};
  function L(id, seen = {}) {
    if (best[id]) return best[id]; if (seen[id]) return 1; seen[id] = 1;
    const t = byId(all, id); let m = 0;
    if (t) for (const d of t.dependsOn || []) { const x = byId(all, d); if (x && !x.done) m = Math.max(m, L(d, seen)); }
    return (best[id] = m + 1);
  }
  let end = null, mx = 0;
  for (const t of all.filter((x) => !x.done)) { const v = L(t.id); if (v > mx) { mx = v; end = t.id; } }
  const p = []; let cur = end;
  while (cur) {
    p.unshift(cur); const t = byId(all, cur); let c = null, cm = 0;
    for (const d of (t && t.dependsOn) || []) { const x = byId(all, d); if (x && !x.done && (best[d] || 0) > cm) { cm = best[d]; c = d; } }
    cur = c;
  }
  return mx >= 2 ? p : [];
}
// items are {t, sh}: sh = lives in the household space. Whose it is, from my side: 'mine' | 'theirs' (given to someone else) | 'shared'
export const view = (personal, shared) => [...(personal || []).map((t) => ({ t, sh: false })), ...(shared || []).map((t) => ({ t, sh: true }))];
export function owner(item, me) {
  const t = item.t, a = t.a !== undefined ? (t.a ? [t.a] : []) : t.assignees || [];
  if (!item.sh) return 'mine';
  if (a.length && !a.includes(me)) return 'theirs';
  if (a.length && a.includes(me)) return 'mine';
  return 'shared';
}
// S = {future: show tasks that start later, range: 'week' to include the next 7 days, hp: show high priority with no date, nodate: show tasks with no date}
export function showDue(t, today, S) {
  if (t.done) return false;
  if (t.startDate && t.startDate > today && !S.future) return false;
  if (t.due) return t.due <= today || (S.range === 'week' && t.due <= addDays(today, 7));
  if (t.startDate === today) return true;
  if ((t.priority || 0) > 0 && S.hp) return true;
  return (!!S.nodate && !t.startDate) || (!!S.nodate && t.startDate <= today);
}
// "smart" order: late and urgent first, then what unlocks others, then sooner
export function score(item, all, today) {
  const t = item.t; let s = 0;
  if (t.due && t.due < today) s += 60 + Math.min(30, daysBetween(t.due, today) * 3);
  else if (t.due === today) s += 40;
  else if (t.due) s += Math.max(0, 20 - daysBetween(today, t.due) * 3);
  s += (t.priority || 0) * 14; s += unlocks(t, all) * 9;
  if (t.dueTime && t.due === today) s += Math.max(0, 8 - Math.floor((parseInt(t.dueTime, 10) || 12) / 3));
  return s;
}
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export function sortItems(list, mode, all, today) {
  const a = list.slice();
  if (mode === 'time') a.sort((x, y) => cmp(x.t.due || '9999', y.t.due || '9999') || cmp(x.t.dueTime || '99:99', y.t.dueTime || '99:99') || (y.t.priority || 0) - (x.t.priority || 0));
  else if (mode === 'priority') a.sort((x, y) => (y.t.priority || 0) - (x.t.priority || 0) || cmp(x.t.due || '9999', y.t.due || '9999') || cmp(x.t.dueTime || '99:99', y.t.dueTime || '99:99'));
  else a.sort((x, y) => score(y, all, today) - score(x, all, today) || cmp(x.t.dueTime || '99:99', y.t.dueTime || '99:99'));
  return a;
}
// the tasks you add most, with the day you usually pick, for the "Often" chips
export function often(all, n = 6) {
  const by = {};
  for (const it of all) {
    const t = it.t; if (!t.title) continue; const k = t.title.trim().toLowerCase(); if (k.length < 3) continue;
    const b = (by[k] = by[k] || { title: t.title.trim(), n: 0, wd: {}, a: {}, sh: 0, nod: 0, pri: {} }); b.n++;
    if (t.due) { const d = dowOf(t.due); b.wd[d] = (b.wd[d] || 0) + 1; } else b.nod++;
    const a = t.a !== undefined ? t.a : (t.assignees || [])[0]; if (a) b.a[a] = (b.a[a] || 0) + 1;
    if (it.sh) b.sh++; b.pri[t.priority || 0] = (b.pri[t.priority || 0] || 0) + 1;
  }
  const top = (o) => { let k = null, m = 0; for (const x of Object.keys(o)) if (o[x] > m) { m = o[x]; k = x; } return [k, m]; };
  return Object.values(by).filter((b) => b.n >= 2).sort((x, y) => y.n - x.n).slice(0, n).map((b) => {
    const [wd, mx] = top(b.wd), consistent = wd != null && mx / b.n >= 0.6, [a, ma] = top(b.a), [pri] = top(b.pri);
    return { title: b.title, n: b.n, wd: consistent ? +wd : null, who: ma / b.n >= 0.6 ? a : null, shared: b.sh / b.n >= 0.6, pri: pri == null ? 0 : +pri, nodate: b.nod / b.n >= 0.6 && !consistent };
  });
}
import { weekday } from './dates.js';
const dowOf = weekday;
// open tasks due on each of the next `days` days (today counts everything up to today)
export const load = (all, today, days) => Array.from({ length: days }, (_, i) => { const d = addDays(today, i); return { date: d, n: all.filter((it) => !it.t.done && (i === 0 ? it.t.due && it.t.due <= d : it.t.due === d)).length }; });
