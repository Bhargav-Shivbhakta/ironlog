// Is sign-up open? (CEO 2026-12-25: "coming soon", the two owners only for now.) The sign-in screen asks before it shows "Create your account".
// The answer comes from the public landing config, Firestore site/landing (readable signed out, firestore.rules), field `signup`: only "open"
// opens it. No Firebase build, no answer within `ms`, an error or any other value: closed. This only decides what the screen shows; the
// server refuses a new account or household for real while config/flags.signupsOpen is off (functions/account/gate.js, firestore.rules).
//   signupOpen(win, {ms, fetchFn}) -> Promise<boolean>
//   waitlistUrl() -> the landing's waitlist form (the site root in the built site, site/ in the source tree)
export async function signupOpen(win, { ms = 1500, fetchFn = win && win.fetch && win.fetch.bind(win) } = {}) {
  const fb = win && win.HUB_CONFIG && win.HUB_CONFIG.mode === 'firebase' && win.HUB_CONFIG.firebase;
  if (!fb || !fb.projectId || !fetchFn) return false;
  const ctl = typeof AbortController === 'function' ? new AbortController() : null, t = setTimeout(() => ctl && ctl.abort(), ms);
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(fb.projectId)}/databases/(default)/documents/site/landing?key=${encodeURIComponent(fb.apiKey || '')}&mask.fieldPaths=signup`;
    const r = await fetchFn(url, { signal: ctl ? ctl.signal : undefined, credentials: 'omit', cache: 'no-store' });
    if (!r.ok) return false;
    const doc = await r.json();
    return !!(doc && doc.fields && doc.fields.signup && doc.fields.signup.stringValue === 'open');
  } catch { return false; } finally { clearTimeout(t); }
}
// doors/ in the source tree sits next to site/ (the landing); in the built site this file is one folder below the root, which is the landing
export const waitlistUrl = (base = import.meta.url) => new URL(/\/doors\/[^/]*$/.test(new URL(base).pathname) ? '../site/#signup' : '../#signup', base).href;
