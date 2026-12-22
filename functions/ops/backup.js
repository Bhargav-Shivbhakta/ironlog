'use strict';
// Daily Firestore backup (LAUNCH-READINESS OP-6; runbook docs/runbooks/data-restore.md). The schedule (index.js backupFirestore) runs:
//   1. exportDocuments for the whole database to gs://<BACKUP_BUCKET>/daily/<YYYY-MM-DD> (Firestore Admin REST API; one long-running operation)
//      https://cloud.google.com/firestore/docs/reference/rest/v1/projects.databases/exportDocuments
//   2. the document counts at that time (count() aggregations: every top-level collection, and the sub-collection names found under a
//      sample of documents, counted as collection groups), kept in ops/backups/runs/<day> so the restore drill can check a restore against them
//   3. removes export folders older than OPS.backup.keepDays (30) through the Cloud Storage JSON API. The bucket's own lifecycle rule
//      (docs/RELEASE.md H) is the main guard; this is the second one.
// The bucket is private and in the US (the database is nam5). Its name is the secret BACKUP_BUCKET ("off" = no backup: the run alerts the CEO).
// Exports are not one frozen moment: a write during the export may or may not be in it, so the drill allows a small difference (restore-drill.js).
const { dayKey } = require('../lib/limit');
const alert = require('./alert');

const BUCKET_OK = /^[a-z0-9][a-z0-9._-]{1,61}[a-z0-9]$/;
const DAY = 86400000;
const SCOPE_DS = 'https://www.googleapis.com/auth/datastore';
const SCOPE_GCS = 'https://www.googleapis.com/auth/devstorage.read_write';

async function token(ctx, scope) { const t = await ctx.googleToken(scope); const v = t && typeof t === 'object' ? t.token : t; if (!v) throw Object.assign(new Error('no token'), { code: 'backup.noToken' }); return v; }
async function api(ctx, scope, { url, method = 'GET', json }) {
  const headers = { authorization: `Bearer ${await token(ctx, scope)}` }; const init = { method, headers };
  if (json !== undefined) { headers['content-type'] = 'application/json'; init.body = JSON.stringify(json); }
  const r = await ctx.http(url, init); const text = await r.text(); let body = null; try { body = text ? JSON.parse(text) : null; } catch (_) { body = null; }
  return { status: r.status, ok: r.status >= 200 && r.status < 300, body };
}

// Counts per collection: top level, and collection groups (names found one and two levels down under up to `sample` documents each).
async function countAll(db, { sample = 5 } = {}) {
  const n = async (q) => (await q.count().get()).data().count;
  const top = {}; const groups = new Set();
  for (const col of await db.listCollections()) {
    top[col.id] = await n(col);
    const docs = (await col.limit(sample).get()).docs;
    for (const d of docs) for (const sub of await d.ref.listCollections()) {
      groups.add(sub.id);
      const inner = (await sub.limit(2).get()).docs; for (const e of inner) for (const s2 of await e.ref.listCollections()) groups.add(s2.id);
    }
  }
  const byGroup = {}; for (const g of [...groups].sort()) byGroup[g] = await n(db.collectionGroup(g));
  return { top, groups: byGroup };
}

async function prune(ctx, { bucket, prefix, keepDays }) {
  const base = `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(bucket)}/o`;
  const cut = dayKey(ctx.now() - keepDays * DAY); let removed = 0; const folders = [];
  const list = await api(ctx, SCOPE_GCS, { url: `${base}?prefix=${encodeURIComponent(prefix + '/')}&delimiter=%2F` });
  if (!list.ok) throw Object.assign(new Error('list failed'), { code: 'backup.listFailed', status: list.status });
  for (const p of (list.body && list.body.prefixes) || []) { const m = /\/(\d{4}-\d{2}-\d{2})\/$/.exec(p); if (m && m[1] < cut) folders.push(p); }
  for (const f of folders) {
    let pageToken = ''; let guard = 0;
    do {
      const page = await api(ctx, SCOPE_GCS, { url: `${base}?prefix=${encodeURIComponent(f)}${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}` });
      if (!page.ok) break;
      for (const it of (page.body && page.body.items) || []) { const del = await api(ctx, SCOPE_GCS, { url: `${base}/${encodeURIComponent(it.name)}`, method: 'DELETE' }); if (del.ok || del.status === 404) removed++; }
      pageToken = (page.body && page.body.nextPageToken) || '';
    } while (pageToken && ++guard < 50);
  }
  return { folders: folders.length, removed };
}

async function run(ctx, { projectId, database = '(default)' } = {}) {
  const cfg = ctx.plans.OPS.backup; const bucket = ctx.secret('BACKUP_BUCKET'); const day = dayKey(ctx.now());
  if (!bucket || !BUCKET_OK.test(bucket) || !projectId) {
    await alert.raise(ctx, 'backup', ['The daily backup did not run: the secret BACKUP_BUCKET is not set (or not a bucket name).', 'Steps: docs/RELEASE.md section H.'], { everyMin: 20 * 60 });
    return { ok: false, code: 'backup.off' };
  }
  const uri = `gs://${bucket}/${cfg.prefix}/${day}`;
  try {
    const ex = await api(ctx, SCOPE_DS, { url: `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(database)}:exportDocuments`, method: 'POST', json: { outputUriPrefix: uri } });
    if (!ex.ok) throw Object.assign(new Error('export refused'), { code: 'backup.exportRefused', status: ex.status });
    const counts = await countAll(ctx.db).catch(() => null);
    await ctx.db.doc(`ops/backups/runs/${day}`).set({ day, uri, operation: (ex.body && ex.body.name) || null, startedAt: ctx.now(), counts, database, v: 1 });
    const pr = await prune(ctx, { bucket, prefix: cfg.prefix, keepDays: cfg.keepDays }).catch((e) => ({ error: (e && e.code) || 'backup.pruneFailed' }));
    ctx.log.info('backup started', { fn: 'backup', outcome: 'ok', count: counts ? Object.keys(counts.top).length : 0, n: pr.removed || 0, code: pr.error || 'ok' });
    if (pr.error) await alert.raise(ctx, 'backup', [`Backup ${day} started, but removing exports older than ${cfg.keepDays} days failed (${pr.error}).`, 'Check the bucket lifecycle rule (docs/RELEASE.md H).']);
    else await alert.clear(ctx, 'backup', [`Backup ${day} started.`]);
    return { ok: true, uri, counts, pruned: pr };
  } catch (e) {
    ctx.log.error('backup failed', { fn: 'backup', outcome: 'error', code: (e && e.code) || 'unknown', status: (e && e.status) || 0 });
    await alert.raise(ctx, 'backup', [`The daily backup ${day} failed: ${(e && e.code) || 'unknown'} (HTTP ${(e && e.status) || 0}).`, 'Runbook: docs/runbooks/data-restore.md, section "Backups failing".'], { everyMin: 6 * 60 });
    return { ok: false, code: (e && e.code) || 'backup.failed' };
  }
}
module.exports = { run, prune, countAll, BUCKET_OK };
