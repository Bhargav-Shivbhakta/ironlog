// Points, rewards and the leaderboard (chores-ten #8, #11, #19). OFF by default: nothing shows and nothing is counted on screen until a person switches it on.
// A point is the effort of the job (minutes x effort factor, `weightOf`), saved on the completion, so it never changes later. Pure functions; the engine stores the settings.
import { addDays, weekday } from '../time/civil.js';
import { isCompletion } from './rules.js';
import { byList } from './plan.js';
import { pointsOf } from './fair.js';

export const POINTS_DEFAULT = { on: false, leaderboard: false, period: 'week', rewards: [], redeemed: [] };
export const PERIODS = [['week', 'This week'], ['month', 'This month'], ['all', 'All time']];
export const pointsSettings = (s) => ({ ...POINTS_DEFAULT, ...(s || {}), rewards: [...((s && s.rewards) || [])], redeemed: [...((s && s.redeemed) || [])] });
const cleanName = (t) => String(t || '').trim().replace(/\s+/g, ' ').slice(0, 60);

// consecutive days, ending today (or yesterday: today is not over), with at least one thing done by the person
export function streakOf(history, person, today) {
  const days = new Set(history.filter((h) => isCompletion(h) && byList(h).indexOf(person) !== -1).map((h) => h.date));
  let d = days.has(today) ? today : addDays(today, -1), n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
export const periodStart = (period, today) => (period === 'all' ? '0000-01-01' : period === 'month' ? today.slice(0, 8) + '01' : addDays(today, -((weekday(today) + 6) % 7)));   // weeks start Monday
// who has how many points in the period; ties share a rank. A job done by two is split in half (as the fair-share view does)
export function standings(history, chores, people, today, period = 'week') {
  const byId = Object.fromEntries(chores.map((c) => [c.id, c])), from = periodStart(period, today), rows = people.map((id) => ({ id, points: 0, count: 0, streak: streakOf(history, id, today) }));
  for (const h of history) {
    if (!isCompletion(h) || h.date < from || h.date > today) continue;
    const who = byList(h).filter((n) => people.includes(n)); if (!who.length) continue;
    const pts = pointsOf(h, byId); for (const n of who) { const r = rows.find((x) => x.id === n); r.points += pts / who.length; r.count += 1 / who.length; }
  }
  rows.forEach((r) => { r.points = Math.round(r.points); r.count = Math.round(r.count * 10) / 10; });
  const sorted = rows.slice().sort((a, b) => b.points - a.points || people.indexOf(a.id) - people.indexOf(b.id));
  sorted.forEach((r, i) => { r.rank = i && sorted[i - 1].points === r.points ? sorted[i - 1].rank : i + 1; });
  return { period, from, rows: sorted, total: rows.reduce((s, r) => s + r.points, 0) };
}
// what a person can spend: all they earned in the history given, minus what they have redeemed
export function balanceOf(history, chores, person, redeemed, today) {
  const earned = standings(history, chores, [person], today, 'all').rows[0].points, spent = (redeemed || []).filter((r) => r.by === person && !r.undone).reduce((s, r) => s + r.cost, 0);
  return { earned, spent, left: earned - spent };
}
export function newReward(name, cost, id) {
  const n = cleanName(name), c = Math.round(Number(cost));
  if (!n) return { error: 'name' }; if (!(c >= 1 && c <= 100000)) return { error: 'cost' };
  return { reward: { id, name: n, cost: c } };
}
export function canRedeem(reward, balance) { return !reward ? 'missing' : balance.left < reward.cost ? 'short' : null; }
export const pointsWords = (n) => n + (n === 1 ? ' point' : ' points');
