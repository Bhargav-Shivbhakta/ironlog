// The focus session as a state machine over END TIMES (so a reload or a second device agrees). Ported from apps/clock.html (startFocusSession, advanceFocus,
// endFocusSession, restoreFocus) and extended with what the approved widget shows: rounds, pause, +1 min, skip, a label, and where the minutes go (block, task).
// Live parity: with rounds = 1 the session is work -> break -> done, the minutes it records are Math.round(worked seconds / 60), and a catch-up after a
// hidden tab or a reload walks through the phases exactly like advanceFocus(seconds).
import { CFG } from './config.js';
import { toZone, deviceZone } from '../time/civil.js';

export const clampPrefs = (p = {}) => {
  const F = CFG.focus, n = (v, lo, hi, d) => { const x = Math.round(+v); return x >= lo && x <= hi ? x : d; };
  return { work: n(p.work, F.minWork, F.maxWork, 25), brk: n(p.brk, 0, F.maxBreak, 5), rounds: n(p.rounds, 1, 12, F.rounds), label: String(p.label || '').replace(/\s+/g, ' ').trim().slice(0, F.labelMax) };
};
export const idle = (prefs) => ({ phase: 'idle', paused: false, endAt: 0, left: 0, len: 0, round: 1, worked: 0, startedAt: 0, ...clampPrefs(prefs) });
export const running = (f) => !!f && f.phase !== 'idle';
export const leftSec = (f, now) => (f.phase === 'idle' ? 0 : f.paused ? Math.max(0, f.left) : Math.max(0, Math.ceil((f.endAt - now) / 1000)));
export const elapsedWork = (f, now) => f.worked + (f.phase === 'work' ? Math.max(0, f.len - leftSec(f, now)) : 0);
export const progress = (f, now) => (f.phase === 'idle' || !f.len ? 0 : Math.max(0, Math.min(1, 1 - leftSec(f, now) / f.len)));
export const minutesOf = (f, now) => Math.round(elapsedWork(f, now) / 60);
const phase = (f, ph, at) => ({ ...f, phase: ph, paused: false, len: (ph === 'work' ? f.work : f.brk) * 60, endAt: at + (ph === 'work' ? f.work : f.brk) * 60000, left: (ph === 'work' ? f.work : f.brk) * 60 });

// opts: {label, blockId, taskId, source ('block' | 'task' | 'manual' | 'plan'), room, ambient}
export function start(prefs, now, opts = {}) {
  const f = idle({ ...prefs, label: opts.label != null ? opts.label : prefs.label });
  const s = phase({ ...f, startedAt: now }, 'work', now);
  for (const k of ['blockId', 'taskId', 'eventId', 'source', 'room', 'ambient', 'tag']) if (opts[k] != null) s[k] = opts[k];
  return s;
}
export const pause = (f, now) => (f.phase === 'idle' || f.paused ? f : { ...f, paused: true, left: leftSec(f, now), endAt: 0 });
export const resume = (f, now) => (f.phase === 'idle' || !f.paused ? f : { ...f, paused: false, endAt: now + f.left * 1000 });
export const add = (f, sec = CFG.focus.addSec, now) => (f.phase === 'idle' ? f : f.paused ? { ...f, left: f.left + sec, len: f.len + sec } : { ...f, endAt: f.endAt + sec * 1000, len: f.len + sec });

// walk through every phase boundary that has passed. -> {f, events: [{type: 'work.done' | 'break.done' | 'session.done', at, round}]}
export function advance(f, now) {
  const events = []; let s = f;
  while (s.phase !== 'idle' && !s.paused && s.endAt <= now) {
    const at = s.endAt;
    if (s.phase === 'work') {
      events.push({ type: 'work.done', at, round: s.round }); s = { ...s, worked: s.worked + s.len };
      if (s.brk > 0) s = phase(s, 'break', at); else if (s.round >= s.rounds) { events.push({ type: 'session.done', at, round: s.round }); s = { ...s, phase: 'idle', endAt: at, left: 0, len: 0 }; } else s = phase({ ...s, round: s.round + 1 }, 'work', at);
    } else {
      events.push({ type: 'break.done', at, round: s.round });
      if (s.round >= s.rounds) { events.push({ type: 'session.done', at, round: s.round }); s = { ...s, phase: 'idle', endAt: at, left: 0, len: 0 }; } else s = phase({ ...s, round: s.round + 1 }, 'work', at);
    }
  }
  return { f: s, events };
}
// skip: work -> break now (the work so far counts); break -> the next round now, or the end
export function skip(f, now) {
  if (f.phase === 'work') { const w = elapsedWork(f, now); return phase({ ...f, worked: w }, f.brk > 0 ? 'break' : 'work', now); }
  if (f.phase === 'break') return f.round >= f.rounds ? { ...f, phase: 'idle', endAt: now, left: 0, len: 0 } : phase({ ...f, round: f.round + 1 }, 'work', now);
  return f;
}
// the finished session as a record, or null when under half a minute of work was done (live: Math.round(worked / 60) > 0)
export function record(f, now, zone = deviceZone()) {
  const worked = f.phase === 'idle' ? f.worked : elapsedWork(f, now), minutes = Math.round(worked / 60); if (minutes < 1) return null;
  const at = f.startedAt || now, z = toZone(at, zone), r = { startedAt: z.date + 'T' + z.time + ':' + String(z.second).padStart(2, '0'), date: z.date, minutes, task: f.label || '', at, source: f.source || 'manual', rounds: f.round };
  for (const k of ['blockId', 'taskId', 'eventId', 'room', 'tag']) if (f[k]) r[k] = f[k];
  return r;
}
// end now: the record (or null) and an idle state that keeps the length choice
export const end = (f, now, zone) => ({ record: record(f, now, zone), f: idle({ work: f.work, brk: f.brk, rounds: f.rounds, label: '' }) });
// the label a session starts with: the block or task it comes from
export const labelFrom = ({ block, task } = {}) => String((task && (task.title || task.name)) || (block && (block.title || block.activity)) || '').replace(/\s+/g, ' ').trim().slice(0, CFG.focus.labelMax);
// a length from a block: a 50 minute block starts 50/10, anything else the nearest preset
export function presetFor(minutes) { const P = CFG.focus.presets, m = Math.round(minutes); const hit = P.find((p) => p[0] === m); if (hit) return { work: hit[0], brk: hit[1] }; if (!(m >= 5)) return null; return { work: Math.min(CFG.focus.maxWork, m), brk: m >= 45 ? 10 : 5 }; }
