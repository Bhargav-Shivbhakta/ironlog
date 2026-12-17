// Reminders and warnings (pledge-ten #1, #2, #3): only when it is not done, at the time the person usually ticks; silent when a linked source will tick it;
// an early warning when today is the last chance; a nudge to the supporter after the second miss; a rest day offered after a miss.
// Pure: give it the pledges, today and the minute; get notices for the Notifications engine (engines/notify submit shape) and plain offers.
import { addDays, calc, dueToday, isDue, isOff, between, weekBlocks, weekTicks, pend } from './core.js';
import { usual, clock } from './stats.js';

export const DEFAULT_MIN = 21 * 60;               // 9 pm when there are not enough ticks yet
export const RULES = { learnTicks: 3, lag: 10, earlyFrom: 17 * 60 + 30, nudgeAfter: 2, restPerMonth: 2 };
// the reminder time: the usual tick time of the last 7 ticks plus a few minutes (it never comes before a person normally ticks), or the one the person set
export function remindAt(p) { if (p.remind && p.remind.time && p.remind.fixed !== false && /^\d\d:\d\d$/.test(p.remind.time) && p.remind.manual) return +p.remind.time.slice(0, 2) * 60 + +p.remind.time.slice(3); const u = usual(p); return u == null ? DEFAULT_MIN : Math.min(23 * 60 + 30, u + RULES.lag); }
export const learned = (p) => usual(p) != null;
// why this time: one friendly line for the Why? tap
export function whyTime(p) { const u = usual(p); return u == null ? 'Not enough ticks yet, so it is 9 pm. It learns your time after 3 ticks.' : 'You usually tick ' + p.title + ' around ' + clock(u) + '. The reminder comes just after. It never comes on a day you already ticked.'; }
const willTickItself = (p) => p.kind === 'linked' || p.quit;
// last chance: today is the last day that still lets the pledge be kept (one more miss ends it, or a weekly one needs every day left)
export function lastChance(p, T) {
  if (p.deleted || p.claimed || p.mode === 'milestone' || !dueToday(p, T) || (p.log && p.log[T])) return null;
  const c = calc(p, T); if (c.status !== 'active') return null;
  if (p.mode === 'perweek') { const w = weekBlocks(p).find((x) => T >= x.s && T <= x.e); if (!w) return null; const need = Math.min(Math.max(1, p.perWeek || 1), w.n), have = weekTicks(p, w), rem = between(T, w.e) + 1, gap = need - have; return gap > 0 && gap >= rem ? { kind: 'week', gap, left: rem, text: 'Still time today: ' + p.title, line: gap + ' more ' + (gap === 1 ? 'tick' : 'ticks') + ' this week, ' + rem + (rem === 1 ? ' day' : ' days') + ' left.' } : null; }
  return c.missed >= c.allowed ? { kind: 'misses', gap: 1, left: 1, text: 'Last chance today: ' + p.title, line: c.allowed ? 'One more miss and it ends.' : 'A miss today would end it.' } : null;
}
// numeric goal line: how many more ticks per remaining day to still earn the prize
export function goalLine(p, T) { const c = calc(p, T); if (c.status !== 'active' || !c.daysLeft) return null; return { need: c.need, daysLeft: c.daysLeft, perDay: Math.round((c.need / c.daysLeft) * 100) / 100, text: c.need + ' more ' + (c.need === 1 ? 'tick' : 'ticks') + ' in ' + c.daysLeft + (c.daysLeft === 1 ? ' day' : ' days') }; }
// notices for today (engines/notify: {app, kind, priority, title, body, at (minute of day), deadline, key, ref, link, flex, sensitive})
export function notices(pledges, T, now) {
  const out = [];
  for (const p of pledges) {
    if (p.deleted || p.claimed || !p.remind || p.remind.on === false) continue;
    const c = calc(p, T); if (c.status !== 'active' || !dueToday(p, T)) continue; const done = !!(p.log && p.log[T]);
    if (!willTickItself(p) && !(done && p.remind.onlyIfNotDone !== false)) out.push({ app: 'pledge', kind: 'checkin', priority: 'nudge', flex: true, title: p.title, body: 'Not done yet today.', at: remindAt(p), deadline: 23 * 60 + 30, key: 'pledge:' + p.id + ':' + T, ref: { id: p.id, date: T }, link: '#pledge', sensitive: !!p.hideTitle || /weight|sugar|drink|diet|kcal|calor|skin/i.test(p.title) });
    const lc = p.remind.early !== false && lastChance(p, T);
    if (lc && now >= RULES.earlyFrom) out.push({ app: 'pledge', kind: 'lastchance', priority: 'due', title: lc.text, body: lc.line, at: Math.max(now, RULES.earlyFrom), deadline: 23 * 60, key: 'pledge-last:' + p.id + ':' + T, ref: { id: p.id, date: T }, link: '#pledge' });
  }
  return out;
}
// kept today by somebody else's data = no reminder needed: the Notifications engine asks this before it rings
export const isDone = (p, T) => !p || p.deleted || !!(p.log && p.log[T]) || !dueToday(p, T);
// the last `n` due days before today that were missed in a row (for the supporter nudge)
export function missStreak(p, T) { let n = 0; for (let d = addDays(T, -1); d >= p.start; d = addDays(d, -1)) { if (!isDue(p, d)) continue; if (p.log && p.log[d]) break; n++; } return n; }
export const needsNudge = (p, T) => !!(p.supporter && p.supporter.uid && p.supporter.nudge !== false && !p.claimed && missStreak(p, T) === RULES.nudgeAfter && calc(p, T).status === 'active');
// a rest day: yesterday was due and missed, rest days are left this month, the pledge is active. Returns {date, left}.
export function restOffer(p, T) {
  if (p.deleted || p.claimed || p.mode === 'milestone' || p.mode === 'perweek') return null; const y = addDays(T, -1);
  if (y < p.start || y > pend(p) || !isDue(p, y) || (p.log && p.log[y])) return null; const left = restsLeft(p, y); if (left <= 0) return null;
  if (calc(p, T).status === 'failed') return null; return { date: y, left, text: p.title + ' was missed', line: 'A rest day keeps your streak. ' + left + ' left.' };
}
export const restsLeft = (p, d) => Math.max(0, (p.restPerMonth == null ? RULES.restPerMonth : p.restPerMonth) - Object.keys(p.rest || {}).filter((x) => x.slice(0, 7) === d.slice(0, 7)).length);
export const canRest = (p, d) => isDue(p, d) && !(p.log && p.log[d]) && !isOff(p, d) && restsLeft(p, d) > 0;
