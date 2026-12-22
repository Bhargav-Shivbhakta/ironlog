// Press and hold to enter edit mode, and drag to reorder, from the mockup: hold a widget 0.55 s (or tap Edit); in edit mode drag a
// widget onto another to take its place, to the left or right edge to turn the page (held 0.45 s), or onto an empty part of a page to
// move it there. bindEdit(root, hooks) -> unbind.
export function bindEdit(root, { isEdit, enter, drop, dropOnPage, turnPage, pageOf, paged, stackStep = () => {} }) {
  let press = null; const L = [];
  const on = (t, fn, o) => { document.addEventListener(t, fn, o); L.push([t, fn, o]); };
  const clearDrop = () => root.querySelectorAll('.widget.drop').forEach((x) => x.classList.remove('drop'));
  let st = null;
  on('pointerdown', (e) => { const k = e.target.closest?.('.sstack'); if (k && root.contains(k)) st = { k, x: e.clientX, y: e.clientY }; });
  on('pointerup', (e) => {
    if (!st) return; const s = st; st = null; let dx = e.clientX - s.x; const dy = e.clientY - s.y; if (s.k.closest('.tpages')) { if (Math.abs(dx) > Math.abs(dy)) return; dx = 0; }      // sideways belongs to the page
    if (Math.abs(dy) > 36 || Math.abs(dx) > 48) stackStep(dy < 0 || dx < 0 ? 1 : -1);
  });
  on('pointerdown', (e) => {
    const w = e.target.closest?.('.wgrid .widget'); if (!w || !root.contains(w) || !w.dataset.id) return;
    if (isEdit()) { if (e.target.closest('.wbadge,select')) return; press = { drag: w, id: w.dataset.id, edge: 0 }; w.classList.add('dragging'); return; }
    if (e.target.closest('button,a,input,select,label')) return;
    press = { w, t: setTimeout(() => { press = null; enter(); }, 550) };
  });
  on('pointermove', (e) => {
    if (!press) return;
    if (press.t && Math.abs(e.movementX) + Math.abs(e.movementY) > 6) { clearTimeout(press.t); press.t = null; }
    if (!press.drag) return;
    clearDrop(); const el = document.elementFromPoint(e.clientX, e.clientY), tw = el?.closest('.wgrid .widget');
    if (tw && tw !== press.drag) tw.classList.add('drop');
    const box = press.drag.closest('.tpages');
    if (box) {
      const r = box.getBoundingClientRect(), edge = e.clientX < r.left + 28 ? -1 : e.clientX > r.right - 28 ? 1 : 0;
      if (edge !== press.edge) { clearTimeout(press.et); press.edge = edge; if (edge) press.et = setTimeout(() => { turnPage(edge); if (press) press.edge = 0; }, 450); }
    }
  });
  const up = (e) => {
    if (!press) return; const p = press; press = null; if (p.t) clearTimeout(p.t); if (!p.drag) return;
    p.drag.classList.remove('dragging'); clearTimeout(p.et);
    const el = document.elementFromPoint(e.clientX, e.clientY), tw = el?.closest('.wgrid .widget'); clearDrop();
    if (tw && tw !== p.drag && tw.dataset.id) drop(p.id, tw.dataset.id);
    else if (!tw && paged()) { const pg = el?.closest('.tpage'), n = pg ? +pg.dataset.pg : null; if (n != null && n !== pageOf(p.id)) dropOnPage(p.id, n); }
  };
  on('pointerup', up); on('pointercancel', () => { if (press) { clearTimeout(press.t); clearTimeout(press.et); press.drag?.classList.remove('dragging'); clearDrop(); press = null; } });
  return () => L.forEach(([t, fn, o]) => document.removeEventListener(t, fn, o));
}
