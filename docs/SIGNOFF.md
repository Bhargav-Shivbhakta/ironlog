# Sign-off log

One line per hand-off or approval (rule P-4). Newest at the bottom. The auditor checks this against the code and the board.

Format: `date | task | role | model | result | note`
Results: **pass**, **fail** (sent back), **approved** (owner), **blocked**.

| Date | Task | Role | Model | Result | Note |
|---|---|---|---|---|---|
| 2026-12-13 | Training laptop fix (one exercise open) | Builder + tester | Opus 5.5 | pass | Harness check `tools/test/training-one-open.js`. Verified by the builder, before rule P-5 existed |
| 2026-12-13 | Training laptop fix | Owner | — | approved | Asked to push; pushed as `4204a2b` |
| 2026-12-13 | Handbook + system map | Docs | Opus 5.5 | pass | Links and diagrams checked; pushed `1116977` |
| 2026-12-13 | Two-icon test (Diet, Training) | Owner | — | approved | Works after the scope fix (`d61aa4e`); each icon needs its own sign-in |
| 2026-12-13 | Phone app list (10 icons) | Owner | — | approved | See DECISIONS.md |
| 2026-12-13 | T-003 Team, rules, board, sign-off, memory | Program lead | Opus 5.5 | pass | Owner asked for these, including the security and legal teams |
| 2026-12-13 | T-005 Automatic checks (`tools/check/`, baseline in CHECKS-BASELINE.md) | Quality lead (builder) | Opus 5.5 | pass | Handed to a verifier (P-5); failure paths tested in a scratch clone; not committed |
| 2026-12-13 | T-006/T-007 Data audit + proposed model (DATA-MODEL.md, tools/data/) | Verifier | Opus 5.5 | fail | Audit (sections 1–2) accurate: 25+ paths/functions checked in code, `audit-export.js` runs. Sent back for the draft rules/migration: household rules contradict SECURITY.md §4.3 (membership shape, which data is shared, push path); step 9 "lock old tree" is not valid rules syntax and would be overridden by the `users/{uid}/{document=**}` allow; rules read `owner` on records that may not have it |
| 2026-12-13 | T-011 Security review (SECURITY.md, 22 findings) | Verifier | Opus 5.5 | pass | Counts 1/2/10/9 = 22; SEC-001/003/004/005/010/012/017 evidence checked in code; SEC-001 regression test passes 6/6. Fixed: SEC-001 marked fixed in `dbc98cc` (old copy `apps/app.js` still open), SEC-003 cross-ref SEC-013 → SEC-012. Open: reconcile §4.3 rules with DATA-MODEL §3.4 |
| 2026-12-13 | T-012 Legal review (LEGAL.md, THIRD-PARTY.md) | Verifier | Opus 5.5 | pass | Banner files, C2PA credentials, Porsche files, constants, 47 MB, fonts checked. Fixed: 15 → 17 character presets (2 point to a missing file); Gemini key is also stored in Firestore (LEG-013, THIRD-PARTY row) |
| 2026-12-13 | T-004 Feature list (FEATURES.md + features/, 1,226 rows) | Verifier | Opus 5.5 | pass | Row counts match per file; every row's Code identifiers grepped (2,300+), 3 wrong names fixed (WID-001, 133, 134); 62-row sample checked for controls; 15/15 system-map controls map to a row. Fixed: store names in grocery.md/skin.md made generic (P-9, matches FEATURES.md "described generically") |
| 2026-12-13 | T-005 Automatic checks (tools/check/, CHECKS-BASELINE.md, 16 checks) | Verifier | Opus 5.5 | pass | `--static` runs in 5 s with the baseline numbers; `--only=Q-3` passes (13 pages, 112 s); A-2 (21 files / 43,664 lines) and K-6 (23 pages without CSP) recounted by hand and match. Browser sweep, contrast, touch and S-4 not re-run |
| 2026-12-13 | T-010 Performance baseline (PERFORMANCE.md, tools/perf/measure.js) | Verifier | Opus 5.5 | pass | Quick run (`--runs 1 --only apps/checklist.html`) reproduces 62 KB, 5+3 reads, FCP 0.76 s, precache 71 files / 10 missing; banner cache-buster line confirmed. `--help` is not supported (it starts a full run). Today reads 65 here vs 62 in CHECKS-BASELINE (different counting) |
| 2026-12-13 | T-001 Dead links to diet-habits.js / ink.js removed, sw v121 | Build lead (main session) | Opus 5.5 | self-checked only | Owner confirmed the files never existed. Harness: Diet and Clock at 390 and 1440, 0 JS errors, 0 requests to the removed files; R-1 and O-1 pass. Not independently verified (small removal) |
