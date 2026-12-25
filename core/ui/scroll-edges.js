// A row that scrolls sideways (the phone tab rows of Notes and To-Do): it says which ends have more to see, so the CSS fades only those ends
// (data-more="start" | "end" | "both", none when everything fits), widens the tabs a little so some letters sit under that fade (padFor), and brings
// the current item fully into view when the current item changes.
// A row drawn again (new element, same `id`) keeps where it was scrolled. Sizes are read in the next frame, never inside a draw (no forced layout).

// which ends have more, from the row's sizes (2 px of slack for rounding); an rtl row reports a negative scrollLeft
export function moreAt({ left, width, client }) {
  const max = Math.max(0, width - client), x = Math.abs(left || 0);
  if (max <= 2) return '';
  const start = x > 2, end = x < max - 2;
  return start && end ? 'both' : start ? 'start' : end ? 'end' : '';
}
// where to scroll so the item sits fully inside the row, clear of the fade (pad) on the side it was hidden; null when it is already clear
export function scrollFor({ left, client, itemStart, itemEnd, pad = 0 }) {
  const to = itemStart - pad < left ? Math.max(0, itemStart - pad) : itemEnd + pad > left + client ? itemEnd + pad - client : null;
  return to == null || Math.abs(to - left) < 1 ? null : to;
}
// The fade only says "there is more" if some letters sit under it. tabs: [{l, r}] at padding `base` (row coordinates, scrolled to the start), in order.
// Returns the extra side padding (0..max px) that first puts part of a label's text inside the fade [client - fade, client - 4]; 0 when one is there already
// or none would be. Each step of d moves tab i right by 2*d*i and widens it by 2*d.
export function padFor(tabs, { client, base = 12, fade = 32, max = 6 }) {
  const hit = (d) => tabs.some((t, i) => { const a = t.l + 2 * d * i + base + d, b = t.r + 2 * d * (i + 1) - base - d; return a < client - 6 && b > client - fade + 6; });
  for (let d = 0; d <= max; d++) if (hit(d)) return d;
  return 0;
}
const frame = (fn) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : setTimeout(fn, 0));
const memo = new Map();          // id -> {x: scrollLeft, cur: the current item's key}

export function mark(el) {
  if (!el || !el.isConnected) return '';
  const m = moreAt({ left: el.scrollLeft, width: el.scrollWidth, client: el.clientWidth });
  if (m) { if (el.dataset.more !== m) el.dataset.more = m; } else if ('more' in el.dataset) delete el.dataset.more;
  return m;
}
// sets --tab-pad-x on a row that overflows (the CSS adds it to each tab's side padding); measured as if scrolled to the start
function cue(el) {
  const kids = [...el.children].filter((c) => c.tagName === 'BUTTON'); if (!kids.length) return;
  const was = parseFloat(el.style.getPropertyValue('--tab-pad-x')) || 0, base = parseFloat(getComputedStyle(kids[0]).paddingInlineStart) - was;
  if (!(el.scrollWidth > el.clientWidth + 2)) { if (was) el.style.removeProperty('--tab-pad-x'); return; }
  const r = el.getBoundingClientRect(), x = el.scrollLeft, tabs = kids.map((c, i) => { const q = c.getBoundingClientRect(); return { l: q.left - r.left + x - 2 * was * i, r: q.right - r.left + x - 2 * was * (i + 1) }; });
  const d = padFor(tabs, { client: el.clientWidth, base, fade: parseFloat(getComputedStyle(el).scrollPaddingInlineEnd) || 32 });
  if (d !== was) { if (d) el.style.setProperty('--tab-pad-x', d + 'px'); else el.style.removeProperty('--tab-pad-x'); }
}
const keyOf = (n) => (n ? n.dataset.act || n.dataset.lap || n.textContent : '');
// watch a row; call after every draw of it. `current`: the selector of the item to keep in view (aria-selected or aria-current); `id`: names the row across redraws
export function watchEdges(el, current, id = '') {
  if (!el) return;
  const m = memo.get(id) || { x: 0, cur: null }; memo.set(id, m);
  if (!el.__edges) {
    let busy = false; const later = (sized) => { m.x = el.scrollLeft; if (busy) return; busy = true; frame(() => { busy = false; if (sized === true) cue(el); mark(el); }); };
    el.addEventListener('scroll', () => later(false), { passive: true });
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => later(true)).observe(el);          // a turned phone or Larger text: measure the cue again
    el.__edges = true; el.__fresh = true;
  }
  frame(() => {
    if (!el.isConnected) return;
    if (el.__fresh) { el.__fresh = false; if (m.x && Math.abs(el.scrollLeft - m.x) > 1) el.scrollLeft = m.x; }          // a new element for the same row: where it was
    cue(el);
    const cur = current && el.querySelector(current), k = keyOf(cur);
    if (cur && k !== m.cur && el.scrollWidth > el.clientWidth + 2) {
      const r = el.getBoundingClientRect(), c = cur.getBoundingClientRect(), pad = parseFloat(getComputedStyle(el).scrollPaddingInlineStart) || 0;
      const to = scrollFor({ left: el.scrollLeft, client: el.clientWidth, itemStart: c.left - r.left + el.scrollLeft, itemEnd: c.right - r.left + el.scrollLeft, pad });
      if (to != null) el.scrollLeft = to;
    }
    m.cur = k; m.x = el.scrollLeft; mark(el);
  });
}
