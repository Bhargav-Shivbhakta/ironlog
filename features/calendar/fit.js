import { t } from '../../engines/calendar/strings.js';
// The mockup's fillAll(): rows marked data-fill show only while they fit the widget, with "n more" for the rest, so every size looks complete.
const ovr = (b) => b.scrollHeight > b.clientHeight + 0.5, over = ovr;
// Before the first layout of a redraw: the rows that fit() decides about start hidden, so a day with a hundred things is not laid out twice.
export function collapse(body) { body.querySelectorAll('[data-fill] .ev:not(.ev-more), [data-fill-list] .ag-day .ev').forEach((r) => { r.hidden = true; }); body.querySelectorAll('[data-fillwk]').forEach((d) => d.querySelectorAll('.ev').forEach((r, i) => { r.hidden = i > 0; })); }
// No double information (LAUNCH A16, lead 2026-12-23): Calendar M leaves out the Schedule blocks while a Schedule widget on the same screen
// (the phone page, or the laptop board) shows them. The rows stay in the page, marked data-dup and hidden, and come back when Schedule goes.
export function markRepeats(body) {
  const w = body.closest('.widget'), screen = body.closest('.tpage') || body.closest('.board') || body.ownerDocument;
  const sched = w && w.dataset.size === 'M' && [...screen.querySelectorAll('.widget[data-type="schedule"]')].some((x) => x !== w && x.getClientRects().length);
  // and (CEO 2026-12-25) an event of today that the Schedule widget already shows as a row: it appears once, in Schedule
  const onToday = !!body.querySelector('.weekstrip button.is-today[aria-pressed="true"]'), key = (x) => String(x || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (sched && typeof MutationObserver === 'function') for (const x of screen.querySelectorAll('.widget[data-type="schedule"]')) watchSched(x);
  // what Schedule shows: each element's own words (a row's name sits beside its badges and times), and the Schedule blocks this card lists itself
  const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ');
  const shown = sched && onToday ? new Set([...[...screen.querySelectorAll('.widget[data-type="schedule"] .widget-body *')].map(own), ...[...body.querySelectorAll('[data-fill] .ev[data-app="schedule"] .tt')].map(own)].map(key).filter(Boolean)) : null;
  body.querySelectorAll('[data-fill] .ev:not(.ev-more)').forEach((r) => {
    const dup = sched && (r.dataset.app === 'schedule' || (!!shown && r.dataset.app === 'calendar' && shown.has(key(r.querySelector('.tt') && own(r.querySelector('.tt'))))));
    if (dup) { r.dataset.dup = '1'; r.hidden = true; } else delete r.dataset.dup;
  });
}
// the Schedule widget redraws its own rows (a tick, the clock): look again then too, once per redraw
const watched = new WeakSet();
let again = 0;
function watchSched(el) { if (watched.has(el)) return; watched.add(el); new MutationObserver(() => { clearTimeout(again); again = setTimeout(() => fit(), 60); }).observe(el, { childList: true, subtree: true }); }
// a Schedule widget drawn after this one (features/today/frames.js says so): look again, so its rows are not shown twice
if (typeof document !== 'undefined') document.addEventListener('hub:filled', (e) => { if (e.detail === 'calendar' || (e.detail === 'schedule' && document.querySelector('.widget[data-type="calendar"][data-size="M"]'))) fit(); });          // its own body put in later than load() expected, or a Schedule drawn after it
// List "more": the count of the day it stops in ("3 more"), never the whole fortnight ("136 more"); when the next day is the one left out, "See all"
const sameDay = (lst) => { const g = [...lst.querySelectorAll('.ag-day')].filter((x) => !x.hidden).pop(); return g ? [...g.querySelectorAll('.ev')].filter((r) => r.hidden).length : 0; };
export function fit(root = document) {
  root.querySelectorAll('.widget[data-type="calendar"][data-size="S"] .widget-body').forEach((b) => { const th = b.querySelector('.s-then'); if (th) { th.hidden = false; if (over(b)) th.hidden = true; } });
  root.querySelectorAll('.widget[data-type="calendar"] .widget-body').forEach((b) => {
    markRepeats(b);
    const lists = [...b.querySelectorAll('[data-fill]')];
    for (const dl of lists) dl.querySelectorAll('.ev').forEach((r) => { r.hidden = true; });
    for (const dl of lists) {
      const box = dl.closest('[data-fill-list]') || b;
      const rows = [...dl.querySelectorAll('.ev:not(.ev-more):not([data-dup])')], mr = dl.querySelector('.ev-more'), hd = dl.hasAttribute('data-head') ? dl.querySelector('.dl-h') : null; let shown = 0; if (hd) hd.hidden = false;
      const mx = +(dl.getAttribute('data-max') || 99);
      for (let i = 0; i < rows.length && i < mx; i++) { rows[i].hidden = false; if (ovr(box)) { rows[i].hidden = true; break; } shown++; }
      let rest = rows.length - shown, m = dl.hasAttribute('data-nomore') ? null : mr;
      if (rest > 0 && m) { m.hidden = false; const set = () => { if (!dl.hasAttribute('data-head')) m.querySelector('.tt').textContent = t('{n} more', { n: rest }); }; set(); while (ovr(box) && shown > 0) { rows[--shown].hidden = true; rest++; set(); } if (ovr(box)) m.hidden = true; }
      if (hd && !shown) { hd.hidden = true; if (m) m.hidden = true; }
    }
    const dm = b.querySelector('.dl-more');
    if (dm) { const nh = [...b.querySelectorAll('.dl .ev:not(.ev-more):not([data-dup])')].filter((r) => r.hidden).length, c = b.querySelector('.dayline .cnt'); dm.hidden = !nh; dm.textContent = t('{n} more', { n: nh }); dm.setAttribute('aria-label', t('{n} more on this day: open the list', { n: nh })); if (c) c.hidden = !!nh; }
    const ml = b.querySelector('.mline'); if (ml) { ml.hidden = true; const hid = [...b.querySelectorAll('.dl .ev:not(.ev-more):not([data-dup])')].filter((r) => r.hidden); if (hid.length) { const f = hid[0], tm = f.querySelector('.ev-tm').textContent; ml.textContent = t('Then') + ' ' + (tm === t('All day') ? '' : tm + ' ') + f.querySelector('.tt').textContent; ml.hidden = false; if (over(b)) ml.hidden = true; } }
    const lst = b.querySelector('[data-fill-list]');
    if (lst) { const groups = [...lst.querySelectorAll('.ag-day')]; let stop = false; for (const g of groups) { g.hidden = true; g.querySelectorAll('.ev').forEach((r) => { r.hidden = true; }); }
      for (const g of groups) { if (stop) continue; g.hidden = false; let n = 0; for (const r of g.querySelectorAll('.ev')) { r.hidden = false; if (ovr(lst)) { r.hidden = true; stop = true; break; } n++; } if (!n) { g.hidden = true; stop = true; } }
      const mr = lst.querySelector('.ev-more'); if (mr) { mr.hidden = true; const rows = [...lst.querySelectorAll('.ag-day .ev')]; let rest = rows.filter((r) => r.hidden).length; if (rest > 0) { mr.hidden = false; const set = () => { const n = sameDay(lst); mr.querySelector('.tt').textContent = n ? t('{n} more', { n }) : t('See all'); }; set(); while (ovr(lst)) { const sh = rows.filter((r) => !r.hidden); if (!sh.length) break; sh[sh.length - 1].hidden = true; rest++; set(); } } } }
  });
  // Week rows: one thing a day, then as many more as still fit, a round at a time; the rest is "+n more"
  root.querySelectorAll('.widget[data-type="calendar"] .wkl').forEach((w) => {
    const days = [...w.querySelectorAll('[data-fillwk]')].map((d) => ({ rows: [...d.querySelectorAll('.ev')], more: d.querySelector('.wkd-more'), n: 1 }));
    const show = (d) => { d.rows.forEach((r, i) => { r.hidden = i >= d.n; }); const rest = d.rows.length - d.n; d.more.hidden = rest <= 0; d.more.textContent = '+' + rest; d.more.setAttribute('aria-label', t('{n} more', { n: rest })); };
    days.forEach(show);
    let grew = true; while (grew) { grew = false; for (const d of days) { if (d.n >= d.rows.length) continue; d.n++; show(d); if (over(w)) { d.n--; show(d); } else grew = true; } }
  });
  // Week columns: show everything, measure every column in one go, then hide what does not fit. One layout for the lot, not one for each row.
  const cols = [...root.querySelectorAll('.widget[data-type="calendar"] [data-fillcol]')].map((c) => ({ c, rows: [...c.querySelectorAll('.wc')], mr: c.querySelector('.wc-more') }));
  const more = (x, n) => { x.mr.hidden = !n; x.mr.textContent = t('{n} more', { n }); };
  for (const x of cols) { x.rows.forEach((r) => { r.hidden = false; }); more(x, x.rows.length || 1); x.mr.hidden = false; }
  for (const x of cols) { const css = getComputedStyle(x.c), top = x.c.getBoundingClientRect().top + x.c.clientTop; x.limit = top + x.c.clientHeight - (parseFloat(css.paddingBottom) || 0) + 0.5; x.ends = x.rows.map((r) => r.getBoundingClientRect().bottom); x.room = x.mr.getBoundingClientRect().height + (parseFloat(css.rowGap) || 0); }
  for (const x of cols) { let k = x.rows.length; if (k && x.ends[k - 1] > x.limit) { k = 0; while (k < x.rows.length && x.ends[k] <= x.limit - x.room) k++; } x.rows.forEach((r, i) => { r.hidden = i >= k; }); more(x, x.rows.length - k); }
}
