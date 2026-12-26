#!/usr/bin/env node
'use strict';
/* Copy damaged data back from a restored backup (docs/runbooks/data-restore.md step 5; release hardening 2026-12-26).
   A backup is first imported into a SCRATCH database (restore-drill.js, or the runbook's step 4). This copies one part of it, for example one
   person's tree, back into the live database, and nothing else:

     node tools/release/restore-copy.js --project <id> --from restore-<date> --path users/<uid>                   dry run: counts only
     node tools/release/restore-copy.js --project <id> --from restore-<date> --path users/<uid> --apply           type COPY
     ... --mode overwrite     also puts back documents that exist in live but differ (default: only the ones that are missing). A document
                              whose updatedAt is later than the backup's is never replaced, nor one edited after the dry run
     ... --production         needed when the project does not look like staging or a test (demo-*, *staging*, *-test, *-dev)

   Never deletes anything in live; a document that is only in live (written after the backup) is counted and left alone. Never writes the
   scratch database. Prints counts and paths' depth only, never document contents. --path is a document (users/<uid>) or a collection
   (households/<hid>/events); everything below it is included, also documents under a parent that has no fields of its own.
   Needs what restore-drill.js needs (gcloud application-default login, `cd functions && npm ci`). Test: tools/release/emulator/restore-and-delete.js. */
const path = require('path'), readline = require('readline'), util = require('util');
const ROOT = path.resolve(__dirname, '../..');

const PATH_OK = /^[A-Za-z0-9_-]{1,128}(\/[A-Za-z0-9_.@:+-]{1,256}){0,19}$/;
// every document at or below `p` in `db`, as [relativePath, data] (missing parents are walked, not returned)
async function walk(db, p) {
  const out = []; const segs = p.split('/').length;
  async function doc(ref) { const s = await ref.get(); if (s.exists) out.push([ref.path, s.data()]); for (const c of await ref.listCollections()) await col(c); }
  async function col(c) { for (const ref of await c.listDocuments()) await doc(ref); }
  if (segs % 2 === 0) await doc(db.doc(p)); else await col(db.collection(p));
  return out;
}
const same = (a, b) => util.isDeepStrictEqual(a, b);
// updatedAt as milliseconds (the app writes a number or a server Timestamp, D-4); null when absent
const msOf = (v) => (v == null ? null : typeof v === 'number' ? v : typeof v.toMillis === 'function' ? v.toMillis() : v instanceof Date ? v.getTime() : null);

// compare the scratch copy with live: missing (in backup, not live), different, same, liveOnly (only in live: left alone)
async function plan(src, dst, p) {
  if (!PATH_OK.test(p)) throw new Error('--path must be a plain document or collection path, e.g. users/<uid>');
  const from = await walk(src, p); const live = new Map((await walk(dst, p)).map(([k, v]) => [k, v]));
  // newer: live was edited after the backup (its updatedAt is later): never replaced, in any mode (K-10 H3); only counted
  const rows = { missing: [], different: [], newer: [], same: 0, liveOnly: 0 };
  for (const [k, v] of from) {
    if (!live.has(k)) { rows.missing.push([k, v]); continue; }
    const now = live.get(k); if (same(now, v)) { rows.same++; continue; }
    const a = msOf(now && now.updatedAt), b = msOf(v && v.updatedAt);
    if (a != null && (b == null || a > b)) rows.newer.push([k, v]); else rows.different.push([k, v, now]);
  }
  const fromKeys = new Set(from.map(([k]) => k)); for (const k of live.keys()) if (!fromKeys.has(k)) rows.liveOnly++;
  return { path: p, backup: from.length, ...rows };
}
// write: create() for missing (never replaces a document that appeared meanwhile). With mode overwrite, each `different` document is replaced
// in a transaction only if live still holds exactly what the dry run saw (a precondition): anything edited since is skipped and counted.
async function apply(dst, pl, { mode = 'missing' } = {}) {
  let created = 0, replaced = 0, skipped = 0, changed = 0;
  for (let i = 0; i < pl.missing.length; i += 400) {
    const part = pl.missing.slice(i, i + 400);
    const res = await Promise.allSettled(part.map(([k, v]) => dst.doc(k).create(v)));
    res.forEach((r) => { if (r.status === 'fulfilled') created++; else if (/ALREADY_EXISTS|already exists/i.test(String(r.reason && (r.reason.message || r.reason.code)))) skipped++; else throw r.reason; });
  }
  if (mode === 'overwrite') for (const [k, v, seen] of pl.different) {
    const ok = await dst.runTransaction(async (tx) => { const ref = dst.doc(k); const s = await tx.get(ref); if (!s.exists || !same(s.data(), seen)) return false; tx.set(ref, v); return true; });
    if (ok) replaced++; else changed++;
  }
  return { created, replaced, skipped, changed };
}
const report = (pl, mode) => [
  `path ${pl.path}: ${pl.backup} document(s) in the backup`,
  `  missing in live (will be created) ${pl.missing.length}`,
  `  different in live                 ${pl.different.length}${mode === 'overwrite' ? ' (will be replaced)' : ' (left as they are; --mode overwrite replaces them)'}`,
  `  newer in live (never replaced)    ${pl.newer.length}`,
  `  the same                          ${pl.same}`,
  `  only in live (left alone)         ${pl.liveOnly}`].join('\n');

async function main(argv) {
  const arg = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : argv[i + 1]; };
  const project = arg('project'), from = arg('from'), p = arg('path'), mode = arg('mode', 'missing');
  if (!project || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project)) throw new Error('--project <id> is required');
  if (!from || from === '(default)' || !/^[a-z][a-z0-9-]{2,62}$/.test(from)) throw new Error('--from <scratch database> is required, and is never (default)');
  if (!['missing', 'overwrite'].includes(mode)) throw new Error('--mode missing|overwrite');
  // like zap-baseline.sh: a project that does not look like staging or a test is the live one: say so on purpose
  if (!/(^demo-|staging|-test$|-dev$)/.test(project) && !argv.includes('--production')) throw new Error(`${project} looks like production: add --production to write into its live database`);
  const need = (m) => require(require.resolve(m, { paths: [path.join(ROOT, 'functions')] }));
  const { initializeApp } = need('firebase-admin/app'); const { getFirestore } = need('firebase-admin/firestore');
  const app = initializeApp({ projectId: project }, 'restore-copy');
  const src = getFirestore(app, from), dst = getFirestore(app);
  const pl = await plan(src, dst, p); console.log(report(pl, mode));
  if (!argv.includes('--apply')) { console.log('\nDry run: nothing was written. Add --apply to copy.'); return 0; }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); const ans = await new Promise((r) => rl.question('Type COPY to write into the live database: ', r)); rl.close();
  if (ans.trim() !== 'COPY') { console.log('Stopped.'); return 1; }
  const r = await apply(dst, pl, { mode }); console.log(`created ${r.created}, replaced ${r.replaced}, appeared meanwhile and kept ${r.skipped}, changed since the dry run and kept ${r.changed}`);
  const after = await plan(src, dst, p); const left = after.missing.length + (mode === 'overwrite' ? after.different.length : 0);
  console.log(left ? `CHECK FAIL: ${left} document(s) still differ` : 'CHECK PASS: live now holds every document of the backup under ' + p); return left ? 1 : 0;
}
if (require.main === module) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error('restore-copy: ' + e.message); process.exit(1); });
module.exports = { walk, plan, apply, report, msOf, PATH_OK };
