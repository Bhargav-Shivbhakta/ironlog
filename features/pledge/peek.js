// First-paint peek (docs/briefs/peek-brief.txt): draws the widget's first screen from the last real render, kept in kv by widget.js (key PEEK_KEY).
// No engine, no model, no sheets: this file imports nothing. The full app loads on idle and the shell redraws it (features/integration/lazy.js `peeks`).
export const PEEK_KEY = 'plg.peek.v1';
const wait = '<div class="wempty" role="status" aria-live="polite"><p class="wq">Pledge</p><p class="wsub">Opening your pledges…</p></div>';
export async function peek(h, registry) {
  for (const [type, title] of [['pledge', 'Pledge'], ['pledge-one', 'One pledge']]) registry.register({ type, app: 'pledge', title, icon: 'flag',
    async load(size) {
      let snap = null; try { snap = h.kv ? await h.kv.get(PEEK_KEY) : null; } catch { snap = null; }
      const hit = snap && snap.date === h.today() && snap.sizes && snap.sizes[type + ':' + size];
      return hit ? { body: hit.body || '', tools: hit.tools || '', meta: hit.meta || '' } : { body: wait, tools: '', meta: '' };
    } });
}
