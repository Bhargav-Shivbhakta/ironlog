// Stopwatch. Ported from apps/clock.html (startStopwatch, stopStopwatch, the lap and reset buttons, fmtStopwatch, loadStopwatch). The state keeps a start TIME,
// so it runs across reloads and devices. sw = {run, startAt, acc, laps: [cumulative ms]} (the live laps are cumulative too).
import { pad2 } from './time.js';
export const idle = () => ({ run: false, startAt: 0, acc: 0, laps: [] });
export const elapsed = (s, now) => (s.run ? s.acc + (now - s.startAt) : s.acc);
export const start = (s, now) => (s.run ? s : { ...s, run: true, startAt: now });
export const stop = (s, now) => (s.run ? { ...s, run: false, acc: elapsed(s, now), startAt: 0 } : s);
export const lap = (s, now) => (s.run ? { ...s, laps: [...s.laps, elapsed(s, now)] } : s);
export const reset = () => idle();
// live: "mm:ss.cc" (minutes may pass 59); the widget uses one decimal ("mm:ss.d")
export function fmt(ms, decimals = 2) {
  const cs = Math.floor(Math.max(0, ms) / 10), c = cs % 100, sec = Math.floor(cs / 100) % 60, m = Math.floor(cs / 6000);
  return pad2(m) + ':' + pad2(sec) + '.' + (decimals === 1 ? String(Math.floor(c / 10)) : pad2(c));
}
// laps newest first: {n, split, total, best, worst} (best and worst only when there are 3 or more)
export function splits(laps) {
  const rows = laps.map((t, i) => ({ n: i + 1, total: t, split: t - (i ? laps[i - 1] : 0) })), lo = Math.min(...rows.map((r) => r.split)), hi = Math.max(...rows.map((r) => r.split));
  return rows.map((r) => ({ ...r, best: rows.length >= 3 && r.split === lo, worst: rows.length >= 3 && r.split === hi })).reverse();
}
// the live record {elapsedMs, running, startTs, laps} -> state
export function fromLive(l, now) { if (!l) return idle(); const laps = l.laps || []; return l.running && l.startTs ? { run: true, startAt: l.startTs, acc: 0, laps } : { run: false, startAt: 0, acc: l.elapsedMs || 0, laps }; }
