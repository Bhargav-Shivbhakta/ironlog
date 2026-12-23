// Today as pages (phone and tablet): units are dealt onto screens in order and anything that does not fit moves to the next page,
// so no page scrolls. Ported from design/today-mockup.html paginate(); the unit order is the mockup's:
//   page 1 the banner and Now, then the day's cards, the day rings and Smart Stack (data-u="pri") while they fit; then the widgets; added empty pages;
//   last the shared strip and the week (data-u="rest").
// `src` is the staging element (.tp-src) that holds every unit; the result is the dealt pages inside `box`.
import { yieldToMain, yieldFrame } from '../../core/ui/yield.js';
const over = (pg) => pg.scrollHeight > pg.clientHeight + 1;
const newPage = (box) => { const pg = document.createElement('div'); pg.className = 'tpage'; pg.setAttribute('role', 'group'); box.appendChild(pg); return pg; };
function place(pg, u) {
  if (u.classList.contains('widget')) {
    let g = pg.lastElementChild;
    if (!g || !g.classList.contains('wgrid-wrap')) { g = document.createElement('div'); g.className = 'wgrid-wrap'; g.innerHTML = '<div class="wgrid"></div>'; pg.appendChild(g); }
    g.firstChild.appendChild(u);
  } else pg.appendChild(u);
}
function unplace(u) { const g = u.parentNode; u.remove(); if (g && g.classList.contains('wgrid') && !g.children.length) g.parentNode.remove(); }

// opts: {xpages, page, tabletEditBar, emptyHTML()}  returns {count, map: [[widget ids per page]], current, auto: pages that are not added, added: [added empty page indexes]}
// Async: dealing is a layout read per unit, so it gives the main thread back every few milliseconds (no task over 50 ms on a slow phone).
export async function paginate(box, { xpages = 0, page = 0, tabletEditBar = false, emptyHTML = () => '' } = {}) {
  const src = box.querySelector('.tp-src'); if (!src) return { count: 0, map: [], current: 0 };
  const all = [...src.children];
  const tail = all.filter((u) => u.dataset.u === 'rest');
  // page 1 is the banner and Now; the day's cards and the stack ('pri') follow at once, on page 1 while they fit (no half-empty first page), then as many pages as they need
  const top = all.filter((u) => u.dataset.u === 'top'), pri = all.filter((u) => u.dataset.u === 'pri');
  const units = [...top, ...pri, ...all.filter((u) => !['top', 'pri', 'rest'].includes(u.dataset.u))];
  src.remove();
  box.style.visibility = 'hidden';                 // no half-dealt pages on screen between the slices
  // the shell gets a frame of its own first: measuring at once would force the whole first layout inside this task (a hidden tab has no frames, so the timer ends the wait)
  await Promise.race([yieldFrame(), new Promise((r) => setTimeout(r, 120))]);
  if (!box.isConnected) return { count: 0, map: [], current: 0 };
  const c = box.closest('.content'), pl = getComputedStyle(c).paddingLeft; box.style.setProperty('--tp-pad', pl);
  // pages after the first show only the status bar; on a tablet in edit mode the toolbar stays on top, so those pages start below it
  const tb = box.closest('.shell')?.querySelector('.topbar');
  const scale = box.getBoundingClientRect().height / (box.offsetHeight || 1) || 1;
  const top2 = tb && tabletEditBar ? Math.max(0, Math.ceil((tb.getBoundingClientRect().bottom - box.getBoundingClientRect().top) / scale) + 8) : 0;

  const t0 = { v: performance.now() }, tick = async () => { if (performance.now() - t0.v > 8) { await yieldToMain(); t0.v = performance.now(); } };
  const pages = []; let pg = newPage(box), n = 0; const map = [[]]; pages.push(pg);
  const next = () => {
    pg = newPage(box); if (top2) pg.style.paddingTop = top2 + 'px'; pages.push(pg); n = 0; map.push([]);
  };
  for (const u of units) {
    if (u.dataset.br && n) next();
    place(pg, u);
    while (over(pg) && n) { unplace(u); next(); place(pg, u); }
    n++;
    if (u.classList.contains('widget') && u.dataset.id) map[map.length - 1].push(u.dataset.id);
    await tick();
  }
  let tailAt = -1;
  if (tail.length) {
    if (!map[map.length - 1].length) next();
    for (const u of tail) { place(pg, u); while (over(pg) && n) { unplace(u); next(); place(pg, u); } n++; if (tailAt < 0) tailAt = pages.indexOf(pg); await tick(); }
  }
  // Added empty pages sit before the shared strip and the week when those have their own page, else after: "Add a page" always adds one.
  const xp = [], own = tailAt >= 0 && !map[tailAt].length;
  for (let x = 0; x < xpages; x++) {
    const p = newPage(box); if (top2) p.style.paddingTop = top2 + 'px';
    const at = own ? tailAt + x : pages.length;
    if (at < pages.length) box.insertBefore(p, pages[at]);
    pages.splice(at, 0, p); map.splice(at, 0, []); xp.push(p);
  }
  box.style.visibility = '';
  xp.forEach((p) => { p.classList.add('tpage--empty'); p.innerHTML = emptyHTML(p); });
  pages.forEach((p, i) => { p.dataset.pg = i; p.setAttribute('aria-label', `Page ${i + 1} of ${pages.length}`); if (over(p)) p.classList.add('tpage--tight'); });
  const current = page === 'new' && xp.length ? +xp[xp.length - 1].dataset.pg : Math.min(+page || 0, pages.length - 1);
  box.scrollLeft = current * box.clientWidth;
  const dots = box.closest('.shell')?.querySelector('[data-tpd]');
  if (dots) dots.innerHTML = pages.length > 1 ? `<div class="tp-ind" role="slider" tabindex="0" aria-label="Today pages" aria-valuemin="1" aria-valuemax="${pages.length}" aria-valuenow="${current + 1}" aria-valuetext="Page ${current + 1} of ${pages.length}">${pages.map((p, i) => `<span class="tp-dot" data-tp-go="${i}"${i === current ? ' aria-current="true"' : ''}><span></span></span>`).join('')}</div>` : '';
  return { count: pages.length, map, current, auto: map.length - xp.length, added: xp.map((p) => +p.dataset.pg) };
}
