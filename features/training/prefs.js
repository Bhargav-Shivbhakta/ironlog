// Training's own preferences (Settings v2 must-haves, CEO 2026-12-23): rest timer, keep the screen on, personal best alerts, the bar and the plates you have.
// Kept on the device under training.<key> (like training.media). The defaults are today's behaviour, so nothing changes until the person picks something:
// the timer starts after a set with each exercise's own rest, a new best says so with the trophy and a buzz, the screen may sleep, a standard bar and plates.
export const BARS = { std: { kg: 20, lb: 45 }, short: { kg: 15, lb: 35 }, tech: { kg: 10, lb: 25 } };
export const PLATE_CHOICES = { kg: [25, 20, 15, 10, 5, 2.5, 1.25, 0.5], lb: [55, 45, 35, 25, 10, 5, 2.5] };
export const PLATE_STANDARD = { kg: [20, 15, 10, 5, 2.5, 1.25], lb: [45, 35, 25, 10, 5, 2.5] };          // engines/training/plates.js PLATE_SETS
export const REST_CHOICES = [0, 60, 90, 120, 150, 180, 240];                                                // 0 = each exercise's own rest
export const PREFS = Object.freeze({ restAuto: true, restSec: 0, pbAlert: true, wake: false, bar: 'std', plates: null });
const KEYS = Object.keys(PREFS);

export async function readPrefs(kv) {
  const out = { ...PREFS };
  if (!kv) return out;
  await Promise.all(KEYS.map(async (k) => { try { const v = await kv.get('training.' + k); if (v != null) out[k] = v; } catch { /* the default */ } }));
  if (!BARS[out.bar]) out.bar = 'std';
  if (!REST_CHOICES.includes(+out.restSec)) out.restSec = 0;
  return out;
}
// the plates you have for a unit (null = the standard set), sorted large to small
export function platesFor(P, unit) {
  const u = unit === 'lb' ? 'lb' : 'kg', own = P && P.plates && Array.isArray(P.plates[u]) ? P.plates[u].filter((x) => PLATE_CHOICES[u].includes(x)) : null;
  return (own && own.length ? own : PLATE_STANDARD[u]).slice().sort((a, b) => b - a);
}
export const barFor = (P, unit) => (BARS[(P && P.bar) || 'std'] || BARS.std)[unit === 'lb' ? 'lb' : 'kg'];
export const plateOpts = (P, unit) => ({ bar: barFor(P, unit), plates: platesFor(P, unit) });
// the rest a set starts: the chosen length, or the exercise's own
export const restFor = (P, exerciseRest) => (P && +P.restSec > 0 ? +P.restSec : exerciseRest || 90);

// Keep the screen on while a workout is under way (Screen Wake Lock API). A lock is dropped by the browser when the page is hidden: it is asked for again on return.
export function createWake(nav = typeof navigator !== 'undefined' ? navigator : null, doc = typeof document !== 'undefined' ? document : null) {
  let want = false, lock = null, asking = null;
  const ok = () => !!(nav && nav.wakeLock && nav.wakeLock.request);
  async function take() {
    if (!want || lock || asking || !ok() || (doc && doc.visibilityState === 'hidden')) return;
    asking = nav.wakeLock.request('screen').then((l) => { lock = l; l.addEventListener && l.addEventListener('release', () => { lock = null; }); if (!want) drop(); }).catch(() => {}).finally(() => { asking = null; });
    await asking;
  }
  function drop() { const l = lock; lock = null; if (l && l.release) l.release().catch(() => {}); }
  if (doc && doc.addEventListener) doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'visible') take(); });
  return {
    supported: ok,
    sync(on) { want = !!on; if (want) return take(); drop(); return Promise.resolve(); },
    get held() { return !!lock; },
  };
}
