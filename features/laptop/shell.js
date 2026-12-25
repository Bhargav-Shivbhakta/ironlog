// The laptop page frame of design/laptop-pages-a.html and -b.html (inside the app's sidebar): title, tools, tabs, a More menu, and a redraw that keeps the
// scroll, the typed text and the focus. Every control on a page is the app's own data-act; only the page's tabs (data-lp) are handled here.
import { escapeHTML as esc } from '../../core/widgets/frame.js';
import { icon } from '../../core/ui/icon.js';
import { installKeepFocus } from '../keep-focus-apps.js';
import { yieldToMain } from '../../core/ui/yield.js';
export { esc };

export const ic = (n, cls = '') => icon(n, ('icon--s ' + cls).trim());      // core icon() takes the extra classes as a string
// `act` can hold a record id, so it is escaped; `label` is markup the caller has already escaped
export const btn = (act, label, kind = 'sec', i = '', attr = '') => `<button type="button" class="lp-btn lp-btn--${kind}" data-act="${esc(act)}"${attr}>${i ? ic(i) : ''}${label}</button>`;
export const ibtn = (act, i, label, attr = '') => `<button type="button" class="lp-ib" data-act="${esc(act)}" aria-label="${esc(label)}"${attr}>${ic(i)}</button>`;
export const ring = (size, pct, stroke, inner = '') => { const r = (size - stroke) / 2, c = 2 * Math.PI * r; return `<div class="lp-ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--fill)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--a)" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.max(0, Math.min(100, pct)) / 100)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg><div class="lp-ring-in">${inner}</div></div>`; };
export const empty = (i, h, p, acts) => `<div class="lp-empty"><div class="lp-eic">${ic(i)}</div><h2>${h}</h2><p>${p}</p><div class="lp-eacts">${acts}</div></div>`;

