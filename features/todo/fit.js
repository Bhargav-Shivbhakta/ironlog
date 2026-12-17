// The mockup's fill(): rows marked .xr show only while they fit the widget, so every size always looks complete.
export function fit(root = document) {
  root.querySelectorAll('.widget[data-type="todo"] .widget-body,.widget[data-type="upnext"] .widget-body').forEach((b) => {
    const parts = b.querySelector('.wcols') ? [...b.querySelectorAll('.wcols>div')] : [b];
    for (const p of parts) { const xs = [...p.children].filter((x) => x.classList.contains('xr')); if (!xs.length) continue; xs.forEach((x) => x.classList.remove('xr-on'));
      for (const x of xs) { x.classList.add('xr-on'); if (b.scrollHeight > b.clientHeight + 0.5 || p.scrollHeight > p.clientHeight + 0.5) { x.classList.remove('xr-on'); break; } } }
  });
}
