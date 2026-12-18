// First-paint peek (peek-brief): draws the widget's first screen from the last real render, kept in kv by widget.js (key PEEK_KEY).
// No engine, no sheets, no model: this file imports nothing. The full app loads on idle and the shell redraws it (lazy.js `peeks`).
export const PEEK_KEY = 'sch.peek.v1';
const wait = '<div class="scard" role="status" aria-live="polite"><div class="sc-t">Schedule</div><div class="sc-s">Opening your day…</div></div>';
export async function peek(h, registry) {
  registry.register({ type: 'schedule', app: 'schedule', title: 'Schedule', icon: 'calendar-clock',
    async load(size) {
      let snap = null; try { snap = h.kv ? await h.kv.get(PEEK_KEY) : null; } catch { snap = null; }
      const hit = snap && snap.date === h.today() && snap.sizes && snap.sizes[size];
      return hit ? { body: hit.body || '', tools: hit.tools || '', meta: hit.meta || '' } : { body: wait, tools: '', meta: '' };
    } });
}
