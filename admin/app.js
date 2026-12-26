// The admin site: sign-in, the approved sidebar (tabs on a phone), and one page at a time. All data goes through the admin functions.
import { esc, field, icon, askPassword, message } from './ui.js';
import { setIconBase } from '../core/ui/icon.js';
import { landingPage } from './pages/landing.js';
import { communityPage } from './pages/community.js';
import { waitlistPage } from './pages/waitlist.js';
import { flagsPage, costsPage, healthPage, usersPage, supportPage, activityPage } from './pages/ops.js';

setIconBase(new URL('../design/kit/icons.svg', import.meta.url).href);
const PAGES = [['landing', 'Landing', 'globe', landingPage], ['waitlist', 'Waitlist', 'inbox', waitlistPage], ['flags', 'Flags', 'flag', flagsPage], ['costs', 'AI and costs', 'gauge', costsPage], ['health', 'Health', 'activity', healthPage],
  ['community', 'Community', 'message-square', communityPage], ['users', 'Users', 'users', usersPage], ['support', 'Support', 'mail', supportPage], ['activity', 'Activity', 'history', activityPage]];
const root = document.getElementById('adm-root');

const app = {
  backend: null, draft: null, asking: null,
  // one call; when the sign-in is older than 10 minutes, ask for the password and try once more
  async call(name, data) {
    try { return await app.backend.call(name, data); }
    catch (e) {
      if (e.code !== 'auth.recentLogin') throw e;
      app.asking = app.asking || askPassword(app.backend).finally(() => { app.asking = null; });
      if (!await app.asking) throw e;
      return app.backend.call(name, data);
    }
  },
};

let cleanup = null;
async function route() {
  const main = root.querySelector('[data-page]'); if (!main) return;
  const id = location.hash.slice(1); const page = PAGES.find((p) => p[0] === id) || PAGES[0];
  root.querySelectorAll('[data-nav]').forEach((a) => {
    const on = a.dataset.nav === page[0];
    if (on) { a.setAttribute('aria-current', 'page'); if (a.closest('.adm-tabs')) a.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } else a.removeAttribute('aria-current');
    if (a.closest('.adm-tabs')) a.setAttribute('aria-selected', String(on));
  });
  if (cleanup) { cleanup(); cleanup = null; }
  // each visit gets a new element, so a slow answer for the page just left draws nowhere
  const el = document.createElement('div'); el.className = 'adm-stack';
  el.innerHTML = `<div class="adm-head"><h1>${esc(page[1])}</h1></div><p role="status">Loading…</p>`;
  main.replaceChildren(el); document.title = `${page[1]} · Wrenna Admin`;
  try { const done = await page[3](el, app); if (el.isConnected) cleanup = done || null; else if (done) done(); }
  catch (e) {
    el.innerHTML = `<div class="adm-head"><h1>${esc(page[1])}</h1></div><div class="empty"><p>${esc(e.code === 'auth.recentLogin' ? 'Enter your password to see this page.' : message(e))}</p><button type="button" class="btn btn--secondary">Try again</button></div>`;
    el.querySelector('button').addEventListener('click', route);
  }
}

function shell() {
  const nav = (cls, extra) => PAGES.map(([id, name, ic]) => `<a class="${cls}" href="#${id}" data-nav="${id}"${extra}>${cls === 'hn-row' ? `<span class="hn-i">${icon(ic)}</span><span class="hn-lbl">${esc(name)}</span>` : esc(name)}</a>`).join('');
  root.innerHTML = `<div class="shell" id="shell"><div class="shell-grid"><nav class="hn-side" aria-label="Admin"><div class="hn-brand"><b>Wrenna Admin</b></div><div class="hn-scroll"><div class="hn-nav">${nav('hn-row', '')}</div></div><button type="button" class="hn-me" data-signout><span class="hn-i">${icon('log-out')}</span><span class="hn-lbl">Sign out</span></button></nav>
<div class="shell-main"><main class="adm-main"><div class="adm-col"><nav class="adm-tabs" aria-label="Admin pages"><div class="tabs" role="tablist">${nav('', ' role="tab"')}</div></nav><div data-page></div><div class="adm-tabs-out"><button type="button" class="btn btn--plain" data-signout>${icon('log-out')}Sign out</button></div></div></main></div></div></div>`;
  root.querySelectorAll('[data-signout]').forEach((b) => b.addEventListener('click', () => app.backend.signOut()));
  route();
}

function signIn(note = '') {
  if (cleanup) { cleanup(); cleanup = null; }
  app.draft = null;
  root.innerHTML = `<main class="adm-signin"><form class="card"><h1 class="t-title-2">Wrenna Admin</h1>${note ? `<p role="alert" class="field-error">${esc(note)}</p>` : ''}${field('Email', 'type="email" name="email" autocomplete="username" required')}${field('Password', 'type="password" name="password" autocomplete="current-password" required')}<button type="submit" class="btn btn--primary btn--block">Sign in</button></form></main>`;
  root.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault(); const f = new FormData(e.target); const b = e.target.querySelector('button'); b.disabled = true;
    try { await app.backend.signIn(String(f.get('email')), String(f.get('password'))); }
    catch { signIn('Wrong email or password.'); }
  });
}

// Never inside a frame (release hardening 2026-12-26): Firebase Hosting sends frame-ancestors 'none', but a copy served without headers (GitHub
// Pages serves this folder too) could be framed by another site and its buttons clicked through a decoy (clickjacking). The admin site
// frames the landing page for its preview, never itself.
export function framed(w = window) { try { return w.top !== w.self; } catch { return true; } }
async function start() {
  if (framed()) { root.textContent = 'Open the admin site in its own tab.'; return; }
  // made-up data for checks and design work; only on a local address, and the release build has no demo file (tools/release/build-admin.js)
  const local = ['localhost', '127.0.0.1', 'hub.test'].includes(location.hostname);
  try {
    app.backend = local && /[?&]demo\b/.test(location.search) ? (await import('./demo.js')).demoBackend() : await (await import('./backend.js')).firebaseBackend();
  } catch {
    root.innerHTML = '<main class="adm-signin"><p>The admin site could not start. Reload the page.</p></main>'; return;
  }
  let refused = false;
  app.backend.onChange((user) => {
    if (!user) { signIn(refused ? 'This account is not an admin.' : ''); refused = false; return; }
    if (!user.admin) { refused = true; app.backend.signOut(); return; }
    shell();
  });
  addEventListener('hashchange', route);
  addEventListener('beforeunload', (e) => { if (app.draft) e.preventDefault(); });
}
start();
