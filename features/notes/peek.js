// First-paint peek (docs/briefs/peek-brief.txt): draws the widget's first screen from the last real render, kept in kv by widget.js (PEEK_KEY). Imports nothing.
// The full Notes (engine, sheets, menus) loads on idle or on the first tap (c.ensure) and the shell redraws it. The shell maps it: peeks.notes = (await import('../notes/peek.js')).peek.
export const PEEK_KEY = 'notes.peek.v1';
const wait = '<p class="nw-empty" role="status">Opening your notes…</p>';
export async function peek(h, registry, c = {}) {
  let wired = false;
  // a tap (or Enter in the add box) on the first paint asks for the real widget, then does the same thing there, with the typed text carried over. The page
  // never navigates: if the app cannot load (offline and not on the device yet) the text stays in the box and the next tap tries again.
  const off = () => { document.removeEventListener('click', ask, true); document.removeEventListener('submit', ask, true); };
  const ask = (e) => { const form0 = e.type === 'submit' && e.target.closest && e.target.closest('[data-form^="nt."]'), t = form0 || (e.target.closest && e.target.closest('[data-act^="nt."],[data-form^="nt."] button')); if (!t || !c.ensure || !t.closest('.widget[data-type="notes"]')) return;
    const f = t.closest('[data-form^="nt."]'), act = f ? null : t.dataset.act, form = f && f.dataset.form, val = f && (f.querySelector('input') || {}).value; e.stopPropagation(); e.preventDefault();
    Promise.resolve(c.ensure('notes')).then(() => setTimeout(() => { off(); if (form) { const g = document.querySelector(`[data-form="${CSS.escape(form)}"]`), i = g && g.querySelector('input'); if (i && val) { i.value = val; g.requestSubmit(); } } else { const x = document.querySelector(`[data-act="${CSS.escape(act)}"]`); if (x) x.click(); } }, 80)).catch(() => {}); };
  const wire = () => { if (!wired && typeof document !== 'undefined') { wired = true; document.addEventListener('click', ask, true); document.addEventListener('submit', ask, true); setTimeout(off, 15000); } };
  registry.register({ type: 'notes', app: 'notes', title: 'Notes', icon: 'notebook-pen', async load(size) {
    wire(); let snap = null; try { snap = h.kv ? await h.kv.get(PEEK_KEY) : null; } catch { snap = null; }
    const hit = snap && snap.date === h.today() && snap.sizes && snap.sizes[size];
    return hit ? { body: hit.body || '', tools: hit.tools || '', meta: hit.meta || '' } : { body: wait, tools: '', meta: '' }; } });
}
