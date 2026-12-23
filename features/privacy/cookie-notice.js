// The "essential cookies only" notice (LAUNCH-READINESS LG-4), DRAFT behind a switch that stays OFF until the lawyer decides whether
// reCAPTCHA (App Check) needs a notice or consent in the EU and UK. Wrenna sets no tracking cookie; the only third-party cookie is Google
// reCAPTCHA's, which App Check uses to tell the real app from a script. With the switch on:
//   - once per device (and again when the text's VERSION changes) a one-line notice sits at the bottom of the screen: the text, "More" (the
//     cookies page) and OK. It does not hold anything up: essential cookies need no consent, only a notice. If the lawyer says EU/UK visitors
//     must AGREE first, this is the wrong tool: App Check would have to wait for a yes (doors/backends.js), a separate change.
//   - Settings › Privacy shows a "Cookies" row with the same text (features/privacy/rows.js).
// The words are also on the legal page (app/legal/cookies.html, "Notice in the app").
export const COOKIE_NOTICE = false;              // LG-4: off until the lawyer decides (DECISIONS); true shows the notice and the Settings row
export const VERSION = '2026-12-23-draft';
export const NOTICE = {
  title: 'Cookies',
  text: 'Wrenna uses essential cookies only: Google reCAPTCHA checks that requests come from the real app.',
  more: 'legal/cookies.html',
};
const KEY = 'hub.cookieNotice';
const store = (w) => { try { return w.localStorage; } catch { return null; } };
export const seen = (w = globalThis) => { try { return store(w)?.getItem(KEY) === VERSION; } catch { return false; } };
export const on = (flag = COOKIE_NOTICE) => flag === true;
// the app's root URL from any door page (…/app/ or …/app/<door>/)
const appRoot = (w) => new URL('./', w.location.href).href.replace(/\/app\/.*$/, '/app/');

// shows the notice when the switch is on and this device has not seen this version; returns the element (or null)
export function maybeShow(doc = globalThis.document, { flag = COOKIE_NOTICE } = {}) {
  const w = doc && doc.defaultView; if (!w || !on(flag) || seen(w) || doc.querySelector('[data-cookie-notice]')) return null;
  const el = doc.createElement('div');
  el.setAttribute('data-cookie-notice', ''); el.setAttribute('role', 'region'); el.setAttribute('aria-label', NOTICE.title);
  el.className = 'notice';
  el.style.cssText = 'position:fixed;left:max(12px,env(safe-area-inset-left));right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));z-index:60;max-width:640px;margin:0 auto;align-items:center;box-shadow:var(--shadow-2,0 4px 16px rgba(0,0,0,.18))';
  el.innerHTML = `<div class="notice-text"><p class="t-subhead"></p></div><a class="btn btn--plain btn--s" data-cookie-more></a><button type="button" class="btn btn--primary btn--s" data-cookie-ok>OK</button>`;
  el.querySelector('p').textContent = NOTICE.text;
  const more = el.querySelector('[data-cookie-more]'); more.textContent = 'More'; more.href = new URL(NOTICE.more, appRoot(w)).href;
  el.querySelector('[data-cookie-ok]').addEventListener('click', () => { try { store(w)?.setItem(KEY, VERSION); } catch { /* private mode: shown again next time */ } el.remove(); });
  doc.body.appendChild(el);
  return el;
}
