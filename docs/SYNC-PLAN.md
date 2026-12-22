# Wiring data/sync: the read-cost fix (plan, not built)

**Today.** `data/store` asks the server for each query and each single record once per page visit, then reads the
device's cache. It is correct on a new device, but every visit pays for the whole result again. `data/sync`
(`watchDelta`, marks, coverage) is built and tested, and no door creates it. The design is
[architecture 07 §7.2–7.4](architecture/07-data-access.md).

**Goal.** A warm open costs one read per kind on screen plus the records that changed (S-4: 20 or fewer).

## Steps, each shippable alone

1. **Measure.** Count billed reads per screen with `backend.stats()` in a browser check, warm and cold, so every
   later step is compared with a number. Add a persistent device KV (IndexedDB, three methods of `data/sync/kv.js`)
   for marks and coverage, cleared on sign-out.
2. **Door.** Create `createSync` at the door and give `data/store` its `onDenied` plug (resend or refusal).
   Emit `app.visible` / `app.hidden` from `visibilitychange`; nothing emits them today, so a "visit" is a page load.
3. **First load per kind.** On a device with no mark, load the kind's window (07 table: 14 days, all, or single),
   then set the mark and `coverage`. No delta listener from mark 0: that would read the whole history.
4. **Delta instead of re-asking.** When a kind's listener has caught up (`sync.caughtUp`), the store treats every
   query of that kind and owner as answered and reads the cache. A query older than `coverage` still asks the
   server, pages of 50, and moves coverage back. Single records use the same listener or a doc listener.
5. **Roll out kind by kind.** Water and tasks first (small, busy), then training and diet (large history, the
   biggest saving), then the rest. Kinds not switched keep today's rule.

## Things that must be right

| Risk | What to do |
|---|---|
| A page may hold 20 listeners; Today touches more kinds | Only widgets on the first screen attach; the others stay on once-per-visit until opened; close on leaving |
| The cache evicts old records (100 MB cap) | A miss inside coverage asks the server and moves coverage forward |
| Partner access taken away | `share.changed` already ends the listener; also drop that owner's marks and coverage |
| A record removed for good (purge) is invisible to a delta | Purge only what has been soft-deleted longer than the longest mark age; a mark older than that reloads |
| Missing index | `functions/scripts/make-indexes.js` already lists `(deleted, updatedAt)`; `data/store/indexes.test.js` guards it |
| Partner and household queries pay rule lookups | Keep them on demand (column shown, app opened) |

**Proof before switching a kind on:** two devices in the emulator (change, delete, offline, permission off) and the
read count from step 1.
