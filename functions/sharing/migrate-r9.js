'use strict';
// One-off migration for the R-9 change (CEO 2026-12-18, docs/DECISIONS.md "household partners are view-only by default").
// Before: every share doc was written at 'edit' (the old default). After: the default is 'view' and edit is a per-app switch.
//   Two-member households: NOTHING changes in access. For each person and each app whose existing share docs are all 'edit', those docs are
//     marked as an explicit per-app edit grant ({app, grantedVia:'r9-migration'}); the levels are not touched and no missing doc is created.
//     An app with mixed levels is left exactly as it is and counted under `mixed` (the owner's own per-kind choices).
//   Everyone else (no household, or a household with no partner yet): a share doc still at 'edit' that nobody ever changed
//     (createdAt == updatedAt, written by the old default) goes to 'view', so a partner who joins later gets the new default. A doc the
//     person changed is kept.
// Idempotent. `apply:false` (default) only counts. Admin only (index.js migrateR9).
const { PARTNER_APPS } = require('../config/sharing');
const ms = (v) => (v && typeof v.toMillis === 'function' ? v.toMillis() : v instanceof Date ? v.getTime() : typeof v === 'number' ? v : null);
async function migrate(ctx, { apply = false } = {}) {
  const out = { people: 0, marked: 0, mixed: 0, toView: 0, kept: 0, apply };
  for (const u of (await ctx.db.collection('users').get()).docs) {
    const uid = u.id; const hid = (u.data() || {}).householdId || ''; out.people++;
    const two = hid ? (await ctx.db.collection(`households/${hid}/members`).get()).size >= 2 : false;
    const docs = new Map((await ctx.db.collection(`users/${uid}/shares`).get()).docs.map((d) => [d.id, { ref: d.ref, ...d.data() }]));
    for (const [app, kinds] of Object.entries(PARTNER_APPS)) {
      const have = kinds.map((k) => docs.get(k)).filter(Boolean); if (!have.length) continue;
      if (two) {
        if (have.every((d) => d.level === 'edit')) { for (const d of have) if (d.grantedVia !== 'r9-migration') { out.marked++; if (apply) await d.ref.set({ app, grantedVia: 'r9-migration' }, { merge: true }); } }
        else if (have.some((d) => d.level === 'edit')) out.mixed++;
        continue;
      }
      for (const d of have) {
        if (d.level !== 'edit') continue;
        const untouched = ms(d.createdAt) != null && ms(d.createdAt) === ms(d.updatedAt) && d.createdBy === d.updatedBy;
        if (untouched) { out.toView++; if (apply) await d.ref.set({ level: 'view', updatedBy: 'r9-migration', updatedAt: ctx.ts(ctx.now()) }, { merge: true }); } else out.kept++;
      }
    }
  }
  ctx.log.info('migration', { fn: 'migrateR9', count: out.marked + out.toView, outcome: apply ? 'applied' : 'dry-run' });
  return out;
}
module.exports = { migrate };
