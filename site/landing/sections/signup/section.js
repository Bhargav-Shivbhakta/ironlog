// signup (shared): the page config's signup mode picks the block (landing.js sets data-mode on the section root: open or waitlist).
// Waitlist: the email is checked here, then posted to /api/landing-waitlist (the landingWaitlist function); nothing else about the visitor
// is sent (the hidden `website` box only if a bot filled it). The answer says joined or already; without that server (a design page,
// offline) the message says so and nothing is kept.
import { sentBefore, remember } from '../../joined.js';

export function mount(root) {
  const form = root.querySelector('.su-wait'), box = root.querySelector('.su');
  if (!form) return;
  const em = form.querySelector('input[name=email]'), trap = form.querySelector('input[name=website]'), msg = form.querySelector('.su-msg'), btn = form.querySelector('button');
  const brand = () => document.documentElement.dataset.lpBrand;
  const say = (t, bad) => { msg.textContent = t; msg.classList.toggle('bad', !!bad); };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = em.value.trim();
    if (!v || !em.checkValidity() || v.length > 254) { em.setAttribute('aria-invalid', 'true'); say('That email doesn’t look complete. Check it and try again.', true); em.focus(); return; }
    em.removeAttribute('aria-invalid'); btn.disabled = true; say('Adding you…');
    const variant = (window.__landing && window.__landing.variant) || document.documentElement.dataset.lpVariant || '';
    let status = 0; const before = await sentBefore(v);
    try {
      const r = await fetch('/api/landing-waitlist', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: v, variant, ...(trap && trap.value ? { website: trap.value } : {}) }), credentials: 'omit' });
      status = r.status;
    } catch (_) { status = 0; }
    btn.disabled = false;
    if (status >= 200 && status < 300) {
      const again = before; await remember(v);
      say(again ? `You’re already on the list. We’ll email you the day ${brand()} opens.` : `You’re on the list. We’ll email you the day ${brand()} opens.`);
      form.reset(); box.classList.add('done'); if (!again && window.__landing && window.__landing.count) window.__landing.count('signup');
    } else if (status === 400) { em.setAttribute('aria-invalid', 'true'); say('That email doesn’t look complete. Check it and try again.', true); em.focus(); }
    else if (status === 429) say('Too many tries from here. Wait a while, then try again.', true);
    else say('We couldn’t add you just now. Nothing was saved; try again in a minute.', true);
  });
}
