// The mockup's fill(): rows marked .xr (and .xb) show only while they fit the widget, so every size always looks complete.
export function fit(root = document) {
  root.querySelectorAll('.widget[data-type="grocery"],.widget[data-type="cook"]').forEach((w) => {
    w.querySelectorAll('.fill,.widget-body,.wide-l,.wl-left').forEach((b) => {
      const xs = [...b.querySelectorAll('.xr,.xb')]; if (!xs.length) return; xs.forEach((x) => x.classList.remove('xr-on'));
      for (const x of xs) { x.classList.add('xr-on'); if (b.scrollHeight > b.clientHeight + 0.5) { x.classList.remove('xr-on'); break; } }
    });
  });
}
