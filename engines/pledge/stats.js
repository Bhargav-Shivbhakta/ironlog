// Plain numbers from a pledge's log: rates, the weekday that fails, trend, best streak, the weekly recap, and the input the Insights engine reads (P1 to P3).
// The live app showed counts only (ratings/pledge.md rows 6 and 27). Everything is counted over days that were really due (rest days and pauses are not misses).
import { addDays, between, dow, isDue, calc, bestStreak, dueToday } from './core.js';
import { startOfWeek } from '../time/civil.js';

export const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// due days in [from, to] up to today, with kept or not
export function dueDays(p, from, to) {
  const out = [], a = from < p.start ? p.start : from;
  for (let d = a; d <= to; d = addDays(d, 1)) if (isDue(p, d) || (p.log && p.log[d] && !(p.rest && p.rest[d]))) out.push({ date: d, kept: !!(p.log && p.log[d]) });
  return out;
}
// the first day that counted (due, or ticked): stops at the first hit instead of listing every day
const firstDay = (p, T) => { for (let d = p.start; d <= T; d = addDays(d, 1)) if (isDue(p, d) || (p.log && p.log[d] && !(p.rest && p.rest[d]))) return { date: d }; return null; };
export function rate(p, T, n = 28) { const r = dueDays(p, addDays(T, -(n - 1)), T).filter((x) => x.date < T || x.kept); return r.length ? { kept: r.filter((x) => x.kept).length, n: r.length, share: r.filter((x) => x.kept).length / r.length } : null; }
export function weekdays(p, T, n = 56) { const by = Array.from({ length: 7 }, (_, wd) => ({ wd, kept: 0, total: 0 })); for (const x of dueDays(p, addDays(T, -(n - 1)), T)) { if (x.date === T && !x.kept) continue; const w = by[dow(x.date)]; w.total++; if (x.kept) w.kept++; } return by; }
export function hardestDay(p, T, minPerDay = 3) { const by = weekdays(p, T).filter((x) => x.total >= minPerDay); if (!by.length) return null; const worst = by.slice().sort((a, b) => a.kept / a.total - b.kept / b.total || b.total - a.total)[0]; const rest = by.filter((x) => x !== worst), r = rest.reduce((s, x) => s + x.kept, 0) / Math.max(1, rest.reduce((s, x) => s + x.total, 0)); return worst.kept / worst.total + 0.2 <= r ? worst : null; }
export function stats(p, T) {
  const c = calc(p, T), r28 = rate(p, T, 28), worst = hardestDay(p, T);
  return { calc: c, best: bestStreak(p, T), rate: r28, hardDay: worst ? { ...worst, name: WD[worst.wd] } : null, sentence: sentence(p, T, r28, worst) };
}
// one friendly sentence per pledge ("You miss most on Sundays")
function sentence(p, T, r, worst) {
  if (!r || r.n < 7) return '';
  if (worst) return 'You miss most on ' + WD[worst.wd] + 's.';
  return r.share >= 0.85 ? 'You keep this one almost every day.' : r.share >= 0.6 ? 'You keep this most days.' : 'This one is hard. A smaller step may help.';
}
// the week that just ended or the current one, from the person's first day (Language and region; Sunday was the mockup's): ticks kept of ticks due, per pledge
export function weekOf(T) { const s = startOfWeek(T); return { from: s, to: addDays(s, 6) }; }
export function recap(pledges, T, week = weekOf(addDays(T, -7))) {
  const per = [];
  for (const p of pledges) {
    if (p.deleted || p.mode === 'milestone') continue; let kept = 0, total = 0;
    if (p.mode === 'perweek') { const days = dueDaysAll(p, week); if (!days.length) continue; const need = Math.min(Math.max(1, p.perWeek || 1), days.length); total = need; kept = Math.min(need, days.filter((x) => x.kept).length); }   // a pledge that had not started, or only part of the week, is not held to the whole target
    else for (const x of dueDays(p, week.from, week.to)) { total++; if (x.kept) kept++; }
    if (total) per.push({ id: p.id, title: p.title, kept, total });
  }
  const kept = per.reduce((s, x) => s + x.kept, 0), total = per.reduce((s, x) => s + x.total, 0);
  return { week, kept, total, per, headline: headline(kept, total), line: whatWorked(pledges, T) };
}
const dueDaysAll = (p, w) => { const out = []; for (let d = w.from; d <= w.to; d = addDays(d, 1)) if (d >= p.start && d <= addDays(p.start, (p.length || 28) - 1)) out.push({ date: d, kept: !!(p.log && p.log[d]) }); return out; };
export function headline(kept, total) { if (!total) return 'No pledges due last week.'; const s = kept / total; return s >= 0.9 ? 'Great week.' : s >= 0.7 ? 'Good week.' : s >= 0.5 ? 'A mixed week. Keep going.' : 'A hard week. Pick one pledge to start with.'; }
// "what worked": the clearest simple fact, in friendly words (the AI may reword it; it never decides)
export function whatWorked(pledges, T) {
  let best = null;
  for (const p of pledges) { if (p.deleted) continue; const h = hardestDay(p, T); if (h && (!best || h.total > best.h.total)) best = { p, h }; }
  if (best) return 'Mind ' + WD[best.h.wd] + 's: ' + best.p.title + ' slips most then.';
  const times = pledges.filter((p) => p.at && Object.keys(p.at).length >= 4).map((p) => ({ p, t: usual(p) })).filter((x) => x.t != null)[0];
  return times ? 'You usually tick ' + times.p.title + ' around ' + clock(times.t) + '.' : '';
}
export const usual = (p) => { const v = Object.keys(p.at || {}).sort().slice(-7).map((d) => p.at[d]).filter((x) => x >= 0).sort((a, b) => a - b); return v.length >= 3 ? v[v.length >> 1] : null; };
export const clock = (m) => { const h = Math.floor(m / 60) % 24, mm = m % 60, h12 = h % 12 || 12; return h12 + (mm ? ':' + String(mm).padStart(2, '0') : '') + (h < 12 ? ' am' : ' pm'); };
// what the Insights engine reads as data.pledge: the person's most-ticked pledge, counted over due days only
export function insightInput(pledges, T) {
  const p = pledges.filter((x) => !x.deleted && x.log && x.mode !== 'milestone').sort((a, b) => Object.keys(b.log).length - Object.keys(a.log).length)[0]; if (!p) return null;
  const all = dueDays(p, addDays(T, -83), T).filter((x) => x.date < T || x.kept), days = all.filter((x) => x.date >= addDays(T, -27)), by = weekdays(p, T, 56);
  const share = (a, b) => { const r = all.filter((x) => x.date >= a && x.date <= b); return r.length >= 4 ? r.filter((x) => x.kept).length / r.length : null; };
  const first = firstDay(p, T);
  return { days, byWeekday: by, now: share(addDays(T, -27), T), before: share(addDays(T, -83), addDays(T, -56)), weeks: first ? Math.floor(between(first.date, T) / 7) : 0 };
}
// who is still to tick today, and the best streak, across a list
export function today(pledges, T) {
  const act = pledges.filter((p) => !p.deleted && calc(p, T).status === 'active'), due = act.filter((p) => dueToday(p, T)), kept = due.filter((p) => p.log && p.log[T]);
  return { active: act, due, kept, best: act.reduce((m, p) => Math.max(m, calc(p, T).streak), 0) };
}
