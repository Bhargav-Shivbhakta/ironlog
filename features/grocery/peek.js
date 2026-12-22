// First paint for Today (docs/briefs/peek-brief.txt): the widget body the real Grocery / Cook widget drew last time, kept on this device per person, size and look.
// No engine, no views, no sheets load to show it; a tap wakes the real widget (c.ensure) and repeats the tap. The shell calls upgraded() when the real one is in.
// Wire: ctx.peeks.grocery = peekGrocery. The person's id comes from h.uid() / h.me() / c.uid, else nothing is shown from the cache.
export const peekKey = (type, uid, size, look) => `${type}.peek.${uid}.${size}.${look}`;
const uidOf = (h, c) => { try { const f = (h && (h.uid || h.me)) || (c && c.uid); const v = typeof f === 'function' ? f() : f; return v && typeof v === 'object' ? v.uid : v; } catch { return null; } };
export const savePeek = (type, uid, size, look, html) => { try { if (uid && html) localStorage.setItem(peekKey(type, uid, size, look), String(html).slice(0, 60000)); } catch { /* no storage: the next open just waits for the real widget */ } };
export async function peekGrocery(h, registry, c = {}) {
  let woke = false;
  if (typeof document !== 'undefined') document.addEventListener('click', (e) => { const t = e.target.closest && e.target.closest('[data-act^="g."],[data-act^="c."]'); if (!t || woke || !c.ensure || !t.closest('[data-type="grocery"],[data-type="cook"]')) return; woke = true; e.stopPropagation(); e.preventDefault(); c.ensure('grocery').then(() => setTimeout(() => t.click(), 0)); }, true);   // its own cards only: Chores' controls are c.* too
  const def = (type, app, title, icon) => registry.register({ type, app, title, icon, async load(size) {
    const uid = uidOf(h, c), look = (typeof document !== 'undefined' && document.documentElement.dataset.look) || 'precision'; let html = null;
    try { html = uid && localStorage.getItem(peekKey(type, uid, size, look)); } catch { /* no storage */ }
    return { body: html || `<div class="wl"><span class="t">${title}<small>Opening…</small></span></div>` };
  } });
  def('grocery', 'grocery', 'Grocery', 'shopping-basket'); def('cook', 'diet', 'Cook together', 'cooking-pot');
}
