# Test harness

Runs any page of the repo offline in a real browser (Playwright + Chromium), with Firebase replaced by
`fbstub.js`: signed in as a test user, empty database, and every read and write recorded in `window.__fsLog`.

Setup (once): `npm i -g playwright pngjs && npx playwright install chromium`, then run from the repo root.
If Node can't find the packages, set `NODE_PATH=$(npm root -g)`.

| Script | What it does |
|---|---|
| `srv.js` | The server: `require('./srv')({page, viewport, touch, wait, look})` → `{b, p, errs}` (browser, page, JS errors). `look` (or `LOOK=` in the environment) picks Quiet precision, Almanac or Daylight on the design pages; `today` (or `TODAY=pages|scroll`) picks the Today mockup layout. |
| `fbstub.js` | Firebase stand-in (auth, Firestore, batch, transactions), with read/write logging. |
| `shot.js` | Full-page screenshot: `node tools/test/shot.js apps/diet.html 390 diet.png` |
| `contrast.js` | Lists text below WCAG contrast, using real pixels, over the whole page (scrolls in steps; text hidden inside a scrolled-out overflow container is not counted): `node tools/test/contrast.js index.html 1440`. Regression check: `node tools/test/contrast.js tools/test/fixtures/contrast-regression.html 390` must report exactly 1 item, `LOW-BELOW-FOLD` (and not `LOW-HIDDEN-IN-BOX`). |
| `overlap.js` | Today mockup: text inside every ring fits its inner circle, no text crosses a ring or sits under an edit badge, nothing ends past the content edge, no text under 13 px; 3 devices × 4 times, `both` adds Larger text: `LOOK=almanac node tools/test/overlap.js both` |
| `buttons.js` | Every button and link-styled control in preview.html and today-mockup.html, from real pixels: label and icon against the fill (or the surface behind for text and outlined buttons), per look, light and dark, default / hover / pressed / disabled / selected, across the mockup's sheets and inner scroll containers. Fails text < 4.5:1, icons < 3:1, white on a light fill, and a page without the browser auto-dark opt-out. `LOOK=`, `THEME=`, `STATES=`, `WIDTHS=`, `SCENES=`, `DEVS=`, `TODAY=` narrow it. |
| `today-pages.js` | Today as pages: every page fits its screen (normal and Larger text), dots, mouse swipe, Pages / Long scroll toggle, press and hold to edit, move a widget to another page (settings and drag to the edge), Add a page, no visible scrollbar, tablet pages, laptop one screen. Real pointer clicks and drags. |
| `today-taps.js` | Today mockup: real pointer clicks on Switch person, Edit and Banner options at rest in every look and device (catches a bar that swallows taps). |
| `training-one-open.js` | Regression check: only one Training exercise open on the laptop. |

Notes:
- Most apps first ask "who's training / whose list?". Scripts click Bhargav's button; pass a name to `shot.js` and `contrast.js` to pick one.
- The database starts empty, so pages show their empty states. For data, return documents from `fbstub.js`'s `get()`.
- The data trace used by the system map is `tools/docs/trace_firestore.js`.
