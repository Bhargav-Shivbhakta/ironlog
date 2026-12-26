# Automatic checks

One script per rule from [docs/RULES.md](../../docs/RULES.md) marked "script". `all.js` runs them all, prints a
pass/fail table and exits non-zero when a check fails (1) or crashes (2). Rule Q-1: all checks pass before a push.

```
NODE_PATH=$(npm root -g) node tools/check/all.js --quick          # about 3.5 minutes
NODE_PATH=$(npm root -g) node tools/check/all.js                  # full sweep (40 px steps, Q-3 at 390 and 1440)
NODE_PATH=$(npm root -g) node tools/check/all.js --static         # no browser, a few seconds
node tools/check/a2-line-cap.js --verbose                          # one check, every row
```

Options for `all.js`: `--only=A-2,K-2`, `--verbose`, `--md=<file>` and `--json=<file>` (write the results),
`--baseline=<json>` (a check passes when its headline number is not worse than the saved run: use this until the
rebuild reaches the targets, so new problems are caught without the old ones blocking every push; O-1, R-1, K-2
and Q-3 are always strict). Compare in the same mode as the baseline (it was saved in full mode).
Needs Playwright + Chromium + pngjs for the browser checks (see [tools/test/README.md](../test/README.md)).

| Script | Rule | What it checks | Headline number |
|---|---|---|---|
| `a2-line-cap.js` | A-2 | Files over 400 lines (`.js`, `.css`, `.html`) | files over the cap |
| `c1-duplicates.js` | C-1 | Function names defined in 2+ files outside `core/` | duplicated names |
| `u2-tokens.js` | U-2 | Hex, rgb/hsl colours and px font sizes outside `design/` token files | values per file |
| `u6-steppers.js` | U-6 | Number inputs with visible spinners, `stepUp/Down`, arrow-glyph buttons (heuristic) | per page |
| `d2-firestore.js` | D-2 | `collection(` / `doc(` calls outside `data/` | calls per file |
| `k2-secrets.js` | K-2 | Private keys, AI/cloud keys, tokens, hard-coded passwords (masked; public Firebase config allowed) | findings |
| `k5-unsafe.js` | K-5 | `eval`, `new Function`, HTML writes with unescaped `${}` or concatenation (heuristic) | per file |
| `k6-pinned.js` | K-6 | Outside scripts: known CDN, exact version, `integrity`; pages with a CSP | problem URLs + pages without CSP |
| `s1-size.js` | S-1, S-2 | Own code each page links (followed through `@import` and script writes) vs 150 / 80 KB | pages over budget |
| `o1-docs.js` | O-1 | Regenerates `docs/system-map/` in a temp copy and compares (date stamp ignored) | stale pages |
| `r1-cache.js` | R-1 | Cached file changed since `HEAD~1` (or `--base=`) without a `CACHE_NAME` bump, or `?v=` not bumped | missing bumps |
| `q3-js-errors.js` | Q-3 | Uncaught JS errors on load of every page, profile picked | distinct errors |
| `l3-resize.js` | L-3, L-6, X-5 | Sweep 320 → 2560 px: sideways scroll, clipped text, text off the screen edge | bad page/width combos |
| `x1-contrast.js` | X-1 | Runs `tools/test/contrast.js` at 390 and 1440 | low-contrast texts |
| `x3-touch.js` | X-3 | Visible controls under 44 px at 390 px | small controls |
| `s4-reads.js` | S-4 | Firestore reads on open from the stub's `__fsLog` (budget 20), plus KB really fetched | pages over budget |
| `i1-strings.js` | I-1 | Words people read that are not in `i18n/en` or not through `t()` (ratchet: `i18n-baseline.json` per file, never grows), bad `t()` calls, translations with other placeholders or tags | problems |

## rules-check.js: the one command

```
node tools/check/rules-check.js                 # about a minute, offline; exit 1 on any FAIL
node tools/check/rules-check.js --base=origin/main --ui --browser --emulator --no-tests --verbose --json=out.json
node tools/check/rules-check.js --only=P-9,K-1,LEGACY,GATES
node tools/check/rules-check.js --hash <word>   # sha256 of a word to add to rc-config.json (owner surnames)
sh tools/check/install-hooks.sh                 # pre-push hook: rules-check + no force push (R-3)
```

One line per check: `PASS`, `WARN` (allowlisted, known debt, or a review gate to confirm), `SKIP` (could not run here, with the reason; never a pass) or `FAIL`. "New code" means the working tree against the push base (`--base`, else the upstream, else `HEAD~1`). It runs the scripts above (judged against `baseline.json`) plus the checks of [docs/RULES-MAP.md](../../docs/RULES-MAP.md) built for it:

