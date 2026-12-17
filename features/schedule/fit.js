// The mockup's row fit: rows marked .fitrow show only while they fit the widget, so every size always looks complete.
export function fit(root = document) {
  root.querySelectorAll('.widget[data-type="schedule"] .widget-body').forEach((b) => {
    const r = [...b.querySelectorAll('.fitrow')]; r.forEach((x) => { x.hidden = false; });
    for (let i = r.length - 1; i >= 0 && b.scrollHeight > b.clientHeight + 1; i--) r[i].hidden = true;
  });
}
