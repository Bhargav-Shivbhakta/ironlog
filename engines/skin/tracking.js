// Nightly check-in, weekly check-in and reviews. Ported from the live app (trackSave in skin-core.js, dueNote, reaction rules, monthly review save).
import { daysBetween, addDays, weekStart as weekKey } from './civil.js';

export const FEELS = ['better', 'same', 'worse'];
export const REACTIONS = ['No reaction', 'Mild dryness', 'Redness', 'Peeling', 'Burning', 'More bumps', 'Irritation', 'Other'];
export const CONCERNING = ['Burning', 'Redness', 'Peeling', 'Other'];        // the live list: these show the "stop and get advice" line
export const concerning = (reactions) => (reactions || []).some((r) => CONCERNING.includes(r));
// "No reaction" clears the others; any other reaction clears "No reaction" (the live reaction chips)
export function toggleReaction(list, r) {
  const a = (list || []).slice(), i = a.indexOf(r);
  if (i >= 0) { a.splice(i, 1); return a; }
  if (r === 'No reaction') return ['No reaction'];
  const j = a.indexOf('No reaction'); if (j >= 0) a.splice(j, 1); a.push(r); return a;
}
// one night's record: scale answers as strings, the overall feeling, reactions, one observation, saved time (the live trackSave)
export function trackSave(log, date, vals, overall, reactions, observation, nowIso) {
  const rec = log[date] || {};
  for (const k of Object.keys(vals || {})) rec[k] = String(vals[k]);
  if (overall) rec.overall = overall;
  if (observation != null) rec.observation = observation;
  rec.reactions = reactions || []; rec.savedAt = nowIso; log[date] = rec; return rec;
}
export const savedCount = (log) => Object.keys(log).filter((d) => log[d] && log[d].savedAt).length;
export const feelCount = (log, feel) => Object.keys(log).filter((d) => log[d] && log[d].overall === feel).length;
// weekly counts (an entry {date, value}); due again after `interval` days (the live dueIn and dueNote)
export function dueIn(arr, interval, today) {
  const last = (arr || []).length ? arr[arr.length - 1] : null;
  if (!last) return { never: true, due: true, since: null, left: 0 };
  const since = daysBetween(last.date, today); return { never: false, due: since >= interval, since, left: Math.max(0, interval - since) };
}
export function dueText(arr, interval, label, today) {
  const last = (arr || []).length ? arr[arr.length - 1] : null;
  if (!last) return 'Not logged yet — log your first ' + label + '.';
  const since = daysBetween(last.date, today);
  if (since >= interval) return 'Due now — last logged ' + since + ' days ago.';
  return 'Logged ' + since + ' day' + (since === 1 ? '' : 's') + ' ago. Next due in ' + (interval - since) + ' day' + (interval - since === 1 ? '' : 's') + '.';
}
// the weekly review: one note per week, the week starting Sunday (live weekStartFor)
export { weekKey };          // the week's Sunday (civil.js weekStart)
export const saveWeekly = (reviews, date, w) => { reviews[weekKey(date)] = { improved: String(w.improved || '').trim(), unc: String(w.unc || '').trim(), spots: Number(w.spots) || 0, savedAt: w.savedAt || null }; return reviews; };
// month review: each field Better / Same / Worse, a score 0..10, a note
export const saveReview = (reviews, key, results, score, note) => { reviews[key] = { results: results || {}, score: Math.max(0, Math.min(10, Number(score) || 0)), note: String(note || '').trim() }; return reviews; };
// the trend of one scale metric over the tracked nights: [{d, v}] oldest first (renderChart)
export function series(log, metric) { return Object.keys(log).sort().filter((d) => log[d][metric] != null && log[d][metric] !== '').map((d) => ({ d, v: Number(log[d][metric]) })); }
// the weekly review draft (one tap to save): counts from the week's data, in plain words, no verdict
export function weeklyDraft({ doneDays, plannedDays, feels, spots, lastSpots, missed }) {
  const parts = [];
  if (plannedDays) parts.push('You finished the routine on ' + doneDays + ' of ' + plannedDays + ' days.');
  const b = feels && feels.better, w = feels && feels.worse;
  if (b || w) parts.push(b >= w ? 'Skin felt better on ' + b + ' nights.' : 'Skin felt worse on ' + w + ' nights.');
  if (spots != null) parts.push(lastSpots != null ? 'Spots this week: ' + spots + ' (last week ' + lastSpots + ').' : 'Spots this week: ' + spots + '.');
  if (missed && missed.length) parts.push('Missed: ' + missed.slice(0, 2).join(' and ') + '.');
  return parts.join(' ');
}
export const nextCheckinDate = (arr, interval, today) => { const last = (arr || []).length ? arr[arr.length - 1].date : null; return last ? addDays(last, interval) : today; };
