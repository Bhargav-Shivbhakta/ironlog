// First-paint peek (peek-brief): draws the widget's first screen from the last real render, kept in kv by widget.js (key PEEK_KEY).
// No engine, no sheets, no model: this file imports nothing at once (the row fit, fit.js, comes after the first paint). The full app loads on idle and the shell redraws it (lazy.js `peeks`).
export const PEEK_KEY = 'cal.peek.v1';
const wait = '<div class="ccard" role="status" aria-live="polite"><div class="cc-t">Calendar</div><div class="cc-s">Opening your calendar…</div></div>';
export async function peek(h, registry) {
  registry.register({ type: 'calendar', app: 'calendar', title: 'Calendar', icon: 'calendar-days',
    async load(size) {
      let snap = null; try { snap = h.kv ? await h.kv.get(PEEK_KEY) : null; } catch { snap = null; }
      const hit = snap && snap.date === h.today() && snap.sizes && snap.sizes[size];
      // the kept body is the one before the row fit: the fit (rows that show while they fit, no repeat of what Schedule shows) runs once it is on screen
      if (hit && typeof requestAnimationFrame === 'function') requestAnimationFrame(() => requestAnimationFrame(() => import('./fit.js').then((f) => f.fit()).catch(() => {})));
      return hit ? { body: hit.body || '', tools: hit.tools || '', meta: hit.meta || '' } : { body: wait, tools: '', meta: '' };
    } });
}
