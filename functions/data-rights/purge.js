'use strict';
// Scheduled purge (daily). Retention codes from docs/DATA-MODEL.md: R1 soft-deleted records after 30 days; changes feed and
// inbox messages after 30 days; finished jobs and old deletion tombstones. Bounded per run; the next run continues.
const catalog = require('../lib/catalog');
const DAY = 86400000;
const kinds = () => [...new Set([...catalog.lists.BODY, ...catalog.lists.DAY, ...catalog.lists.HOME, ...catalog.lists.FREE])].filter((k) => !RULES.some((r) => r.group === k));
const RULES = [
  { group: 'trash', field: 'deletedAt', days: 30 },        // undo bin entries (any `trash` subcollection)
  { group: 'changes', field: 'at', days: 30 },
  { group: 'inbox', field: 'createdAt', days: 30 },
  { group: 'jobs', field: 'createdAt', days: 30 },
];
async function purge(ctx, { limit = 400 } = {}) {
  const counts = {}; let left = limit;
  for (const r of RULES) {
    if (left <= 0) break;
    const snap = await ctx.db.collectionGroup(r.group).where(r.field, '<', ctx.now() - r.days * DAY).limit(left).get();
    for (const d of snap.docs) { await d.ref.delete(); }
    counts[r.group] = snap.size; left -= snap.size;
  }
  // soft-deleted records (`deleted:true`, DATA-MODEL 3.1 point 8): one collection-group query per kind. Needs a composite index
  // (deleted ==, updatedAt <) on each kind: list printed by `node data-rights/purge.js`.
  for (const kind of kinds()) {
    if (left <= 0) break;
    const snap = await ctx.db.collectionGroup(kind).where('deleted', '==', true).where('updatedAt', '<', ctx.now() - 30 * DAY).limit(left).get();
    for (const d of snap.docs) await d.ref.delete();
    if (snap.size) counts[kind] = snap.size; left -= snap.size;
  }
  ctx.log.info('purge.done', { outcome: 'ok', count: Object.values(counts).reduce((a, b) => a + b, 0) });
  return counts;
}
module.exports = { purge, RULES };
if (require.main === module) console.log(kinds().map((k) => `collectionGroup ${k}: deleted ASC, updatedAt ASC`).join('\n'));
