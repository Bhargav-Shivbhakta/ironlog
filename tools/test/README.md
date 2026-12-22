# Test harness

Runs any page of the repo offline in a real browser (Playwright + Chromium), with Firebase replaced by
`fbstub.js`: signed in as a test user, empty database, and every read and write recorded in `window.__fsLog`.

Setup (once): `npm i -g playwright pngjs && npx playwright install chromium`, then run from the repo root.
If Node can't find the packages, set `NODE_PATH=$(npm root -g)`.

| Script | What it does |
|---|---|
| `srv.js` | The server: `require('./srv')({page, viewport, touch, wait, look})` → `{b, p, errs}` (browser, page, JS errors). `look` (or `LOOK=` in the environment) picks Quiet precision, Almanac or Daylight on the design pages; `today` (or `TODAY=pages|scroll`) picks the Today mockup layout. |
| `fbstub.js` | Firebase stand-in (auth, Firestore, batch, transactions), with read/write logging. |
| `ui-check.js` | **The one check builders and reviewers run** (and must pass before handover): `node tools/test/ui-check.js <page.html> [--looks precision,almanac,daylight] [--widths 390,1440] [--larger] [--jobs jobs.json] [--no-toast] [--max 10]`. Per look × width one line: `overlap text13 targets scroll tabbar contrast toast jobs js`, each `PASS`, `WARN(n)`, `FAIL(n)` or `n/a`, with details (max 10 per check) only below failures. Exit code 1 on any FAIL. Details below. |
| `shot.js` | Full-page screenshot: `node tools/test/shot.js apps/diet.html 390 diet.png` |
| `contrast.js` | Lists text below WCAG contrast, using real pixels, over the whole page (scrolls in steps; text hidden inside a scrolled-out overflow container is not counted): `node tools/test/contrast.js index.html 1440`. Regression check: `node tools/test/contrast.js tools/test/fixtures/contrast-regression.html 390` must report exactly 1 item, `LOW-BELOW-FOLD` (and not `LOW-HIDDEN-IN-BOX`). |
| `overlap.js` | Today mockup: text inside every ring fits its inner circle, no text crosses a ring or sits under an edit badge, nothing ends past the content edge, no text under 13 px; 3 devices × 4 times, `both` adds Larger text: `LOOK=almanac node tools/test/overlap.js both` |
| `buttons.js` | Every button and link-styled control in preview.html and today-mockup.html, from real pixels: label and icon against the fill (or the surface behind for text and outlined buttons), per look, light and dark, default / hover / pressed / disabled / selected, across the mockup's sheets and inner scroll containers. Fails text < 4.5:1, icons < 3:1, white on a light fill, and a page without the browser auto-dark opt-out. The mark colour is the stroke's core (80th percentile of contrast), not its anti-aliased edge; inside scaled-down preview frames it is the CSS colour (opaque only) against the measured fill. `LOOK=`, `THEME=`, `STATES=`, `WIDTHS=`, `SCENES=`, `DEVS=`, `TODAY=` narrow it. Full run: preview ≈ 11 min, mockup ≈ 1 h. Regression: `LOOK=precision THEME=light STATES=default node tools/test/buttons.js tools/test/fixtures/buttons-regression.html` must report exactly 4 FAILs (two white-on-cream Start, faint icon, 4.3:1 grey). |
| `today-pages.js` | Today as pages: every page fits its screen (normal and Larger text), dots (one 44 px control: tap, slide to scrub, arrow keys), mouse swipe, Pages / Long scroll toggle, press and hold to edit, move a widget to another page (settings and drag to the edge), Add a page, no visible scrollbar, tablet pages, laptop one screen. Real pointer clicks and drags. |
| `today-taps.js` | Today mockup: real pointer clicks on Switch person, Edit and Banner options at rest in every look and device (catches a bar that swallows taps). |
| `plan-move.js` | Private-data move check: Training, Diet, Pledge, Schedule and Hub at 390 and 1440, owner and other profile, empty database, late, offline and migration, each against a checkout from before the move: `BASE=<old checkout> [REPO=<new checkout>] [PLAN_DATA=… PERSONAL_DATA=…] node tools/test/plan-move.js`. |
| `training-one-open.js` | Regression check: only one Training exercise open on the laptop. |

Notes:
- Most apps first ask "who's training / whose list?". Scripts click Bhargav's button; pass a name to `shot.js` and `contrast.js` to pick one.
- The database starts empty, so pages show their empty states. For data, return documents from `fbstub.js`'s `get()`.
- The data trace used by the system map is `tools/docs/trace_firestore.js`.

## ui-check.js

- **Looks** are applied through whatever the page has: the Look control (`#c-look [data-v]`), the `data-look` attribute on `<html>`, or `?look=` in the address; a page with none is run once as `page`. The device switch (`#c-dev`) follows the width (≤700 phone, ≤1100 tablet, else laptop). `--larger` adds a second run per combination with `data-text-size="large"`.
- **Checks:** `js` uncaught errors; `scroll` page wider than the screen; `text13` visible text under 13 px; `targets` interactive controls under 44 × 44 CSS px on touch (`pointer: coarse`) and at every phone width (≤ 700), under 24 × 24 on a fine pointer (laptop rows are 32 px, DECISIONS 2026-12-22; regression: `node tools/test/targets-pointer.js`) (rect ÷ the scale of any scaled device frame; identical names are merged, `x38` = 38 of them); `contrast` visible text under 4.5:1 (3:1 large) by real pixels, the `contrast.js` method and visibility rule; `overlap` text boxes that overlap and are really painted on top of each other (FAIL), text clipped without an ellipsis (FAIL), ellipsis or a clipping container (warning); `tabbar` (phone only) anything clickable under the tab bar at scroll top or bottom; `toast`.
- **Toast:** the page must show one (an existing toast, or the check really clicks `[data-act]` controls named tog/del/remove/done/… until one appears), else `n/a`. Every run checks that it does not cover the buttons of an open sheet; the **first** run also checks it lasts ≥ 7 s when it has Undo and stays while hovered (adds ~17 s). `--no-toast` skips it.
- **Jobs** (`--jobs file.json`, example `tools/test/jobs/clock.example.json`): `[{"name":…, "steps":[…]}]` where a step is `{"click":sel|text}`, `{"fill":[sel,text]}`, `{"expect":sel|text}`, `{"wait":ms}` or `{"toast":true}` (the toast must not cover a sheet's buttons). Real pointer clicks (`locator.click`), so a covered control fails; the page is reloaded before each job. Text is matched against buttons/links/`[data-act]`; use CSS for anything else (`data-act` values carry arguments, so use `[data-act^="al.tog"]`).
- Not covered: inner scroll containers are not scrolled for contrast (as in `contrast.js`), the hit test for overlap uses the browser's own stacking, and a toast the page only shows after a sequence of steps needs a job.
