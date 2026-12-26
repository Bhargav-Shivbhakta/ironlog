# Data restore, the restore drill, and backups failing

What exists: a daily export of the whole database (`backupFirestore`, 02:41 UTC) to `gs://<BACKUP_BUCKET>/daily/<YYYY-MM-DD>`, kept 30 days
(bucket lifecycle rule + the function's own clean-up), with the document counts at that moment in Firestore `ops/backups/runs/<date>`; and
**point-in-time recovery** (PITR) for the last 7 days, once switched on ([RELEASE.md](../RELEASE.md) A1 and H).

## Restore drill (every quarter, and once before launch)
Restores a backup into a **scratch database** in the same project, never into `(default)`, and checks the counts.
```
node tools/release/restore-drill.js --project <P> --day <YYYY-MM-DD>                                  # dry run: prints the plan
node tools/release/restore-drill.js --project <P> --day <YYYY-MM-DD> --bucket <BACKUP_BUCKET> --run --cleanup   # type DRILL
```
It ends with `DRILL PASS` or `DRILL FAIL` and the time the import took. `close` rows (a few documents written during the export) are
expected. Write the date, the time taken and the result here:

| Date | Backup | Database size | Import took | Result | By |
|---|---|---|---|---|---|
| (not run yet) | | | | | |

## Data was lost or damaged
1. **Stop the damage** ([incident.md](incident.md)): kill switch, roll back the release, or delete the function that writes wrongly.
2. **Find the time** it started (logs, the release time, the user's report). Write it down in UTC.
3. **Pick the source:**
   - Within the last 7 days and PITR is on → read the old version at that time (best: exact to the minute):
     `gcloud firestore export gs://<BACKUP_BUCKET>/pitr-<date> --snapshot-time=<RFC3339 time, whole minute> --project <P>`
     then import that export into a scratch database (below).
   - Otherwise → the last daily backup **before** the damage.
4. **Restore into a scratch database first**, never straight over live data:
   `gcloud firestore databases create --database=restore-<date> --location=nam5 --project <P>` then
   `gcloud firestore import gs://<BACKUP_BUCKET>/daily/<date> --database=restore-<date> --project <P>`.
5. **Copy back only what was damaged** (one person's tree, one collection) with `tools/release/restore-copy.js`: it reads the scratch
   database and writes `(default)`, never deletes, and only creates what is missing unless you add `--mode overwrite`. Dry run first:
   ```
   node tools/release/restore-copy.js --project <P> --from restore-<date> --path users/<uid>              # counts: missing, different, same, only in live
   node tools/release/restore-copy.js --project <P> --from restore-<date> --path users/<uid> --apply      # type COPY; ends with CHECK PASS
   ```
   A document written after the backup ("only in live") is left alone; one typed in while the copy runs is kept. `--mode overwrite` never
   replaces a document whose `updatedAt` is later than the backup's ("newer in live"), nor one that changed after the dry run. On the live
   project add `--production` (it refuses without it, like the ZAP scan). Proof on the emulators:
   [tools/release/emulator/README.md](../../tools/release/emulator/README.md). A whole-database import over `(default)` overwrites every document that is
   in the backup and loses everything written since: only for total loss, and only with the CEO's yes.
6. Check with the affected people; delete the scratch database (`gcloud firestore databases delete --database=restore-<date> --project <P>`).
7. Personal data was lost or changed by someone else → this may be a breach: see [security-report.md](security-report.md).

## What the daily backup does not cover
- **Files** (Cloud Storage: attachments, receipts, chore and skin photos) are not in the Firestore export. Turn on the bucket's soft delete
  (console → Cloud Storage → the default bucket → Protection → Soft delete, e.g. 30 days) so a deleted file can be brought back.
- **Sign-in accounts** (Firebase Auth) are not in it either. `firebase auth:export auth-<date>.json --project <P>` saves them (password
  hashes included: keep the file in the private backup bucket only, never on a laptop or in the repo). Without it, a deleted account cannot
  be brought back with the same uid.
- The export runs as a long operation. Each daily run checks the earlier exports' operations and records `result` (ok / failed / running /
  unknown) on `ops/backups/runs/<day>`. A failed, unfinished or missing day alerts. The 30-day clean-up runs only while the newest export
  known to be good is less than 30 days old, and never removes that one or anything newer. The bucket's own lifecycle rule does not know
  this: set it longer (e.g. 45 days), so the function's clean-up is the one that decides.

## Backups failing
`[Wrenna ops] Daily backup` says why:
- `BACKUP_BUCKET is not set` → RELEASE.md H (the secret, then redeploy functions).
- `backup.exportRefused (HTTP 403)` → the roles in RELEASE.md H for the function's service account and Firestore's service agent.
- `HTTP 429` or `FAILED_PRECONDITION` → another export is still running (big database): it is fine if tomorrow's works; if it keeps failing,
  move the schedule or use Firestore's managed backups (`gcloud firestore backups schedules create --database='(default)' --recurrence=daily --retention=4w`).
- Clean-up failed → check the bucket's lifecycle rule (`gsutil lifecycle get gs://<BACKUP_BUCKET>`).
- `The backup of <day> did not finish: failed (PERMISSION_DENIED)` → Firestore's own service agent cannot write the bucket (RELEASE.md H,
  the `service-<N>@gcp-sa-firestore` line). `running` → the export took over a day: check console → Firestore → Import/Export.
Two days without a good backup is Sev 2.
