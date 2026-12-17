// The three Chores insight cards (analytics-ten.md §3.4: C1 is the load fair, C2 what keeps slipping, C3 is the home on top of things).
// Same shape as engines/insights/defs (run by createInsights from engines/insights/engine.js); plain advice first, numbers behind Why?.
import { addDays, daysBetween, weekStartOf } from '../time/civil.js';
import { CFG } from './config.js';
import { share } from './fair.js';
import { statusFor, doneToday, isCompletion } from './rules.js';
import { intervalDays } from './extras.js';
import { dueNow } from './plan.js';
import { byList } from './plan.js';

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many), I = CFG.insights;

// ---- C1: Is the load fair? ----
export const C1 = {
  id: 'C1', app: 'chores', topic: 'Fair share', question: 'Is the load fair?',
  inputs: [{ key: 'fair', kinds: ['chores', 'choreLog'] }], privacy: { partner: 'view' },
  measure(d) {
    const f = d.fair; if (!f || !f.total) return { needs: 'A few finished chores' };
    if (f.spanDays < I.minWeeks * 7) return { needs: plural(Math.ceil((I.minWeeks * 7 - f.spanDays) / 7), 'more week', 'more weeks') + ' of chores' };
    const me = f.rows.find((r) => r.id === d.me), rest = f.rows.filter((r) => r.id !== d.me).sort((a, b) => b.points - a.points);   // any household size
    const heavy = rest[0], light = rest[rest.length - 1], meMore = !!(me && heavy && me.points > heavy.points), other = meMore ? light : heavy, nm = (id) => (d.nameOf ? d.nameOf(id) : id);
    return { n: f.total, even: f.even, meMore, mine: me, other, group: f.rows.length, partnerName: nm(other && other.id), names: Object.fromEntries(f.rows.map((r) => [r.id, nm(r.id)])), weeks: f.weeks, rows: f.rows };
  },
  outcomes: [
    { id: 'even', when: (f) => f.even, headline: 'The chores look evenly shared.', support: (f) => (f.group > 2 ? 'You all carry about the same.' : 'You both carry about the same.'), action: { id: 'chores.openFair', label: 'See the split' } },
    { id: 'me', when: (f) => f.meMore, headline: 'You are doing more of the chores.', support: (f) => 'Hand one to ' + f.partnerName + '?', action: { id: 'chores.swap', label: 'Swap two chores' } },
    { id: 'them', when: () => true, headline: (f) => f.partnerName + ' is doing more of the chores.', support: 'Could you take one this week?', action: { id: 'chores.take', label: 'Take one on' } },
  ],
  why: (f) => ({ numbers: f.rows.map((r) => ({ label: r.id === f.mine?.id ? 'You' : f.names[r.id], value: Math.round(r.share * 100) + '% of the effort', app: 'chores' })),
    tables: [{ title: 'Effort by week (points)', cols: ['Week'].concat(f.rows.map((r) => (r.id === f.mine?.id ? 'You' : f.names[r.id]))), rows: f.weeks.map((w) => [w.from].concat(w.people.map((p) => p.points))) }],
    summary: 'Counts the effort of each job, not just how many.', note: '' }),
  basis: (f) => 'From ' + plural(Math.round(f.n), 'point of effort', 'points of effort') + ' over four weeks.',
};
// ---- C2: What keeps slipping? ----
export const C2 = {
  id: 'C2', app: 'chores', topic: 'Slipping', question: 'What keeps slipping?',
  inputs: [{ key: 'slips', kinds: ['chores', 'choreLog'] }], privacy: { partner: 'view' },
  measure(d) {
    const s = d.slips; if (!s || s.spanDays < I.slipWeeks * 7) return { needs: plural(Math.max(1, Math.ceil((I.slipWeeks * 7 - ((s && s.spanDays) || 0)) / 7)), 'more week', 'more weeks') + ' of chores' };
    return { n: s.count, worst: s.worst, weeks: s.worst ? s.worst.weeks : 0, list: s.list };
  },
  outcomes: [
    { id: 'slip', when: (f) => !!f.worst, headline: (f) => short(f.worst.name) + ' keeps running late.', support: 'It was late three weeks in a row.', action: { id: 'chores.move', label: 'Move it to the weekend', params: { choreId: 'worst' } } },
    { id: 'fine', when: () => true, headline: 'Nothing keeps slipping.', support: 'Chores are getting done on time.', action: { id: 'chores.openAll', label: 'See all chores' } },
  ],
  why: (f) => ({ numbers: f.worst ? [{ label: f.worst.name, value: f.worst.weeks + ' weeks late in a row', app: 'chores' }] : [], tables: [{ title: 'Late chores', cols: ['Chore', 'Weeks late'], rows: f.list.map((x) => [x.name, x.weeks]) }], summary: 'A chore counts as late when it was done after it was due, or not done.', note: '' }),
  basis: (f) => 'From ' + plural(f.n, 'chore', 'chores') + ' with enough history.',
};
const short = (s) => (s.length > 30 ? s.slice(0, 28).trim() + '\u2026' : s);
// ---- C3: Is the home on top of things? ----
export const C3 = {
  id: 'C3', app: 'chores', topic: 'This week', question: 'Is the home on top of things?',
  inputs: [{ key: 'week', kinds: ['chores', 'choreLog'] }], privacy: { partner: 'view' },
  measure(d) {
    const w = d.week; if (!w || w.spanDays < I.minWeeks * 7) return { needs: plural(Math.max(1, Math.ceil((I.minWeeks * 7 - ((w && w.spanDays) || 0)) / 7)), 'more week', 'more weeks') + ' of chores' };
    if (!w.total) return { needs: 'Some chores that repeat' };
    return { n: w.total, done: w.done, total: w.total, open: w.open, ratio: w.done / w.total, next: w.next };
  },
  outcomes: [
    { id: 'top', when: (f) => f.ratio >= 0.9, headline: 'The home is on top of things.', support: 'Almost everything is done.', action: { id: 'chores.openAll', label: 'See all chores' } },
    { id: 'near', when: (f) => f.ratio >= 0.6, headline: 'Nearly there this week.', support: 'A few chores are still open.', action: { id: 'chores.next', label: 'Do the next one', params: { choreId: 'next' } } },
    { id: 'pile', when: () => true, headline: 'Chores are piling up.', support: 'Start with a short one.', action: { id: 'chores.next', label: 'Do the next one', params: { choreId: 'next' } } },
  ],
  why: (f) => ({ numbers: [{ label: 'Done this week', value: f.done + ' of ' + f.total, app: 'chores' }], tables: [{ title: 'Still open', cols: ['Chore'], rows: f.open.map((x) => [x]) }], summary: 'Counts every chore that came due this week.', note: '' }),
  basis: (f) => 'From ' + plural(f.total, 'chore', 'chores') + ' this week.',
};
export const CHORES_DEFS = [C1, C2, C3];

