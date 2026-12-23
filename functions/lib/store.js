'use strict';
// Tiny helpers over the Firestore-shaped `db` so modules never import firebase-admin directly (and tests can pass a fake).
const DELETE_FIELD = { __delete: true };   // real SDK: FieldValue.delete(); wiring in index.js swaps it (see context.js)
const get = async (db, path) => { const s = await db.doc(path).get(); return s.exists ? s.data() : null; };
const exists = async (db, path) => (await db.doc(path).get()).exists;
// create-if-absent; returns false when it already exists
async function createOnce(db, path, data) {
  try { await db.doc(path).create(data); return true; } catch (e) { if (e.code === 6 || /ALREADY_EXISTS/.test(String(e.message))) return false; throw e; }
}
// a person's server-only secrets document (OAuth tokens of calendar providers and Kroger, sealed by lib/crypto)
const userSecretsDoc = (ctx, uid) => ctx.db.doc(`userSecrets/${uid}`);
module.exports = { get, exists, createOnce, DELETE_FIELD, userSecretsDoc };
