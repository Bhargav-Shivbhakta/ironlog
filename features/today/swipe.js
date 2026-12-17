// Moving between Today's pages (phone and tablet), ported from design/today-mockup.html:
//  - one page per swipe: the page follows the finger; past half a page, or a quick flick, it turns exactly one page; less springs back;
//    the first and last page rubber-band; trackpads turn one page per sideways gesture; Reduce motion: no slide or spring
//  - the page dots are one 44 px control: tap a dot, slide along it to scrub, arrow keys / Home / End step; Page Up / Page Down on the page
// bindSwipe(root, {onPage}) -> {go(i, smooth), sync(), unbind()}. `onPage(i)` is told the page that is now showing.
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const boxOf = (root) => root.querySelector('.tpages');

export function bindSwipe(root, { onPage = () => {}, isEdit = () => false, onSwipeStart = () => {} } = {}) {
  let drag = null, scrub = null;
  const pagesOf = (box) => [...box.querySelectorAll('.tpage')];
  const cur = (box) => Math.round(box.scrollLeft / Math.max(1, box.clientWidth));

  function sync() {
    const box = boxOf(root); if (!box) return;
    const c = cur(box), sh = box.closest('.shell');
    root.querySelectorAll('.tp-dot').forEach((d, i) => (i === c ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')));
    const ind = root.querySelector('.tp-ind');
    if (ind) { ind.setAttribute('aria-valuenow', c + 1); ind.setAttribute('aria-valuetext', `Page ${c + 1} of ${ind.getAttribute('aria-valuemax')}`); }
    const edit = sh.classList.contains('edit'), tb = sh.querySelector('.topbar');
    if (tb) tb.classList.toggle('is-scrolled', edit && !sh.classList.contains('tp-eb'));
    sh.classList.toggle('tp-later', c > 0);
    pagesOf(box).forEach((p, i) => { p.inert = i !== c; });
    onPage(c);
  }
  function go(i, smooth) {
    const box = boxOf(root); if (!box) return;
    i = Math.max(0, Math.min(pagesOf(box).length - 1, i));
    pagesOf(box).forEach((p) => { p.inert = false; });
    box.scrollTo({ left: i * box.clientWidth, behavior: smooth && !reduced() ? 'smooth' : 'instant' });
    if (!smooth) sync();
  }
  const scale = (box) => box.getBoundingClientRect().width / box.offsetWidth || 1;
  const band = (box, px, anim) => pagesOf(box).forEach((p) => { p.style.transition = anim && !reduced() ? 'transform .32s cubic-bezier(.2,.9,.3,1.2)' : 'none'; p.style.transform = px ? `translateX(${px}px)` : ''; });
  const near = (ind, x) => { let best = 0, bd = 1e9; ind.querySelectorAll('.tp-dot').forEach((d, i) => { const r = d.getBoundingClientRect(), dd = Math.abs(r.left + r.width / 2 - x); if (dd < bd) { bd = dd; best = i; } }); return best; };

  const L = [];
  const on = (t, fn, o) => { document.addEventListener(t, fn, o); L.push([t, fn, o]); };

  // dots: tap, scrub
  on('pointerdown', (e) => { const ind = e.target.closest?.('.tp-ind'); if (!ind || !root.contains(ind)) return; scrub = { ind }; ind.classList.add('is-scrub'); }, true);
  on('pointermove', (e) => { if (!scrub) return; const i = near(scrub.ind, e.clientX), box = boxOf(root); if (box && i !== cur(box)) go(i, false); }, true);
  on('pointerup', (e) => { if (!scrub) return; const s = scrub; scrub = null; s.ind.classList.remove('is-scrub'); go(near(s.ind, e.clientX), true); }, true);
  on('pointercancel', () => { if (scrub) { scrub.ind.classList.remove('is-scrub'); scrub = null; } }, true);
  on('keydown', (e) => {
    const ind = e.target.closest?.('.tp-ind'); if (ind && root.contains(ind) && /^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) {
      e.preventDefault(); const n = +ind.getAttribute('aria-valuemax'), c = cur(boxOf(root)); go(e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : c + (e.key === 'ArrowRight' ? 1 : -1), true); return;
    }
    const box = e.target.closest?.('.tpages'); if (box && root.contains(box) && /^(PageDown|PageUp)$/.test(e.key)) { e.preventDefault(); go(cur(box) + (e.key === 'PageDown' ? 1 : -1), true); }
  });
  on('scroll', (e) => { const t = e.target; if (t.classList && t.classList.contains('tpages') && root.contains(t)) { clearTimeout(t._st); t._st = setTimeout(sync, 60); } }, true);

  // swipe
  on('pointerdown', (e) => {
    if (e.button !== 0 || isEdit()) return; const box = e.target.closest?.('.tpages'); if (!box || !root.contains(box) || e.target.closest('input,select,textarea,.sstack,.partner,.hscroll,.tp-ind')) return;
    drag = { box, x: e.clientX, y: e.clientY, p: cur(box), n: pagesOf(box).length, w: box.clientWidth, s: scale(box), moved: false, dead: false, pts: [[e.timeStamp, e.clientX]] };
  }, true);
  on('pointermove', (e) => {
    const d = drag; if (!d || d.dead) return; const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved) { if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { d.dead = true; return; } if (Math.abs(dx) < 8) return; d.moved = true; d.box.classList.add('tp-dragging'); onSwipeStart(); }
    d.pts.push([e.timeStamp, e.clientX]); while (d.pts.length > 2 && e.timeStamp - d.pts[0][0] > 90) d.pts.shift();
    let pos = d.p * d.w - dx / d.s;
    pos = Math.max((d.p - 1) * d.w, Math.min((d.p + 1) * d.w, pos));                  // never further than one page from where it began
    const over = pos < 0 ? pos : pos > (d.n - 1) * d.w ? pos - (d.n - 1) * d.w : 0;
    d.box.scrollLeft = pos - over; band(d.box, over ? -over / 3 : 0, false);
  }, true);
  const end = (e, cancel) => {
    const d = drag; drag = null; if (!d || !d.moved) return;
    d.box.classList.remove('tp-dragging'); band(d.box, 0, true);
    const dx = (cancel ? 0 : e.clientX - d.x) / d.s, a = d.pts[0], v = cancel || !a ? 0 : (e.clientX - a[1]) / Math.max(1, e.timeStamp - a[0]) / d.s;
    let to = d.p;
    if (Math.abs(dx) > d.w / 2) to = d.p + (dx < 0 ? 1 : -1); else if (Math.abs(v) >= 0.45 && Math.abs(dx) >= 16 && (v < 0) === (dx < 0)) to = d.p + (dx < 0 ? 1 : -1);
    go(to, true);
    const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); }; window.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => window.removeEventListener('click', stop, true), 60);
  };
  on('pointerup', (e) => end(e, false), true); on('pointercancel', (e) => end(e, true), true);
  on('wheel', (e) => {
    const box = e.target.closest?.('.tpages'); if (!box || !root.contains(box) || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || e.target.closest('.partner,.hscroll')) return; e.preventDefault();
    const g = box._wg || (box._wg = { sum: 0, done: false }); clearTimeout(g.t); g.t = setTimeout(() => { box._wg = null; }, 220); if (g.done) return;
    g.sum += e.deltaX; if (Math.abs(g.sum) > 40) { g.done = true; go(cur(box) + (g.sum > 0 ? 1 : -1), true); }
  }, { passive: false });

  return { go, sync, current: () => { const b = boxOf(root); return b ? cur(b) : 0; }, unbind() { L.forEach(([t, fn, o]) => document.removeEventListener(t, fn, o)); } };
}