// ---- the plain data the three cards read ----
export function insightData({ chores, history, people, me, today, sync, nameOf }) {
  const comps = history.filter(isCompletion), first = comps.length ? comps.map((h) => h.date).sort()[0] : today, spanDays = daysBetween(first, today);
  const fair = { ...share(history, chores, people, today), spanDays };
  // slips: for each repeating chore, the weeks (this one back) in which it was done late or missed
  const wk0 = weekStartOf(today, 'mon'), list = [];
  for (const c of chores) {
    const iv = intervalDays(c); if (!iv || iv > 14) continue;
    const mine = comps.filter((h) => h.choreId === c.id).map((h) => h.date).sort(); if (mine.length < 2) continue;
    let weeks = 0;
    for (let w = 0; w < 8; w++) {
      const a = addDays(wk0, -7 * w), b = addDays(a, 6), inW = mine.filter((d) => d >= a && d <= b);
      const late = inW.some((d) => { const prev = mine.filter((x) => x < d).pop(); return prev && daysBetween(prev, d) > iv + 0.999; }) || (!inW.length && iv <= 7 && a < today);
      if (late) weeks++; else if (w === 0) continue; else break;
    }
    if (weeks >= 1) list.push({ id: c.id, name: c.name, weeks });
  }
  list.sort((x, y) => y.weeks - x.weeks || x.name.localeCompare(y.name));
  const slips = { spanDays, count: chores.length, list, worst: list[0] && list[0].weeks >= I.slipWeeks ? list[0] : null };
  const start = wk0, done = new Set(comps.filter((h) => h.date >= start && h.date <= today).map((h) => h.choreId)), open = dueNow(chores, today, sync).filter((c) => !doneToday(c, today));
  const doneIds = [...done].filter((id) => !open.some((c) => c.id === id)), total = doneIds.length + open.length;
  const shortest = open.slice().sort((a, b) => (a.estimatedMinutes || 10) - (b.estimatedMinutes || 10) || a.id.localeCompare(b.id))[0];
  const week = { spanDays, done: doneIds.length, total, open: open.map((c) => c.name), next: shortest ? shortest.id : null };
  return { fair, slips, week, me, nameOf };
}
void statusFor; void byList;
