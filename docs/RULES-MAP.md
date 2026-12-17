# Rules map

One row per rule in [RULES.md](RULES.md) (87 rules): how it is checked and whether that check exists. Written 2026-12-17 by the quality lead after the CEO asked who enforces the rules. Rule: **no rule without a checker.** Where a script is still missing, a named reviewer covers the rule at a named gate until the script is built.

## How to read it

- **AUTO**: a script decides. **REVIEW**: a named reviewer at a named gate decides, with evidence. **BOTH**: a script covers what it can, a reviewer the rest.
- **Status**: *exists* (the checker was there before 2026-12-17), *built now* (added with this map: `tools/check/rules-check.js`, the pre-push hook, the GitHub workflow, or the new reviewer roles in [TEAM.md](TEAM.md)), *missing* (RULES.md says "script" but none exists yet; the reviewer named in the row covers it meanwhile).
- **Gates** are the pipeline steps in [TEAM.md](TEAM.md): G1 plan, G2 mockup, G3 build, G4 lead review, G5 design, accessibility, security, legal reviews, G6 automatic checks, G7 verifier, G8 docs, G9 release, G10 CEO confirms. The **Rules auditor** checks every applicable row of this table at each gate.
- `rules-check.js` is `node tools/check/rules-check.js` in the repo root (about one minute, offline, exit 1 on any FAIL). Details: [tools/check/README.md](../tools/check/README.md).

## Totals

| | Rules |
|---|---|
| AUTO only | 21 |
| REVIEW only | 39 |
| BOTH | 27 |
| Status: exists | 54 |
| Status: built now | 21 |
| Status: missing (script not built; reviewer covers it) | 12 |

## The map

