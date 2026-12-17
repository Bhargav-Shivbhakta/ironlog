// The completion log (CHR-090..095): filter, 9-week activity heat map, edit and delete helpers, and the backup file. From apps/chores.html (renderHistory, activityHeatmapHtml, exportBackup, removePerson).
import { addDays, weekday } from '../time/civil.js';
import { isCompletion, fmtShort } from './rules.js';
import { recalcLastCompleted } from './actions.js';
import { byList } from './plan.js';

// q: text; person: 'all' or a name; from, to: dates (inclusive, empty = open)
export function filterLog(history, { q = '', person = 'all', from = '', to = '' } = {}) {
  const needle = q.toLowerCase();
  return history.filter((h) => {
    const searchOk = !needle || (h.task + ' ' + (h.by || '') + ' ' + (h.notes || '') + ' ' + (h.reason || '')).toLowerCase().indexOf(needle) !== -1;
    const personOk = person === 'all' || String(h.by || '').indexOf(person) !== -1 || h.to === person;
    return searchOk && personOk && (!from || h.date >= from) && (!to || h.date <= to);
  });
}
// weeks x 7 cells ending today, starting on a Sunday; level 0..4 as the app's colours
export function heatmap(history, today, weeks = 9) {
  const start = addDays(today, -(weekday(today) + 7 * (weeks - 1))), counts = {};
  history.forEach((h) => { if (isCompletion(h)) counts[h.date] = (counts[h.date] || 0) + 1; });
  const cells = [];
  for (let d = start; d <= today; d = addDays(d, 1)) { const c = counts[d] || 0; cells.push({ date: d, count: c, level: c === 0 ? 0 : c === 1 ? 1 : c === 2 ? 2 : c <= 4 ? 3 : 4, title: fmtShort(d) + ': ' + c + ' completed' }); }
  return { start, weeks, cells };
}
// edit one record: only date, note, rating (completions) and who. Returns the new history and the chore whose lastCompleted must follow.
export function editEntry(history, id, f) {
  const h = history.find((x) => x.id === id); if (!h) return null;
  const e = { ...h };
  if (f.date) e.date = f.date;
  if ('at' in f && !e.kind) e.at = /^\d\d:\d\d$/.test(f.at || '') ? f.at : null;
  if ('notes' in f) e.notes = (f.notes || '').trim() || null;
  if (!e.kind && 'rating' in f) e.rating = f.rating || null;
  if (f.by && !e.kind) { e.doers = Array.isArray(f.by) ? f.by.slice() : [f.by]; e.by = e.doers.join(' & '); }
  return { entry: e, history: history.map((x) => (x.id === id ? e : x)).sort((a, b) => b.date.localeCompare(a.date)) };
}
export const afterEdit = (chores, history, entry) => { const c = chores.find((x) => (entry.choreId ? x.id === entry.choreId : x.name === entry.task)); return c && !entry.kind ? recalcLastCompleted(c, history) : null; };

// leaving the household: their chores move to `fallback` unless shared; a rotation left with fewer than two members stops (removePerson)
export function reassignFrom(chores, name, fallback) {
  return chores.filter((c) => (c.assignedTo || []).indexOf(name) !== -1).map((c) => {
    const o = { ...c, assignedTo: c.assignedTo.filter((x) => x !== name) };
    if (!o.assignedTo.length) o.assignedTo = [fallback];
    if (o.rotationMembers) { o.rotationMembers = o.rotationMembers.filter((x) => x !== name); if (o.rotationMembers.length < 2) { o.rotationEnabled = false; o.rotationMembers = []; } }
    return o;
  });
}
// the backup file (same shape the app has always written, version 4) and what a restore will do
export const buildExport = (chores, history, people, today) => ({ app: 'Household Chores', version: 4, exportedAt: today, chores, history, people });
export const exportName = (today) => 'household-chores-backup-' + today + '.json';
export const personCount = (history, name) => history.filter((h) => isCompletion(h) && byList(h).indexOf(name) !== -1).length;

// completions per person per week, oldest first, for the consistency chart (CHR-090); weeks start Monday; a job done by two counts once for each
export function weeklyCounts(history, people, today, weeks = 8) {
  const mon = addDays(today, -((weekday(today) + 6) % 7)), out = [];
  for (let w = weeks - 1; w >= 0; w--) { const from = addDays(mon, -7 * w), to = addDays(from, 6), counts = Object.fromEntries(people.map((p) => [p, 0]));
    history.forEach((h) => { if (isCompletion(h) && h.date >= from && h.date <= to) byList(h).forEach((n) => { if (n in counts) counts[n]++; }); });
    out.push({ from, to, counts, total: Object.values(counts).reduce((a, b) => a + b, 0) }); }
  return out;
}
