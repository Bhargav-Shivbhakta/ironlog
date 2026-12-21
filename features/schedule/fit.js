// The mockup's row fit: rows marked .fitrow show only while they fit the widget, so every size always looks complete and no row or line is cut in half.
// Wide: the items of each day column go from the end until the column and its + fit.
export function fit(root = document) {
  root.querySelectorAll('.widget[data-type="schedule"] .widget-body').forEach((b) => {
    const r = [...b.querySelectorAll('.fitrow')]; r.forEach((x) => { x.hidden = false; });
    // what goes first: later rows, then the look-back row, the "now" row last of all
    const order = [...r.filter((x) => !x.classList.contains('fitlead') && !x.classList.contains('now')).reverse(), ...r.filter((x) => x.classList.contains('fitlead')), ...r.filter((x) => x.classList.contains('now') && !x.classList.contains('fitlead'))];
    for (const x of order) { if (b.scrollHeight <= b.clientHeight + 8) break; x.hidden = true; }
    b.querySelectorAll('.wcol').forEach((c) => { const it = [...c.querySelectorAll('.witem')]; it.forEach((x) => { x.hidden = false; }); for (let i = it.length - 1; i >= 1 && c.scrollHeight > c.clientHeight + 1; i--) it[i].hidden = true; });
    // Tall: ticked and past rows go first, then the last rows of the day, the "now" row last, until the Tasks and Chores lists show whole
    const t = b.querySelector('.wbody-scroll[data-k="tall"]'); if (t) { const rows = [...t.querySelectorAll('.fitrow')]; rows.forEach((x) => { x.hidden = false; }); const old = (x) => x.classList.contains('done') || x.classList.contains('past'), keep = (x) => x.classList.contains('now');
      for (const x of [...rows.filter(old), ...rows.filter((x) => !old(x) && !keep(x)).reverse(), ...rows.filter(keep)]) { if (t.scrollHeight <= t.clientHeight + 1) break; x.hidden = true; } }
  });
}
