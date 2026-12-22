// First-paint peek (docs/briefs/peek-brief.txt): draws the widget's first screen from the last real render, kept in kv by widget.js (PEEK_KEY). Imports nothing.
// The full Notes (engine, sheets, menus) loads on idle or on the first tap (c.ensure) and the shell redraws it. The shell maps it: peeks.notes = (await import('../notes/peek.js')).peek.
export const PEEK_KEY = 'notes.peek.v1';
const wait = '<p class="nw-empty" role="status">Opening your notes…</p>';
export async function peek(h, registry, c = {}) {
  let wired = false, busy = false;
  // A tap (or Enter in the add box) on the first paint: load the real app, redraw, then do that one thing there, once. Only peek markup is caught
  // ([data-pk], which the real widget never draws), so nothing the real app draws, and not the replayed click itself, can be caught or done twice.
  // If the app cannot load (offline and not on the device yet) the typed text stays in the box and the next tap tries again.
  const ask = async (e) => {
    const hit = e.target.closest && e.target.closest('[data-pk]'), t = hit && (e.type === 'submit' ? hit.closest('form') : e.target.closest('[data-act^="nt."],[data-form^="nt."] button'));
    if (!t || !c.ensure) return; e.stopPropagation(); e.preventDefault(); if (busy) return; busy = true;
    const f = t.closest('[data-form^="nt."]'), w = t.closest('.widget');
    try {
      const x = await c.ensure('notes'), app = (x && x.widget) || x; if (app && app.refresh) await app.refresh();
      // the redraw replaces the peek; a box being typed in is kept, so take the marks off whatever is left
      const sel = f ? `[data-form="${CSS.escape(f.dataset.form)}"]` : `[data-act="${CSS.escape(t.dataset.act)}"]`, el = t.isConnected ? (f || t) : w && w.querySelector(sel);
      if (w) for (const n of w.querySelectorAll('[data-pk]')) n.removeAttribute('data-pk');
      if (el) { if (f) el.requestSubmit(); else el.click(); }
    } catch (x) { console.error(x); } finally { busy = false; }
  };
  const wire = () => { if (!wired && typeof document !== 'undefined') { wired = true; document.addEventListener('click', ask, true); document.addEventListener('submit', ask, true); } };
  const mark = (html) => String(html || '').replace(/ data-(act|form)="nt\./g, ' data-pk data-$1="nt.');
  registry.register({ type: 'notes', app: 'notes', title: 'Notes', icon: 'notebook-pen', async load(size) {
    wire(); let snap = null; try { snap = h.kv ? await h.kv.get(PEEK_KEY) : null; } catch { snap = null; }
    const hit = snap && snap.date === h.today() && snap.sizes && snap.sizes[size];
    return hit ? { body: mark(hit.body), tools: mark(hit.tools), meta: hit.meta || '' } : { body: wait, tools: '', meta: '' }; } });
}
