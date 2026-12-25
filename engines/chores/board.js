// The read side of Chores: the state built from the stored records and the board the widget draws, as pure functions (moved out of engine.js unchanged).
// The Today peek (features/chores/peek.js) loads this file alone, with `core` only; the engine adds the extras (stats, workload, rooms, people, the plan).
import { weekStartOf } from '../time/civil.js';
import { statusFor, nextDueFor, doneToday, isSnoozed, statusPillInfo, dueSorter, freqLabel, isCompletion, fmtShort, setNeedDue } from './rules.js';
import { needDates } from './need.js';
import { dueNow, byList } from './plan-lite.js';
import { normalizeLite } from './infer-lite.js';
import { inSeason, backOn } from './season-lite.js';

// the records -> the state (what load() returns). rotation: what a household without one gets (the engine passes newRotation; the peek has no use for it)
export function stateFrom({ rows, history, h, my, syncOf, today, newRotation, normalize = normalizeLite }) {
  const chores = rows.map(normalize).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  if (chores.some((c) => c.dueBy === 'room')) for (const [id, d] of needDates(chores, today)) setNeedDue(chores.find((c) => c.id === id), d);      // due by the room's meter
  const sync = { ...syncOf(), hold: h.hold || null };
  const act = chores.filter((c) => inSeason(c, today));   // a seasonal chore out of season rests: not due, not late, not counted (S.chores keeps it for lookups)
  return { chores, active: act, history: history.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id)), rotation: h.rotation || (newRotation ? newRotation() : null), hold: h.hold || null, hh: h, my, sync };
}
// one chore as a board row
export function rowMaker(S, { today, nowHM }) {
  const sync = S.sync, st = (c) => statusFor(c, today, sync);
  const row = (c) => { const rest = !inSeason(c, today), status = rest ? 'resting' : st(c), nd = rest ? null : nextDueFor(c, today); return { id: c.id, name: c.name, room: c.room || c.category, minutes: c.estimatedMinutes, effort: c.effort || 2, who: (c.assignedTo || [])[0] || null, assignedTo: c.assignedTo || [], status, nd, daysLate: status === 'overdue' ? Math.round((Date.parse(today) - Date.parse(nd)) / 86400000) : 0,
    dueTime: c.dueTime || null, plannedAt: c.plannedAt && c.plannedAt.date === today ? c.plannedAt.start : null, pill: rest ? { text: 'Resting until ' + fmtShort(backOn(c, today)), cls: 'plan' } : statusPillInfo(c, status, today, nowHM), season: c.season || null, weather: c.weather || null, proof: !!c.proof, links: c.links || [], sync: c.scheduleSync || null, passedBy: c.passedBy || null, moved: isSnoozed(c, today) ? c.snoozedUntil : null, freq: freqLabel(c), done: doneToday(c, today), steps: c.steps || (c.instructions ? c.instructions.split(' \u2192 ') : []), supplies: c.suppliesList || (c.supplies ? [c.supplies] : []), note: c.notes || null }; };
  return row;
}
// what the widget needs: my chores, the others', done today, moved, counts, this week, the whole list
export function boardCore(S, { who, today, people, nowHM }, row = rowMaker(S, { today, nowHM })) {
  const sync = S.sync, sorter = dueSorter(today, sync), st = (c) => statusFor(c, today, sync);
  const due = dueNow(S.active, today, sync).sort(sorter), own = (c, p) => (c.assignedTo || []).indexOf(p) !== -1;
  const doneList = S.history.filter((h) => isCompletion(h) && h.date === today).map((h) => ({ ...h, chore: S.chores.find((c) => c.id === h.choreId) || null }));
  const moved = S.active.filter((c) => isSnoozed(c, today) && !doneToday(c, today));
  const mineList = due.filter((c) => own(c, who)), others = due.filter((c) => !own(c, who));
  const wk0 = weekStartOf(today, 'mon'), week = Object.fromEntries(people.map((p) => [p, S.history.filter((h) => isCompletion(h) && h.date >= wk0 && byList(h).indexOf(p) !== -1).length]));
  return { today, who, people, mine: mineList.map(row), others: others.map(row), done: doneList, moved: moved.map(row),
    counts: { late: mineList.filter((c) => st(c) === 'overdue').length, today: mineList.filter((c) => st(c) === 'today').length, done: doneList.length, left: mineList.length }, week,
    all: S.chores.map(row), rotation: S.rotation, hold: S.hold };
}
