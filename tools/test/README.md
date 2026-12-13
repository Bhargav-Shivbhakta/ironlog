# Test harness

Runs any page of the repo offline in a real browser (Playwright + Chromium), with Firebase replaced by
`fbstub.js`: signed in as a test user, empty database, and every read and write recorded in `window.__fsLog`.

Setup (once): `npm i -g playwright pngjs && npx playwright install chromium`, then run from the repo root.
If Node can't find the packages, set `NODE_PATH=$(npm root -g)`.

| Script | What it does |
|---|---|
| `srv.js` | The server: `require('./srv')({page, viewport, touch, wait})` → `{b, p, errs}` (browser, page, JS errors). |
| `fbstub.js` | Firebase stand-in (auth, Firestore, batch, transactions), with read/write logging. |
| `shot.js` | Full-page screenshot: `node tools/test/shot.js apps/diet.html 390 diet.png` |
| `contrast.js` | Lists text below WCAG contrast, using real pixels: `node tools/test/contrast.js index.html 1440` |
| `training-one-open.js` | Regression check: only one Training exercise open on the laptop. |

Notes:
- Most apps first ask "who's training / whose list?". Scripts click Bhargav's button; pass a name to `shot.js` and `contrast.js` to pick one.
- The database starts empty, so pages show their empty states. For data, return documents from `fbstub.js`'s `get()`.
- The data trace used by the system map is `tools/docs/trace_firestore.js`.