function css() { if (document.querySelector('link[data-laptop-css]')) return; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./laptop-page.css', import.meta.url).href; l.dataset.laptopCss = '1'; document.head.append(l); }

// o: {app, title, tabs: [[key, label, count?] | '|'], tab, draw: async (tab) => ({tools, body, more?}), seg?: tabs drawn as a segmented control beside the title}
export function mountPage(root, o) {
  css(); installKeepFocus();
  const S = { tab: o.tab || o.tabs[0][0], more: false, panel: null, sub: null };
  let busy = null, again = false;
  // The inspector: the drawings' right-hand column. It takes the column of a two-column page, or adds one, and survives redraws.
  function place() {
    const body = root.querySelector('.lp-body'), p = S.panel; if (!body || !p) return;
    if (p.el.isConnected) return;
    let cols = body.querySelector(':scope > .lp-cols');
    if (!cols) { cols = document.createElement('div'); cols.className = 'lp-cols lp-cols--insp'; const main = document.createElement('div'); main.append(...body.childNodes); cols.append(main, document.createElement('div')); body.append(cols); }
    cols.classList.add('lp-cols--insp');
    const side = cols.lastElementChild; for (const c of side.children) c.hidden = true; side.append(p.el);
    for (const x of root.querySelectorAll('[data-picked]')) x.removeAttribute('data-picked');
    const row = p.mark && [...root.querySelectorAll('[data-act]')].find((x) => x.dataset.act === p.mark); if (row) (row.closest('.lp-rw, .lp-krem, tr') || row).setAttribute('data-picked', '');
  }
  // same shape as core/ui/sheet's openSheet, so a widget draws into it with the code it draws a sheet with
  function panel({ title = '', body = '', footer = '', onClose = null, mark = '' }) {
    if (S.panel) S.panel.el.remove();
    const el = document.createElement('section'); el.className = 'sheet lp-insp'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', title);
    el.innerHTML = `<div class="sheet-head"><h3 tabindex="-1">${esc(title)}</h3><button type="button" class="lp-ib" data-lp-x aria-label="Close">${ic('x')}</button></div><div class="sheet-body">${body}</div>${footer ? `<div class="sheet-foot">${footer}</div>` : ''}`;
    const h = { el, body: el.querySelector('.sheet-body'), inline: true, mark, close() { if (S.panel !== h) return; const back = el.contains(document.activeElement); S.panel = null; el.remove(); onClose && onClose(); draw().then(() => { if (back && h.mark) { const r = [...root.querySelectorAll('[data-act]')].find((x) => x.dataset.act === h.mark); if (r) r.focus({ preventScroll: true }); } }); } };
    el.addEventListener('click', (e) => { if (e.target.closest('[data-lp-x]')) h.close(); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); h.close(); } });
    S.panel = h; place(); if (!el.isConnected) draw(); else el.querySelector('h3').focus({ preventScroll: true });
    return h;
  }
  // A page of the app's own (Chores' tool pages) drawn inside the frame, under the header and tabs, with the sidebar kept
  function pageBox() { if (!S.sub) { const el = document.createElement('div'); el.className = 'lp-sub'; S.sub = el; } return S.sub; }
  const dropSub = () => { S.sub = null; draw(); };
  async function draw() {
    if (busy) { again = true; return busy; }
    busy = (async () => {
      // the page's data (an app's engines, and the others it reads: Clock's overview builds Schedule's and Chores') and the new page are two tasks, not one
      // (LAUNCH A10: Clock laptop's open was one 55 to 64 ms task)
      const d = await o.draw(S.tab); await yieldToMain();
      const y = root.scrollTop, a = document.activeElement, kept = a && ((S.panel && S.panel.el.contains(a)) || (S.sub && S.sub.contains(a))) ? a : null, id = a && root.contains(a) && a.id, sel = id && a.selectionStart != null ? a.selectionStart : null;
      const tabs = o.tabs.map((t) => (t === '|' ? '<span class="lp-dv" aria-hidden="true"></span>' : `<button type="button" data-lp="${t[0]}" aria-current="${t[0] === S.tab ? 'page' : 'false'}">${t[1]}${d.counts && d.counts[t[0]] ? `<span class="lp-n">${d.counts[t[0]]}</span>` : ''}</button>`)).join('');
      const nav = `<nav class="${o.seg ? 'lp-seg' : 'lp-tabs'}" aria-label="${esc(o.title)} sections">${tabs}</nav>`;
      const more = d.more ? `<button type="button" class="lp-ib" data-lp-more aria-label="More" aria-haspopup="menu" aria-expanded="${S.more}">${ic('ellipsis')}</button>` : '';
      const menu = d.more && S.more ? `<div class="lp-pop" role="menu">${d.more.map((g) => g.map(([i, label, act]) => `<button type="button" class="lp-mi" role="menuitem" data-act="${esc(act)}">${ic(i)}${label}</button>`).join('')).join('<hr>')}</div>` : '';
      root.innerHTML = `<div class="lp" data-app="${esc(o.app)}">${d.bare ? '' : `<header class="lp-hd"><div class="lp-ttl"><h1>${esc(o.title)}</h1>${o.seg ? nav : ''}</div><div class="lp-tools">${o.seg ? more : ''}${d.tools || ''}${o.seg ? '' : more}</div>${menu}</header>${o.seg ? '' : nav}`}<div class="lp-body">${S.sub ? '' : d.body}</div></div>`;
      if (S.sub) root.querySelector('.lp-body').append(S.sub); else place();
      if (kept && kept.isConnected) kept.focus({ preventScroll: true });
      if (y) root.scrollTop = y;          // setting it lays the new page out at once, inside this task; a page at the top has nothing to restore
      if (id) { const n = root.querySelector('#' + CSS.escape(id)); if (n) { n.focus({ preventScroll: true }); if (sel != null && n.setSelectionRange) n.setSelectionRange(sel, sel); } }
    })();
    try { await busy; } finally { busy = null; if (again) { again = false; await draw(); } }
  }
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-lp]'); if (t) { if (S.panel && S.tab !== t.dataset.lp) S.panel.close(); if (S.sub) { const back = S.sub.querySelector('[data-act$="page.close"]'); if (back) back.click(); S.sub = null; } S.tab = t.dataset.lp; S.more = false; if (o.onTab) o.onTab(S.tab); draw(); return; }
    if (e.target.closest('[data-lp-more]')) { S.more = !S.more; draw(); }
  });
  // a click anywhere else, or on a menu item, closes the menu (capture: the app's own handler stops the event)
  document.addEventListener('click', (e) => { if (S.more && !e.target.closest('[data-lp-more]') && root.isConnected) { S.more = false; setTimeout(draw, 0); } }, true);
  root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.more) { S.more = false; draw(); } });
  return { S, draw, panel, pageBox, dropSub, go: (tab) => { if (tab) S.tab = tab; return draw(); } };
}