| # | Rule | How it is checked | Status |
|---|---|---|---|
| P-1 | Never lose a feature, control or link | BOTH: AUTO: `rules-check.js` P-1 (every feature id in docs/features has a home-map row; ids that vanish from the lists without Retired = FAIL; UNHOMED = WARN). REVIEW: Verifier at G7 (control-by-control compare) | built now |
| P-2 | Mockup and the CEO's OK before a layout or behaviour change | REVIEW: Program lead at G2; Rules auditor checks the mockup OK line in SIGNOFF.md. No script can tell a layout change from a fix | exists |
| P-3 | Every task on BOARD.md with owner, rules, done-checklist | REVIEW: Rules auditor at G1 and G10 (reads BOARD.md rows). Script missing (a BOARD.md row linter is possible) | missing: BOARD.md row lint |
| P-4 | Every hand-off signed in SIGNOFF.md | BOTH: AUTO: `rules-check.js` GATES warns when live files changed and docs/SIGNOFF.md did not. REVIEW: Rules auditor at every gate | built now |
| P-5 | Builder never verifies own work | REVIEW: Rules auditor compares builder and verifier lines in SIGNOFF.md at G7 | built now |
| P-6 | Report honestly, incl. what was not tested | REVIEW: Rules auditor reads each report for a "not tested" list at G7 and G10 | built now |
| P-7 | Short messages to the CEO | REVIEW: Program lead at G10 | exists |
| P-8 | MEMORY, BOARD, STATUS updated at session end | BOTH: AUTO: `rules-check.js` GATES warns when live files changed and the three files did not. REVIEW: Rules auditor at G10 | built now |
| P-9 | No personal data in the public repo | BOTH: AUTO: `rules-check.js` P-9 (emails, body-weight and body-fat patterns, hashed owner surnames, money with personal words; seed files pending removal = WARN) plus existing K-2. REVIEW: Privacy reviewer at G5 | built now |
| A-1 | One app, many doors | REVIEW: Architecture lead at G1 and G4 | exists |
| A-2 | No file over 400 lines | AUTO: `a2-line-cap.js` (whole repo, ratchet vs baseline) and `rules-check.js` A-2 (a new file or a file that crosses 400 = FAIL; an already-over file that grows = WARN) | exists |
| A-3 | Load on demand | BOTH: AUTO: `s1-size.js` (bytes each page loads, partly covers it). REVIEW: Architecture lead at G4 for what loads when | exists |
| A-4 | Folder structure | BOTH: AUTO: `core/structure.test.js` (core, data, engines layers; runs in Q-1). REVIEW: Architecture lead at G4 for the rest. A folder lint for features/ and doors/ is missing | exists |
| A-5 | Features talk through data/core only | BOTH: AUTO: `core/structure.test.js` covers the bottom layers only. REVIEW: Architecture lead at G4. Import-graph script for features/ missing | missing: features/ import scan |
| A-6 | Plain source, no local build | REVIEW: Architecture lead at G4; Release manager at G9 | exists |
| A-7 | Own manifest, icon, colour, scope per app | BOTH: AUTO missing (manifest scope scan). REVIEW: Release manager at G9 until built | missing: manifest scan |
| D-1 | Each kind of data stored once | BOTH: AUTO: `c1-duplicates.js` finds duplicated helpers, not duplicated data. REVIEW: Data lead at G1 and G4 | exists |
| D-2 | Only data/ touches Firestore | AUTO: `d2-firestore.js` (collection( and doc( outside data/, ratchet vs baseline) | exists |
| D-3 | Small records, not whole-state documents | REVIEW: Data lead at G1 and G4 | exists |
| D-4 | Every write records who and when | BOTH: AUTO: unit tests in data/store (run in Q-1) and the emulator rules tests (K-1). REVIEW: Data lead at G4 | exists |
| D-5 | Migration plan, dry run, rollback, CEO approval | REVIEW: Data lead at G1; Verifier at G7 runs `test/migration/dryrun.test.js`; Rules auditor checks the CEO approval in SIGNOFF.md before any run | exists |
| D-6 | Reads cached, within the read budget | AUTO: `s4-reads.js` (browser; `rules-check.js --browser`) | exists |
| C-1 | Shared helpers once; dates only from engines/time | AUTO: `c1-duplicates.js` (duplicate helper names) and `rules-check.js` C-1 (a new line that builds a date with toISOString = FAIL; `// utc-ok` allows UTC on purpose) | built now |
| C-2 | Switch an app only after it is verified | REVIEW: Verifier at G7; Quality lead at G9 | exists |
| C-3 | Saves show success or a clear error | REVIEW: Verifier at G7 (real-click jobs in `ui-check.js --jobs` cover the toast part) | exists |
| C-4 | Every bug fix gets a regression check | REVIEW: Quality lead at G4: the fix commit adds a test in tools/test/ or a *.test.js. Script missing (compare fix commits with test files) | missing: fix needs test |
| U-1 | Finished, professional product | REVIEW: Design critic at G5 (real screenshots) | exists |
| U-2 | Design tokens only | AUTO: `u2-tokens.js` (hex, rgb, px font sizes outside design/, ratchet vs baseline) | exists |
| U-3 | Design-system components only | REVIEW: Design lead at G4; Design critic at G5 | exists |
| U-4 | One accent colour per app; theme rules | REVIEW: Design lead at G5 | exists |
| U-5 | Real icons, no emojis in nav or buttons | BOTH: AUTO missing (emoji scan of nav and buttons). REVIEW: Design critic at G5 | missing: emoji scan |
| U-6 | No stepper arrows | AUTO: `u6-steppers.js` (heuristic, ratchet vs baseline) | exists |
| U-7 | Amounts shown the way people use them | REVIEW: Design lead at G5 | exists |
| U-8 | Shared things side by side | REVIEW: Design lead at G5 | exists |
| U-9 | No slop | BOTH: AUTO: `rules-check.js` --ui runs `ui-check.js` on changed design pages (overlap, text size, targets, contrast, scroll). REVIEW: Design critic at G5 on screenshots at 390, 820, 1440 | built now |
| U-10 | Few words | REVIEW: Design critic at G5. A word-count scan of design pages is possible and missing | missing: word-count scan |
| L-1 | Four size classes | BOTH: AUTO missing (breakpoint scan); `ui-check.js` runs 390 and 1440 only. REVIEW: Design lead at G5 | missing: breakpoint scan |
| L-2 | Layout per size class | REVIEW: Design lead at G5; Verifier at G7 | exists |
| L-3 | No fixed widths, 320 to 2560 works | AUTO: `l3-resize.js` (browser; `rules-check.js --browser`) | exists |
| L-4 | Container queries | REVIEW: Design lead at G4 | exists |
| L-5 | Same features at every size | REVIEW: Verifier at G7 | exists |
| L-6 | No sideways scroll | AUTO: `l3-resize.js` and the `scroll` column of `ui-check.js` | exists |
| L-7 | Safe areas | BOTH: AUTO missing (safe-area scan). REVIEW: Verifier at G7 on a real phone | missing: safe-area scan |
| L-8 | Widget grid and sizes | REVIEW: Design lead at G5 | exists |
| L-9 | One widget per feature, written once | REVIEW: Build lead at G4 | exists |
| X-1 | Contrast 4.5:1 and 3:1 | AUTO: `x1-contrast.js` (`tools/test/contrast.js`) and the `contrast` column of `ui-check.js` | exists |
| X-2 | Text 17 px, never under 13 px | BOTH: AUTO: `text13` in `ui-check.js` (the 13 px floor). The 17 px default is not scanned. REVIEW: Accessibility reviewer at G5 | exists |
| X-3 | Touch targets 44 px, no hover-only | AUTO: `x3-touch.js` and the `targets` column of `ui-check.js` (hover-only is not scanned) | exists |
| X-4 | Every control has a label | BOTH: AUTO missing (aria-label scan). REVIEW: Accessibility reviewer at G5 | missing: aria-label scan |
| X-5 | No clipped text | AUTO: `l3-resize.js` and the `overlap` column of `ui-check.js` | exists |
| S-1 | Today loads at most 150 KB | AUTO: `s1-size.js` (ratchet vs baseline; today 1,511 KB) | exists |
| S-2 | App landing at most 80 KB | AUTO: `s1-size.js` | exists |
| S-3 | First screen on 4G at most 1.0 s | BOTH: AUTO: `tools/perf/measure.js` (manual run, several minutes, not wired into rules-check). REVIEW: Performance engineer at G7 | exists (manual run) |
| S-4 | At most 20 Firebase reads to open an app | AUTO: `s4-reads.js` (browser; `rules-check.js --browser`) | exists |
| S-5 | One Firebase connection per page | BOTH: AUTO missing (SDK loaded once per page; `tools/perf/measure.js` reports SDK loads). REVIEW: Performance engineer at G7 | missing: SDK-once scan |
| W-1 | Widgets work in S, M and L | REVIEW: Verifier at G7 | exists |
| W-2 | Widget uses the same data module and maths as its app | BOTH: AUTO missing (import scan). Golden tests in engines/ (run in Q-1) cover the engines that exist. REVIEW: Build lead at G4 | missing: widget import scan |
| W-3 | Layouts saved per screen size | REVIEW: Build lead at G4; unit tests `features/today/layout-model.test.js` and `core/widgets/layout.test.js` (Q-1) | exists |
| F-1 | Every feature listed with an ID before work starts | BOTH: AUTO: `rules-check.js` P-1 fails if a feature row has no home. REVIEW: Feature-list keeper at G1 | built now |
| F-2 | Port done only when every entry is ported and verified | REVIEW: Verifier at G7 | exists |
| F-3 | Removing a feature needs a CEO decision in DECISIONS.md | BOTH: AUTO: `rules-check.js` P-1 fails when an id vanishes from docs/features without being Retired. REVIEW: Rules auditor checks DECISIONS.md at G8 | built now |
| Q-1 | All checks pass before a push | AUTO: `rules-check.js` (this command), the pre-push hook `install-hooks.sh`, and the GitHub workflow `rules-check.yml`. Runs the Q-1 unit tests (node --test on core, data, engines, features, doors, native) | built now |
| Q-2 | Verifiers test 390, 820, 1440, both profiles, resize sweep | REVIEW: Quality lead at G7 (reads the verifier report) | exists |
| Q-3 | No JavaScript errors | AUTO: `q3-js-errors.js` (browser; CI quick run in `checks.yml`) and the `js` column of `ui-check.js` | exists |
| Q-4 | Compare against the old app until it is retired | REVIEW: Verifier at G7 (`tools/test/plan-move.js` for the data move) | exists |
| K-1 | Firestore rules and their emulator tests | BOTH: AUTO: `rules-check.js` K-1 (static "no if true" guard here; the emulator tests in `test/rules/` run in the GitHub job `firestore-rules`). REVIEW: Security reviewer before any push that touches rules | built now |
| K-2 | No secrets in the repo | AUTO: `k2-secrets.js` (keys, tokens, hard-coded passwords) and `rules-check.js` P-9 | exists |
| K-3 | Firebase browser key restricted | REVIEW: Security lead (Google console, cannot be scripted) before B7 and each release; record the check in SIGNOFF.md | exists |
| K-4 | AI keys only in user data or on the device | BOTH: AUTO: `k2-secrets.js` finds keys in code; a scan for key logging is missing. REVIEW: Security reviewer at G5 | exists |
| K-5 | User text escaped; no eval | AUTO: `k5-unsafe.js` (heuristic, ratchet vs baseline) | exists |
| K-6 | Outside scripts pinned, CSP | AUTO: `k6-pinned.js` (known CDN, exact version, integrity, CSP present) | exists |
| K-7 | Same-site redirects only | BOTH: AUTO missing (scan of ?open= and location assignments). REVIEW: Security reviewer at G5 | missing: redirect scan |
| K-8 | Sign-in through Firebase Auth only | REVIEW: Verifier at G7; Security reviewer when sign-in code changes | exists |
| K-9 | Imports validated | REVIEW: Verifier at G7; Security reviewer when import code changes | exists |
| K-10 | Security review for sign-in, data, rules, imports, outside services | BOTH: AUTO: `rules-check.js` GATES names the Security reviewer when such files change. REVIEW: Security reviewer before any live push that touches auth, data or rules, and before B7 | built now |
| G-1 | Licences listed in THIRD-PARTY.md | REVIEW: Licence and terms reviewer at G5. A scan of CDN and font URLs against THIRD-PARTY.md is possible and missing | exists |
| G-2 | Outside services within their terms, credits shown | REVIEW: Compliance reviewer at G5 | built now |
| G-3 | No copyrighted or trademarked material | REVIEW: Compliance reviewer at G5 (open question G-OPEN-1) | built now |
| G-4 | Personal data stays out of the public repo | BOTH: AUTO: `rules-check.js` P-9. REVIEW: Privacy reviewer at G5 | built now |
| G-5 | Health and nutrition numbers labelled as estimates | REVIEW: Compliance reviewer before any health, diet or payment screen ships: the checklist in docs/legal/health-compliance.md section 7. `rules-check.js` GATES names the reviewer when diet or budget files change | built now |
| G-6 | Privacy policy and terms before anyone else uses it | REVIEW: Compliance reviewer at G9 (before any new user) | built now |
| O-1 | Docs updated, system map regenerated | AUTO: `o1-docs.js` (system map matches the code) and `rules-check.js` O-1 (no broken relative link in the markdown docs) | built now |
| O-2 | Decisions logged in DECISIONS.md | REVIEW: Rules auditor at G8 | built now |
| O-3 | MEMORY.md says where we are | REVIEW: Rules auditor at G10 | exists |
| R-1 | Bump CACHE_NAME and ?v= together | AUTO: `r1-cache.js` (against the push base) and `rules-check.js` R-1 (every file in the sw.js precache list exists) | exists; precache check built now |
| R-2 | Terminal commit, push to main, check the live site | REVIEW: Release manager at G9 | exists |
| R-3 | Undo with git revert, never force push | BOTH: AUTO: the pre-push hook blocks a push that is not a fast-forward and any remote delete. REVIEW: Release manager at G9 | built now |

## Gaps and limits (read these)

- **Missing scripts:** P-3 BOARD.md lint, A-5 feature import scan, A-7 manifest scan, C-4 fix-needs-test, U-5 emoji scan, U-10 word count, L-1 breakpoint scan, L-7 safe-area scan, X-4 aria-label scan, S-5 SDK-once scan, W-2 widget import scan, K-7 redirect scan. Each is a small text scan; build them in this order of value: K-7, X-4, U-5, A-7, S-5.
- **K-1 emulator tests have never run.** The emulator jar cannot be downloaded in the build workspace (HTTP 403). The GitHub job `firestore-rules` is the first real run, and it may fail for reasons nobody has seen yet. One known blocker: `test/rules/firebase.json` points at `../../firestore.rules`, which firebase-tools rejects ("outside of project directory"); `rules-check.js` runs the tests from a temp copy with the rules file beside the config, so the job does not depend on that file.
- **Existing checks are judged against `tools/check/baseline.json` (2026-12-13).** A check that fails but is not worse than the baseline shows as WARN (known debt); worse than the baseline is a FAIL. The baseline is out of date and several checks are now worse than it (A-2, C-1, U-2, D-2, K-5, K-6); refreshing it is the CEO's call, because it accepts the current debt.
- **Heuristics:** C-1 duplicates, U-2, U-6, D-2 and K-5 are text scans and over- or under-count. P-9 cannot tell sample numbers in mockups from real ones: those are WARN for the Privacy reviewer. The owners' surnames are stored only as hashes (`rc-config.json`); only one surname is registered, the other must be added with `node tools/check/rules-check.js --hash <word>`.
- **Browser checks** (L-3, X-1, X-3, Q-3, S-4, `ui-check`) need Playwright and run only with `--browser` or `--ui`; `checks.yml` runs Q-3 on every push.
- **REVIEW rules are only as good as the reviewer.** The Rules auditor must give pass or fail with evidence per row; "looked fine" is not evidence.
