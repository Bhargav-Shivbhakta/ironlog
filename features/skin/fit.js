// The mockup's fit(): rows marked data-drop leave (lowest number first) when they do not fit the widget, so every size always looks complete; text never shrinks.
// When the weekly prompt had to go, the More button carries a dot and its label says so.
export function fit(root = document) {
  root.querySelectorAll('.widget[data-app="skin"] .widget-body').forEach((b) => {
    b.querySelectorAll('[data-drop]').forEach((x) => { x.style.display = ''; });
    const drops = [...b.querySelectorAll('[data-drop]')].sort((x, y) => +x.dataset.drop - +y.dataset.drop); let i = 0;
    const over = () => { const B = b.getBoundingClientRect().bottom; let m = 0; b.querySelectorAll('*').forEach((e) => { if (e.closest('svg') && e.tagName !== 'svg') return; const r = e.getBoundingClientRect(); if (r.height && r.bottom > m) m = r.bottom; }); return m - B > 0.25; };
    while (over() && i < drops.length) { drops[i].style.display = 'none'; i++; }
    const mo = b.querySelector('.moment[data-act="k.sheet|weekly"]'), pb = b.querySelector('[data-act="k.pop|skin"]');
    if (pb) { const hid = !!(mo && mo.style.display === 'none'); pb.classList.toggle('has-due', hid); if (hid) pb.setAttribute('aria-label', 'More (weekly check-in due): tick all, other days, check-ins, products'); }
  });
}
