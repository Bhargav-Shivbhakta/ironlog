// The mockup's row fit: rows marked .fitrow show only while they fit the widget, so every size always looks complete.
export function fit(root = document) {
  root.querySelectorAll('.widget[data-type="chores"] .widget-body').forEach((b) => {
    const r = [...b.querySelectorAll('.fitrow')]; r.forEach((x) => { x.hidden = false; });
    for (let i = r.length - 1; i >= 0 && b.scrollHeight > b.clientHeight + 1; i--) r[i].hidden = true;
    const h = b.querySelector('.ch-up-h'); if (h && !h.hidden && ![...b.querySelectorAll('.ch-up')].some((x) => !x.hidden)) h.hidden = true;          // no "Coming up" heading without a row
  });
}
// a body that went in later than its own load() expected (features/today/frames.js puts at most 3 in per frame and says when each is in): fit it then
if (typeof document !== 'undefined') document.addEventListener('hub:filled', (e) => { if (e.detail === 'chores') fit(); });
