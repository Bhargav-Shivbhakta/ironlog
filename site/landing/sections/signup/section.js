// signup (shared): the page config's signup mode picks the block (landing.js sets data-mode on the section root: open or waitlist).
// Waitlist: the email is checked here, then posted to /api/landing-waitlist (the landingWaitlist function); nothing else about the visitor
// is sent. Without that server (a design page, offline) the message says so and nothing is kept.
export function mount(root) {
  const form = root.querySelector('.su-wait'), box = root.querySelector('.su');
  if (!form) return;
  const em = form.querySelector('input'), msg = form.querySelector('.su-msg'), btn = form.querySelector('button');
  const say = (t, bad) => { msg.textContent = t; msg.classList.toggle('bad', !!bad); };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const v = em.value.trim();
    if (!v || !em.checkValidity() || v.length > 254) { em.setAttribute('aria-invalid', 'true'); say('That email doesn’t look complete. Check it and try again.', true); em.focus(); return; }
    em.removeAttribute('aria-invalid'); btn.disabled = true; say('Adding you…');
    const variant = (window.__landing && window.__landing.variant) || document.documentElement.dataset.lpVariant || '';
    let ok = false;
    try {
      const r = await fetch('/api/landing-waitlist', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: v, variant }), credentials: 'omit' });
      ok = r.ok;
    } catch (_) { ok = false; }
    btn.disabled = false;
    if (ok) { say(`You’re on the list. We’ll write once, when ${document.documentElement.dataset.lpBrand} opens.`); form.reset(); box.classList.add('done'); window.__landing && window.__landing.count && window.__landing.count('signup'); }
    else say('We couldn’t add you just now. Nothing was saved; try again in a minute.', true);
  });
}
