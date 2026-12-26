// The mockup's fill(): rows marked .xr (and .xb, earlier set rows) show only while they fit the widget, so every size always looks complete.
export function fit(root = document) {
  root.querySelectorAll('.widget[data-type="training"]').forEach((w) => {
    w.querySelectorAll('.widget-body,.sb,.wide-l,.wide-r').forEach((b) => {
      const xs = [...b.children].filter((x) => x.classList.contains('xr')); if (!xs.length) return;
      xs.forEach((x) => x.classList.remove('xr-on'));
      for (const x of xs) { x.classList.add('xr-on'); if (b.scrollHeight > b.clientHeight + 0.5) { x.classList.remove('xr-on'); break; } }
    });
    w.querySelectorAll('.sb,.wide-r').forEach((b) => {
      const xs = [...b.children].filter((x) => x.classList.contains('xb')); xs.forEach((x) => x.classList.remove('xr-on'));
      for (let i = xs.length - 1; i >= 0; i--) { xs[i].classList.add('xr-on'); if (b.scrollHeight > b.clientHeight + 0.5) { xs[i].classList.remove('xr-on'); break; } }
    });
  });
}
// a body that went in later than its own load() expected (features/today/frames.js puts at most 3 in per frame and says when each is in): fit it then
if (typeof document !== 'undefined') document.addEventListener('hub:filled', (e) => { if (e.detail === 'training') fit(); });
