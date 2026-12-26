// Focus history: today's minutes, the goal, the streak and the tree. Ported from apps/clock.html (todayFocusMinutes) and the Hub link (linkFocusMin),
// which read {date: ISO time, minutes, task}; new records carry date 'YYYY-MM-DD' and startedAt. Both read the same.
import { toZone, deviceZone, addDays } from '../time/civil.js';
import { CFG } from './config.js';
import { csvQuoted } from '../../core/text/csv.js';

export const dayOf = (s, zone = deviceZone()) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s.date)) ? s.date : s.startedAt && /^\d{4}-\d{2}-\d{2}/.test(s.startedAt) ? s.startedAt.slice(0, 10) : Number.isFinite(Date.parse(s.date)) ? toZone(Date.parse(s.date), zone).date : null);
export const minutesOn = (sessions, date, zone) => (sessions || []).filter((s) => !s.deleted && dayOf(s, zone) === date).reduce((n, s) => n + (+s.minutes || 0), 0);
export const total = (sessions) => (sessions || []).filter((s) => !s.deleted).reduce((n, s) => n + (+s.minutes || 0), 0);
export const goalOf = (g) => { const n = parseInt(g, 10); return n > 0 ? n : CFG.focus.goalDefault; };    // live: parseInt(value) || 180
export const meter = (minutes, goal) => ({ minutes, goal, pct: Math.min(100, Math.round((minutes / Math.max(1, goal)) * 100)), met: minutes >= goal });
export function week(sessions, today, zone, n = 7) { return Array.from({ length: n }, (_, i) => { const d = addDays(today, i - (n - 1)); return { date: d, minutes: minutesOn(sessions, d, zone) }; }); }
// days in a row with at least `min` focus minutes, ending today (a quiet today does not break it until tomorrow)
export function streak(sessions, today, zone, min = 10) {
  const by = {}; for (const s of sessions || []) if (!s.deleted) { const d = dayOf(s, zone); if (d) by[d] = (by[d] || 0) + (+s.minutes || 0); }
  let d = by[today] >= min ? today : addDays(today, -1), n = 0; while (by[d] >= min) { n++; d = addDays(d, -1); } return { days: n, best: bestStreak(by, min) };
}
function bestStreak(by, min) { const days = Object.keys(by).filter((d) => by[d] >= min).sort(); let best = 0, run = 0, prev = null; for (const d of days) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; } return best; }
// the tree that grows with the day's minutes against the goal (a picture of progress, never a penalty)
export const STAGES = ['seed', 'sprout', 'sapling', 'tree'];
export const tree = (minutes, goal) => { const p = minutes / Math.max(1, goal); return { stage: p >= 1 ? 'tree' : p >= 0.5 ? 'sapling' : minutes >= 5 ? 'sprout' : 'seed', pct: Math.min(100, Math.round(p * 100)) }; };
// where the minutes went this week: by label (what you focused on)
export function byLabel(sessions, from, to, zone) { const m = {}; for (const s of sessions || []) { const d = dayOf(s, zone); if (s.deleted || !d || d < from || d > to) continue; const k = (s.task || 'Focus').trim() || 'Focus'; m[k] = (m[k] || 0) + (+s.minutes || 0); } return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([label, minutes]) => ({ label, minutes })); }
// export of the history (CSV, clock-ten #23): date, start, minutes, what, source
// formula starts neutralised in every quoted cell (core/text/csv.js, review L2)
export function csv(sessions, zone) { const q = csvQuoted; const rows = [...(sessions || [])].filter((s) => !s.deleted).sort((a, b) => String(dayOf(a, zone)).localeCompare(String(dayOf(b, zone)))); return ['date,start,minutes,task,source', ...rows.map((s) => [dayOf(s, zone), (s.startedAt || '').slice(11, 16), s.minutes, q(s.task), s.source || ''].join(','))].join('\n'); }
// Focus tags (rating gap 14): minutes per tag between two days, biggest first; untagged sessions are "No tag"
export const TAGS = ['Work', 'Study', 'Reading', 'Writing', 'Home'];
export const tagOf = (t) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 24);
export function byTag(sessions, from, to, zone) { const m = {}; for (const s of sessions || []) { const d = dayOf(s, zone); if (s.deleted || !d || d < from || d > to) continue; const k = tagOf(s.tag) || 'No tag'; m[k] = (m[k] || 0) + (+s.minutes || 0); } return Object.entries(m).map(([tag, minutes]) => ({ tag, minutes })).sort((a, b) => b.minutes - a.minutes || a.tag.localeCompare(b.tag)); }
// free-form lengths: whole minutes within the limits, or the old value
export const lengthOf = (v, lo, hi, old) => { const n = Math.round(+String(v).replace(/[^\d]/g, '')); return Number.isFinite(n) && n >= lo && n <= hi ? n : old; };
