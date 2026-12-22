// Send to my store (design/grocery-10.html p13): the open list of one store as text, a picture, print, a link, or a Kroger cart. Works on phone and as the
// laptop's Send page (laptop.js draws this sheet).
// Swiggy Instamart is NOT offered (checked 2026-12-21, https://mcp.swiggy.com/builders/docs/start/developer/): Swiggy documents no public REST API, only MCP servers
// for chat assistants and agents; a live integration needs Swiggy's approval (application, exact HTTPS redirect addresses, staging first, a demo video) and each
// person signs in by phone and one-time code. Apply first; then it can sit beside Kroger as another server adapter. Until then "Share as text" covers it.
// Only names and amounts leave the device, and only when the person taps.
import { ic, esc, note, list, blockBtn, fmtDate } from './html.js';
import { sendStores, sendGroups, listText } from '../../engines/grocery/shop-send.js';
import { krogerSheet, krogerStatus, krogerActions, prefs } from './send-kroger.js';
import { toast } from '../../core/ui/toast.js';
import { placeToast } from '../toast-place.js';
import { useStyle } from './shop-style.js';

export function current(m, X) {
  const stores = sendStores(m.D.items), store = stores.some((s) => s.name === X.sendStore) ? X.sendStore : stores[0] && stores[0].name;
  const groups = store ? sendGroups({ items: m.D.items, settings: m.D.s, products: m.D.products, store }) : [];
  return { stores, store, groups, text: store ? listText({ store, when: m.D.cur.dates, groups }) : '' };
}
const row = (act, icn, t, s) => `<button type="button" class="row" data-act="${act}"><span class="row-lead" aria-hidden="true">${ic(icn)}</span><span class="row-text"><span class="row-title">${t}</span><span class="row-sub">${s}</span></span>${ic('chevron-right', 'icon--s chev')}</button>`;
function sendSheet(m, X) {
  useStyle();
  const c = current(m, X), helper = m.D.svc.find((r) => r.name === 'helper' && r.enabled), K = prefs(m);
  if (!c.store) return { t: 'Send to my store', b: note('Nothing left to buy this week.') };
  const rows = [row('g.sendtext', 'share', 'Share as text', 'For any store’s app or assistant'), row('g.sendcopy', 'list-checks', 'Copy the list', 'Paste it anywhere'), row('g.sendpic', 'camera', 'Share as a picture', 'One image of the list'), row('g.sendprint', 'printer', 'Print', 'This store’s list on paper'),
    row('g.sendmail', 'link', 'Email it', 'Opens your mail app'), ...(helper ? [row('g.sheet|helper', 'link', 'A link to tick it off', 'For someone without this app')] : []),
    row('g.sheet|kroger', 'shopping-basket', 'Kroger cart', K.on ? (K.storeName ? esc(K.storeName) : 'Connect and pick a store') : 'Off · US Kroger-family stores')];
  return { t: 'Send to my store', sub: c.store + ' · ' + c.groups.reduce((n, g) => n + g.lines.length, 0) + ' to buy',
    b: (c.stores.length > 1 ? `<div class="send-stores" role="group" aria-label="Which store">${c.stores.map((s) => `<button type="button" class="chip" data-act="g.sendstore|${esc(s.name)}" aria-pressed="${s.name === c.store}">${esc(s.name)} · ${s.left}</button>`).join('')}</div>` : '') + `<pre class="send-pre" tabindex="0" aria-label="The list as text">${esc(c.text)}</pre>` + list(rows),
    f: blockBtn('g.sendtext', 'Share list', 'btn--primary', 'share') };
}

// the list drawn onto a canvas (black on white, so it reads in any app)
export function picture(text, doc = document) {
  const W = 1080, pad = 64, size = 40, lh = 58, cv = doc.createElement('canvas'), c = cv.getContext('2d'), font = size + 'px sans-serif';
  c.font = font; const lines = [];
  for (const raw of text.split('\n')) { let line = '';
    for (let word of raw.split(' ')) { while (c.measureText(word).width > W - 2 * pad) { let n = word.length - 1; while (n > 1 && c.measureText(word.slice(0, n)).width > W - 2 * pad) n--; if (line) { lines.push(line); line = ''; } lines.push(word.slice(0, n)); word = word.slice(n); }
      const next = line ? line + ' ' + word : word; if (c.measureText(next).width > W - 2 * pad) { lines.push(line); line = word; } else line = next; }
    lines.push(line); }
  cv.width = W; cv.height = Math.min(16000, pad * 2 + lines.length * lh); c.fillStyle = 'white'; c.fillRect(0, 0, W, cv.height); c.fillStyle = 'black'; c.font = font; c.textBaseline = 'top';
  lines.forEach((l, i) => c.fillText(l, pad, pad + i * lh));
  return new Promise((ok) => cv.toBlob(ok, 'image/png'));
}
function print(c, when) {
  const el = document.createElement('div'); el.className = 'g-print';
  el.innerHTML = `<h1>${esc(c.store)}</h1><p>${esc(when)}</p>${c.groups.map((g) => `<h2>${esc(g.section)}</h2><ul>${g.lines.map((l) => `<li>${l.qty > 1 ? l.qty + ' × ' : ''}${esc(l.name)}</li>`).join('')}</ul>`).join('')}`;
  document.body.append(el); document.body.classList.add('g-printing');
  const done = () => { el.remove(); document.body.classList.remove('g-printing'); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done); setTimeout(done, 60000); window.print();
}

function actions(api) {
  const { m } = api, X = () => api.X, now = () => current(m, X()), say = (message, kind) => { toast({ message, kind }); placeToast(); };
  const copy = async (text) => { try { await navigator.clipboard.writeText(text); say('List copied'); } catch { say('Could not copy. Select the list above and copy it.', 'error'); } };
  const share = async (data, fallback) => { try { if (!navigator.share || (data.files && !(navigator.canShare && navigator.canShare(data)))) return fallback(); await navigator.share(data); } catch (e) { if (!e || e.name !== 'AbortError') await fallback(); } };
  return {
    'g.sendstore': (s) => { X().sendStore = s; api.redraw(); },
    'g.sendtext': () => { const c = now(); return share({ title: c.store + ' list', text: c.text }, () => copy(c.text)); },
    'g.sendcopy': () => copy(now().text),
    'g.sendpic': async () => { const c = now(), blob = await picture(c.text); if (!blob) return say('Could not make the picture.', 'error');
      const name = 'grocery-list.png', file = new File([blob], name, { type: 'image/png' });
      return share({ files: [file] }, () => { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); say('Picture saved'); }); },
    'g.sendprint': () => print(now(), m.D.cur.dates),
    'g.sendmail': () => { const c = now(); window.location.href = 'mailto:?subject=' + encodeURIComponent(c.store + ' list') + '&body=' + encodeURIComponent(c.text.slice(0, 1800)); },
    ...krogerActions(api, () => now().groups.flatMap((g) => g.lines)),
  };
}

export default { sheets: { send: sendSheet, kroger: krogerSheet }, large: ['send', 'kroger'], prep: { kroger: async (m, X) => { await krogerStatus(m, X); } },
 actions };
