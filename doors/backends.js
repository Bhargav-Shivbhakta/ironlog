// The door-level switch between the DEV backends (memory store, made-up people) and FIREBASE (Auth, Firestore, callable functions, App Check), by config:
//   window.HUB_CONFIG = { mode: 'firebase', firebase: {apiKey, authDomain, projectId, appId, …}, region: 'us-central1', appCheck: {siteKey, debugToken?} }   (the SDK itself: vendor/firebase, see loadSdk)
// No config (or mode 'dev') = dev. `?backend=dev` forces dev. Same interfaces either way: the Data store, `identity` parts {auth, functions, store:{system}}, and
// `call(name, payload)` (server names, features/integration/server.js). The SDK modules are loaded by `importer` so tests pass fakes.
// NOT RUN against real Firebase (no network or emulator here): the tests use fake SDK modules and check the translation, the order and the switch.
import { createStore } from '../data/store/store.js';
import { createPermit, createShareLevels, createHouseholdPermit, householdShareKey, assigneeMay } from '../data/sharing-levels.js';
import { createFirebaseAuth, createFirebaseFunctions } from '../core/identity/firebase-adapters.js';
// the server's names and shapes are only needed when something is called (the shell budget)
let server = null;
const serverCall = (callable) => async (name, data) => (server = server || (await import('../features/integration/server.js')).serverCall(callable))(name, data);
import { SDK_VERSION, SDK_HASHES, verifyFile } from './sdk-pins.js';

export const SDK_FILES = { app: 'firebase-app.js', appCheck: 'firebase-app-check.js', auth: 'firebase-auth.js', firestore: 'firebase-firestore.js', functions: 'firebase-functions.js' };
export function pickMode(search = '', config = {}) {
  if (/[?&]backend=dev\b/.test(search)) return 'dev';
  return config.mode === 'firebase' && config.firebase && config.firebase.projectId ? 'firebase' : 'dev';
}
// The SDK is served from our own origin (vendor/firebase/<version>/, review M7): pinned files, so the page's CSP needs no third-party script host.
// Each file is fetched and its SHA-384 compared with SDK_HASHES before it is imported; a changed file stops the sign-in with a clear error.
// HUB_CONFIG.sdkBase is no longer used (the CSP would refuse a CDN anyway).
export { SDK_VERSION, SDK_HASHES };
const vendorBase = () => new URL(`../vendor/firebase/${SDK_VERSION}/`, import.meta.url).href;     // source: doors/ -> /vendor; built: assets/ -> /vendor
export async function verifySdk(base, fetcher = globalThis.fetch) {
  await Promise.all(Object.values(SDK_FILES).map((f) => verifyFile(base, f, fetcher)));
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
  if (mode === 'dev') return (await import('./dev-backends.js')).devBackends({ bus });      // loaded only here: a signed-in (Firebase) start carries none of the made-up backends
  const sdk = await loadSdk(config, importer);
  let check = null;
  if (config.appCheck) {                                                    // App Check first: every later call carries its token
    if (config.appCheck.debugToken) win.FIREBASE_APPCHECK_DEBUG_TOKEN = config.appCheck.debugToken === true ? true : config.appCheck.debugToken;
    check = sdk.appCheck.initializeAppCheck(app0(sdk, config), { provider: new sdk.appCheck.ReCaptchaEnterpriseProvider(config.appCheck.siteKey), isTokenAutoRefreshEnabled: true });
  }
  const app = app0(sdk, config), auth = sdk.auth.getAuth(app), fns = sdk.functions.getFunctions(app, config.region || 'us-central1');
  const { createFirestoreBackend } = await import('../data/store/firestore-backend.js');       // only the Firebase build needs it
  const fsBackend = createFirestoreBackend({ sdk: sdk.firestore, app }), dataStore = createStore({ backend: fsBackend, bus });
  const functions = createFirebaseFunctions({ sdk: sdk.functions, functions: fns });
  const identityParts = { auth: createFirebaseAuth({ sdk: sdk.auth, auth, revokeEverywhere: () => functions.call('revokeSessions', {}), continueUrl: appUrl(win) }), functions, store: dataStore,
    writes: { pending: () => dataStore.stats().pending, sent: () => fsBackend.waitForSent() } };   // unsent changes before a sign-out (doors/unsent.js)   // Sign out everywhere (functions/account/account.js)
  // once Identity exists: the Data store learns who is signed in and what the partner lets me do (R-9: view by default, edit per app, read from their share docs)
  const levelOf = createShareLevels({ watchShares: (uid, cb, onError) => dataStore.system.watchShares(uid, cb, onError), bus });
  const plug = (identity, { levelOf: levels = levelOf, circleLevelOf } = {}) => dataStore.plug({ session: () => identity.session(), permit: createPermit({ me: () => identity.me() && identity.me().uid, partnerOf: () => (identity.partner() || {}).uid || null, levelOf: levels, circleLevelOf }), historyEntry: (e) => ({ ...e }),
    // the Grocery list and chores: the one who started the household always may, anyone else needs edit from them (CEO 2026-12-22)
    // (a task given to me is mine to tick, unless the starter switched that off)
    household: (kind, id, change) => { const me = identity.me() && identity.me().uid, by = (identity.household() || {}).createdBy;
      return createHouseholdPermit({ me: () => me, household: identity.household, levelOf: levels })(householdShareKey(kind, id)) || ((levels.assigneeTick?.(by) ?? true) && assigneeMay({ me, kind, ...change })); } });
  // the Skin community is public data, outside the personal store: its own small port, made when Skin is first opened
  const community = async () => (await import('../data/store/firestore-backend.js')).createCommunityPort({ sdk: sdk.firestore, db: sdk.firestore.getFirestore(app), auth });
  return { community, server: [config.firebase.projectId, auth, check && sdk.appCheck, check], mode, identityParts, dataStore, clearCache: () => fsBackend.clearCache(), call: serverCall((n, p) => functions.call(n, p)), plug, levelOf, devSeed: false };
}
// where the account emails' "Continue" leads: the app's own page on this site (doors/ in the source tree and assets/ in the built site are one
// folder below the root, as doors/signin.js legalUrl); only http(s) pages, never a file or the test harness's about:blank
const appUrl = (win) => { try { const u = new URL('../app/', import.meta.url); return /^https?:$/.test(u.protocol) && u.origin === win.location.origin ? u.href : null; } catch { return null; } };
let cached = new WeakMap();
// config.appName (app/config.js): the new app's sign-in is kept apart from the old Hub's on the same site (its own saved session), so a
// person can be signed in to the old Hub with the shared old login and to the new app with their own account at the same time.
function app0(sdk, config) { if (!cached.has(sdk)) cached.set(sdk, config.appName ? sdk.app.initializeApp(config.firebase, config.appName) : sdk.app.initializeApp(config.firebase)); return cached.get(sdk); }
