// Milestones, month-end reviews and the symptom trend: pure functions, ported from the live app's Milestones tab, month review cards and "Symptom trend" chart
// (renderMilestones, monthReviewCardHtml, renderChart). General: anyone's dated items, plus one review item at the end of each programme phase.
import { addDays, daysBetween, monthKey } from './civil.js';
import { layout, reviewFields } from './programme.js';

export const DEFAULT_REVIEW_FIELDS = ['Dryness', 'Redness', 'Breakouts', 'Texture'];
const NOT_METRICS = ['overall', 'reactions', 'observation', 'photos', 'savedAt'];
const laidOf = (plan) => (plan.start && plan.programme ? layout(plan.start, plan.programme) : []);

// every milestone, oldest first: {id, date, text, auto, done, status: ''|'today'|'overdue'}
export function milestones(plan, today) {
  const auto = laidOf(plan).map((p) => ({ id: 'review-' + p.key, date: p.reviewOn, text: p.name + ' review: compare progress and completion', auto: true }));
  const done = plan.milestoneDone || {};
  return auto.concat((plan.milestones || []).map((m) => ({ ...m, auto: false }))).map((m) => ({ ...m, done: !!done[m.id], status: done[m.id] ? '' : m.date < today ? 'overdue' : m.date === today ? 'today' : '' }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.text.localeCompare(b.text)));
}

// the periods a month-end review covers: the programme's phases, or else calendar months from the first tracked night (at most 6), newest last
export function periods(plan, log, today) {
  const nights = Object.keys(log).filter((d) => log[d] && log[d].savedAt);
  let list = laidOf(plan).map((p) => ({ key: p.key, name: p.name, from: p.from, to: p.to, fields: reviewFields(p) }));
  if (!list.length) {
    const cur = monthKey(today); let m = nights.length ? monthKey(nights.slice().sort()[0]) : cur; if (m > cur) m = cur; const all = [];
    while (m <= cur) { const from = m + '-01', next = monthKey(addDays(from, 31)) + '-01'; all.push({ key: m, name: m, from, to: addDays(next, -1), fields: [] }); m = monthKey(next); }
    list = all.slice(-6);
  }
  return list.map((p) => {
    const status = today < p.from ? 'Not started' : today > p.to ? 'Complete' : 'In progress', end = today < p.to ? today : p.to;
    const elapsed = today < p.from ? 0 : daysBetween(p.from, end) + 1, logged = nights.filter((d) => d >= p.from && d <= end).length;
    return { ...p, fields: p.fields.length ? p.fields : DEFAULT_REVIEW_FIELDS, status, elapsed, logged };
  });
}
// the one the review sheet opens on: the period under way, else the last one that has started, else the first
export const currentPeriod = (list) => list.find((p) => p.status === 'In progress') || list.filter((p) => p.status === 'Complete').pop() || list[0] || null;

// what the chart can draw: spots counted, how it felt, reactions, and any scored field found in the nightly records (old backups carry 0..10 scales)
export function metrics(log) {
  const extra = [...new Set(Object.values(log).flatMap((r) => Object.keys(r || {}).filter((k) => !NOT_METRICS.includes(k) && r[k] !== '' && Number.isFinite(Number(r[k])))))].sort();
  return [['spots', 'Spots'], ['feel', 'How it felt'], ['react', 'Reactions'], ...extra.map((k) => [k, k.charAt(0).toUpperCase() + k.slice(1)])];
}
const FEEL = { better: 1, same: 0, worse: -1 };
// points [{d, v}] oldest first, with the chart's own bounds
export function trend(metric, log, checkins) {
  const nights = Object.keys(log).sort();
  let pts, min = 0, max;
  if (metric === 'spots') pts = (checkins || []).filter((c) => c.kind === 'pimples').map((c) => ({ d: c.date, v: Number(c.value) })).sort((a, b) => (a.d < b.d ? -1 : 1));
  else if (metric === 'feel') { pts = nights.filter((d) => log[d].overall in FEEL).map((d) => ({ d, v: FEEL[log[d].overall] })); min = -1; max = 1; }
  else if (metric === 'react') pts = nights.filter((d) => log[d].savedAt).map((d) => ({ d, v: (log[d].reactions || []).filter((r) => r !== 'No reaction').length }));
  else { pts = nights.filter((d) => log[d][metric] != null && log[d][metric] !== '').map((d) => ({ d, v: Number(log[d][metric]) })); max = 10; }
  if (max == null) max = Math.max(metric === 'react' ? 3 : 5, ...pts.map((p) => p.v));
  return { points: pts, min, max };
}
