// Comparators for the golden tests: each runs the live function and the new one on the same inputs and lists the differences.
// Kept apart from the test files so bite.test.js can run them against deliberately broken functions.
import { live, haveLive, LIVE_PEOPLE, ZONES, inZone } from './live.js';
import { PHRASES, TASKS, ORDER_PHRASES, LISTS } from './corpus.js';
import { nextDue } from '../repeat.js';
import { addDays } from '../dates.js';
import * as G from '../logic.js';

const L = haveLive ? live() : null;
export const J = (x) => JSON.stringify(x);
const DAYS = [[2026, 12, 14, 9, 40], [2026, 12, 31, 23, 50], [2027, 1, 1, 0, 30], [2028, 2, 28, 10, 0], [2028, 2, 29, 15, 15], [2026, 3, 8, 12, 0], [2026, 9, 27, 18, 0], [2026, 10, 25, 7, 5], [2026, 5, 31, 22, 0], [2026, 7, 4, 11, 11]];
const strip = (l) => String(l).replace(/^[^\p{L}\p{N}#@]+\s+/u, '');
const slim = (o) => ({ title: o.title, due: o.due, time: o.time, deadline: o.deadline, after: o.after, start: o.start, pri: o.pri, who: o.who, shared: o.shared, listId: o.listId, tags: o.tags, est: o.est, repeat: o.repeat, freqDays: o.freqDays, deps: o.deps, blocks: o.blocks, low: o.low, nodate: !!o.nodate, repWd: o.repWd == null ? null : o.repWd, chips: o.chips.map((c) => [c.k, c.key, c.cls, strip(c.label)]) });
// the DST day with an "in N hours" phrase is the one place the new parser is right and the live one is an hour off (README "Differences")
const HOURS = /\bin\s+(an?|one|two|three|four|five|six|\d+)\s*(hours?|hrs?|minutes?|mins?)\b/i;

// new repeat words (gap 2, 2026-12-23) that the live parser never knew: "every year", "last Friday", "of the month", "after done"
export const NEW_REPEAT = /\b(?:every\s+(?:\d+\s+)?years?|each\s+year|yearly|annually|once\s+a\s+year|(?:first|1st|second|2nd|third|3rd|fourth|4th|last)\s+\S+\s+of\s+(?:the|each|every)\s+month|every\s+(?:first|1st|third|3rd|fourth|4th|last)\s+\S+)\b/i;
export function compareParse(parseFn, phrases = PHRASES.concat(ORDER_PHRASES), zones = ZONES, days = DAYS) {
  const L = live(), bad = []; let n = 0;
  for (const zone of zones) inZone(zone, () => {
    for (const [y, m, d, h, mi] of days) {
      const now = new Date(y, m - 1, d, h, mi), key = `${y}-${pad(m)}-${pad(d)}`;
      for (const text of phrases) {
        if (HOURS.test(text) && (inDstShift(zone, now))) continue;
        if (NEW_REPEAT.test(text)) continue;
        const a = slim(L.parse(text, { now, me: 'Bhargav', lists: LISTS, tasks: TASKS })), b = slim(parseFn(text, { today: key, nowMin: h * 60 + mi, me: 'Bhargav', people: LIVE_PEOPLE, lists: LISTS, tasks: TASKS }));
        n++; if (JSON.stringify(a) !== JSON.stringify(b)) bad.push({ zone, key, text, live: a, now: b });
      }
    }
  });
  return { n, bad };
}
// is a clock change within the next 24 hours of `now` in this zone?
function inDstShift(zone, now) { const a = now.getTimezoneOffset(), b = new Date(now.getTime() + 86400000).getTimezoneOffset(); return a !== b; }


export function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
export const pad = (n) => String(n).padStart(2, '0');
export const dateKeys = (r, n, from = 2024) => Array.from({ length: n }, () => `${from + Math.floor(r() * 5)}-${pad(1 + Math.floor(r() * 12))}-${pad(1 + Math.floor(r() * 28 + (r() < 0.15 ? 3 : 0)))}`).filter((k) => { const d = new Date(k + 'T00:00:00Z'); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}` === k; });
export const EDGES = ['2024-02-28', '2024-02-29', '2024-03-31', '2025-01-31', '2025-12-31', '2026-03-08', '2026-03-29', '2026-09-27', '2026-10-25', '2026-11-01', '2028-02-29', '2027-06-30', '2026-12-25'];
const REPS = ['daily', 'everyNDays', 'weekly', 'weekdays', 'monthly', 'none', undefined];

export function repeatCompare(nextFn = nextDue) {
  const bad = []; let n = 0; const r = rng(7), dates = [...EDGES, ...dateKeys(r, 400)];
  for (const zone of ZONES) inZone(zone, () => { for (const d of dates) for (const rep of REPS) for (const f of [undefined, 1, 3, 10, 45]) { n++; const a = L.nextRepeat(d, rep, f), b = nextFn(d, rep, f); if (a !== b) bad.push({ zone, d, rep, f, a, b }); } });
  return { n, bad };
}

const TITLES = ['Call dentist', 'Pay rent', 'buy milk', 'Pay rent', 'Water plants', 'call dentist', 'Book flights', 'Pack bags', 'Water plants', 'Water plants', 'Fix door', 'Return books', 'ab'];
export function makeTasks(seed, n = 40, today = '2026-12-14') {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const due = r() < 0.2 ? null : addDays(today, Math.floor(r() * 16) - 5), t = { id: 't' + i, title: TITLES[Math.floor(r() * TITLES.length)], done: r() < 0.3, due, dueTime: r() < 0.4 ? pad(Math.floor(r() * 24)) + ':' + pad(Math.floor(r() * 60)) : null, priority: Math.floor(r() * 4), startDate: r() < 0.25 ? addDays(today, Math.floor(r() * 10) - 4) : null, dependsOn: [] };
    if (r() < 0.3 && i > 2) for (let k = 0; k < 1 + Math.floor(r() * 2); k++) t.dependsOn.push('t' + Math.floor(r() * i));
    if (r() < 0.4) t.a = r() < 0.5 ? 'Anusha' : 'Bhargav'; out.push(t);
  }
  return out;
}

const items = (ts, r) => ts.map((t) => ({ t, sh: r() < 0.5 }));
export { items };
export function viewCompare(showFn = G.showDue, scoreFn = G.score) {
  const bad = []; let n = 0, r = rng(9);
  for (let s = 1; s <= 40; s++) { const all = makeTasks(s), today = '2026-12-14';
    for (const t of all) for (const S of [{}, { future: true }, { range: 'week' }, { hp: true }, { nodate: true }, { nodate: true, hp: true, range: 'week', future: true }]) { n++; if (showFn(t, today, S) !== L.showDue(t, today, S)) bad.push(['showDue', t, S]); }
    const its = items(all, r); for (const it of its) { n++; if (scoreFn(it, all, today) !== L.score(it, all, today)) bad.push(['score', it.t.id]); } }
  return { n, bad };
}
