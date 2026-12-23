# Wrenna

Wrenna is a personal life app: training, diet, to-do, schedule, calendar, notes, clock, water, chores, grocery, budget, skin care and
pledges, with a Today screen that brings them together. It is an installable web app (PWA) written in plain HTML, CSS and JavaScript
(ES modules, no framework), with Firebase for sign-in, data, files and server functions.

This repository also holds the older "Home Hub" pages that the new app replaces app by app. The full handbook is in
[`docs/`](docs/README.md); start there to work on the code.

## Layout

| Folder | What is in it |
|---|---|
| `app/` | The new app's pages: one door page per app (`app/<app>/index.html`), Today (`app/index.html`), its service worker, error, help and legal pages |
| `doors/` | What every door page loads first: boot, sign-in, the backends (Firebase or the offline demo), the pinned SDK check |
| `features/` | Screens and widgets, one folder per app (`features/<app>/`), plus the shell (navigation, search, settings) |
| `engines/` | The logic of each app, with no page or DOM code; pure and unit-tested |
| `core/`, `data/` | Shared building blocks (router, bus, text, region, usage counts) and the data layer (store, sync, offline) |
| `design/` | The design system: tokens (`design/tokens.json` → `tokens.css`), the UI kit, brand files, mockups |
| `functions/` | Cloud Functions (Node 22): callable and HTTP functions, scheduled jobs, adapters to outside services |
| `firestore.rules`, `storage.rules`, `test/rules/` | Security rules and their emulator tests |
| `admin/` | The admin site (operators only) |
| `site/` | The public landing site |
| `vendor/` | Third-party files served from our own origin (the pinned Firebase SDK, with its licence notice) |
| `tools/` | Checks, test harness, release build and release tools, CI helpers |
| `docs/` | The handbook: plan, rules, architecture, decisions, runbooks, release steps |
| `index.html`, `apps/`, `gym/`, `assets/`, `budget.html`, `sw.js` | The older Home Hub pages, still live; changed only through the release steps |

## Running it

No build step is needed to develop. Serve the repository root with any static server and open `app/` (for example
`npx serve .`, then `http://localhost:3000/app/`). Doors that are not released yet, and any door opened with `?backend=dev`, run on
made-up demo data in the browser, with no account.

## Tests

```
node --test $(git ls-files "*.test.js" "*.test.mjs" | grep -v "^test/rules/" | grep -v "^functions/" | grep -v "^tools/mutation/")   # unit tests
(cd functions && npm ci && npm test)                                       # server functions (in-memory Firestore stand-in)
(cd functions && npm run test:emulator)                                    # server tests on the Firestore emulator (needs Java)
(cd test/rules && npm ci && npm test)                                      # security rules on the emulator (needs Java)
node tools/check/all.js --static --baseline=tools/check/baseline.json     # quality checks (ratchet against the baseline)
node tools/check/rules-check.js                                            # the numbered rules (docs/RULES-MAP.md)
node tools/test/journeys.js                                                # cross-app journeys in a browser (Playwright)
node tools/test/axe-doors.js                                               # accessibility (axe-core) on every door at 390, 820, 1440 px
```

Browser tests use Playwright (`npm i -g playwright && npx playwright install chromium`). The harness in
[`tools/test/`](tools/test/README.md) serves the repository offline with Firebase stubbed. The same checks run on GitHub on every push
(`.github/workflows/`), and [`tools/ci/`](tools/ci/README.md) sends a working tree to GitHub's machines for heavier runs.

## Releasing

`npm run build` writes the release build to `dist/` (bundled, minified, hashed; size budgets checked). Deploys and the release itself
run from GitHub Actions with required reviewers, never from a laptop: the steps, the one-time cloud setup and the rollbacks are in
[`docs/RELEASE.md`](docs/RELEASE.md) and, click by click, [`docs/RELEASE-BROWSER.md`](docs/RELEASE-BROWSER.md). Operating the live
service (incidents, outages, restores, cost spikes, security reports) is in [`docs/runbooks/`](docs/runbooks/README.md).

## Reporting a security problem

Please do not open a public issue. Report it privately through this repository's **Security** tab → **Report a vulnerability**, or to the
security address in the app's help centre. We reply within one working day, and we never take action against good-faith research.
How reports are handled: [`docs/runbooks/security-report.md`](docs/runbooks/security-report.md).

## Licences

Third-party code and its licences are listed in [`docs/THIRD-PARTY.md`](docs/THIRD-PARTY.md).
