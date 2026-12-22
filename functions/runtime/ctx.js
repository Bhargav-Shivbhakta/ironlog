'use strict';
// Production wiring: binds firebase-admin, Secret Manager (via defineSecret values), Cloud Tasks, FCM auth, Storage and OIDC to
// the ports every module expects (lib/context.js). Only this folder and index.js import firebase-*; it cannot run in the unit tests
// (no emulator here) and is NOT tested live. Secrets: a value of "" or "off" counts as not set, so an adapter whose key does not
// exist yet stays off while the function still deploys.
const { makeContext } = require('../lib/context');
const { makeLogger } = require('../lib/log');
const { AppError } = require('../lib/errors');

let admin = null;
function sdk() {
  if (admin) return admin;
  const app = require('firebase-admin/app'); if (!app.getApps().length) app.initializeApp();
  admin = { app, fs: require('firebase-admin/firestore'), auth: require('firebase-admin/auth'), fn: require('firebase-admin/functions'), st: require('firebase-admin/storage') };
  return admin;
}
const camel = (q) => q.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());      // 'reminders-03' -> 'reminders03', 'bank-sync' -> 'bankSync'
const authClients = new Map();
async function googleToken(scope) {
  const { GoogleAuth } = require('google-auth-library');
  if (!authClients.has(scope)) authClients.set(scope, new GoogleAuth({ scopes: [scope] }));
  return authClients.get(scope).getAccessToken();
}
const oidcClient = () => new (require('google-auth-library').OAuth2Client)();

const accountOf = (u) => ({ uid: u.uid, created: Date.parse(u.metadata.creationTime) || 0, lastActive: Date.parse(u.metadata.lastRefreshTime || u.metadata.lastSignInTime) || 0,
  disabled: u.disabled === true, verified: u.emailVerified === true, admin: !!(u.customClaims && u.customClaims.admin === true) });
function build({ secrets = {}, region } = {}) {
  const s = sdk(); const db = s.fs.getFirestore(); db.settings({ ignoreUndefinedProperties: true });
  const secret = (name) => { const h = secrets[name]; let v; try { v = h && typeof h.value === 'function' ? h.value() : undefined; } catch (_) { v = undefined; } return !v || v === 'off' ? undefined : v; };
  const bucket = () => s.st.getStorage().bucket();
  const ctx = makeContext({
    db, secret, log: makeLogger(),
    flags: async () => { const d = await db.doc('config/flags').get(); return d.exists ? d.data() : {}; },
    ts: (ms) => s.fs.Timestamp.fromMillis(ms), fieldDelete: s.fs.FieldValue.delete(),
    auth: {
      setClaims: (uid, claims) => s.auth.getAuth().setCustomUserClaims(uid, claims),
      claims: async (uid) => ((await s.auth.getAuth().getUser(uid)).customClaims || {}),      // read before a replace (billing/entitlements.js publish)
      revokedAfter: async (uid) => { const u = await s.auth.getAuth().getUser(uid); return u.tokensValidAfterTime ? Date.parse(u.tokensValidAfterTime) : 0; },
      email: async (uid) => { try { return (await s.auth.getAuth().getUser(uid)).email || null; } catch (_) { return null; } },
      revoke: (uid) => s.auth.getAuth().revokeRefreshTokens(uid),                           // account/account.js revokeSessions
      // admin site (admin/stats.js): dates and switches only; no email or name ever leaves this function
      listUsers: async (pageToken) => { const r = await s.auth.getAuth().listUsers(1000, pageToken); return { users: r.users.map(accountOf), next: r.pageToken }; },
      account: async (uid) => { try { return accountOf(await s.auth.getAuth().getUser(uid)); } catch (e) { if (e && e.code === 'auth/user-not-found') return null; throw e; } },
      deleteUser: async (uid) => { try { await s.auth.getAuth().deleteUser(uid); } catch (e) { if (!(e && e.code === 'auth/user-not-found')) throw e; } },
    },
    tasks: { enqueue: async ({ name, queue, atMs, data }) => {
      try { await s.fn.getFunctions().taskQueue(`locations/${region}/functions/${camel(queue)}`).enqueue(data, { id: name, scheduleTime: new Date(atMs) }); }
      catch (e) { if (e && (e.code === 'functions/task-already-exists' || /ALREADY_EXISTS/.test(String(e.message)))) { const x = new Error('ALREADY_EXISTS'); x.code = 6; throw x; } throw e; }
    } },
    storage: {
      put: (path, body, type) => bucket().file(path).save(body, { contentType: type, resumable: false }),
      get: async (path) => { try { return (await bucket().file(path).download())[0]; } catch (e) { if (e && e.code === 404) return null; throw e; } },
      remove: (path) => bucket().file(path).delete({ ignoreNotFound: true }),
      // Deletes and reports the stored object's real size from its metadata, or null when nothing was there (security review M3: usage is never lowered by a path name).
      removeSized: async (path) => {
        const f = bucket().file(path); const nf = (e) => e && (e.code === 404 || e.code === '404');
        let size; try { size = Number((await f.getMetadata())[0].size); } catch (e) { if (nf(e)) return null; throw e; }
        try { await f.delete(); } catch (e) { if (nf(e)) return null; throw e; }
        return Number.isFinite(size) && size >= 0 ? size : 0;
      },
      signedUrl: async (path, ttlSec) => (await bucket().file(path).getSignedUrl({ action: 'read', expires: Date.now() + ttlSec * 1000 }))[0],
      deletePrefix: (prefix) => bucket().deleteFiles({ prefix, force: true }),
      list: async (prefix) => (await bucket().getFiles({ prefix }))[0].map((f) => f.name),
    },
    mail: { send: (m) => require('../adapters/resend').send(ctx, m) },   // Resend; off until RESEND_API_KEY exists (runExport then records mailed:false and keeps the in-app link)
    googleToken,
    oidc: { verify: async (header, { audience, email }) => {
      const m = /^Bearer (.+)$/.exec(String(header || '')); if (!m) return null;
      try { const t = await oidcClient().verifyIdToken({ idToken: m[1], audience }); const p = t.getPayload(); return p && p.email_verified && (!email || p.email === email) ? p : null; } catch (_) { return null; }
    } },
  });
  return ctx;
}
module.exports = { build, camel };
