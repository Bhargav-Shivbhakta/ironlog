// c1 nav: the wordmark, the live hour in the middle and the account links (design/landing-c1.html). The hour and the nav's ink follow the
// c1 section under the nav (every element with data-tone in a c1 section); over other sections it keeps the last hour it showed.
import { rm, $, $$, clamp, txt, fmt, keysOf, clockAt, toneVar } from '../../kits/c1/kit.js';

export function mount(root) {
  const nav = $('.nav', root), clkT = $('#c1-nav--clk-t', root), clkAp = $('#c1-nav--clk-ap', root), clkD = $('#c1-nav--clk-d', root);
  let secs = [], vh = innerHeight, ticking = false;
  const collect = () => { secs = $$('.lp-c1 .scenes > [data-tone], .lp-c1 > [data-tone]').map((el) => ({ el, tone: el.dataset.tone, keys: keysOf(el), top: 0, h: 0 })); };
  const measure = () => { vh = innerHeight; secs.forEach((s) => { const r = s.el.getBoundingClientRect(); s.top = r.top + scrollY; s.h = r.height; }); };
  function frame() {
    ticking = false;
    if (!secs.length) return;
    const y = scrollY, navY = y + 36;
    let cur = secs[0];
    for (const s of secs) if (navY >= s.top) cur = s;
    const cine = !!cur.el.closest('.is-cine'), scene = cur.el.classList.contains('scene');
    const pc = clamp((y - cur.top) / Math.max(1, cur.h - vh));
    const [t, ap] = fmt(clockAt(cur.keys, pc));
    txt(clkT, t); txt(clkAp, ap);
    txt(clkD, cur.el.classList.contains('price') || cur.el.classList.contains('foot') ? 'Wednesday' : 'Tuesday');
    const dark = cur.tone === 'night' || cur.tone === 'dusk' || (cur.tone === 'predawn' && (!cine || pc < 0.17));
    if (root.dataset.nav !== (dark ? 'dark' : 'light')) root.dataset.nav = dark ? 'dark' : 'light';
    /* the nav takes a solid ground only where content scrolls under it */
    const solid = !cine || !scene || pc >= 1;
    const navTone = cur.tone === 'predawn' && cine && pc >= 0.17 ? 'dawn' : cur.tone;
    if (nav.__tone !== navTone) { nav.style.setProperty('--nav-bg', 'var(' + toneVar[navTone] + ')'); nav.__tone = navTone; }
    if (nav.__solid !== solid) { nav.style.setProperty('--nav-o', solid ? '1' : '0'); nav.__solid = solid; }
  }
  const ask = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  const again = () => { collect(); measure(); ask(); };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', again);
  rm.addEventListener('change', () => requestAnimationFrame(again));
  document.fonts && document.fonts.ready.then(again);
  new ResizeObserver(again).observe(document.body);
  /* the sections below mount after the nav: measure once they have */
  queueMicrotask(again);
  root.dataset.nav = 'dark';
}
