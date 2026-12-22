// The page a helper link opens: no account, no app. A kid link shows one box to ask for something; a shopper link shows the names on this week's list to tick
// and a box for a note. It reads and writes only the one link (firestore.rules `groceryLinks`). ?demo=kid|shopper uses made-up data and no network.
import { createRestLinks } from './family-rest.js';
import { guestEntry, memoryLinks, newLink } from '../../engines/grocery/family-link.js';
import { SDK_VERSION, SDK_HASHES, verifyFile } from '../../doors/sdk-pins.js';

// The same App Check set-up as the doors (reCAPTCHA Enterprise; the site key is in app/config.js): a guest has no account, so this token is the proof the
// request comes from this site. Only the two pinned SDK files are loaded, from our own origin. No site key = no App Check, as for the doors.
export async function appCheckToken({ config, siteKey, importer = null }) {
  if (!siteKey) return null;
  const base = new URL(`../../vendor/firebase/${SDK_VERSION}/`, import.meta.url).href;
  if (!importer) { await Promise.all(['firebase-app.js', 'firebase-app-check.js'].map((f) => verifyFile(base, f))); importer = (u) => import(/* @vite-ignore */ u); }
  const [app, ac] = await Promise.all([importer(base + 'firebase-app.js'), importer(base + 'firebase-app-check.js')]);
  const check = ac.initializeAppCheck(app.initializeApp(config, 'helper'), { provider: new ac.ReCaptchaEnterpriseProvider(siteKey), isTokenAutoRefreshEnabled: true });
  return async () => (await ac.getToken(check, false)).token;
}

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };   // text only: nothing from the link is ever HTML
export async function openHelper({ page, links, id }) {
  const show = (...kids) => page.replaceChildren(...kids);
  const link = id ? await links.get(id).catch(() => null) : null;
  if (!link) return show(el('h1', { textContent: 'This link has ended' }), el('p', { textContent: 'Ask the person who sent it for a new one.' }));
  const say = el('p', { className: 'say' }); say.setAttribute('role', 'status');
  const send = async (raw, done) => { const g = guestEntry(link, raw); if (g.error) { say.textContent = g.error; return false; } say.textContent = 'Sending…'; const r = await links.send(id, g.entry).catch(() => ({ error: 'You seem to be offline. Try again.' })); say.textContent = r.error || done; return !r.error; };
  const form = (type, label, button, done, max) => {
    const input = el('input', { className: 'input', maxLength: max, type: 'text' }); input.setAttribute('aria-label', label); input.placeholder = label;
    const f = el('form', {}, input, el('button', { className: 'btn btn--primary', type: 'submit', textContent: button }));
    f.addEventListener('submit', async (e) => { e.preventDefault(); if (await send({ type, text: input.value }, done)) input.value = ''; });
    return f;
  };
  if (link.kind === 'kid') return show(el('h1', { textContent: 'What would you like?' }), el('p', { textContent: 'A grown-up says yes or not now.' }), form('ask', 'Ask for something', 'Ask', 'Sent!', 60), say);
  const items = el('ul', {}, ...link.items.map((it) => {
    const b = el('button', { className: 'btn btn--neutral', type: 'button', textContent: (it.qty > 1 ? it.qty + ' × ' : '') + it.name }); b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', async () => { if (b.disabled) return; b.disabled = true; if (await send({ type: 'tick', itemId: it.id }, 'Ticked: ' + it.name)) { b.textContent = '✓ ' + b.textContent; b.setAttribute('aria-pressed', 'true'); } else b.disabled = false; });
    return el('li', {}, b);
  }));
  show(el('h1', { textContent: 'Shopping list' }), el('p', { textContent: 'Tap what you have got.' }), items, form('note', 'Leave a note', 'Send', 'Note sent', 120), say);
}

if (typeof document !== 'undefined' && document.getElementById('page')) {
  const demo = new URLSearchParams(location.search).get('demo');
  let links, id = location.hash.slice(1);
  if (demo) { links = memoryLinks(); id = 'demo'; await links.create(id, newLink({ kind: demo, hid: 'demo', uid: 'demo', lines: [{ id: 'a', name: 'Oat milk', qty: 2 }, { id: 'b', name: 'Eggs', qty: 1 }] })); window.__links = links; }
  else {
    const script = (src) => new Promise((ok) => { const s = document.createElement('script'); s.src = src; s.onload = s.onerror = ok; document.head.append(s); });
    await Promise.all([script('../../assets/firebase-config.js'), script('../../app/config.js')]);
    const config = window.IRONLOG_FIREBASE || {}, siteKey = window.HUB_APP_CHECK || '';
    let token = null, ready = null;                                      // made on the first request; a failure says so and can be tried again
    const appCheck = siteKey ? async () => { try { token = token || (await (ready = ready || appCheckToken({ config, siteKey }))); return await token(); } catch (e) { ready = null; throw e; } } : null;
    links = createRestLinks({ projectId: config.projectId, appCheck });
  }
  await openHelper({ page: document.getElementById('page'), links, id });
  window.__training = { model: { state: true } };
}
