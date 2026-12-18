// Timers keep an END TIME, not a countdown, so a reload, a sleeping phone or a second device shows the same time left (clock-ten, "Timer accuracy").
// timer = {id, name, total (s), run, endAt (ms, while running), left (s, while paused), rang?, from?: {app, ref}}.
// Reads the live record {id, name, total, remaining, running, startedAt, remainingAtStart} too (fromLive), with the same seconds.
import { CFG } from './config.js';
import { dur } from './time.js';

export const left = (t, now) => (t.run ? Math.max(0, Math.floor((t.endAt - now) / 1000)) : Math.max(0, t.left));
export const progress = (t, now) => (t.total ? Math.max(0, Math.min(1, 1 - left(t, now) / t.total)) : 0);
export const endsAt = (t, now) => (t.run ? t.endAt : now + left(t, now) * 1000);
export const nameFor = (sec) => dur(sec) + ' timer';
export function make({ name, total, from = null, run = true }, now, id) {
  const s = Math.round(+total); if (!(s >= 1)) return { error: 'length', message: 'Pick a length of at least one second' };
  if (s > CFG.timers.max) return { error: 'length', message: 'Timers can run up to 99 hours' };
  const t = { id, name: String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40) || nameFor(s), total: s, run: !!run, left: s, endAt: run ? now + s * 1000 : 0 }; if (from) t.from = from; return { timer: t };
}
export const start = (t, now) => (t.run ? t : { ...t, run: true, rang: false, endAt: now + t.left * 1000 });
export const pause = (t, now) => (t.run ? { ...t, run: false, left: left(t, now), endAt: 0 } : t);
export const addTime = (t, sec, now) => (t.run ? { ...t, endAt: t.endAt + sec * 1000, total: t.total + sec, rang: false } : { ...t, left: t.left + sec, total: t.total + sec });
export const restart = (t, now) => ({ ...t, run: true, rang: false, left: t.total, endAt: now + t.total * 1000 });
export const done = (t, now) => t.run && t.endAt <= now;
export const finish = (t) => ({ ...t, run: false, left: 0, endAt: 0, rang: true });
export function fromLive(l, now) {
  let remaining = Number(l.remaining), run = false;
  if (l.running && l.startedAt && l.remainingAtStart != null) { const r = l.remainingAtStart - Math.floor((now - l.startedAt) / 1000); if (r <= 0) remaining = 0; else { remaining = r; run = true; } }
  const t = { id: l.id, name: l.name, total: l.total, run, left: remaining, endAt: run ? now + remaining * 1000 : 0 }; return t;
}
// remembered timers: most recent first, one per name and length, six kept
export function remember(recents, name, total) {
  const n = String(name || '').trim(); if (!n || !total) return recents || [];
  return [[n, total], ...(recents || []).filter((r) => !(r[0] === n && r[1] === total))].slice(0, CFG.timers.recents);
}
export const suggestions = (recents, running = []) => { const names = new Set(running.map((t) => t.name)); return [...(recents || []), ...CFG.timers.starters.filter((s) => !(recents || []).some((r) => r[0] === s[0]))].filter((r) => !names.has(r[0])); };

// "simmer 12 minutes", "1 hour 30 min", "90 sec", "1:30:00", "half an hour", "an hour" -> {sec, name}. For a recipe step or a block that names a time.
const W = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30 };
const UNIT = '(\\d+(?:[.,]\\d+)?|\\ba\\b|\\ban\\b|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty)\\s*(hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)\\b';
export function parseDuration(text) {
  const orig = String(text || '').toLowerCase(); let s = orig, sec = 0, m;
  if ((m = /(\d{1,2}):(\d{2}):(\d{2})/.exec(s))) sec = +m[1] * 3600 + +m[2] * 60 + +m[3];
  else {
    if ((m = /half an? hour/.exec(s))) { sec = 1800; s = s.replace(m[0], ' '.repeat(m[0].length)); }
    const re = new RegExp(UNIT, 'g');
    while ((m = re.exec(s))) { const n = W[m[1]] != null ? W[m[1]] : parseFloat(m[1].replace(',', '.')), u = m[2][0]; sec += u === 'h' ? n * 3600 : u === 'm' ? n * 60 : n; }
  }
  sec = Math.round(sec); if (sec < 1 || sec > CFG.timers.max) return null;
  const name = orig.replace(/half an? hour/g, ' ').replace(/\d{1,2}:\d{2}:\d{2}/g, ' ').replace(new RegExp(UNIT, 'g'), ' ').replace(/\b(for|about|around|until|and|then|the|total)\b/g, ' ').replace(/[^a-z\s'-]/g, ' ').replace(/\s+/g, ' ').trim();
  return { sec, name: name ? name[0].toUpperCase() + name.slice(1, 40) : '' };
}
