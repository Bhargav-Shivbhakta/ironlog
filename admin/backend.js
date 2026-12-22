// The admin site's own Firebase connection: Auth and callable functions only (no database access at all), a sign-in of its own that ends
// with the browser tab, and the same pinned, checksummed SDK files as the app (doors/sdk-pins.js).
import { SDK_VERSION, verifyFile } from '../doors/sdk-pins.js';

const FILES = { app: 'firebase-app.js', appCheck: 'firebase-app-check.js', auth: 'firebase-auth.js', functions: 'firebase-functions.js' };
const REGION = 'us-central1';

export function parseConfig(text) {
  const body = /IRONLOG_FIREBASE\s*=\s*\{([\s\S]*?)\}/.exec(String(text || '')); if (!body) throw new Error('Firebase settings not found');
  const out = {};
  for (const k of ['apiKey', 'authDomain', 'projectId', 'appId']) { const m = new RegExp('\\b' + k + '\\s*:\\s*"([^"\\\\]{1,200})"').exec(body[1]); if (!m) throw new Error('Firebase settings are incomplete'); out[k] = m[1]; }
  return out;
}

export async function firebaseBackend() {
  const r = await fetch(new URL('../assets/firebase-config.js', import.meta.url), { cache: 'no-cache' });
  if (!r.ok) throw new Error('Firebase settings missing');
  const config = parseConfig(await r.text());
  const base = new URL(`../vendor/firebase/${SDK_VERSION}/`, import.meta.url).href;
  const sdk = {};
  await Promise.all(Object.entries(FILES).map(async ([k, f]) => { await verifyFile(base, f); sdk[k] = await import(base + f); }));
  const app = sdk.app.initializeApp(config, 'wrenna-admin');
  if (window.HUB_APP_CHECK) sdk.appCheck.initializeAppCheck(app, { provider: new sdk.appCheck.ReCaptchaEnterpriseProvider(window.HUB_APP_CHECK), isTokenAutoRefreshEnabled: true });
  const auth = sdk.auth.getAuth(app);
  await sdk.auth.setPersistence(auth, sdk.auth.browserSessionPersistence);
  const fns = sdk.functions.getFunctions(app, REGION);
  return {
    onChange(cb) { sdk.auth.onAuthStateChanged(auth, async (u) => cb(u ? { email: u.email, admin: (await u.getIdTokenResult(true)).claims.admin === true } : null)); },
    async signIn(email, password) { await sdk.auth.signInWithEmailAndPassword(auth, email, password); },
    async reauth(password) {
      const u = auth.currentUser; await sdk.auth.reauthenticateWithCredential(u, sdk.auth.EmailAuthProvider.credential(u.email, password)); await u.getIdToken(true);
    },
    async signOut() { await sdk.auth.signOut(auth); },
    async call(name, data) {
      try { return (await sdk.functions.httpsCallable(fns, name)(data)).data; }
      catch (e) { throw Object.assign(new Error('call failed'), { code: (e.details && e.details.code) || e.message || 'server.error', details: e.details || {} }); }
    },
  };
}
