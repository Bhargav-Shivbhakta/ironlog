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
