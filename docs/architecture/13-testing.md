# 13. Testing

What is tested, with what, and when. The builder never verifies their own work (P-5); scripts do everything a
script can, and a fresh verifier does the rest (TEAM.md). Existing tools: `tools/check/` (16 checks),
`tools/test/` (offline browser harness), `tools/data/rules.test.js` (27 rules tests), `tools/perf/measure.js`.

## 13.1 The layers of testing

| Layer | Tests | Tool | Runs | Owner |
|---|---|---|---|---|
| 1 Pure logic | Maths and rules in `engines/*/logic/` and `core/`: energy, pot split, repeat rules, streaks, units, limits, the bus | Node's built-in test runner (`node --test`), no dependencies; tests sit next to the file | every push, seconds | builder writes; lead reviews |
| 2 Data modules | Each `data/<kind>.js` against the Firestore emulator: paths, stamps, merge writes, batch splitting, resend-or-refusal | emulator + Node | every push | core engineer |
| 3 Security rules | `tools/data/rules.test.js` (27 today) + per-kind field rules + Storage rules | Firestore and Storage emulators | every push; **blocked until T-115 runs them once on a machine with internet** | security engineer |
| 4 Functions | Each callable and handler: happy path, bad input, wrong caller, rate limit, idempotent second run; the AI door with a stubbed provider; the billing webhook with recorded sandbox events | emulator suite | every push | builder; security review |
| 5 Contract | Imports and layers (A-9), event graph (A-8), provider files, manifest complete | `tools/check/` scripts | every push | architecture lead |
| 6 Browser, offline | Each door and screen in the harness with a **seeded** stub: no JS errors, budgets, resize sweep, contrast, touch targets, clipping | `tools/test/` + `tools/check/` | every push (quick), nightly (full) | quality lead |
| 7 Browser, end to end | Staging with the emulators or the staging project: sign up, onboarding, household invite and join, share level changes live between two browsers, Cook together, reminders, checkout in the sandbox, export, delete | Playwright scripts in `tools/test/e2e/` | on merge to `main` | verifiers |
| 8 Feature parity | Every row of `docs/features/<app>.md` for the app being ported: control by control, against the old app until it is retired (Q-4) | checklist + harness scripts per app | per app | fresh verifier |
| 9 Accessibility | Automated scan per door and size; manual VoiceOver and TalkBack pass | scan script + verifier | every push; per app | accessibility reviewer |
| 10 AI | Fixed invented cases per task: schema valid, limits respected, safe path triggers, rules fallback | staging, real provider, small budget | on prompt or model change; nightly | AI owner + legal lead for safety cases |
| 11 Load | Page 9's plan (L1–L5) | scripted clients, `tools/load/` | before launch and before each size step | performance engineer |
| 12 Real devices | iPhone and Android: install each door, sign in, offline, push, update | by hand, checklist | per app and per release that touches the shell | verifier + owner |

## 13.2 The automatic checks in CI

Existing checks stay and move from "no worse than the baseline" to **strict on new code** (`core/`, `data/`,
`engines/`, `features/`, `design/`, `doors/`, `functions/`). The old app keeps the baseline mode until it is removed.

| Check | Rule | Change for the new structure |
|---|---|---|
| `a2-line-cap` | A-2 | Also covers `functions/` and `docs/architecture/` |
| `c1-duplicates` | C-1 | Strict: no helper defined twice outside `core/` |
| `u2-tokens` | U-2 | Strict; adds radius, shadow and spacing |
| `u6-steppers` | U-6 | Strict |
| `d2-firestore` | D-2, A-11 | Allowed only in `data/store/`; also fails SDK imports elsewhere |
| `k2-secrets` | K-2 | Unchanged; nightly scan of history added |
| `k5-unsafe` | K-5 | Strict: `innerHTML` only inside `core/html.js` |
| `k6-pinned` | K-6 | Every door has the one CSP; no outside script at all |
| `s1-size` | S-1, S-2 | Per door, following the import map and `import()`; budgets of page 6 |
| `s4-reads` | S-4 | Per screen, with a seeded stub; also counts listeners and writes per action |
| `o1-docs` | O-1 | System map generated from the manifest and the new folders |
| `r1-cache` | R-1 | "The release output matches the source": hashes and import map are consistent |
| `q3-js-errors` | Q-3 | Every door, every route in the route table, both themes |
| `l3-resize` | L-3, L-6, X-5 | Every door; adds the pseudo-language run |
| `x1-contrast`, `x3-touch` | X-1, X-3 | Every door and both themes |

