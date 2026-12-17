// The mockup's row fit: rows marked data-drop leave (lowest number first) when they do not fit the widget; text never shrinks.
const over = (b) => { const B = b.getBoundingClientRect().bottom; let mx = 0; b.querySelectorAll('*').forEach((e) => { if (e.closest('svg') && e.tagName !== 'svg') return; const r = e.getBoundingClientRect(); if (r.height && r.bottom > mx) mx = r.bottom; }); return mx - B > 1; };
const byDrop = (a) => [...a].sort((x, y) => +x.dataset.drop - +y.dataset.drop);
export function fit(root = document) {
  root.querySelectorAll('.widget[data-type^="pledge"] .widget-body').forEach((b) => {
    const d = byDrop(b.querySelectorAll('[data-drop]')); d.forEach((e) => { e.style.display = ''; }); let i = 0; while (over(b) && i < d.length) { d[i].style.display = 'none'; i++; }
  });
  root.querySelectorAll('.widget--M[data-type="pledge"]').forEach(fitM);
}
// a short M tile would show one pledge and a gap: the summary moves up beside the title so two pledges fit
function fitM(w) {
  const b = w.querySelector('.widget-body'), s = b && b.querySelector('.sumbtn'), h = w.querySelector('.widget-head'); w.classList.remove('m-compact'); if (s) { s.style.top = s.style.insetInlineEnd = ''; } if (h) h.style.marginInlineEnd = ''; if (!s || !h) return;
  const d = [...b.querySelectorAll('[data-drop]')]; if (!d.some((e) => e.style.display === 'none')) return;
  const cs = getComputedStyle(w); w.classList.add('m-compact'); s.style.top = cs.paddingTop; s.style.insetInlineEnd = cs.paddingRight; h.style.marginInlineEnd = s.offsetWidth + 8 + 'px'; d.forEach((e) => { e.style.display = ''; });
  if (over(b)) { w.classList.remove('m-compact'); s.style.top = s.style.insetInlineEnd = h.style.marginInlineEnd = ''; let i = 0; const o = byDrop(d); while (over(b) && i < o.length) { o[i].style.display = 'none'; i++; } }
}