| File | Rule | What it asserts |
|---|---|---|
| `rc-privacy.js` | P-9, G-4 | No emails, body-weight or body-fat values, owner surnames (stored as hashes) or personal money amounts in any file; Release-1 seed files and mockup or doc samples are WARN. Values are never printed |
| `rc-code.js` | A-2, C-1, R-1, gates | A new file over 400 lines, or one that crosses it, fails; no `toISOString()` date in new lines (`// utc-ok` to allow); every file in the `sw.js` precache list exists; names the reviewers a change needs |
| `rc-docs.js` | P-1, F-3, O-1 | Every feature id in docs/features has a home-map row and none vanished since the base; no broken relative markdown link |
| `rc-run.js` | Q-1, K-1, U-9 | `node --test` on core, data, engines, features, doors, native; the Firestore rules static guard and, where the emulator exists, `test/rules`; `ui-check.js` on changed design pages (`--ui`) |
| `rc-data.js` | D-1, K-1 | **DATA**: every kind in `data/kinds.js` has a row in the table of `docs/DATA-MODEL.md` section 5 (and the other way round); `firestore.rules` lists it in the class its registry row says; `test/rules/kinds.test.js` reads the registry with an allow and a deny; the doc's Rules, Sharing, Path, Tests, Retention and Sensitivity cells match. Function-only collections (`SERVER_KINDS`) are checked the same way. Tests: `node --test tools/check/rc-data.test.js` |
| `rc-fresh.js` | G, P-9 | **FRESH**: `reference/*.json` (allergens, helplines, health limits, store rules, service prices, legal rules): WARN when `lastVerified + reviewEvery` is past, FAIL at 2x past, WARN for each unverified entry, FAIL for a broken entry. How the monthly task updates them: [reference/README.md](../../reference/README.md). Tests: `node --test tools/check/rc-fresh.test.js` |
| `rc-scanners.test.js` | | Tests for the scanners: `node --test tools/check/rc-scanners.test.js` |

`rc-config.json` holds the allowlists and gate paths. Plain-text private terms go in the git-ignored `private-terms.local.txt` or the `RULES_CHECK_TERMS` variable (a GitHub secret in CI). GitHub runs it from `.github/workflows/rules-check.yml`, with a second job that runs the rules tests in the Firebase emulator.

## Scope and reviewed exceptions (2026-12-22)

Every exception is listed by name; a new one needs a reason next to it.

| Rule | Not checked | Where it is listed |
|---|---|---|
| K-2 | Three made-up passwords that tests type into the fake sign-in service (exact value in an exact `*.test.js` file) | `config.json` `K-2.testFixtures` |
| K-5 | Test code and the static design mockups (no user's text reaches them) | `config.json` `K-5.exclude` |
| K-5 | Reviewed HTML writes built from escaped or fixed parts; a changed statement is flagged again | `k5-reviewed.json` |
| K-6 | Test code, `vendor/`, and Plaid Link (no version to pin) | `config.json` `K-6.exclude`, `K-6.unpinnable` |
| D-2 | Tests, `functions/` (admin SDK), `src/migration/`, `vendor/`, and four files where `doc(` is not Firestore | `config.json` `D-2.allowed`, `D-2.localReaders` |

K-5 limits: it looks only at the write itself, not inside the view builders that return the HTML, and a statement that
starts with `esc(` passes even if a later part is raw. Reviewers still read the builders.

## Configuration

Everything that names a path is in [`config.json`](config.json): the `folders` of the new structure (`core/`,
`design/`, `data/`, `features/`, `doors/`), which files count as code, the `pages` for the browser checks, the
`errorPages` (globs allowed), the profile button to pick, and per-rule limits and exemptions. When the new
structure lands, change the config, not the scripts.

## Limits (say these when reporting)

- The harness runs offline with an empty database and stand-ins for Firebase, Chart.js and Lucide: errors, clipping
  and reads that need real data are not seen. Browser checks look at the first screen after picking the profile only
  (no pop-ups, other tabs or the other profile).
- C-1, U-2, U-6, D-2 and K-5 are text heuristics: they can over- or under-count. K-5 counts string concatenation
  into `innerHTML` as unescaped even when the values are numbers.
- The sweep resizes one open page, so it also catches layouts that only work at the width they loaded at.
- Each script is under 400 lines (A-2 checks this folder too).
