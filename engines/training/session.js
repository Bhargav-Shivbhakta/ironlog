// Guided session state, the unsaved-session draft, and persisted rest timers, all through the device kv interface
// (data/sync/kv.js: get / set / del). Port of gym/index.html: readLive/writeLive, startLiveSession (state part), moveLive,
// finishLiveSession/endLiveSession (state part), saveWorkout (session append, fewer-sets guard), saveOneExercise (row rules),
// readRestTimers/saveRestTimerState/restoreRestTimers, suggestRestFromRow (chip text), floor-mode rest adjust.
import { fmtSec, restReason, suggestedRestFor, restoreRests } from './rest.js';

export const LIVE_KEY = 'ironlog-gym-live-v12';
export const REST_KEY = 'ironlog-gym-rest-v1';
export const DRAFT_PREFIX = 'ironlog-gym-draft:';

// ---- the open guided session (survives a reload; memory copy when the device store is unavailable, like the live liveMem) ----
export function createLiveStore(kv) {
  let mem = null;
  return {
    async read() { try { const v = await kv.get(LIVE_KEY); return v === undefined ? null : v; } catch { return mem; } },
    async write(state) { mem = state; try { if (state) await kv.set(LIVE_KEY, state); else await kv.del(LIVE_KEY); } catch { /* memory copy stays */ } },
  };
}
// Start (or resume) a session. Resuming the same profile/date/day/mode keeps its clock; a different open one is replaced and returned in `replaced` (for the undo toast).
export function startState(existing, { profileId, date, day, mode = 'regular', now }) {
  const same = !!existing && existing.profileId === profileId && existing.date === date && existing.day === day && (existing.mode || 'regular') === mode;
  const replaced = existing && !same && existing.profileId === profileId ? existing : null;
  return { state: same ? existing : { profileId, date, day, mode, index: 0, startedAt: now, floor: false }, replaced };
}
export const moveIndex = (state, index, count) => ({ ...state, index: Math.max(0, Math.min(count - 1, index)) });
export const clampIndex = (state, count) => Math.max(0, Math.min(count - 1, state.index || 0));
export const matchesTrain = (state, view) => !!view.cardCount && view.date === state.date && view.day === state.day && view.mode === (state.mode || 'regular');
export function fmtDuration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(r).padStart(2, '0');
}
// 'YYYY-MM-DDTHH:mm:ss.mmmZ' (the stored session time stamps), built by hand: local dates never come from toISOString (core/structure.test.js)
export function isoInstant(ms) { const d = new Date(ms), p = (n, w = 2) => String(n).padStart(w, '0'); return `${p(d.getUTCFullYear(), 4)}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}.${p(d.getUTCMilliseconds(), 3)}Z`; }
export const sessionSeconds = (state, endedAt) => Math.max(0, Math.round((endedAt - state.startedAt) / 1000));
// Finish: the session entry appended to the day's record, and the day total (the "Guided session length" chart reads sessionDurationSec).
export function addSession(existing, state, endedAt) {
  const durationSec = sessionSeconds(state, endedAt);
  const sessions = ((existing && existing.sessions) || []).concat([{ startedAt: isoInstant(state.startedAt), endedAt: isoInstant(endedAt), durationSec }]);
  return { sessions, sessionDurationSec: sessions.reduce((s, x) => s + (x.durationSec || 0), 0), durationSec };
}
export const endedMessage = (durationSec) => 'Session saved ✓ — ' + Math.max(1, Math.round(durationSec / 60)) + ' min';

