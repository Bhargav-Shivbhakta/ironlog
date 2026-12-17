// The fair-share view and fair rotation (chores-ten #3, AUT-054, DECISIONS "both must agree").
// Effort, not blame: a job counts as minutes x an effort factor. Load is what each person actually did over the last 4 weeks.
import { addDays } from '../time/civil.js';
import { CFG } from './config.js';
import { byList } from './plan.js';
import { isCompletion } from './rules.js';

export const weightOf = (c) => Math.round((c.estimatedMinutes || CFG.defaultMinutes) * (CFG.effort[c.effort || 2] || 1));
// what a completion is worth: the points saved with it, else the chore's current weight, else the default
export function pointsOf(h, byId) { if (typeof h.points === 'number') return h.points; const c = byId && byId[h.choreId]; return c ? weightOf(c) : weightOf({}); }

// who did how much between two dates (inclusive); a job done by two is split in half
export function loads(history, chores, people, from, to) {
  const byId = Object.fromEntries(chores.map((c) => [c.id, c])), out = Object.fromEntries(people.map((p) => [p, { points: 0, count: 0, minutes: 0 }]));
  for (const h of history) {
    if (!isCompletion(h) || h.date < from || h.date > to) continue;
    const who = byList(h).filter((n) => out[n]); if (!who.length) continue;
    const pts = pointsOf(h, byId), c = byId[h.choreId], mins = c ? c.estimatedMinutes || CFG.defaultMinutes : CFG.defaultMinutes;
    for (const n of who) { out[n].points += pts / who.length; out[n].count += 1 / who.length; out[n].minutes += mins / who.length; }
  }
  for (const n of people) { out[n].points = Math.round(out[n].points); out[n].count = Math.round(out[n].count * 10) / 10; out[n].minutes = Math.round(out[n].minutes); }
  return out;
}
// the 4-week view: totals, each person's share, and one bar group per week (oldest first)
export function share(history, chores, people, today, weeks = CFG.fair.weeks) {
  const from = addDays(today, -(weeks * 7 - 1)), tot = loads(history, chores, people, from, today), sum = people.reduce((s, p) => s + tot[p].points, 0);
  const rows = people.map((p) => ({ id: p, points: tot[p].points, minutes: tot[p].minutes, count: tot[p].count, share: sum ? tot[p].points / sum : 0 }));
  const wk = [];
  for (let w = weeks - 1; w >= 0; w--) { const to = addDays(today, -w * 7), f = addDays(to, -6), l = loads(history, chores, people, f, to), s = people.reduce((a, p) => a + l[p].points, 0); wk.push({ from: f, to, people: people.map((p) => ({ id: p, points: l[p].points, share: s ? l[p].points / s : 0 })) }); }
  const top = rows.slice().sort((a, b) => b.points - a.points)[0], gap = sum && rows.length > 1 ? (top.points - rows.slice().sort((a, b) => a.points - b.points)[0].points) / sum : 0;
  return { from, to: today, total: sum, rows, weeks: wk, even: gap <= CFG.insights.even, heaviest: sum ? top.id : null };
}
// "You 52%, Sam 48%" (names come from the caller: nameOf)
export function shareLine(s, me, nameOf = (x) => x) {
  if (!s.total) return 'Nothing done yet';
  return s.rows.slice().sort((a, b) => (a.id === me ? -1 : b.id === me ? 1 : 0)).map((r) => (r.id === me ? 'You' : nameOf(r.id)) + ' ' + Math.round(r.share * 100) + '%').join(' \u00b7 ');
}
// Who has the next turn: the person with less load; loads within 5% are a tie and the turn alternates (not the one who had the last turn).
export function nextTurn(people, load, lastTurn) {
  const pts = (p) => (load[p] ? load[p].points : 0), sorted = people.slice().sort((a, b) => pts(a) - pts(b) || people.indexOf(a) - people.indexOf(b));
  const lo = pts(sorted[0]), hi = pts(sorted[sorted.length - 1]);
  if (hi === 0 || (hi - lo) / hi <= CFG.fair.tieWithin) { const other = sorted.filter((p) => p !== lastTurn); return (other.length ? people.filter((p) => other.indexOf(p) !== -1) : people)[0]; }
  return sorted[0];
}
// the chore's own rotation, with fair rotation on: after a done or pass, the turn goes to nextTurn (a pass counts as the passer's turn)
export const fairAssignee = (chore, people, load, lastTurn) => { const m = (chore.rotationMembers || people).filter((p) => people.indexOf(p) !== -1); return m.length > 1 ? nextTurn(m, load, lastTurn) : null; };

// ---- the agreement: fair rotation starts only when every member accepts ----
export const newRotation = () => ({ mode: 'turns', proposedBy: null, proposedAt: null, accepted: {} });
export const isFair = (r) => !!r && r.mode === 'fair';
const known = (people, who) => people.indexOf(who) !== -1;
export function proposeFair(r, by, people, at) {
  if (!known(people, by)) return { error: 'not-in-household' };
  if (isFair(r)) return { error: 'already-fair' };
  return { rotation: { ...r, mode: 'turns', proposedBy: by, proposedAt: at, accepted: { [by]: true } } };
}
export function acceptFair(r, who, people) {
  if (!known(people, who)) return { error: 'not-in-household' };
  if (isFair(r)) return { error: 'already-fair' };
  if (!r.proposedBy) return { error: 'no-proposal' };
  const accepted = { ...r.accepted, [who]: true };
  return people.every((p) => accepted[p]) ? { rotation: { mode: 'fair', proposedBy: null, proposedAt: null, accepted }, started: true } : { rotation: { ...r, accepted }, started: false };
}
export const declineFair = (r) => ({ ...r, proposedBy: null, proposedAt: null, accepted: isFair(r) ? r.accepted : {} });
export const backToTurns = (r) => ({ mode: 'turns', proposedBy: null, proposedAt: null, accepted: {} });   // either person, at once
// "Swap turn" undo: the chore goes to the other member
export function swapTurn(chore) {
  const m = chore.rotationMembers || []; if (m.length < 2) return chore;
  const i = (m.indexOf((chore.assignedTo || [])[0]) + 1) % m.length;
  return { ...chore, rotationIndex: i, assignedTo: [m[i]] };
}
// the view each person may hide: their own choice, kept in their own settings
export const fairViewFor = (hidden, data) => (hidden ? { hidden: true } : { hidden: false, ...data });
