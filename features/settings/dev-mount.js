// An app's Settings page on its dev page (features/<app>/dev.html has no shell and no router): the same rows, drawn by page.js mountTab,
// over a hub that holds only that app's engine. Opened by the app's own way in (location.hash = #settings?p=app:<app>, features/settings/go.js)
// and by a laptop gear tab (<div data-sv-tab="<app>">). Escape or Close shuts it. For the parity tests and the dev pages only.
import { escHtml } from '../../core/text/escape.js';

export function mountDevSettings({ app, engine, partner = '', kv = null }) {
  const doc = document, store = new Map();
  const hub = { engine: async (a) => (a === app ? engine : Promise.reject(new Error('not on this page'))), kv: kv || { get: async (k) => store.get(k), set: async (k, v) => { store.set(k, v); } } };
  const ctx = {
    hub: async () => hub, identity: { partner: () => (partner ? { displayName: partner } : null), me: () => ({ uid: 'me' }) }, owned: () => true,
    style: (href) => { if (doc.querySelector(`link[data-sv-dev="${href}"]`)) return; const l = doc.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../../' + href, import.meta.url).href; l.dataset.svDev = href; doc.head.append(l); },
    openApp: (_a, act) => { close(); const b = doc.createElement('button'); b.type = 'button'; b.hidden = true; b.dataset.act = act; doc.body.append(b); b.click(); b.remove(); },
    goRoute: () => {}, render: () => {},
  };
  const mount = async (el) => { el.dataset.svOn = '1'; (await import('./page.js')).mountTab(el, el.dataset.svTab, ctx).catch?.(() => {}); };
  let box = null;
  function close() { if (box) { box.remove(); box = null; } if (/^#settings/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); }
  function open() {
    close(); box = doc.createElement('section'); box.className = 'sv-dev'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Settings');
    box.style.cssText = 'position:fixed;inset:0;z-index:50;overflow:auto;background:var(--color-bg,#fff);padding:16px';
    box.innerHTML = `<button type="button" class="btn btn--plain btn--s" data-sv-devclose>Close</button><div data-sv-tab="${escHtml(app)}"></div>`;
    doc.body.append(box); box.querySelector('[data-sv-devclose]').addEventListener('click', close); mount(box.querySelector('[data-sv-tab]'));
  }
  const route = () => { const m = /^#settings\?p=([^&]+)/.exec(location.hash); if (m && decodeURIComponent(m[1]) === 'app:' + app) open(); };
  addEventListener('hashchange', route); route();
  doc.addEventListener('keydown', (e) => { if (e.key === 'Escape' && box) close(); });
  new MutationObserver(() => { const el = doc.querySelector('[data-sv-tab]:not([data-sv-on])'); if (el && !box?.contains(el)) mount(el); }).observe(doc.body, { childList: true, subtree: true });
  return { open, close };
}
