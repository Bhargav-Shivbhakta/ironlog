// "I have N minutes" plan, room health, today's numbers and per-person stats. Ported from apps/chores.html
// (buildSmartPlan, roomHealthData, computeStats, personStats, the workload card of renderToday).
import { addDays } from '../time/civil.js';
import { CFG } from './config.js';
import { statusFor, doneToday, isCompletion } from './rules.js';
import { inferCategory } from './infer.js';

// who did a completion: new records hold `doers` (an array), old ones the text 'A & B' in `by`
export const byList = (h) => (Array.isArray(h.doers) ? h.doers : Array.isArray(h.by) ? h.by : String(h.by == null ? '' : h.by).split(' & ').map((s) => s.trim()).filter(Boolean));
export const didIt = (h, name) => byList(h).indexOf(name) !== -1;
export const isMine = (c, who) => (c.assignedTo || []).indexOf(who) !== -1;
const mins = (c) => c.estimatedMinutes || CFG.defaultMinutes;

export function dueNow(chores, today, sync) {
  return chores.filter((c) => !doneToday(c, today) && ['overdue', 'today'].indexOf(statusFor(c, today, sync)) !== -1);
}
// who's list first, overdue before due today, short jobs before long; if nothing is theirs, anyone's; if nothing fits, the shortest one
export function buildSmartPlan(chores, minutes, who, today, sync) {
  const due = dueNow(chores, today, sync);
  let pool = due.filter((c) => c.assignedTo.indexOf(who) !== -1);
  if (!pool.length) pool = due.slice();
  const score = (c) => (statusFor(c, today, sync) === 'overdue' ? 100 : 50) + (c.assignedTo.indexOf(who) !== -1 ? 20 : 0) - mins(c) / 10;
  pool.sort((a, b) => score(b) - score(a));
  const picked = []; let used = 0;
  pool.forEach((c) => { const m = mins(c); if (used + m <= minutes) { picked.push(c); used += m; } });
  if (!picked.length && pool.length) { const smallest = pool.slice().sort((a, b) => mins(a) - mins(b))[0]; picked.push(smallest); used = mins(smallest); }
  return { tasks: picked, used };
}
export function roomHealthData(chores, today, sync) {
  const cats = ['Kitchen', 'Bathroom', 'Laundry', 'Cleaning', 'Shopping', 'Home'];
  return cats.map((name) => {
    const items = chores.filter((c) => (c.category || inferCategory(c.name)) === name);
    const overdue = items.filter((c) => statusFor(c, today, sync) === 'overdue').length, due = items.filter((c) => statusFor(c, today, sync) === 'today').length;
    const level = overdue ? 'urgent' : due ? 'due' : 'fresh', score = overdue ? Math.max(12, 45 - overdue * 8) : due ? 68 : 94;
    return { name, count: items.length, level, score, label: overdue ? overdue + ' overdue' : due ? due + ' due' : 'Fresh' };
  }).filter((x) => x.count);
}
export function computeStats(chores, history, who, today, sync) {
  const mine = chores.filter((c) => isMine(c, who) && !doneToday(c, today));
  const dueToday = mine.filter((c) => statusFor(c, today, sync) === 'today').length, overdue = mine.filter((c) => statusFor(c, today, sync) === 'overdue').length;
  const last7 = history.filter((h) => isCompletion(h) && h.date >= addDays(today, -6) && didIt(h, who)).length;
  const minutes = mine.filter((c) => ['today', 'overdue'].indexOf(statusFor(c, today, sync)) !== -1).reduce((s, c) => s + mins(c), 0);
  return { dueToday, overdue, last7, minutes };
}
const RATING_SCORE = { good: 3, ok: 2, poor: 1 };
export function personStats(name, chores, history, today) {
  const mine = history.filter((h) => isCompletion(h) && didIt(h, name));
  const last30 = mine.filter((h) => h.date >= addDays(today, -29)).length;
  let streak = 0, cursor = today;
  for (let i = 0; i < 60; i++) {
    if (mine.some((h) => h.date === cursor)) streak++; else if (cursor !== today) break;
    cursor = addDays(cursor, -1);
  }
  const assignedCount = chores.filter((c) => c.assignedTo.indexOf(name) !== -1).length;
  const rated = mine.filter((h) => h.rating), ratingCounts = { good: 0, ok: 0, poor: 0 };
  const avgScore = rated.length ? rated.reduce((s, h) => s + RATING_SCORE[h.rating], 0) / rated.length : null;
  rated.forEach((h) => { ratingCounts[h.rating]++; });
  return { last30, streak, assignedCount, avgScore, ratingCounts, ratedCount: rated.length };
}
// Today's workload card: minutes due per person (a shared chore is split between those it is assigned to)
export function workload(chores, people, today, sync) {
  const due = dueNow(chores, today, sync);
  return people.map((p) => ({ name: p, minutes: due.filter((c) => c.assignedTo.indexOf(p) !== -1).reduce((s, c) => s + Math.ceil(mins(c) / Math.max(1, c.assignedTo.length)), 0) }));
}
