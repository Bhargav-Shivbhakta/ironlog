// Timer pledges (rating gap 4): a countdown ("Read for 20 minutes") or a stopwatch on the pledge itself, not only from Clock.
// One run per pledge, kept on this device (localStorage) so a reload or a closed sheet does not lose it. The clock text updates in place
// once a second (never a redraw, so focus and taps are kept); when a countdown reaches zero the pledge is ticked through the same
// check as the Check in button, with Undo. Pure helpers first so node tests can read them.
const KEY = 'pledge.timers';
const now = () => Date.now();

// a run: {at: start ms, min: minutes (0 = stopwatch)}
export const left = (run, t = now()) => (run.min ? Math.max(0, run.min * 60000 - (t - run.at)) : 0);
export const gone = (run, t = now()) => Math.max(0, t - run.at);
export const finished = (run, t = now()) => !!run.min && left(run, t) <= 0;
// 754000 -> "12:34", 3725000 -> "1:02:05"
export function clockText(ms) {
  const s = Math.ceil(Math.max(0, ms) / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60, p = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(x)}` : `${m}:${p(x)}`;
}
export const readText = (run, t = now()) => (run.min ? clockText(left(run, t)) : clockText(gone(run, t)));
// minutes a stopwatch ran, for a pledge that counts minutes (at least 1 once it has run at all)
export const minutesRun = (run, t = now()) => Math.max(1, Math.round(gone(run, t) / 60000));

let runs = null, iv = null, onEnd = null;
const store = () => { try { return globalThis.localStorage || null; } catch { return null; } };
function all() {
  if (runs) return runs; runs = {};
  try { const raw = JSON.parse((store() && store().getItem(KEY)) || '{}'); for (const [id, r] of Object.entries(raw)) if (r && Number.isFinite(r.at) && Number.isFinite(r.min)) runs[id] = { at: r.at, min: r.min }; } catch { /* a broken copy starts empty */ }
  return runs;
}
const save = () => { try { const s = store(); if (s) s.setItem(KEY, JSON.stringify(all())); } catch { /* private mode: the run lives until the page closes */ } };

export const runOf = (id) => all()[id] || null;
export function start(id, min) { all()[id] = { at: now(), min: Math.max(0, Math.round(+min || 0)) }; save(); loop(); return runOf(id); }
export function stop(id) { const r = runOf(id); delete all()[id]; save(); return r; }
export function restore(id, run) { if (run) { all()[id] = run; save(); loop(); } }
// fn(id, run) is called once for each countdown that reaches zero while the app is open
export function onFinish(fn) { onEnd = fn; loop(); }

function paint() {
  if (typeof document === 'undefined') return;
  for (const el of document.querySelectorAll('[data-timer-clock]')) { const r = runOf(el.dataset.timerClock); if (r) { const t = readText(r); if (el.textContent !== t) el.textContent = t; } }
}
function step() {
  paint();
  // a finished countdown waits (showing 0:00 and Check in) until the app's actions are ready to tick it
  if (onEnd) for (const [id, r] of Object.entries(all())) if (finished(r)) { stop(id); Promise.resolve(onEnd(id, r)).catch(() => {}); }
  if (!Object.keys(all()).some((id) => !finished(all()[id]) || onEnd)) { clearInterval(iv); iv = null; }
}
function loop() { if (!iv && Object.keys(all()).length && typeof setInterval === 'function') iv = setInterval(step, 1000); }
// the ticket calls this when it draws a run, so the clock moves after a reload
export const wake = () => loop();
// for tests: forget the copy in memory
export function _reset() { runs = null; if (iv) clearInterval(iv); iv = null; onEnd = null; }
