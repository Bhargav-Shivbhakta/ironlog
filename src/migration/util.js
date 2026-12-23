'use strict';
// Small helpers shared by the converters. Pure functions, no I/O.
const crypto = require('crypto');

// New ids are derived from old path + id, so a repeated run writes the same documents (DATA-MODEL 4.2).
const derivedId = (oldPath, oldId) => 'mig_' + crypto.createHash('sha1').update(oldPath + '#' + oldId).digest('hex').slice(0, 16);
const toIso = v => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) ? v + 'T00:00:00.000Z' : (typeof v === 'string' ? v : (typeof v === 'number' ? new Date(v).toISOString() : null));
const bestTime = (rec, fallback) => toIso(rec && (rec.createdAt || rec.at || rec.date)) || fallback;
// The payload of an old document: { json: "<string>" } is parsed, anything else is used as is.
function payload(data) {
  if (data && typeof data.json === 'string') { try { return JSON.parse(data.json); } catch (e) { return undefined; } }
  return data && data.json !== undefined ? data.json : data;
}
// Collects output documents and the "reported, not converted" list.
function sink(fallbackTime) {
  const out = {}, reported = {};
  return {
    out, reported,
    // path: new path; owner: uid (personal), null (household/shared) or personId; by: who the stamps name.
    put(path, owner, by, data, oldRef, time) {
      const t = time || fallbackTime;
      out[path] = Object.assign({ owner, createdBy: by, createdAt: t, updatedBy: by, updatedAt: t, migratedFrom: oldRef }, data);
    },
    report(key, n) { reported[key] = (reported[key] || 0) + (n === undefined ? 1 : n); },
  };
}
// An old id that is safe as a Firestore document id (no slash, not . or .., not __reserved__).
const okId = (id) => typeof id === 'string' && /^[^/]{1,300}$/.test(id) && id !== '.' && id !== '..' && !/^__.*__$/.test(id);
// Loads one of the app's ES modules (engines/...) by its repo path, from these CommonJS converters.
const esm = (p) => import(require('url').pathToFileURL(require('path').join(__dirname, '..', '..', p)).href);
module.exports = { derivedId, toIso, bestTime, payload, sink, okId, esm };
