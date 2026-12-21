import { t } from '../../engines/calendar/strings.js';
// The mockup's fillAll(): rows marked data-fill show only while they fit the widget, with "n more" for the rest, so every size looks complete.
const ovr = (b) => b.scrollHeight > b.clientHeight + 0.5, over = ovr;
export function fit(root = document) {
  root.querySelectorAll('.widget[data-type="calendar"][data-size="S"] .widget-body').forEach((b) => { const th = b.querySelector('.s-then'); if (th) { th.hidden = false; if (over(b)) th.hidden = true; } });
  root.querySelectorAll('.widget[data-type="calendar"] .widget-body').forEach((b) => {
    const lists = [...b.querySelectorAll('[data-fill]')];
    for (const dl of lists) dl.querySelectorAll('.ev').forEach((r) => { r.hidden = true; });
    for (const dl of lists) {
      const box = dl.closest('[data-fill-list]') || b;
      const rows = [...dl.querySelectorAll('.ev:not(.ev-more)')], mr = dl.querySelector('.ev-more'), hd = dl.hasAttribute('data-head') ? dl.querySelector('.dl-h') : null; let shown = 0; if (hd) hd.hidden = false;
      const mx = +(dl.getAttribute('data-max') || 99);
      for (let i = 0; i < rows.length && i < mx; i++) { rows[i].hidden = false; if (ovr(box)) { rows[i].hidden = true; break; } shown++; }
      let rest = rows.length - shown, m = dl.hasAttribute('data-nomore') ? null : mr;
      if (rest > 0 && m) { m.hidden = false; const set = () => { if (!dl.hasAttribute('data-head')) m.querySelector('.tt').textContent = t('{n} more', { n: rest }); }; set(); while (ovr(box) && shown > 0) { rows[--shown].hidden = true; rest++; set(); } if (ovr(box)) m.hidden = true; }
      if (hd && !shown) { hd.hidden = true; if (m) m.hidden = true; }
    }
    const dm = b.querySelector('.dl-more');
    if (dm) { const nh = [...b.querySelectorAll('.dl .ev:not(.ev-more)')].filter((r) => r.hidden).length, c = b.querySelector('.dayline .cnt'); dm.hidden = !nh; dm.textContent = t('{n} more', { n: nh }); dm.setAttribute('aria-label', t('{n} more on this day: open the list', { n: nh })); if (c) c.hidden = !!nh; }
    const ml = b.querySelector('.mline'); if (ml) { ml.hidden = true; const hid = [...b.querySelectorAll('.dl .ev:not(.ev-more)')].filter((r) => r.hidden); if (hid.length) { const f = hid[0], tm = f.querySelector('.ev-tm').textContent; ml.textContent = t('Then') + ' ' + (tm === t('All day') ? '' : tm + ' ') + f.querySelector('.tt').textContent; ml.hidden = false; if (over(b)) ml.hidden = true; } }
    const lst = b.querySelector('[data-fill-list]');
    if (lst) { const groups = [...lst.querySelectorAll('.ag-day')]; let stop = false; for (const g of groups) { g.hidden = true; g.querySelectorAll('.ev').forEach((r) => { r.hidden = true; }); }
      for (const g of groups) { if (stop) continue; g.hidden = false; let n = 0; for (const r of g.querySelectorAll('.ev')) { r.hidden = false; if (ovr(lst)) { r.hidden = true; stop = true; break; } n++; } if (!n) { g.hidden = true; stop = true; } }
      const mr = lst.querySelector('.ev-more'); if (mr) { mr.hidden = true; const rows = [...lst.querySelectorAll('.ag-day .ev')]; let rest = rows.filter((r) => r.hidden).length; if (rest > 0) { mr.hidden = false; const set = () => { mr.querySelector('.tt').textContent = t('{n} more', { n: rest }); }; set(); while (ovr(lst)) { const sh = rows.filter((r) => !r.hidden); if (!sh.length) break; sh[sh.length - 1].hidden = true; rest++; set(); } } } }
  });
  // Week rows: one thing a day, then as many more as still fit, a round at a time; the rest is "+n more"
  root.querySelectorAll('.widget[data-type="calendar"] .wkl').forEach((w) => {
    const days = [...w.querySelectorAll('[data-fillwk]')].map((d) => ({ rows: [...d.querySelectorAll('.ev')], more: d.querySelector('.wkd-more'), n: 1 }));
    const show = (d) => { d.rows.forEach((r, i) => { r.hidden = i >= d.n; }); const rest = d.rows.length - d.n; d.more.hidden = rest <= 0; d.more.textContent = '+' + rest; d.more.setAttribute('aria-label', t('{n} more', { n: rest })); };
    days.forEach(show);
    let grew = true; while (grew) { grew = false; for (const d of days) { if (d.n >= d.rows.length) continue; d.n++; show(d); if (over(w)) { d.n--; show(d); } else grew = true; } }
  });
  root.querySelectorAll('.widget[data-type="calendar"] [data-fillcol]').forEach((c) => {
    const rows = [...c.querySelectorAll('.wc')], mr = c.querySelector('.wc-more'); rows.forEach((r) => { r.hidden = true; }); mr.hidden = true;
    for (let i = 0; i < rows.length; i++) { rows[i].hidden = false; if (over(c)) { rows[i].hidden = true; break; } }
    const vis = () => rows.filter((r) => !r.hidden).length, upd = () => { const n = rows.length - vis(); mr.hidden = !n; mr.textContent = t('{n} more', { n }); };
    upd(); while (over(c) && vis() > 0) { const sh = rows.filter((r) => !r.hidden); sh[sh.length - 1].hidden = true; upd(); }
  });
}
