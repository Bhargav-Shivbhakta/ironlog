# Remote checks on GitHub (approved by the CEO 2026-12-17)

The workspace has 2 shared cores, so browser runs crash when several builders test at once, and the Firebase
emulator cannot be downloaded here. Run heavy checks on GitHub's machines instead: each request gets its own runner.

```
node tools/ci/submit.js --name grocery-ui --cmd "node tools/test/ui-check.js 'features/grocery/dev.html?widgets=grocery:L' --widths 390,820,1440 --larger"
node tools/ci/submit.js --name rules --preset rules          # Firestore + Storage rules tests on the emulator
node tools/ci/submit.js --name all --preset node --preset build --preset journeys
```
- Sends a snapshot (tracked changes + untracked files under code folders; refused if any file holds a private term or key-like text; nothing is committed to main) to `ci/<name>-<id>`.
- Waits and prints `summary.txt` (PASS / FAIL / TIMEOUT per command); logs and screenshots are copied to `/tmp/ci/<name>-<id>/`.
- Write screenshots to `$CI_SHOTS` to get them back. `--minutes N` sets each command's limit (default 15). `--no-wait` returns at once; read later with `node tools/ci/fetch.js <name> <sha>`.
- The job always ends green (results are data), so nobody gets failure emails. Results live on branch `ci-results`.
- The repo is public: the snapshot is public too. Never put personal data or keys in the tree (same rule as always).

Your laptop as a test machine: see tools/ci/LAPTOP.md (`--laptop`).

Local browser runs: wrap them as `bash tools/ci/lock.sh node tools/test/ui-check.js ...` so only one runs at a time.

The `node` preset runs only `*.test.js` / `*.test.mjs` files (not `test/rules/`, `functions/` or `tools/mutation/`). Scripts that edit source files live in `tools/mutation/` and are run by hand (`node tools/mutation/clock-break-proof.mjs`, `node tools/mutation/notes-bite.mjs`); `tools/data/rules.emulator.js` needs the emulator. None of these may sit in a `test/` folder, where a plain `node --test` would pick them up.
