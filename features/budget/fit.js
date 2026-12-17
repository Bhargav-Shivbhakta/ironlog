// The mockup's fill(): rows marked .xr show only while they fit the widget, so every size always looks complete.
export function fit(root = document) {
  root.querySelectorAll('.widget[data-type="budget"]').forEach((w) => {
    w.querySelectorAll('.widget-body,.wsplit>div').forEach((b) => {
      const xs = [...b.children].filter((x) => x.classList.contains('xr')); if (!xs.length) return;
      xs.forEach((x) => x.classList.remove('xr-on'));
      for (const x of xs) { x.classList.add('xr-on'); if (b.scrollHeight > b.clientHeight + 0.5) { x.classList.remove('xr-on'); break; } }
    });
  });
}
