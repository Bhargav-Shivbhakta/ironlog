// First-paint peek (docs/briefs/peek-brief.txt). Pledge is a PRIVATE widget (CEO 2026-12-18): nothing of it is kept on the device, so the peek draws a quiet
// placeholder only (PEEK_KEY names the old kept copy, which widget.js removes).
// No engine, no model, no sheets: this file imports nothing. The full app loads on idle and the shell redraws it (features/integration/lazy.js `peeks`).
export const PEEK_KEY = 'plg.peek.v1';
const wait = '<div class="wempty" role="status" aria-live="polite"><p class="wq">Pledge</p><p class="wsub">Opening your pledges…</p></div>';
export async function peek(h, registry) {
  for (const [type, title] of [['pledge', 'Pledge'], ['pledge-one', 'One pledge']]) registry.register({ type, app: 'pledge', title, icon: 'flag',
    async load(size) {
      void h; void size; return { body: wait, tools: '', meta: '' };
    } });
}
