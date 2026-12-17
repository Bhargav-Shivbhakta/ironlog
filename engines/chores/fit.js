// AUT-052 chores fitted into free time, the morning list (chores-ten #2) and "Can't do it" in three ready choices (AUT-053).
// Free slots come from Schedule (the caller passes them); nothing here reads or writes data.
import { addDays } from '../time/civil.js';
import { CFG } from './config.js';
import { statusFor, doneToday, isSnoozed, nextDueFor, fmtTime12 } from './rules.js';
import { dueNow } from './plan.js';
import { toMin, fromMin } from './remind.js';
import { weightOf } from './fair.js';

const mins = (c) => c.estimatedMinutes || CFG.fit.defaultMinutes;
export const whenPhrase = (hhmm) => { const m = toMin(hhmm); return m < 11 * 60 ? 'this morning' : m < 14 * 60 ? 'after lunch' : m < 17 * 60 ? 'this afternoon' : 'this evening'; };

// slots: [{start:'HH:MM', end:'HH:MM'}] -> minute pairs inside waking hours, from `from` on, earliest first
export function openSlots(slots, from, wake = CFG.fit.wake, sleep = CFG.fit.sleep) {
  const lo = Math.max(toMin(wake), from || 0), hi = toMin(sleep);
  return slots.map((s) => [Math.max(lo, toMin(s.start)), Math.min(hi, toMin(s.end))]).filter((s) => s[1] - s[0] > 0).sort((a, b) => a[0] - b[0]);
}
export function firstSlot(slots, minutes, from, opts = {}) {
  const gap = CFG.fit.gap; for (const s of openSlots(slots, from, opts.wake, opts.sleep)) if (s[1] - s[0] >= minutes) return { start: fromMin(s[0]), end: fromMin(s[0] + minutes), gap };
  return null;
}
// chores yours (or given), due now and not yet planned -> one time each in your free slots; those that do not fit are `left`
export function fitIntoFreeTime(chores, { who, today, nowMin = 0, freeSlots, sync, wake, sleep }) {
  const cand = dueNow(chores, today, sync).filter((c) => (c.assignedTo || []).indexOf(who) !== -1 && !(c.plannedAt && c.plannedAt.date === today))
    .sort((a, b) => (statusFor(a, today, sync) === 'overdue' ? 0 : 1) - (statusFor(b, today, sync) === 'overdue' ? 0 : 1) || (a.dueTime || '99:99').localeCompare(b.dueTime || '99:99') || mins(a) - mins(b) || a.id.localeCompare(b.id));
  const segs = openSlots(freeSlots, nowMin, wake, sleep).map((s) => s.slice()), placed = [], left = [];
  for (const c of cand) {
    const m = mins(c), by = c.dueTime ? toMin(c.dueTime) : null;
    let i = segs.findIndex((s) => s[1] - s[0] >= m && (by == null || s[0] + m <= by));      // in time for its own time if possible
    let late = false; if (i < 0) { i = segs.findIndex((s) => s[1] - s[0] >= m); late = by != null && i >= 0; }
    if (i < 0) { left.push(c.id); continue; }
    const s = segs[i], start = s[0]; s[0] += m + CFG.fit.gap;
    placed.push({ choreId: c.id, start: fromMin(start), end: fromMin(start + m), minutes: m, late });
  }
  placed.sort((a, b) => a.start.localeCompare(b.start));
  const total = placed.reduce((s, p) => s + p.minutes, 0);
  return { placed, left, minutes: total, line: placed.length ? placed.length + (placed.length === 1 ? ' chore, ' : ' chores, ') + total + ' min, fits ' + whenPhrase(placed[0].start) : '' };
}
export const applyPlanned = (chore, p, today) => ({ ...chore, plannedAt: { date: today, start: p.start, end: p.end } });
export const clearPlanned = (chore) => { const c = { ...chore }; delete c.plannedAt; return c; };

