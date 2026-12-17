// The browser half of the bank link (the "openLink" the Server contract names). Plaid (US/CA): Plaid Link in the page. TrueLayer and GoCardless (UK/EU):
// the provider's page in a popup that returns to /bank-return.html, which posts {code, state, requisitionId} back (that page is the door's; see README).
// Not tested against the real providers (needs keys). Resolves {publicToken|code|requisitionId, institution} | {cancelled:true} | {failed:true}.
export const PLAID_SRC = 'https://cdn.plaid.com/link/v2/stable/link-initialize.js';
export function makeOpenLink({ win = typeof window !== 'undefined' ? window : null, loadScript = defaultLoad, origin = null } = {}) {
  return async function openLink({ provider, token, authUrl, mode }) {
    if (!win) return { failed: true };
    if (provider === 'plaid') {
      try { await loadScript(PLAID_SRC); } catch { return { failed: true }; }
      if (!win.Plaid) return { failed: true };
      return new Promise((resolve) => {
        const h = win.Plaid.create({ token, onSuccess: (publicToken, meta) => resolve({ publicToken, institution: meta && meta.institution && meta.institution.name }), onExit: (err) => resolve(err ? { failed: true } : { cancelled: true }) });
        h.open();
      });
    }
    if (!authUrl) return { failed: true };
    const pop = win.open(authUrl, 'bank-link', 'width=480,height=720'); if (!pop) return { failed: true };            // a blocked popup is a failure the screen explains
    return new Promise((resolve) => {
      const done = (r) => { win.removeEventListener('message', on); clearInterval(t); resolve(r); };
      const on = (e) => { if (origin && e.origin !== origin) return; const d = e.data; if (!d || d.type !== 'bank-return') return; done(d.error ? { failed: true } : { code: d.code, requisitionId: d.requisitionId, state: d.state, institution: d.institution }); };
      win.addEventListener('message', on);
      const t = setInterval(() => { if (pop.closed) done({ cancelled: true }); }, 500);
    });
  };
}
const defaultLoad = (src) => new Promise((ok, no) => { if (typeof document === 'undefined') return no(new Error('no document')); if (document.querySelector(`script[src="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('script')); document.head.append(s); });
