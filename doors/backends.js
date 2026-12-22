// The door-level switch between the DEV backends (memory store, made-up people) and FIREBASE (Auth, Firestore, callable functions, App Check), by config:
//   window.HUB_CONFIG = { mode: 'firebase', firebase: {apiKey, authDomain, projectId, appId, …}, region: 'us-central1', appCheck: {siteKey, debugToken?} }   (the SDK itself: vendor/firebase, see loadSdk)
// No config (or mode 'dev') = dev. `?backend=dev` forces dev. Same interfaces either way: the Data store, `identity` parts {auth, functions, store:{system}}, and
// `call(name, payload)` (server names, features/integration/server.js). The SDK modules are loaded by `importer` so tests pass fakes.
// NOT RUN against real Firebase (no network or emulator here): the tests use fake SDK modules and check the translation, the order and the switch.
import { createStore } from '../data/store/store.js';
import { createPermit, createShareLevels } from '../data/sharing-levels.js';
import { createFirebaseAuth, createFirebaseFunctions } from '../core/identity/firebase-adapters.js';
import { createDevStore } from '../features/integration/dev-store.js';
import { devIdentityBackends } from './dev-backends.js';
import { serverCall } from '../features/integration/server.js';

export const SDK_FILES = { app: 'firebase-app.js', appCheck: 'firebase-app-check.js', auth: 'firebase-auth.js', firestore: 'firebase-firestore.js', functions: 'firebase-functions.js' };
export function pickMode(search = '', config = {}) {
  if (/[?&]backend=dev\b/.test(search)) return 'dev';
  return config.mode === 'firebase' && config.firebase && config.firebase.projectId ? 'firebase' : 'dev';
}
// The SDK is served from our own origin (vendor/firebase/<version>/, review M7): pinned files, so the page's CSP needs no third-party script host.
// Each file is fetched and its SHA-384 compared with SDK_HASHES before it is imported; a changed file stops the sign-in with a clear error.
// HUB_CONFIG.sdkBase is no longer used (the CSP would refuse a CDN anyway).
export const SDK_VERSION = '10.12.2';
export const SDK_HASHES = {  "firebase-app.js": "sha384-eUWAOO+xeliY45HGUYtYeCYtZ2AuPpGmprwPu+2FVYB4gvq/qOkUb9H2B+pqSrAt",  "firebase-app-check.js": "sha384-WCWRtXtYXUNMx7uouvrAV2rlBoN+aM+ozatNgfuCfLO9Klb7k4GvBaiMcd5RoYm+",  "firebase-auth.js": "sha384-lpAq6pQ/yrDupodZau7aqZOM8ZCMTeg/PWwOMnCPcjPh2so8L7bazDqMwMiU9qFL",  "firebase-firestore.js": "sha384-bxxk/M8zl8fjDgiRWGrd8jDMVtSq5T0Z6BB6ZBzDp392HQDWko6TQglV8Ds0dkx3",  "firebase-functions.js": "sha384-+a2iYBiN8uClb+uvtKFygfatdVZ/k2hVqym5GPTb//aPQeObmcJUHUvJcCb+JcgI" };
const vendorBase = () => new URL(`../vendor/firebase/${SDK_VERSION}/`, import.meta.url).href;     // source: doors/ -> /vendor; built: assets/ -> /vendor
async function sha384(buf) { const d = await globalThis.crypto.subtle.digest('SHA-384', buf); let b = ''; for (const x of new Uint8Array(d)) b += String.fromCharCode(x); return 'sha384-' + btoa(b); }
export async function verifySdk(base, fetcher = globalThis.fetch) {
  await Promise.all(Object.values(SDK_FILES).map(async (f) => {
    const r = await fetcher(base + f, { cache: 'no-cache' }); if (!r.ok) throw new Error('Firebase SDK file missing: ' + f);
    if ((await sha384(await r.arrayBuffer())) !== SDK_HASHES[f]) throw new Error('Firebase SDK file changed: ' + f);
  }));
}
export async function loadSdk(config, importer = null, { base = vendorBase(), verify = verifySdk } = {}) {
  if (!importer) { await verify(base); importer = (u) => import(/* @vite-ignore */ u); }        // a test passes its own importer (fake modules): nothing to verify
  const out = {}; await Promise.all(Object.entries(SDK_FILES).map(async ([k, f]) => { out[k] = await importer(base + f); })); return out;
}

