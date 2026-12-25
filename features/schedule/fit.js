// The mockup's row fit: rows marked .fitrow show only while they fit the widget, so every size always looks complete and no row or line is cut in half.
// Wide: the items of each day column go from the end until the column and its + fit.
export function fit(root = document) {
  root.querySelectorAll('.widget[data-type="schedule"] .widget-body').forEach((b) => {
    // the day's timeline (CEO 2026-12-24): it takes the room the card has left and scrolls inside it, opened at the time now
    const tl = b.querySelector('.dtl'); if (tl) { tl.style.maxHeight = ''; const others = b.scrollHeight - tl.offsetHeight; tl.style.maxHeight = Math.max(200, b.clientHeight - others - 4) + 'px';
      const at = tl.querySelector('.wl.now, .wl.nowedge, .dtl-gap.nowgap') || [...tl.querySelectorAll('.wl')].find((x) => !x.classList.contains('done') && !x.classList.contains('past') && !x.classList.contains('missed'));
      // opened on a row's edge, never part way into one: the row before now shows whole above it when it is short, else now's row is first
      if (at && !tl.dataset.placed) { const top = (e) => e.getBoundingClientRect().top - tl.getBoundingClientRect().top + tl.scrollTop, prev = at.previousElementSibling;
        const y = prev && top(at) - top(prev) <= tl.clientHeight / 3 ? top(prev) : top(at); tl.scrollTop = Math.max(0, Math.round(y)); tl.dataset.placed = '1'; } }
    const r = [...b.querySelectorAll('.fitrow')]; r.forEach((x) => { x.hidden = false; });
    // what goes first: later rows, then the look-back row, the "now" row last of all
    const order = [...r.filter((x) => !x.classList.contains('fitlead') && !x.classList.contains('now')).reverse(), ...r.filter((x) => x.classList.contains('fitlead')), ...r.filter((x) => x.classList.contains('now') && !x.classList.contains('fitlead'))];
    // the block on now and the next two (.keep) outlast the totals line and the meter
    const extra = [...b.querySelectorAll(':scope > .sumline, :scope > .lsub, :scope > .meter')]; extra.forEach((x) => { x.hidden = false; });
    const over = () => b.scrollHeight > b.clientHeight + 8, has = r.some((x) => x.classList.contains('keep'));
    for (const x of order.filter((x) => !x.classList.contains('keep'))) { if (!over()) break; x.hidden = true; }
    if (has) for (const x of extra.reverse()) { if (!over()) break; x.hidden = true; }
    for (const x of order.filter((x) => x.classList.contains('keep'))) { if (!over()) break; x.hidden = true; }
    b.querySelectorAll('.wcol').forEach((c) => { const it = [...c.querySelectorAll('.witem')]; it.forEach((x) => { x.hidden = false; }); for (let i = it.length - 1; i >= 1 && c.scrollHeight > c.clientHeight + 1; i--) it[i].hidden = true; });
    // Tall: ticked and past rows go first, then the last rows of the day, the "now" row last, until the Tasks and Chores lists show whole
    const t = b.querySelector('.wbody-scroll[data-k="tall"]'); if (t) { const rows = [...t.querySelectorAll('.fitrow')]; rows.forEach((x) => { x.hidden = false; }); const old = (x) => x.classList.contains('done') || x.classList.contains('past'), keep = (x) => x.classList.contains('now');
      for (const x of [...rows.filter(old), ...rows.filter((x) => !old(x) && !keep(x)).reverse(), ...rows.filter(keep)]) { if (t.scrollHeight <= t.clientHeight + 1) break; x.hidden = true; } }
  });
}
