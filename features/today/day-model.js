// Today's cards, pure: what goes in the morning pick, Needs you, the capacity warning, the health strip, the evening review and
// the weekly recap (docs/product/today-ten.md D-04, D-05, D-07, D-08, D-09, D-14, D-18). Data comes from day-cards.js.
import { timeText } from '../../core/ui/time-text.js';
const day = (key) => Date.parse(key + 'T00:00:00Z') / 864e5;
export const addDays = (key, n) => new Date((day(key) + n) * 864e5).toISOString().slice(0, 10);
export const lateDays = (due, today) => (due ? Math.round(day(today) - day(due)) : 0);
const lateWords = (n) => (n === 1 ? 'From yesterday' : `${n} days late`);
const open = (tasks) => tasks.filter((t) => !t.done && !t.deleted);
const mineOf = (tasks, me) => tasks.filter((t) => !(t.assignees || []).length || t.assignees.includes(me));

// -> [{key, kind, id, title, why, score}] ranked, mine only
export function candidates({ tasks = [], chores = [], bills = [], blocks = [], me, today }) {
  const out = [];
  for (const t of mineOf(open(tasks), me)) {
    if (!t.due || t.due > today) continue;
    const late = lateDays(t.due, today), p = t.priority || 0;
    out.push({ key: 'task:' + t.id, kind: 'task', id: t.id, title: t.title, why: late ? lateWords(late) : 'Due today', score: (late ? 80 + Math.min(late, 9) : 60) + p * 5 });
  }
  for (const b of bills) if (!b.paid && b.due <= today) out.push({ key: 'bill:' + b.id, kind: 'bill', id: b.id, title: 'Pay ' + b.name, why: b.due < today ? 'Bill overdue' : 'Bill due today', score: b.due < today ? 100 : 70 });
  for (const c of chores) if (!c.who || c.who === me) out.push({ key: 'chore:' + c.id, kind: 'chore', id: c.id, title: c.title, why: c.late ? `${c.late} ${c.late === 1 ? 'day' : 'days'} late` : 'Chore today', score: 50 + Math.min(c.late || 0, 9) });
  for (const b of blocks) if (!b.done && b.link) out.push({ key: 'block:' + b.id, kind: 'block', id: b.id, title: b.title, why: 'On your plan at ' + timeText(b.startHM), score: 40 });
  return out.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
}
export const morningPick = (list, dropped = [], n = 5) => list.filter((c) => !dropped.includes(c.key)).slice(0, n);
// the confirmed picks with what has happened to each: gone from the open list = done
export function pickState(picks, list, doneKeys = []) {
  const byKey = new Map(list.map((c) => [c.key, c]));
  return picks.map((p) => ({ ...p, done: doneKeys.includes(p.key) || !byKey.has(p.key) }));
}

// Needs you: overdue across apps (unfinished tasks roll over into it and stay until done or moved) and tasks the partner gave me today
export function needsYou({ tasks = [], chores = [], bills = [], me, partner, partnerName = 'your partner', today }) {
  const out = [];
  for (const b of bills) if (!b.paid && b.due < today) out.push({ kind: 'bill', id: b.id, title: b.name, why: 'Bill overdue' });
  for (const t of mineOf(open(tasks), me)) {
    const late = lateDays(t.due, today), given = partner && t.givenBy === partner && (t.assignees || []).includes(me);
    if (t.due && late > 0) out.push({ kind: 'task', id: t.id, title: t.title, why: lateWords(late), late });
    else if (given && (!t.due || t.due <= today)) out.push({ kind: 'task', id: t.id, title: t.title, why: 'From ' + partnerName, late: 0 });
  }
  for (const c of chores) if (c.late > 0 && (!c.who || c.who === me)) out.push({ kind: 'chore', id: c.id, title: c.title, why: `${c.late} ${c.late === 1 ? 'day' : 'days'} late` });
  return out;
}

// one card only per item: what the morning pick lists is not listed again under Needs you
export const withoutPicks = (needs, picks) => needs.filter((n) => !picks.some((p) => p.kind === n.kind && p.id === n.id));

