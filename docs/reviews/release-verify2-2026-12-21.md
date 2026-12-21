# Release kit: second fresh verify and security review (commit 577695b)

Verifier and security lead (P-5), Opus 5.5, 2026-12-21. I checked the fixes for docs/reviews/release-verify-2026-12-18.md, then
re-checked the whole kit. I changed no code and committed nothing. (Running `functions/scripts/make-indexes.js` rewrote
`firestore.indexes.json` with identical bytes: `git status` shows no change, which proves the committed file is the generated one.)

## Verdict: PASS

All of H1, H2, M1-M3 and L1-L7 are fixed. I found no new High or Medium issue. Three small notes are below (N1-N3). None of them blocks.

## Evidence

| Check | Result |
|---|---|
| Rules on GitHub: `node tools/ci/submit.js --name relv2 --preset rules` | **181/181 pass** (`ci/relv2-mxx9x6qw`) |
| Runbook end to end on the Auth + Firestore emulators on GitHub (`ci/relv2-e2e-mxx9xmeb`; same command as the builder's `relfix-e2e`) | **41/41 pass, 0 FAIL**. Six apps go through dry run, then `--run` (gaps stop it), `--verify`, and a second dry run with nothing left to copy. Chores (household, transactional writes) is one of them. Owner-setup without APPLY writes nothing and marks no email verified. After APPLY: emails verified, plan claim written, the other claim kept. The old tree is exactly as before. An app without a converter is refused. Signing in as the wrong person stops the run |
| Local: legacy-paths, owner-setup, release-tools, app/sw, doors/snap | 33/33 pass |
| Local: functions `deletion-oldhub.test.js`, `notify-sealed.test.js` | 18/18 pass |
| My own scan of every old-code query clause (index.html, budget.html, migrate.html, apps/, assets/, gym/) | Only `trash` `orderBy('deletedAt','desc')` (gym, 2) and `documentId()` ranges (assets/app.js 6, phone-home 2, pledge 3, fscache 1). No `collectionGroup`. This matches `OLD_QUERIES` exactly. Every assets/apps file that touches Firestore is in `OLD_CODE` |

## Earlier findings: fixed?

| # | Fixed? | How I checked |
|---|---|---|
| H1 | **Yes** | Every field override now carries ascending, descending and array-contains (collection scope), and the server's group index is added on top. `trash.deletedAt` keeps DESCENDING/COLLECTION. The only override on an old group is `trash`. A static test ties every old query to its index. A3 step 3 checks "Recently deleted" once the indexes show Enabled |
| H2 | **Yes** | `oldHubInUse` runs in `requestDeletion`, `runDeletion` (which then sets `blocked`, never erases) and `onUserDeleted` (keeps every document). It uses `listCollections`, so a parent that only has subcollections counts. It fails closed. `eraseAll` has no other caller. `config/flags` cannot be written by clients (no rule). The ten names match `legacyTop` (tested). The runbook box covers Delete account, Sign out everywhere, Change password and the console |
| M1 | **Yes** | A3 is now 4 steps with the old-Hub check after each one. `rules-diff.js` compares against the live text first (read-only; `DIFFERENT` = do not deploy). The index step says "No" to deletes and never `--force`. Undo is given per step, and there is a note about the storage bucket |
| M2 | **Yes** | `write` runs one transaction per chunk (100 personal, 8 household). It reads every target first and sets only those that are missing. `migrate-app` re-plans after COPY. The rules test shows a day record typed after the plan is kept (`appeared` = 1) |
| M3 | **Yes** | B3: "re-run or `--verify` only on the same day, before anyone uses either app". "Check again later" is gone |
| L1 | **Yes** | `updateUser` runs only after APPLY (e2e checks this) |
| L2 | **Yes** | `publish` reads the existing claims and keeps everything except `ent`/`ev`. Owner-setup lists any extra claims. RELEASE.md describes a least-privilege service account as an option |
| L3 | **Yes** | The troubleshooting row now says "info, can still PASS" |
| L4 | **Yes** | snap.js matches only keys ending in `:home-hub`. `app/config.js` sets `HUB_APP_NAME` before `snap.js` loads (door pages load config.js first) |
| L5 | **Yes** | FRESH fetches with `cache: 'no-cache'`. VERSION is a6. RELEASE.md says a door opened for the first time can take up to about 10 minutes |
| L6 | **Yes** (as a note) | B4 says each new app needs one online open after each release. The old code is unchanged |
| L7 | **Yes** | The bucket must be in a US location, and point-in-time recovery is switched on first |

## The whole kit again

1. **Old Hub reads and writes, and every query's index: PASS.** Rules: 181/181. Indexes: static check (the emulator ignores indexes).
2. **Legacy rule no wider than live: PASS.** Unchanged since the last review. The legacy tests pass in the 181.
3. **Migration: PASS.** It only copies, and only creates (transactional). Re-running it is safe (derived ids, "already" counted). It re-plans after COPY. `NEVER` keeps writes off the old tree.
4. **Deletion guard: PASS** (unit-tested in memory, not against the real Admin SDK).
5. **Owner-setup least privilege: PASS.** It runs with your own Google login by default, and a narrower service account is documented. Claims are kept. Each step writes only what is missing.
6. **Deploy order and rollback: PASS.** Rules, then indexes, then storage and functions, with a check after each step. The rollback file is checked against the live rules first.
7. **Separate sign-in: PASS for the sessions.** The shared account is covered by the H2 guard and the runbook box.
8. **Runbook commands safe in order: PASS.** Backup and PITR come first. Dry runs are the default. Each destructive step needs a typed APPLY or COPY.

## New notes (not blocking)

| # | Sev | Note | Smallest fix |
|---|---|---|---|
| N1 | Low (docs) | Neither `tools/release/README.md` nor RELEASE.md gives the exact GitHub command for the e2e run. It exists only in the CI request of branch `relfix-e2e` | Add the `submit.js --cmd "…emulators:exec --only auth,firestore … e2e-emulator.js"` line to tools/release/README.md |
| N2 | Info | A deletion blocked by the guard stays `blocked` for good: it is not re-tried after "Retire the old Hub". That is the safe choice, but the person has to ask again | One line in RELEASE.md F: "ask for deletion again after setting the flag" |
| N3 | Info | Commit 577695b also adds Budget receipt storage (`functions/adapters/files.js`, `receiptPut`). That is outside the release kit and I only skimmed it: paths stay in the caller's own space and nobody else can name them. It needs its own review | Review it with the Budget work |

## Not tested

- Anything on the live project: deploys, real indexes (including the CLI's prompts about field overrides), live rules text, export and PITR, Secret Manager, App Check.
- The deletion guard against the real Admin SDK (`listCollections` on a live project). It has only in-memory tests.
- The service worker `no-cache` behaviour and snap.js in a real browser or on a phone. The held live-Hub patch was not run again.