// The morning list for one person: what is due today, who has what, split fairly when fair rotation is on.
// load: points per person over 4 weeks ({id: {points}}); a chore shared by both (or by nobody) goes to whoever is lighter, the heaviest first.
export function morningList(chores, { who, people, today, sync, fairOn = false, load = {}, freeSlots = null, nowMin = 0 }) {
  const due = dueNow(chores, today, sync).filter((c) => !isSnoozed(c, today)), assign = {};
  const have = Object.fromEntries(people.map((p) => [p, due.filter((c) => (c.assignedTo || []).length === 1 && c.assignedTo[0] === p).reduce((s, c) => s + weightOf(c), 0)]));
  if (fairOn) {
    const free = due.filter((c) => (c.assignedTo || []).length !== 1 || people.indexOf(c.assignedTo[0]) === -1).sort((a, b) => weightOf(b) - weightOf(a) || a.id.localeCompare(b.id));
    for (const c of free) {
      const cands = (c.assignedTo || []).length > 1 ? c.assignedTo.filter((p) => people.indexOf(p) !== -1) : people;
      const p = cands.slice().sort((a, b) => (have[a] + ((load[a] || {}).points || 0)) - (have[b] + ((load[b] || {}).points || 0)) || people.indexOf(a) - people.indexOf(b))[0];
      assign[c.id] = p; have[p] += weightOf(c);
    }
  }
  const owner = (c) => assign[c.id] || ((c.assignedTo || []).length === 1 ? c.assignedTo[0] : (c.assignedTo || []).indexOf(who) !== -1 ? who : null);
  const mine = due.filter((c) => owner(c) === who), split = Object.fromEntries(people.map((p) => [p, due.filter((c) => owner(c) === p).length]));
  const minutes = mine.reduce((s, c) => s + mins(c), 0);
  const fit = freeSlots ? fitIntoFreeTime(mine.map((c) => ({ ...c, assignedTo: [who] })), { who, today, nowMin, freeSlots, sync }) : null;
  return { mine: mine.map((c) => c.id), assign, split, minutes, count: mine.length, fit, line: mine.length ? mine.length + (mine.length === 1 ? ' chore, ' : ' chores, ') + minutes + ' min' + (fit && fit.placed.length === mine.length ? ', fits ' + whenPhrase(fit.placed[0].start) : '') : '' };
}

// ---- Can't do it right now: three ready choices, best first ----
// ctx: {who, partner, today, nowMin, freeSlots, minutesLeft: {[person]: minutes due today}}
export function cantDoChoices(chore, ctx) {
  const slot = ctx.freeSlots ? firstSlot(ctx.freeSlots, mins(chore), ctx.nowMin) : null;
  const next = slot ? { id: 'slot', label: 'Today at ' + fmtTime12(slot.start), plannedAt: { date: ctx.today, start: slot.start, end: slot.end } } : { id: 'tomorrow', label: 'Tomorrow', days: 1 };
  const pass = ctx.partner ? { id: 'pass', label: 'Pass to ' + (ctx.partnerName || ctx.partner), to: ctx.partner } : null;
  const skip = { id: 'skip', label: 'Skip this time', until: skipUntil(chore, ctx.today) };
  const left = ctx.minutesLeft || {}, partnerLighter = pass && (left[ctx.who] || 0) - (left[ctx.partner] || 0) >= 20;
  const list = partnerLighter ? [pass, next, skip] : chore.freqType === 'daily' ? [next, skip, pass] : [next, pass, skip];
  return list.filter(Boolean);
}
// "skip this time": it comes back at its next regular turn, as if it had been done today (but nothing is logged as done)
export function skipUntil(chore, today) { const nd = chore.freqType === 'asNeeded' ? null : nextDueFor({ ...chore, lastCompleted: today, snoozedUntil: null, dueOverride: null }, today); return nd || addDays(today, 7); }
export const applySkip = (chore, today) => ({ ...chore, snoozedUntil: skipUntil(chore, today) });
void doneToday;
