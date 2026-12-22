// The c1 kit (from design/landing-c1.html): the scrub helpers and the page clock shared by the c1 sections, and Wren's pause while the
// tab is hidden. Scoped CSS: site/landing/kits/c1/kit.css.
export const rm = matchMedia('(prefers-reduced-motion: reduce)');
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const seg = (p, a, b) => clamp((p - a) / (b - a));
export const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;   // in-out, for scrubbed steps
export const es = (p, a, b) => ease(seg(p, a, b));
export const lerp = (a, b, t) => a + (b - a) * t;
export const bump = (p, a, b) => { const t = seg(p, a, b); return Math.sin(t * Math.PI); };
export const txt = (el, t) => { if (el && el.__t !== t) { el.textContent = t; el.__t = t; } };
/* the clock: minutes since midnight -> ['6:29', 'am'] */
export const fmt = (m) => { m = Math.round(m) % 1440; let h = Math.floor(m / 60), mm = m % 60; const ap = h < 12 ? 'am' : 'pm'; h = h % 12 || 12; return [h + ':' + String(mm).padStart(2, '0'), ap]; };
export const keysOf = (el) => (el.dataset.clock || '0:0,1:0').split(',').map((s) => s.split(':').map(Number));
export const clockAt = (k, p) => { for (let i = 1; i < k.length; i++) if (p <= k[i][0]) return lerp(k[i - 1][1], k[i][1], seg(p, k[i - 1][0], k[i][0])); return k[k.length - 1][1]; };
export const toneVar = { predawn: '--tone-predawn', dawn: '--tone-dawn', noon: '--tone-noon', sand: '--tone-sand', gold: '--tone-gold', dusk: '--tone-dusk', night: '--tone-night' };
/* pause Wren and the alarm loop when the tab is hidden (every c1 section on the page) */
if (!window.__lpC1Vis) { window.__lpC1Vis = true; document.addEventListener('visibilitychange', () => $$('.lp-c1').forEach((w) => w.classList.toggle('is-paused', document.hidden))); }
