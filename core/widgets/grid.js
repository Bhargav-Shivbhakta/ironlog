// The widget grid: renders a saved layout into .wgrid, loads each widget's body only when it is near the screen
// (IntersectionObserver), shows loading / error (Retry) / locked states, and re-draws one widget when its size changes.
// CSS does the columns (4 / 8 / 12 by the grid's own width) and the row maths; layout.js mirrors it for saving.
import { frameHTML } from './frame.js';
import { normalize } from './layout.js';

export function mountGrid(host, { layout, registry, owned = () => true, edit = false, partner = null, observe = true, rootMargin = '300px' }) {
  host.classList.add('wgrid-wrap');
  const grid = document.createElement('div'); grid.className = 'wgrid'; host.replaceChildren(grid);
  let items = normalize(layout);
  const state = new Map();  // id -> {state, body}
  const io = observe && 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); load(e.target.dataset.id); } }), { rootMargin }) : null;

  const opts = it => {
    const def = registry.get(it.type) || {};
    const st = state.get(it.id) || { state: 'loading' };
    return { id: it.id, type: it.type, app: def.app || it.type, title: def.title || it.type, icon: def.icon || 'layout-grid', size: it.size, edit, partner: it.partner || partner,
      state: owned(def.app || it.type) ? st.state : 'locked', body: st.body, meta: st.meta, tools: st.tools, empty: st.empty };
  };
  function draw(it) {
    const old = grid.querySelector(`[data-id="${CSS.escape(it.id)}"]`);
    const t = document.createElement('template'); t.innerHTML = frameHTML(opts(it));
    const el = t.content.firstElementChild;
    old ? old.replaceWith(el) : grid.append(el);
    return el;
  }
  async function load(id) {
    const it = items.find(x => x.id === id); if (!it) return;
    const def = registry.get(it.type);
    if (!def || !owned(def.app)) return draw(it);
    const size = it.size;
    try {
      const r = await registry.load(it.type, size);
      if (items.find(x => x.id === id)?.size !== size) return;           // resized meanwhile: that load is stale
      const o = typeof r === 'string' ? { body: r } : r || {};
      state.set(id, { state: o.empty ? 'empty' : 'ready', body: o.body, meta: o.meta, tools: o.tools, empty: o.empty });
    } catch (e) { state.set(id, { state: 'error' }); }
    draw(it);
  }
  function render() {
    grid.replaceChildren();
    for (const it of items) {
      const def = registry.get(it.type);
      if (!def || !owned(def.app)) { draw(it); continue; }
      const el = draw(it);
      io ? io.observe(el) : load(it.id);
    }
  }
  grid.addEventListener('click', e => {
    const b = e.target.closest('[data-act="retry"]'); if (!b) return;
    const el = b.closest('.widget'); state.delete(el.dataset.id); draw(items.find(x => x.id === el.dataset.id)); load(el.dataset.id);
  });
  render();
  return {
    grid, load,
    setSize(id, size) { const it = items.find(x => x.id === id); if (!it || !registry.supports(it.type, size)) return false; it.size = size; state.delete(id); const el = draw(it); io ? io.observe(el) : load(id); return true; },
    setLayout(l) { items = normalize(l); state.clear(); render(); },
    items: () => items.map(x => ({ ...x })),
    destroy() { io && io.disconnect(); },
  };
}
