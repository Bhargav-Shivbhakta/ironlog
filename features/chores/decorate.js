// After a Chores widget is drawn: the header of the Wide widget names the home; M shows its late and due-today count with the late part in red (the frame escapes meta, so it is set here).
// Its own file so the Today peek and the full widget draw the same header.
export function decorate(m) {
  document.querySelectorAll('.widget[data-type="chores"]').forEach((el) => {
    const size = el.dataset.size, cnt = el.querySelector('.cnt');
    if (size === 'M' && cnt && m.b) { const k = m.counts(); cnt.className = 'cnt wmeta'; cnt.innerHTML = (k.late ? `<span class="late">${k.late} late</span> · ` : '') + `${k.today} due today`; }
    if (size === 'W') { const s = el.querySelector('.widget-head > span'); if (s) s.textContent = 'Chores for the home'; }
    if (size === 'S' && cnt) cnt.remove();
  });
}
