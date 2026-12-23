// c1 day story: one Tuesday in one home, pinned scene by scene; the paper is the hour and the scroll is the clock (design/landing-c1.html).
// Params on the section root (set by the page): data-hours="s-morning,s-budget,s-night" keeps those hours only (the assembler drops the
// others from the markup), data-hero="off" starts at the 6:30 chapter. When another section comes first, the sky starts in that section's
// paper colour and turns into the first hour, so the two read as one page.
import { rm, $, $$, clamp, seg, es, lerp, bump, txt, fmt, keysOf, clockAt, toneVar } from '../../kits/c1/kit.js';

export function mount(root) {
  /* write only transform and opacity, and only when they change */
  const touched = new Set();
  const put = (el, tf, op) => {
    if (!el) return;
    const k = el.__k || (el.__k = {});
    if (tf !== undefined && k.tf !== tf) { el.style.transform = tf; k.tf = tf; }
    if (op !== undefined) { const o = Math.round(op * 1000) / 1000; if (k.op !== o) { el.style.opacity = o; k.op = o; } }
    touched.add(el);
  };
  const cls = (el, c, on) => { if (el && el.classList.contains(c) !== on) el.classList.toggle(c, on); };
  const noHero = !root.querySelector('[data-a="hero"]');

  /* sections: every one has a tone and a clock */
  const secs = $$('.scenes > [data-tone]', root).map((el) => ({
    el, tone: el.dataset.tone, id: el.dataset.scene,
    keys: keysOf(el),
    q: (s) => $$('[data-a="' + s + '"]', el), q1: (s) => $('[data-a="' + s + '"]', el),
    top: 0, h: 0, p: 0, live: false, noHero: noHero && el.dataset.scene === 's-morning',
  }));
  const sky = $('.sky', root);
  const pins = secs;
  pins.forEach((s, n) => { const i = document.createElement('i'); i.style.background = 'var(' + toneVar[s.tone] + ')'; sky.appendChild(i); s.sky = i;
    if (n === 0 && s.id === 's-morning') { const d = document.createElement('i'); d.style.background = 'var(--tone-dawn)'; sky.appendChild(d); s.sky2 = d; } });
  /* the lead-in: the paper of the section above, fading into the first hour */
  let lead = null;
  const prev = root.previousElementSibling;
  if (prev && prev.classList.contains('ls')) { const bg = getComputedStyle(prev).backgroundColor; if (bg && bg !== 'rgba(0, 0, 0, 0)') { lead = document.createElement('i'); lead.style.background = bg; lead.className = 'lead'; sky.appendChild(lead); } }
  /* dark skies (kit.css: predawn, dusk and night carry the on-dark ink); the lead-in is dark when its paper is */
  const DARK = new Set(['predawn', 'dusk', 'night']);
  const leadDark = !!lead && (() => { const m = /(\d+),\s*(\d+),\s*(\d+)/.exec(lead.style.background || getComputedStyle(prev).backgroundColor); return !!m && 0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3] < 128; })();

  /* scene timelines: p runs 0 to 1 while the scene is pinned */
  const RUN = {
    's-morning'(s, p) {
      const hero = s.q1('hero'), ch = s.q1('ch');
      const out = es(p, 0.05, 0.14), inn = s.noHero ? es(s.enter ?? 1, 0.4, 0.7) : es(p, 0.2, 0.3);
      put(hero, `translate3d(0,${-48 * out}px,0)`, 1 - out);
      if (hero) hero.style.visibility = out > 0.99 ? 'hidden' : '';
      ch.style.visibility = inn < 0.01 ? 'hidden' : '';
      const gone = es(p, 0.86, 0.97); put(ch, `translate3d(0,${28 * (1 - inn) - 24 * gone}px,0)`, inn * (1 - gone));
      const alarm = s.q1('alarm');
      cls(alarm, 'ringing', p < 0.3);
      const press = bump(p, 0.27, 0.35);
      put(s.q1('stop'), `scale(${1 - 0.06 * press})`, 1);
      const tp = seg(p, 0.27, 0.38); put($('.tap', s.q1('stop')), `scale(${lerp(0.3, 2.2, tp)})`, tp > 0 && tp < 1 ? 0.55 * (1 - tp) : 0);
      const scr = alarm.parentElement;
      const g = s.g || (s.g = (() => { const r = s.q('r')[0]; let x = 0, y = 0, e = r; while (e && e !== scr) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } const W = scr.clientWidth, H = scr.clientHeight; return { tx: x + r.offsetWidth / 2 - W / 2, ty: y + r.offsetHeight / 2 - H / 2, sx: r.offsetWidth / W, sy: r.offsetHeight / H }; })());
      put(s.q1('ain'), `scale(${lerp(1, 0.92, es(p, 0.3, 0.4))})`, 1 - es(p, 0.31, 0.39));
      const fold = es(p, 0.34, 0.48);
      put(alarm, `translate3d(${g.tx * fold}px,${g.ty * fold}px,0) scale(${lerp(1, g.sx, fold)},${lerp(1, g.sy, fold)})`, 1 - es(p, 0.46, 0.52));
      alarm.style.visibility = p > 0.53 ? 'hidden' : '';
      s.q('r').forEach((r, i) => { const t = es(p, 0.4 + i * 0.045, 0.5 + i * 0.045); put(r, `translate3d(0,${1.4 * (1 - t)}em,0)`, i === 0 ? Math.max(t, fold) : t); });
      const td = es(p, 0.66, 0.76); put(s.q1('todo'), `translate3d(0,${1.6 * (1 - td)}em,0)`, td);
      const m = s.m || (s.m = (() => { const r = s.q('r'); return { y0: r[0].offsetTop, y1: r[1].offsetTop }; })());
      put(s.q1('now'), `translate3d(0,${lerp(m.y0, m.y1, es(p, 0.78, 0.95))}px,0)`, es(p, 0.6, 0.7));
    },
    's-wren'(s, p) {
      const sheet = s.q1('sheet'); const up = es(p, 0.04, 0.16);
      put(sheet, `translate3d(0,${(1 - up) * 105}%,0)`, 1);
      put(s.q1('scrim'), undefined, up);
      const state = p < 0.5 ? 'listen' : p < 0.6 ? 'think' : 'done';
      $$('.mz', s.el).forEach((m) => { if (m.__st !== state) { m.classList.remove('st-idle', 'st-listen', 'st-think', 'st-done'); m.classList.add('st-' + state); m.__st = state; } });
      put(s.q1('lbl0'), undefined, state === 'listen' ? 1 : 0); put(s.q1('lbl1'), undefined, state === 'think' ? 1 : 0); put(s.q1('lbl2'), undefined, state === 'done' ? 1 : 0);
      const words = s.__w || (s.__w = splitWords(s.q1('said')));
      words.forEach((w, i) => { const a = 0.18 + (i / words.length) * 0.31; put(w, undefined, lerp(0.18, 1, seg(p, a, a + 0.05))); });
      const big = s.q1('big'), ch = s.q1('ch');
      const bigIn = es(p, 0.03, 0.1), bigOut = es(p, 0.56, 0.62), chIn = es(p, 0.6, 0.68);
      put(big, `translate3d(0,${24 * (1 - bigIn) - 24 * bigOut}px,0)`, bigIn * (1 - bigOut));
      big.style.visibility = bigIn * (1 - bigOut) < 0.01 ? 'hidden' : '';
      const showCh = chIn;
      s.chO = showCh; put(ch, `translate3d(0,${20 * (1 - showCh)}px,0)`, showCh);
      ch.style.visibility = showCh < 0.01 ? 'hidden' : '';
      const bw = s.__bw || (s.__bw = splitWords(s.q1('bigq')));
      bw.forEach((w, i) => { const a = 0.16 + (i / bw.length) * 0.32; put(w, undefined, lerp(0.16, 1, seg(p, a, a + 0.05))); });
      put(s.q1('glow'), undefined, state === 'done' ? lerp(1, 0.35, seg(p, 0.6, 0.66)) * up : up);
      s.q('res').forEach((r, i) => { const t = es(p, 0.62 + i * 0.09, 0.72 + i * 0.09); put(r, `translate3d(0,${1.2 * (1 - t)}em,0)`, t); });
    },
    's-grocery'(s, p) {
      /* the list fills top to bottom; the dinner each item comes from lights up as it lands */
      const meals = s.q('meal'), items = $$('.gi', s.el), heads = s.q('ai');
      const lit = meals.map(() => 0); let n = 0, j = 0;
      const step = 0.56 / items.length;
      items.forEach((g) => {
        const m = +g.dataset.m;
        if (m < 0) { put(g, 'none', 1); n++; return; }
        const a = 0.12 + j * step; j++;
        const t = es(p, a, a + 0.06);
        put(g, `translate3d(${-1.6 * (1 - t)}em,0,0)`, t); if (t > 0.5) n++;
        lit[m] = Math.max(lit[m], bump(p, a - 0.03, a + 0.08));
      });
      meals.forEach((m, i) => put($('.lit', m), undefined, lit[i]));
      const firstOf = (h) => { let e = h.nextElementSibling; while (e && !e.classList.contains('gi')) e = e.nextElementSibling; return e; };
      heads.forEach((h) => { const g = firstOf(h); put(h, undefined, g ? Math.max(g.__k ? g.__k.op : 0, 0) : 1); });
      const mg = s.q1('merge'); const on = items[0]; const mt = es(p, 0.12 + 0.56 * 0.6, 0.12 + 0.56 * 0.6 + 0.05); put(mg, `scale(${lerp(0.6, 1, mt)})`, mt);
      txt(s.q1('cnt'), String(n));
      const sk = es(p, 0.7, 0.78); put(s.q1('skipd'), `translate3d(0,${0.8 * (1 - sk)}em,0)`, sk);
      const go = es(p, 0.78, 0.86); put(s.q1('go'), `translate3d(0,${0.8 * (1 - go)}em,0)`, go);
    },
    's-budget'(s, p) {
      const side = $('[data-side]', s.el);
      const rg = $('[data-row="grocery"]', side), rb = $('[data-row="budget"]', side);
      const m = s.m || (s.m = { g: rg.offsetTop, b: rb.offsetTop });
      const k = es(p, 0.04, 0.17);
      const y = lerp(m.g, m.b, k);
      put(s.q1('hlg'), `translate3d(0,${y}px,0)`, 1 - k); put(s.q1('hlb'), `translate3d(0,${y}px,0)`, k);
      cls(rg, 'on-g', k < 0.5); cls(rb, 'on-b', k >= 0.5);
      const c = es(p, 0.12, 0.26); put(s.q1('bud'), `translate3d(0,${6 * (1 - c)}px,0)`, lerp(0.2, 1, c));
      put(s.q1('press'), `scale(${1 - 0.07 * bump(p, 0.42, 0.5)})`, 1);
      const tp = seg(p, 0.42, 0.53); put(s.q1('tap'), `scale(${lerp(0.3, 1.8, tp)})`, tp > 0 && tp < 1 ? 0.6 * (1 - tp) : 0);
      const sw = es(p, 0.5, 0.58); put(s.q1('st0'), `translate3d(0,${-0.5 * sw}em,0)`, 1 - sw); put(s.q1('st1'), `translate3d(0,${0.5 * (1 - es(p, 0.54, 0.62))}em,0)`, es(p, 0.54, 0.62));
      txt(s.q1('owe'), (42.1 * (1 - es(p, 0.46, 0.56))).toFixed(2));
    },
    's-chores'(s, p) {
      const list = s.q1('list'); const ch = $$('.chore', list);
      if (!s.m) { const fin = ch.map((c) => c.offsetTop); s.m = { fin, slots: fin.slice().sort((a, b) => a - b) }; }
      let A = 0, S = 0;
      ch.forEach((c, i) => {
        const o = +c.dataset.o; const a = 0.16 + o * 0.07; const t = es(p, a, a + 0.12);
        const dy = s.m.slots[o] - s.m.fin[i];
        put(c, `translate3d(0,${dy * (1 - t)}px,0)`, 1);
        const av = $('[data-a="cav"]', c); put(av, `scale(${lerp(0.3, 1, t)})`, t);
        const pts = parseInt($('.p', c).textContent, 10); if (t > 0.5) { if (av.classList.contains('a')) A += pts; else S += pts; }
      });
      s.q('gh').forEach((g) => put(g, undefined, es(p, 0.55, 0.65)));
      txt(s.q1('pa'), String(A)); txt(s.q1('ps'), String(S));
      put(s.q1('ba'), `scaleX(${Math.max(0.02, A / 7)})`, 1); put(s.q1('bs'), `scaleX(${Math.max(0.02, S / 7)})`, 1);
      const f = es(p, 0.68, 0.78); put(s.q1('fair'), `translate3d(0,${0.5 * (1 - f)}em,0)`, f);
    },
    's-night'(s, p) {
      s.q('nr').forEach((r, i) => { const t = es(p, 0.1 + i * 0.07, 0.18 + i * 0.07); put(r, `translate3d(0,${1 * (1 - t)}em,0)`, t); put($('.ck', r), `scale(${lerp(0.4, 1, t)})`, 1); });
      const tm = es(p, 0.5, 0.6); put(s.q1('tm'), `translate3d(0,${1.2 * (1 - tm)}em,0)`, tm);
      put(s.q1('dim'), undefined, 0.62 * es(p, 0.82, 0.98));
    },
  };
  function splitWords(el) {
    const words = el.textContent.split(' ');
    el.textContent = '';
    return words.map((w, i) => { const sp = document.createElement('span'); sp.textContent = w + (i < words.length - 1 ? ' ' : ''); el.appendChild(sp); return sp; });
  }
  /* without the hero the morning starts where the alarm is still ringing, just before it is stopped */
  const P0 = (s, p) => (s.noHero ? 0.18 + p * 0.82 : p);

  /* measure once per layout, not per frame */
  let vh = innerHeight;
  const measure = () => { vh = innerHeight; secs.forEach((s) => { const r = s.el.getBoundingClientRect(); s.top = r.top + scrollY; s.h = r.height; }); };

  /* only scenes near the viewport run */
  const io = new IntersectionObserver((list) => { list.forEach((e) => { const s = secs.find((x) => x.el === e.target); if (s) { s.live = e.isIntersecting; s.ran = false; } }); ask(); }, { rootMargin: '50% 0px 50% 0px' });
  secs.forEach((s) => io.observe(s.el));

  let cine = false, ticking = false;
  function frame() {
    ticking = false;
    if (!cine) return;
    const y = scrollY;
    /* the status bars and laptop clocks show the hour of the scene under the nav */
    const navY = y + 36;
    let cur = secs[0];
    for (const s of secs) if (navY >= s.top) cur = s;
    const pc = clamp((y - cur.top) / Math.max(1, cur.h - vh));
    const [t] = fmt(clockAt(cur.keys, pc));
    /* the sky: the section at mid-screen, blending into the next over the last screen of it */
    /* the hour whose words are on screen: the next one takes over when its pin starts, the blend below covers the last screen of this one
       (switching half a screen early left the 5:10 words on the night sky when hours are left out) */
    let k = 0; pins.forEach((s, i) => { if (i === 0 || y >= s.top - 1) k = i; });
    const s = pins[k], n = pins[k + 1];
    const blend = n ? es(clamp((y - s.top) / Math.max(1, s.h - vh), 0, 1.4), 0.86, 1) : 0;
    pins.forEach((x, i) => put(x.sky, undefined, i === k ? 1 : (i === k + 1 ? blend : 0)));
    const p0 = clamp((y - pins[0].top) / Math.max(1, pins[0].h - vh));
    /* with no hero, the 6:30 words show at once: the sky turns to dawn while the section comes up the screen, before they reach the middle */
    const enter = clamp((y + vh - pins[0].top) / vh), nh = pins[0].noHero;
    if (nh && pins[0].enter !== enter) { pins[0].enter = enter; pins[0].ran = false; }
    const dawnO = k === 0 ? (nh ? es(enter, 0.05, 0.5) : es(P0(pins[0], p0), 0.1, 0.24)) : 0, leadO = nh ? 1 - es(enter, 0.05, 0.5) : 1 - es(p0, 0, 0.1);
    if (pins[0].sky2) put(pins[0].sky2, undefined, dawnO);
    if (lead) put(lead, undefined, leadO);
    /* the words of an hour far from the screen take the ink of the sky that is showing (launch audit B3, axe color-contrast): the sky is one
       fixed layer behind every hour, so the 5:10 words (sand tone, dark ink) sat on the predawn sky until their hour came. Nobody could see
       them there, but a screen reader's or a checker's view of the page could. They get their own ink back a screen and a half before they
       reach the screen, well before they fade in (ap). */
    const skyDark = lead && leadO >= 0.5 ? leadDark : pins[0].sky2 && dawnO >= 0.5 ? DARK.has('dawn') : DARK.has(s.tone);
    secs.forEach((x) => { const c = x.__cp || (x.__cp = $('.copy', x.el)); if (!c) return; const far = x.top > y + vh * 1.5 || x.top + x.h < y - vh * 0.5;
      const want = far && DARK.has(x.tone) !== skyDark ? (skyDark ? 'dark' : 'light') : ''; if ((c.dataset.far || '') !== want) { if (want) c.dataset.far = want; else delete c.dataset.far; } });
    secs.forEach((x) => {
      const run = RUN[x.id];
      if (!run || !x.live) return;
      const p = clamp((y - x.top) / Math.max(1, x.h - vh));
      /* ap: the next hour coming up the screen (0 at 0.6 of a screen before its pin, 1 when it pins), so the hand-over has no empty frames */
      const ap = clamp((y - x.top + vh * 0.6) / (vh * 0.6));
      if (p === x.p && ap === x.ap && x.ran) return; x.p = p; x.ap = ap; x.ran = true;
      run(x, P0(x, p));
      const first = x === pins[0], last = x === pins[pins.length - 1];
      const stage = x.__st || (x.__st = $('.stage', x.el));
      /* the last hour's device fades as the day story leaves, so it never shows under the next section */
      const sIn = first ? 1 : es(ap, 0.45, 1), sOut = last ? 1 - es(p, 0.92, 1) : 1 - es(p, 0.9, 1);
      put(stage, `scale(${lerp(0.94, 1, sIn) * lerp(0.96, 1, sOut)})`, sIn * sOut);
      if (!first && x.id !== 's-wren') { const ci = es(ap, 0.72, 1); x.chO = ci; }
      const ch = x.q1('ch'); if (ch && x.id !== 's-morning') { const o = (x.chO ?? 1) * (1 - es(p, 0.86, 0.97)); put(ch, `translate3d(0,${p < 0.5 ? 20 * (1 - o) : -24 * (1 - o)}px,0)`, o); ch.style.visibility = o < 0.01 ? 'hidden' : ''; }
    });
    $$('.sbt', cur.el).forEach((e) => txt(e, t));
  }
  const ask = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };

  function setMode() {
    cine = !rm.matches;
    root.classList.toggle('is-cine', cine);
    document.documentElement.classList.toggle('rm', !cine);   // the CSS keys the film on html.js:not(.rm), set before paint by head.js
    if (!cine) { touched.forEach((el) => { el.style.transform = ''; el.style.opacity = ''; el.style.visibility = ''; el.__k = null; }); touched.clear(); $$('.alarm', root).forEach((a) => a.classList.remove('ringing')); }
    secs.forEach((s) => { s.ran = false; s.m = null; s.g = null; });
    measure(); frame();
  }
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', () => { resetM(); measure(); secs.forEach((s) => { s.ran = false; s.m = null; s.g = null; }); ask(); });
  rm.addEventListener('change', setMode);
  document.fonts && document.fonts.ready.then(() => { measure(); secs.forEach((s) => (s.ran = false)); ask(); });
  /* a section above that changes height (the hero app, a banner) moves every scene: measure again */
  new ResizeObserver(() => { measure(); secs.forEach((s) => (s.ran = false)); ask(); }).observe(document.body);

  /* "Watch one day" lands where the alarm has just been stopped */
  const watch = $('[id$="--watch"]', root);
  if (watch) watch.addEventListener('click', (e) => {
    if (!cine) return;
    e.preventDefault();
    const s = secs[0]; scrollTo({ top: s.top + (s.h - vh) * 0.62, behavior: 'smooth' });
  });
  function resetM() { touched.forEach((el) => { if (el.__k) { el.style.transform = ''; el.__k.tf = undefined; } }); }
  window.__wrenna = Object.assign(window.__wrenna || {}, { secs, measure, frame });
  setMode();
}
