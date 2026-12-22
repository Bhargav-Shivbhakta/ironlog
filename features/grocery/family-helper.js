// The page a helper link opens: no account, no app. A kid link shows one box to ask for something; a shopper link shows the names on this week's list to tick
// and a box for a note. It reads and writes only the one link (firestore.rules `groceryLinks`). ?demo=kid|shopper uses made-up data and no network.
import { createRestLinks } from './family-rest.js';
import { guestEntry, memoryLinks, newLink } from '../../engines/grocery/family-link.js';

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
  else { await new Promise((ok) => { const s = document.createElement('script'); s.src = '../../assets/firebase-config.js'; s.onload = s.onerror = ok; document.head.append(s); }); links = createRestLinks({ projectId: (window.IRONLOG_FIREBASE || {}).projectId }); }
  await openHelper({ page: document.getElementById('page'), links, id });
  window.__training = { model: { state: true } };
}
