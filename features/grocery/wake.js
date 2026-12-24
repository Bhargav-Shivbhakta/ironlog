// Keep the screen on while Cook is open (rating 2026-12-23, Paprika's cook mode): one lock, asked for again when the page comes back, let go on close.
// on(cb) asks; cb(text) is told what happened ('Screen stays on' or a plain reason). off() lets go.
export function createWake(nav = typeof navigator !== 'undefined' ? navigator : null, doc = typeof document !== 'undefined' ? document : null) {
  let want = false, lock = null, tell = () => {};
  async function ask() {
    if (!nav || !nav.wakeLock || !nav.wakeLock.request) return tell('');
    try { const l = await nav.wakeLock.request('screen'); if (!want) { l.release().catch(() => {}); return; } lock = l; l.addEventListener && l.addEventListener('release', () => { if (lock === l) lock = null; }); tell('Screen stays on'); }
    catch { tell(''); }
  }
  if (doc) doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'visible' && want && !lock) ask(); });
  return {
    on(cb) { if (cb) tell = cb; if (want) return; want = true; return ask(); },
    off() { want = false; const l = lock; lock = null; tell = () => {}; if (l) return l.release().catch(() => {}); },
    get held() { return !!lock; },
  };
}
