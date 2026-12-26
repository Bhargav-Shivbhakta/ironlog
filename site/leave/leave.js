// The "remove me" page: the address goes to /api/landing-waitlist-leave (functions/ops/landing.js handleLeave); nothing else is sent.
import { forget } from '../landing/joined.js';
const form = document.getElementById('leave'), em = form.querySelector('input'), msg = document.getElementById('leave-msg'), btn = form.querySelector('button');
const say = (t, bad) => { msg.textContent = t; msg.classList.toggle('bad', !!bad); };
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const v = em.value.trim();
  if (!v || !em.checkValidity() || v.length > 254) { em.setAttribute('aria-invalid', 'true'); say('That email doesn’t look complete. Check it and try again.', true); em.focus(); return; }
  em.removeAttribute('aria-invalid'); btn.disabled = true; say('Removing…');
  let status = 0;
  try { status = (await fetch('/api/landing-waitlist-leave', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: v }), credentials: 'omit' })).status; } catch (_) { status = 0; }
  btn.disabled = false;
  if (status >= 200 && status < 300) { await forget(v); form.reset(); say('Done. If that email was on the waitlist, it is gone now.'); }
  else if (status === 429) say('Too many tries from here. Wait a while, then try again.', true);
  else say('We couldn’t do that just now. Try again in a minute.', true);
});
