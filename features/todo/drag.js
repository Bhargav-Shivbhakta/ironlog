// TODO-052: drag a row by its handle to put tasks in your own order (pointer events: finger and mouse). Loaded on the first press of a handle.
// The rows of one group (between two headings) move among themselves; the new order is saved by engine.reorder (one Undo). Keyboard: "Move up" / "Move down" in the row menu (acts.js).
const open = (el) => el && el.matches && el.matches('.wl[data-tid]:not(.done)');
// every open row next to this one with no heading between
export function groupOf(row) {
  const out = [row]; for (let p = row.previousElementSibling; open(p); p = p.previousElementSibling) out.unshift(p); for (let n = row.nextElementSibling; open(n); n = n.nextElementSibling) out.push(n); return out;
}
export const idsAfter = (ids, id, to) => { const rest = ids.filter((x) => x !== id); rest.splice(Math.max(0, Math.min(rest.length, to)), 0, id); return rest; };
export function startDrag(ctx, e, handle) {
  const row = handle.closest('[data-tid]'); if (!row) return; const rows = groupOf(row), shown = rows.filter((r) => r.getBoundingClientRect().height > 0), ids = rows.map((r) => r.dataset.tid), id = row.dataset.tid;
  if (shown.length < 2) return;
  const mids = shown.map((r) => { const b = r.getBoundingClientRect(); return b.top + b.height / 2; }), y0 = e.clientY, me = shown.indexOf(row), pid = e.pointerId; let to = me, moved = false;
  try { handle.setPointerCapture(pid); } catch { /* the pointer is gone */ }
  row.classList.add('dragging'); document.body.classList.add('is-dragging');
  const mark = () => shown.forEach((r, i) => { r.classList.toggle('drop-before', i === to && to < me); r.classList.toggle('drop-after', i === to && to > me); });
  const move = (ev) => { if (ev.pointerId !== pid) return; const dy = ev.clientY - y0; if (Math.abs(dy) > 4) moved = true; row.style.transform = `translateY(${dy}px)`;
    const c = mids[me] + dy; let t = me; for (let i = 0; i < me; i++) if (c < mids[i]) { t = i; break; } for (let i = mids.length - 1; i > me; i--) if (c > mids[i]) { t = i; break; } to = t; mark(); };
  const end = async (ev, cancel) => { if (ev.pointerId !== pid) return; handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); handle.removeEventListener('pointercancel', cn); handle.removeEventListener('lostpointercapture', cn);
    row.classList.remove('dragging'); row.style.transform = ''; shown.forEach((r) => r.classList.remove('drop-before', 'drop-after')); document.body.classList.remove('is-dragging');
    ctx.dragged = moved; setTimeout(() => { ctx.dragged = false; }, 50);                                          // the click that follows a drag is not a tap
    if (cancel || !moved || to === me) return;
    const target = shown[to].dataset.tid, rest = ids.filter((x) => x !== id), order = idsAfter(ids, id, rest.indexOf(target) + (to > me ? 1 : 0));   // the dragged row takes the place of the one it was dropped on
    await ctx.run(ctx.engine.reorder(order)); };
  const up = (ev) => end(ev, false), cn = (ev) => { if (ev.type === 'lostpointercapture' && ev.target !== handle) return; end(ev, true); };   // the icon inside the handle loses the finger's own capture first: ignore that
  handle.addEventListener('pointermove', move); handle.addEventListener('pointerup', up); handle.addEventListener('pointercancel', cn); handle.addEventListener('lostpointercapture', cn);
}