// ---- saving rules ----
// "Save Workout" guard: saving fewer sets than the day already holds needs a confirm; half-filled sets are skipped with a confirm too.
export function saveGuard(existing, exercises, incompleteCount = 0) {
  const existingSetCount = existing ? existing.exercises.reduce((s, e) => s + e.sets.length, 0) : 0;
  const newSetCount = exercises.reduce((s, e) => s + e.sets.length, 0);
  return { existingSetCount, newSetCount, confirmReduce: existingSetCount > 0 && newSetCount < existingSetCount, confirmIncomplete: incompleteCount > 0, empty: !exercises.length };
}
// Form rows -> sets: both weight and reps = a set; only one of them = incomplete (skipped, counted). rows: [{weight, reps, effort}] as strings.
export function setsFromRows(rows) {
  const sets = []; let incomplete = 0;
  for (const r of rows) {
    const weight = r.weight !== '' && r.weight != null ? parseFloat(r.weight) : null, reps = r.reps !== '' && r.reps != null ? parseInt(r.reps) : null, effort = r.effort !== '' && r.effort != null ? parseInt(r.effort) : null;
    if (weight != null && reps != null) sets.push({ weight, reps, effort }); else if (weight != null || reps != null) incomplete++;
  }
  return { sets, incomplete };
}
// "Log this exercise": put the sets into the day record; no sets removes the exercise (so a deleted last set does not come back).
export function applyExerciseSets(existing, { date, day, mode, id, name }, sets) {
  const doc = existing ? { ...existing, exercises: existing.exercises.slice() } : { date, day, mode, exercises: [] };
  const idx = doc.exercises.findIndex((e) => e.id === id);
  if (!sets.length) { if (idx !== -1) doc.exercises.splice(idx, 1); return { doc, changed: idx !== -1 }; }
  const entry = { id, name, sets };
  if (idx === -1) doc.exercises.push(entry); else doc.exercises[idx] = entry;
  return { doc, changed: true };
}
export const loggedMessage = (incomplete) => (incomplete > 0 ? 'Saved (' + incomplete + ' incomplete set' + (incomplete === 1 ? '' : 's') + ' skipped)' : 'Logged ✓');

// ---- unsaved-session draft: the form values of a session in progress, kept on the device so a crash or reload loses nothing ----
export function createDraftStore(kv) {
  const key = (profileId, date, day, mode = 'regular') => `${DRAFT_PREFIX}${profileId}:${date}:${mode}:${day}`;
  return {
    key,
    async save(profileId, date, day, mode, exercises, now = Date.now()) { await kv.set(key(profileId, date, day, mode), { exercises, savedAt: now }); },
    async load(profileId, date, day, mode) { const v = await kv.get(key(profileId, date, day, mode)); return v === undefined ? null : v; },
    async clear(profileId, date, day, mode) { await kv.del(key(profileId, date, day, mode)); },
    async list() { const out = []; for (const k of await kv.keys(DRAFT_PREFIX)) out.push({ key: k, ...(await kv.get(k)) }); return out; },
    async prune(now = Date.now(), maxAgeDays = 14) { for (const d of await this.list()) if (now - d.savedAt > maxAgeDays * 86400000) await kv.del(d.key); },
  };
}

// ---- rest timers kept across a reload: {exerciseId: {endAt, total}} ----
export function createRestStore(kv) {
  const read = async () => { try { return (await kv.get(REST_KEY)) || {}; } catch { return {}; } };
  return {
    read,
    async save(exId, endAt, total) { const m = await read(); if (endAt == null) delete m[exId]; else m[exId] = { endAt, total }; await kv.set(REST_KEY, m); },
    // at page load: running timers come back with their real end time, finished ones are dropped (no stale alert)
    async restore(now) { const m = await read(), live = restoreRests(m, now); if (Object.keys(live).length !== Object.keys(m).length) await kv.set(REST_KEY, live); return live; },
  };
}
// The line under a set after an effort is chosen. userEdited: the person typed their own rest, so only suggest.
export function restChip(baseRest, effort, userEdited) {
  const sug = suggestedRestFor(baseRest || 60, effort);
  if (sug == null) return null;
  return { seconds: sug, setInput: !userEdited, text: userEdited ? `Suggest ${fmtSec(sug)} (Effort ${effort}) — tap to use` : `Rest ${fmtSec(sug)} · Effort ${effort} — ${restReason(effort)}` };
}
// Floor mode -15s / +15s changes the planned rest (min 15 s), not a running timer.
export const adjustPlannedRest = (current, delta) => Math.max(15, (parseInt(current, 10) || 60) + delta);
export const plannedRestText = (current) => 'Rest ' + fmtSec(parseInt(current, 10) || 60) + ' planned';
