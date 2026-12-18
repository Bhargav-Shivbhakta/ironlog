// First paint for Today (docs/briefs/peek-brief.txt): the widget body the real widget drew last time, kept on this device per person, size and look.
// No engine, no views, no sheets are loaded to show it; a tap wakes the real widget (c.ensure) and repeats the tap. The numbers are the last known ones until the real widget replaces them (the shell calls upgraded).
// Wire: peeks.budget = peekBudget in the shell's ctx.peeks. The person's id comes from h.uid() / h.me() / c.uid, else nothing is shown from the cache (never another person's money).
export const peekKey = (uid, size, look) => `budget.peek.${uid}.${size}.${look}`;
const uidOf = (h, c) => { try { const f = (h && (h.uid || h.me)) || (c && c.uid); const v = typeof f === 'function' ? f() : f; return v && typeof v === 'object' ? v.uid : v; } catch { return null; } };
export async function peekBudget(h, registry, c = {}) {
  // until the real widget is in, the first tap on a Budget control wakes it and then repeats that tap
  let woke = false; if (typeof document !== 'undefined') document.addEventListener('click', (e) => { const t = e.target.closest && e.target.closest('[data-act^="b."]'); if (!t || woke || !c.ensure) return; woke = true; e.stopPropagation(); e.preventDefault(); c.ensure('budget').then(() => setTimeout(() => t.click(), 0)); }, true);
  registry.register({ type: 'budget', app: 'budget', title: 'Budget', icon: 'wallet', async load(size) {
    const uid = uidOf(h, c), look = (typeof document !== 'undefined' && document.documentElement.dataset.look) || 'precision'; let html = null;
    try { html = uid && localStorage.getItem(peekKey(uid, size, look)); } catch { /* no storage */ }
    const body = html || '<div class="wl"><span class="t">Budget<small>Opening…</small></span></div>';
    return { body };
  } });
}