// planned minutes of today's unplaced tasks against the open time left. free: [{start, end}] minutes. -> null, or what to move
export const DEFAULT_MINUTES = 30;
export function capacity({ tasks = [], free = [], now = 0, me, today }) {
  const due = mineOf(open(tasks), me).filter((t) => t.due && t.due <= today && !(t.blockRefs || []).length);
  const planned = due.reduce((n, t) => n + (t.est || DEFAULT_MINUTES), 0);
  const openTime = free.reduce((n, s) => n + Math.max(0, s.end - Math.max(s.start, now)), 0);
  if (planned <= openTime || due.length < 2) return null;
  const order = [...due].sort((a, b) => (a.priority || 0) - (b.priority || 0) || (a.dueTime ? 1 : 0) - (b.dueTime ? 1 : 0) || (b.est || DEFAULT_MINUTES) - (a.est || DEFAULT_MINUTES));
  const move = []; let left = planned;
  for (const t of order) { if (left <= openTime || move.length >= due.length - 1) break; move.push(t); left -= t.est || DEFAULT_MINUTES; }
  return { planned, open: openTime, move: move.map((t) => ({ id: t.id, title: t.title, due: t.due })) };
}

export function review({ tasks = [], me, today }) {
  const mine = mineOf(tasks.filter((t) => !t.deleted), me);
  const done = mine.filter((t) => t.done && String(t.completedOn || '').slice(0, 10) === today).length;
  const left = mine.filter((t) => !t.done && t.due && t.due <= today);
  return { done, total: done + left.length, left: left.map((t) => ({ id: t.id, title: t.title, due: t.due })) };
}

// samples: [{type, value, start, receivedAt}] (healthInbox). -> the latest day of each, and when it arrived
export function health(samples = [], dayOf = (ms) => new Date(ms).toISOString().slice(0, 10)) {
  const last = (type) => samples.filter((s) => s.type === type).sort((a, b) => b.start - a.start)[0];
  const sumDay = (type) => { const l = last(type); if (!l) return null; const d = dayOf(l.start); return samples.filter((s) => s.type === type && dayOf(s.start) === d).reduce((n, s) => n + s.value, 0); };
  const steps = sumDay('steps'), sleep = sumDay('sleepMinutes'), weight = last('weightKg')?.value ?? null;
  const at = Math.max(0, ...samples.map((s) => s.receivedAt || 0));
  return steps == null && sleep == null && weight == null ? null : { steps, sleep, weight, at };
}

export const weekStart = (today) => addDays(today, -((new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7));
export function recap({ tasks = [], choreDays = [], workoutDays = [], today }) {
  const from = weekStart(today), inWeek = (d) => d && d.slice(0, 10) >= from && d.slice(0, 10) <= today;
  const byDay = Array(7).fill(0); const count = (d) => { byDay[Math.round(day(d.slice(0, 10)) - day(from))]++; };
  let done = 0, chores = 0, workouts = 0;
  for (const t of tasks) if (!t.deleted && t.done && inWeek(String(t.completedOn || ''))) { done++; count(t.completedOn); }
  for (const d of choreDays) if (inWeek(d)) { chores++; count(d); }
  for (const d of workoutDays) if (inWeek(d)) { workouts++; count(d); }
  const total = done + chores + workouts, best = byDay.indexOf(Math.max(...byDay));
  const parts = [done && `${done} ${done === 1 ? 'task' : 'tasks'}`, workouts && `${workouts} ${workouts === 1 ? 'workout' : 'workouts'}`, chores && `${chores} ${chores === 1 ? 'chore' : 'chores'}`].filter(Boolean);
  const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  return { byDay, total, text: total ? `You finished ${parts.join(', ').replace(/, ([^,]*)$/, ' and $1')}. Best day: ${names[best]}.` : 'Nothing finished yet this week.' };
}

// Hide private details: money and body weight in any text
export const PRIVATE = /(?:[$€£₹]\s?\d[\d.,]*)|(?:\b\d[\d.,]*\s?(?:kg|lbs?)\b)/g;
export const scrub = (text) => String(text).replace(PRIVATE, '•••');
