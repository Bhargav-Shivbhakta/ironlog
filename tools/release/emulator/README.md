# Emulator proofs for restore and deletion (release hardening 2026-12-26)

`restore-and-delete.js` runs the real production wiring (`functions/runtime/ctx.js` → firebase-admin) on the Firebase emulators, with
made-up accounts only. It proves, as far as an emulator can:

1. **A backup comes back.** Phase `backup` seeds a small database and records its counts with the same `countAll` the daily backup uses;
   the emulator exports it on exit. Phase `restore` starts from that export and checks the counts with `restore-drill.js compare()`
   (the check the real drill makes). This stands in for `gcloud firestore import` of a managed export, which no emulator can run.
2. **Copy-back works** (`tools/release/restore-copy.js`, runbook step 5): one person's tree is damaged (two documents lost, one changed,
   one written after the backup); the dry run counts exactly that; `--mode missing` creates the lost ones, `--mode overwrite` puts the changed
   one back; the newer document, other people and the scratch copy are never touched; a document typed in meanwhile is kept; a document
   with a later `updatedAt` (number or Timestamp), or edited after the dry run, is never overwritten.
3. **Account deletion erases everything** the privacy policy says it does: the `users/<uid>` tree, every server-side record, invites, the
   Kroger sign-in state, stored AI answers (`idem/ai_<uid>_*`), the waitlist address, Skin community posts, the household membership,
   Storage (`users/`, `exports/`, `skinPhotos/`, the household folder, and the folder of a household the person left earlier), invites they
   used, and the Auth user, while the partner keeps everything.

Run it on GitHub (the workspace cannot download the emulator jars):

```
PRIVATE_TERMS_FILE=<terms file> node tools/ci/submit.js --name restore-delete --minutes 20 --cmd 'cd functions && npm ci --ignore-scripts --no-audit --no-fund && cd .. && export GCLOUD_PROJECT=demo-hub && rm -rf /tmp/emu-bk && firebase emulators:exec --only firestore --project demo-hub --export-on-exit=/tmp/emu-bk "node tools/release/emulator/restore-and-delete.js --phase backup" && firebase emulators:exec --only auth,firestore,storage --project demo-hub --import=/tmp/emu-bk "node tools/release/emulator/restore-and-delete.js --phase restore"'
```

Not proved here: a real managed export and import (scale, time, IAM), Cloud Tasks delivery of the 14-day deletion, Paddle cancellation.
The real drill: `docs/runbooks/data-restore.md`.
