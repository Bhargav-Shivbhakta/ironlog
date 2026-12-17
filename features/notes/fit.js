// The mockup's fill(): rows marked .xr show one by one while they fit, so no widget is half empty and none overflows.
export function fit(root = document) {
  root.querySelectorAll('.widget[data-type="notes"] .widget-body').forEach((b) => { if (!b.querySelector('.nw-wide')) b.classList.add('fillbox'); });
  root.querySelectorAll('.widget[data-type="notes"] .fillbox').forEach((b) => {
    const xs = [...b.querySelectorAll('.xr')]; if (!xs.length) return; xs.forEach((x) => x.classList.remove('xr-on'));
    for (const x of xs) { x.classList.add('xr-on'); if (b.scrollHeight > b.clientHeight + 0.5) { x.classList.remove('xr-on'); break; } }
  });
}
