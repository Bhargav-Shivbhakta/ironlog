// Badges (rating 2026-12-25, Chores gap 10: Sweepy and OurHome have them): milestones each person earns from the chores they did, kept in history already, so
// nothing new is stored and an Undo of a tick takes its badge back. A helper's ticks (a child or a cleaner on a link) count under the helper's name. Pure.
import { addDays } from '../time/civil.js';
import { isCompletion } from './rules.js';
import { byList } from './plan-lite.js';

// [id, name, icon, how it is earned, what it counts, the number]
export const BADGES = [
  ['first', 'First chore', 'circle-check', 'Do a first chore', 'done', 1],
  ['ten', 'Ten done', 'star', 'Do 10 chores', 'done', 10],
  ['fifty', 'Fifty done', 'trophy', 'Do 50 chores', 'done', 50],
  ['hundred', 'A hundred done', 'trophy', 'Do 100 chores', 'done', 100],
  ['week', 'A week in a row', 'flame', 'Do a chore 7 days in a row', 'run', 7],
  ['month', 'A month in a row', 'flame', 'Do a chore 30 days in a row', 'run', 30],
  ['rooms', 'Every corner', 'home', 'Do chores in 5 different rooms', 'rooms', 5],
  ['team', 'Team player', 'heart-handshake', 'Share 5 chores with someone', 'shared', 5],
];
// the longest run of days in a row with a chore done
function longestRun(dates) {
  const s = [...new Set(dates)].sort(); let best = 0, run = 0, prev = null;
  for (const d of s) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return best;
}
// what one person has done: {done, run, rooms, shared}
export function countsOf(history, chores, person) {
  const mine = (history || []).filter((h) => isCompletion(h) && !h.undone && byList(h).indexOf(person) !== -1), byId = new Map((chores || []).map((c) => [c.id, c]));
  const rooms = new Set(mine.map((h) => { const c = byId.get(h.choreId); return c && (c.room || c.area); }).filter(Boolean));
  return { done: mine.length, run: longestRun(mine.map((h) => h.date)), rooms: rooms.size, shared: mine.filter((h) => byList(h).length > 1).length };
}
// -> {got: [{id, name, icon}], next: {id, name, icon, how, have, need} | null}
export function badgesOf(history, chores, person) {
  const n = countsOf(history, chores, person), got = [], open = [];
  for (const [id, name, icon, how, what, need] of BADGES) (n[what] >= need ? got : open).push({ id, name, icon, how, have: Math.min(n[what], need), need });
  const next = open.sort((a, b) => b.have / b.need - a.have / a.need)[0] || null;      // the one closest to done
  return { got: got.map(({ id, name, icon }) => ({ id, name, icon })), next, counts: n };
}