// app/config.js (the release switch) sets HUB_CONFIG at once and, on a released door, HUB_CONFIG_READY: the Firebase web settings read from
// assets/firebase-config.js. A released door waits for them; if they cannot be read the boot fails with the reason (never the demo in its place).
export async function resolveConfig(win) {
  const ready = win.HUB_CONFIG_READY;
  if (ready && typeof ready.then === 'function') return (await ready) || {};
  return win.HUB_CONFIG || {};
}
export async function createBackends({ win, bus, config, importer }) {
  if (!config) config = await resolveConfig(win);
  const mode = pickMode(win.location.search, config);
  if (mode === 'dev') {
    // the dev people may see and change each other's records (the made-up household granted edit), so Switch person can be tried
    const { store, backend } = createDevStore({ bus, permit: () => true, historyEntry: (e) => ({ ...e }) }), parts = devIdentityBackends();
    // the made-up partner's own switch "Let Alex change my colour" (only they can write it, so it is written as them)
    const partnerShares = async (level) => { const s = createStore({ backend }); s.plug({ session: () => ({ uid: 'dev-partner', hid: 'home' }), permit: () => false }); await s.create('shares', { level }, { id: 'dailyScores' }); };
    return { mode, identityParts: parts, dataStore: store, call: undefined, plug: () => {}, devSeed: true, partnerShares };
  }
  const sdk = await loadSdk(config, importer);
  if (config.appCheck) {                                                    // App Check first: every later call carries its token
    if (config.appCheck.debugToken) win.FIREBASE_APPCHECK_DEBUG_TOKEN = config.appCheck.debugToken === true ? true : config.appCheck.debugToken;
    sdk.appCheck.initializeAppCheck(app0(sdk, config), { provider: new sdk.appCheck.ReCaptchaEnterpriseProvider(config.appCheck.siteKey), isTokenAutoRefreshEnabled: true });
  }
  const app = app0(sdk, config), auth = sdk.auth.getAuth(app), fns = sdk.functions.getFunctions(app, config.region || 'us-central1');
  const { createFirestoreBackend } = await import('../data/store/firestore-backend.js');       // only the Firebase build needs it
  const dataStore = createStore({ backend: createFirestoreBackend({ sdk: sdk.firestore, app }), bus });
  const functions = createFirebaseFunctions({ sdk: sdk.functions, functions: fns });
  const identityParts = { auth: createFirebaseAuth({ sdk: sdk.auth, auth}), functions, store: dataStore };
  // once Identity exists: the Data store learns who is signed in and what the partner lets me do (R-9: view by default, edit per app, read from their share docs)
  const levelOf = createShareLevels({ watchShares: (uid, cb, onError) => dataStore.system.watchShares(uid, cb, onError), bus });
  const plug = (identity, { levelOf: levels = levelOf, circleLevelOf } = {}) => dataStore.plug({ session: () => identity.session(), permit: createPermit({ me: () => identity.me() && identity.me().uid, partnerOf: () => (identity.partner() || {}).uid || null, levelOf: levels, circleLevelOf }), historyEntry: (e) => ({ ...e }) });
  return { mode, identityParts, dataStore, call: serverCall((n, p) => functions.call(n, p)), plug, levelOf, devSeed: false };
}
let cached = new WeakMap();
// config.appName (app/config.js): the new app's sign-in is kept apart from the old Hub's on the same site (its own saved session), so a
// person can be signed in to the old Hub with the shared old login and to the new app with their own account at the same time.
function app0(sdk, config) { if (!cached.has(sdk)) cached.set(sdk, config.appName ? sdk.app.initializeApp(config.firebase, config.appName) : sdk.app.initializeApp(config.firebase)); return cached.get(sdk); }
