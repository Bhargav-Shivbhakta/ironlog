// c3 pricing: the $0 Today screen, the two paid tiers and the sign-up card with the finished nest (design/landing-c3.html).
// The form checks the email and sends nothing; the page's signup mode can turn it into the waitlist (site/landing/landing.js).
import { RM, now, clamp, Wren, drawWren, onFrame } from '../../kits/c3/kit.js';
import { sentBefore, remember } from '../../joined.js';

export function mount(root) {
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
const endW = $('#c3-pricing--wren-end') ? Wren($('#c3-pricing--wren-end'), { seed: .4, mood: 'done' }) : null;
let joinT = null;
$('#c3-pricing--joinForm') && $('#c3-pricing--joinForm').addEventListener('submit', e => {
  e.preventDefault();
  const em = $('#c3-pricing--email'), msg = $('#c3-pricing--joinMsg');
  if (!em.value || !em.checkValidity()) { em.setAttribute('aria-invalid', 'true'); msg.textContent = 'That email doesn’t look complete. Check it and try again.'; em.focus(); return; }
  em.removeAttribute('aria-invalid');
  // the live page's signup mode (landing.js sets data-signup): open goes on to the app, waitlist keeps the email; the design page sends nothing
  const mode = root.dataset.signup;
  if (mode === 'open') { window.__landing && window.__landing.count && window.__landing.count('signup'); const a = document.querySelector('[data-cta="create"][href]'); location.href = a ? a.href : new URL('../../../../app/?screen=create', import.meta.url).href; return; }
  if (mode === 'waitlist') {
    msg.textContent = 'Adding you…';
    const brand = document.documentElement.dataset.lpBrand, address = em.value.trim(), before = sentBefore(address);
    fetch('/api/landing-waitlist', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'omit', body: JSON.stringify({ email: em.value.trim(), variant: (window.__landing || {}).variant || '' }) })
      .then(async (r) => {
        if (r.status === 429) { msg.textContent = 'Too many tries from here. Wait a while, then try again.'; return; }
        if (!r.ok) throw new Error();
        const again = await before; await remember(address);
        msg.textContent = again ? `You’re already on the list. We’ll email you the day ${brand} opens.` : `You’re on the list. We’ll email you the day ${brand} opens.`;
        joinT = now(); if (!again && window.__landing && window.__landing.count) window.__landing.count('signup');
      })
      .catch(() => { msg.textContent = 'We couldn’t add you just now. Nothing was saved; try again in a minute.'; });
    return;
  }
  msg.textContent = 'Sign-up opens at launch. This preview sent nothing.';
  joinT = now();
});
function frameEnd(t) {
  if (!endW) return;
  const r = $('#join').getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) return;
  endW.x = 58; endW.y = 70; endW.mood = 'done'; endW.hop = joinT !== null ? clamp((t - joinT) / 600) : 0;
  drawWren(endW, t);
}
  if (RM) { if (endW) drawWren(endW, 0); } else onFrame((t) => frameEnd(t));
}
