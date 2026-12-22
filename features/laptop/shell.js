// The laptop page frame of design/laptop-pages-a.html and -b.html (inside the app's sidebar): title, tools, tabs, a More menu, and a redraw that keeps the
// scroll, the typed text and the focus. Every control on a page is the app's own data-act; only the page's tabs (data-lp) are handled here.
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import { icon } from '../../core/ui/icon.js';
import { installKeepFocus } from '../keep-focus-apps.js';
export { esc };

export const ic = (n, cls = '') => icon(n, { className: 'icon icon--s ' + cls });
export const btn = (act, label, kind = 'sec', i = '', attr = '') => `<button type="button" class="lp-btn lp-btn--${kind}" data-act="${act}"${attr}>${i ? ic(i) : ''}${label}</button>`;
export const ibtn = (act, i, label, attr = '') => `<button type="button" class="lp-ib" data-act="${act}" aria-label="${esc(label)}"${attr}>${ic(i)}</button>`;
export const ring = (size, pct, stroke, inner = '') => { const r = (size - stroke) / 2, c = 2 * Math.PI * r; return `<div class="lp-ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--fill)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--a)" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.max(0, Math.min(100, pct)) / 100)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg><div class="lp-ring-in">${inner}</div></div>`; };
export const empty = (i, h, p, acts) => `<div class="lp-empty"><div class="lp-eic">${ic(i)}</div><h2>${h}</h2><p>${p}</p><div class="lp-eacts">${acts}</div></div>`;

function css() { if (document.querySelector('link[data-laptop-css]')) return; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./laptop-page.css', import.meta.url).href; l.dataset.laptopCss = '1'; document.head.append(l); }

// o: {app, title, tabs: [[key, label, count?] | '|'], tab, draw: async (tab) => ({tools, body, more?}), seg?: tabs drawn as a segmented control beside the title}
export function mountPage(root, o) {
  css(); installKeepFocus();
  const S = { tab: o.tab || o.tabs[0][0], more: false };
  let busy = null, again = false;
  async function draw() {
    if (busy) { again = true; return busy; }
    busy = (async () => {
      const d = await o.draw(S.tab), y = root.scrollTop, a = document.activeElement, id = a && root.contains(a) && a.id, sel = id && a.selectionStart != null ? a.selectionStart : null;
      const tabs = o.tabs.map((t) => (t === '|' ? '<span class="lp-dv" aria-hidden="true"></span>' : `<button type="button" data-lp="${t[0]}" aria-current="${t[0] === S.tab ? 'page' : 'false'}">${t[1]}${d.counts && d.counts[t[0]] ? `<span class="lp-n">${d.counts[t[0]]}</span>` : ''}</button>`)).join('');
      const nav = `<nav class="${o.seg ? 'lp-seg' : 'lp-tabs'}" aria-label="${o.title} sections">${tabs}</nav>`;
      const more = d.more ? `<button type="button" class="lp-ib" data-lp-more aria-label="More" aria-haspopup="menu" aria-expanded="${S.more}">${ic('ellipsis')}</button>` : '';
      const menu = d.more && S.more ? `<div class="lp-pop" role="menu">${d.more.map((g) => g.map(([i, label, act]) => `<button type="button" class="lp-mi" role="menuitem" data-act="${act}">${ic(i)}${label}</button>`).join('')).join('<hr>')}</div>` : '';
      root.innerHTML = `<div class="lp" data-app="${o.app}"><header class="lp-hd"><div class="lp-ttl"><h1>${o.title}</h1>${o.seg ? nav : ''}</div><div class="lp-tools">${o.seg ? more : ''}${d.tools || ''}${o.seg ? '' : more}</div>${menu}</header>${o.seg ? '' : nav}<div class="lp-body">${d.body}</div></div>`;
      root.scrollTop = y;
      if (id) { const n = root.querySelector('#' + CSS.escape(id)); if (n) { n.focus({ preventScroll: true }); if (sel != null && n.setSelectionRange) n.setSelectionRange(sel, sel); } }
    })();
    try { await busy; } finally { busy = null; if (again) { again = false; await draw(); } }
  }
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-lp]'); if (t) { S.tab = t.dataset.lp; S.more = false; draw(); return; }
    if (e.target.closest('[data-lp-more]')) { S.more = !S.more; draw(); }
  });
  // a click anywhere else, or on a menu item, closes the menu (capture: the app's own handler stops the event)
  document.addEventListener('click', (e) => { if (S.more && !e.target.closest('[data-lp-more]') && root.isConnected) { S.more = false; setTimeout(draw, 0); } }, true);
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.more) { S.more = false; draw(); } });
  return { S, draw, go: (tab) => { if (tab) S.tab = tab; return draw(); } };
}