New checks to write (each ≤ 400 lines, listed in `tools/check/README.md` when built):

| New check | Rule | What it fails on |
|---|---|---|
| `a9-imports` | A-5, A-9, R1–R7 | An import outside the dependency rules; a private file imported from outside its engine; a cycle (same-layer slot edges counted); any import of Identity, Sharing, History or Sync from `data/store/` (they are start-up plugs) |
| `a8-events` | A-8, A-10 | An event emitted or listened to that is not in the manifest; an unguarded cycle in the event graph; an event name not in `noun.pastVerb` form |
| `a7-doors` | A-7 | A door without its own manifest, icons, accent, or with a scope that covers another door |
| `a12-personal` | A-12, P-9 | Names, emails, body or money values, country-specific constants in code |
| `i1-strings` | Locale | User-visible text in `features/` or `design/` not going through `t()`; physical CSS properties where a logical one exists |
| `x4-a11y` | X-4, page 11 | Controls without a name, missing landmarks or headings, focus traps, from an automated scan |
| `s6-listeners` | page 7 | More than the listener budget on a screen; a listener left open after leaving |
| `f1-functions` | F1–F9 | A callable without App Check, schema or rate limit; a trigger on a path not on the allowed list; personal data in a log call |
| `g1-licences` | G-1 | A vendored file not listed in THIRD-PARTY.md |
| `t1-coverage` | C-4 | A `logic/` file without a test file; a bug-fix commit without a regression check |

## 13.3 Changes to the harness

| Need | Change |
|---|---|
| The stub starts empty, so reads and layouts with data are unseen (CHECKS-BASELINE limits) | A **seed set** of invented people (two in a household, one alone, one new) with a year of generated records, loaded into the stub and the emulators. No real data, ever |
| Profile picker is gone | The harness signs in as a seeded person; "both profiles" (Q-2) becomes "both seeded partners, and each share level" |
| Two-person behaviour | A two-browser helper: person A changes a share level or edits B's record; B's screen is checked live (T-113) |
| New structure | `tools/check/config.json` lists the new folders and takes the pages from the route table, so new screens are tested without editing scripts |
| Speed | Static checks and unit tests under 1 minute; quick browser run under 5; full sweep nightly |
| Sizes | Phone 390, tablet 820, laptop 1440 (Q-2), plus the sweep 320–2560 |

## 13.4 What "verified" means for a piece of the core

| Piece | Must show |
|---|---|
| An engine | Unit tests for its logic; its events match the manifest; its providers load alone; README current |
| A data module | Emulator tests for every public function, including offline double-create for fixed-id kinds and the denied-write paths |
| A screen | Parity rows ticked; budgets met; all four sizes; both partners at each share level it uses; no JS errors; accessibility scan clean |
| A widget | S, M and L; same numbers as the app (W-2) proven by a test that feeds both the same seed |
| A function | Row 4 of 13.1 plus a security review (K-10) |
| A release | Everything above green on the packaged output; smoke test on staging; owner's approval |

## 13.5 Honest limits (to repeat in every test report)

- The rules tests have never been run (T-115); nothing that depends on the rules is "verified" until they are.
- Offline harness results do not prove behaviour with the real SDK, real network or real devices; layer 7 and 12
  exist for that.
- Heuristic checks (duplicates, tokens, unsafe HTML, strings) can miss or over-report; a lead still reviews.
- Load tests model behaviour we have not yet observed in real users.
- AI test cases show the rails hold on those cases, not that the model is always right.
