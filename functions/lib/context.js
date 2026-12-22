'use strict';
// The dependency bag every module receives. Production binds firebase-admin lazily (so unit tests never load it); tests build
// one from fakes with `makeContext(overrides)`. Nothing in lib/ai/billing/push/adapters/data-rights imports firebase-*.
const crypto = require('node:crypto');
const { makeLogger } = require('./log');
const plans = require('../config/plans');

function makeContext(o = {}) {
  const secrets = o.secrets || {};
  const ctx = {
    db: o.db, now: o.now || (() => Date.now()), log: o.log || makeLogger(), plans: o.plans || plans,
    http: o.http || ((...a) => fetch(...a)), sleep: o.sleep || ((ms) => new Promise((r) => setTimeout(r, ms))),
    secret: o.secret || ((n) => (typeof secrets === 'function' ? secrets(n) : secrets[n])),
    id: o.id || (() => crypto.randomUUID()),
    flags: o.flags || (async () => ({})),                 // () -> {killSwitch:{...}, degradeStep:0..4, adapters:{...}}
    auth: o.auth || { setClaims: async () => {}, revokedAfter: async () => 0, deleteUser: async () => {}, email: async () => null, revoke: async () => {} },   // revoke(uid): refresh tokens stop (sign out everywhere)
    tasks: o.tasks || { enqueue: async () => {} },         // enqueue({name, queue, atMs, data})
    fcm: o.fcm || { send: async () => ({ ok: true }) },    // send({token, notification, data, webpush}) -> {ok} | {ok:false, code}
    storage: o.storage || { put: async () => {}, get: async () => null, remove: async () => {}, removeSized: async () => null, signedUrl: async () => '', deletePrefix: async () => {} },
    mail: o.mail || { send: async () => {} },
    oidc: o.oidc || { verify: async () => null },          // verify(authHeader, {audience, email}) -> claims | null
    googleToken: o.googleToken || (async () => null),     // OAuth access token for Google APIs (service account)
    ts: o.ts || ((ms) => ms),                               // prod: Timestamp.fromMillis (TTL policies need a Timestamp field)
    fieldDelete: o.fieldDelete || { __delete: true },
  };
  return ctx;
}
module.exports = { makeContext };
