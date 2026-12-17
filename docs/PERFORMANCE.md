# Performance baseline (T-010)

Measured 2026-12-13 on commit state with sw cache `fit-hub-v120`. Re-run with
`NODE_PATH=$(npm root -g) node tools/perf/measure.js --runs 3 --json out.json` (about 10 minutes for all pages).
Numbers are lab numbers with a stubbed, empty database. Where they understate reality, this page says so.

## Headline

- **Today (Hub, `index.html`) loads 1471 KB of code** (JS 1,078 KB, CSS 352 KB, HTML 40 KB; 429 KB gzipped) in 38 requests. Budget S-1 is 150 KB: **about 10x over**.
- **Every app landing page except Checklist (62 KB) and Migrate (10 KB) is over S-2 (80 KB)**; the worst are Training 495 KB, Clock 419 KB, Diet 342 KB, To-do 278 KB, Schedule 257 KB.
- **Opening Today after choosing a profile costs about 65 Firestore reads** (64 operations, 43 distinct documents; roughly 21 are duplicate reads of the same document). Budget S-4 is 20. Training costs 28 operations and Budget 24 on an empty database, and more with data (see "Reads with real data").
- **S-5 holds**: every page loads the Firebase SDK once (3 files: app, auth, firestore). The SDK, Lucide and Chart.js are outside code: about 160-230 KB gzipped (estimated) on top of our own code, on every page.
- **S-3 (first screen <= 1.0 s on a mid phone on 4G)**: first paint is 0.56-0.94 s on all pages except Diet (1.22 s). Largest paint is 1.04 s on Today and 2.7 s on Training. The first screen of most apps is a "who is this?" picker, so the screen people actually want comes after a tap; see the notes under the table.
- JavaScript execution in the lab is small (most pages 12-90 ms of script at 4x CPU throttle) because the database is empty. Real data will cost more; Today and Diet render the most DOM (676 and 1,966 elements before any data).
- The service-worker precache is **71 files, 3.7 MB raw (about 1.1 MB gzipped)**, and 10 listed files do not exist in the repo.
- The biggest single cost is not code but images: 8 custom banners are 1.7-5.4 MB each (base64 PNG inside HTML, 26 MB in total) and 15 PNG banners are up to 2.8 MB each (21 MB in total). They are only fetched when selected, but one selection costs more than the whole rest of Today.

## Method

| Item | How |
|---|---|
| Harness | Playwright + Chromium, repo served offline at `http://hub.test/` as in `tools/test/srv.js`; Firebase replaced by `tools/test/fbstub.js` (signed in, empty database, every read/write in `window.__fsLog`). |
| Pages | `index.html`, `gym/index.html`, every `apps/*.html`, plus the root `budget.html` and `migrate.html`. A fresh browser context per run (cold cache, no service worker). |
| Viewports | Phone 390x844, touch, mobile user agent, device scale 2. Laptop 1440x900. |
| CPU | CDP `Emulation.setCPUThrottlingRate` = 4 (mid phone). |
| Network | Playwright `route.fulfill` bypasses the network stack, so CDP network throttling alone does nothing. Each response is delayed by 150 ms RTT plus queueing on one shared 9 Mbps link, using its **gzip size** (what GitHub Pages sends). `Network.emulateNetworkConditions` is also set for completeness. |
| Code bytes | HTML + local JS + CSS + manifests; "raw" is uncompressed, "gzip" is zlib level 6 (Brotli would be roughly 15% smaller). Images are counted separately and raw. |
| Outside scripts | Firebase compat 10.12.2 (app + auth + firestore), Chart.js 4.4.1 umd, Lucide 0.468.0 umd. The sandbox cannot fetch them, so their **sizes are estimates (+/- 30%)**: app-compat 35 KB raw / 13 KB gz, auth-compat 280 / 65, firestore-compat 340 / 85 (SDK about 655 KB raw / 163 KB gz), Chart.js 205 / 71, Lucide 390 / 75. Google Fonts CSS and font files are stubbed empty and not counted; each page has 1-2 font stylesheets, which on a real phone add at least one extra round trip before text paints. |
| Timings | FCP and LCP from `PerformanceObserver` (median of 3 runs). "Settled" (last DOM change) is recorded in the JSON but not tabled: Today, Clock and Training animate forever, so it never quiets. |
| Long tasks / CPU | `longtask` observer (tasks over 50 ms) and CDP `Performance.getMetrics` (script, layout, style time); a one-off CDP CPU profile of Today, Training and Diet (phone, 4x) for function names. |
| Reads | Count of `R` lines in `window.__fsLog` on open, then again after clicking the Bhargav profile button (most apps wait for it). One `get()` or one listener attach counts as 1; a collection read counts as 1 here but is billed per document in real life. |
| Precache | Sum of the files listed in `sw.js` `ASSETS` (missing files reported). |

Not tested: real network (Google Fonts, the real SDK), real devices, a signed-in account with data, repeat visits with a warm service-worker cache, battery/memory. The lab ran next to other jobs on the same machine, so absolute times can be 10-20% noisy; the median of 3 is used.

## Results per page

Code is identical on phone and laptop (same files load); only timings differ. "Reads" is on-open plus after choosing a profile, against an empty database. Budgets: S-1 Today <= 150 KB, S-2 app landing <= 80 KB (both compared on raw code KB, as in the rules checker), S-3 <= 1.0 s first screen on a 4G phone (judged on LCP), S-4 <= 20 reads, S-5 one SDK load.

| Page | Code KB raw | gzip | Img KB | Req | Outside KB (est gz) | FCP s phone / laptop | LCP s phone / laptop | Long tasks phone (n / ms) | Reads (empty DB) | SDK loads | S-1/S-2 size | S-3 | S-4 |
|---|--:|--:|--:|--:|--:|--|--|--|--:|--:|--|--|--|
| index.html | 1471 | 429 | 62 | 38 | 232 | 0.70 / 0.74 | 1.04 / 1.04 | 0 / 0 | 65 | 1 | **FAIL** (x9.8) | see note | **FAIL** |
| gym/index.html | 495 | 139 | 0 | 17 | 229 | 0.94 / 0.92 | 2.71 / 2.70 | 1 / 58 | 28 | 1 | **FAIL** (x6.2) | see note | **FAIL** |
| apps/budget.html | 209 | 52 | 0 | 11 | 232 | 0.76 / 0.77 | 0.98 / 0.84 | 0 / 0 | 24 | 1 | **FAIL** (x2.6) | pass | **FAIL** |
| apps/calendar.html | 180 | 55 | 0 | 11 | 159 | 0.76 / 0.75 | 0.90 / 0.88 | 1 / 91 | 18 | 1 | **FAIL** (x2.2) | pass | pass |
| apps/checklist.html | 62 | 22 | 0 | 8 | 159 | 0.72 / 0.72 | 0.76 / 0.76 | 0 / 0 | 8 | 1 | pass | pass | pass |
| apps/chores.html | 171 | 46 | 0 | 10 | 159 | 0.78 / 0.78 | 0.94 / 0.98 | 2 / 141 | 13 | 1 | **FAIL** (x2.1) | pass | pass |
| apps/clock.html | 419 | 112 | 0 | 16 | 232 | 0.82 / 0.82 | 0.84 / 0.84 | 1 / 53 | 10 | 1 | **FAIL** (x5.2) | pass | pass |
| apps/diet.html | 342 | 101 | 0 | 18 | 229 | 1.22 / 1.23 | 1.22 / 1.23 | 2 / 219 | 11 | 1 | **FAIL** (x4.3) | see note | pass |
| apps/grocery.html | 115 | 38 | 0 | 10 | 159 | 0.80 / 0.76 | 0.92 / 0.94 | 1 / 52 | 12 | 1 | **FAIL** (x1.4) | pass | pass |
| apps/pledge.html | 99 | 32 | 0 | 8 | 159 | 0.75 / 0.73 | 0.77 / 0.75 | 0 / 0 | 1 | 1 | **FAIL** (x1.2) | pass | pass |
| apps/schedule.html | 257 | 72 | 0 | 11 | 159 | 0.81 / 0.80 | 0.82 / 0.81 | 0 / 0 | 18 | 1 | **FAIL** (x3.2) | pass | pass |
| apps/skin.html | 160 | 46 | 0 | 10 | 159 | 0.76 / 0.79 | 0.79 / 0.81 | 0 / 0 | 16 | 1 | **FAIL** (x2.0) | pass | pass |
| apps/todo.html | 278 | 76 | 0 | 13 | 159 | 0.80 / 0.80 | 0.82 / 0.86 | 0 / 0 | 10 | 1 | **FAIL** (x3.5) | pass | pass |
| budget.html | 163 | 38 | 0 | 7 | 232 | 0.65 / 0.66 | 0.68 / 0.69 | 0 / 0 | 23 | 1 | **FAIL** (x2.0) | pass | **FAIL** |
| migrate.html | 10 | 4 | 0 | 4 | 159 | 0.56 / 0.56 | 0.56 / 0.56 | 0 / 0 | 0 | 1 | pass | pass | pass |

Notes on the table:
- **S-3 "see note"**: LCP is the picker or shell for most apps; what the person wants (data on screen) comes after a profile tap, which adds roughly 0.1-0.2 s of rendering in the lab for most apps. Training LCP (2.7 s) most likely comes from parsing the 367 KB HTML document with 280 KB of inline script before the large elements are drawn (inferred from the profile, not isolated). Today's LCP is the banner image (62 KB WebP) at 1.04 s; after the profile tap Today builds 2,021 DOM elements with 4 long tasks, and the DOM keeps changing for about 3 s (part of that is animation, so it is not a clean 'ready' time).
- **S-4**: counted on an empty database; each collection counts as 1 here. Real counts are higher (next section).
- **S-5 pass**: one `firebase-app-compat` request per page. Nothing loads a second copy (banner iframes load none).
- Diet and Grocery have no profile picker in the lab, so their reads are all "on open".
- Two files referenced by pages do not exist and return 404 on every load: `apps/diet-habits.js` (Diet) and `assets/ink.js` (Clock, Diet). Both are also listed in the precache.

## Weight by file: Today (phone, laptop identical)

| File | Raw KB | gzip KB |
|---|--:|--:|
| `assets/app.js` | 465 | 142 |
| `assets/app.css` | 215 | 44 |
| `assets/phone-home.js` | 207 | 65 |
| `assets/phone-home.css` | 76 | 16 |
| `assets/banners/porsche-gold.webp` (default banner) | 62 | 62 |
| `assets/voice.js` | 52 | 17 |
| `assets/banners.js` | 42 | 12 |
| `index.html` | 40 | 10 |
| `todo-widget.js` + `todo-core.js` | 65 | 22 |
| `bhargav-plan.js` | 31 | 9 |
| `laptop-look.css` + `banners.css` | 56 | 12 |
| 12 other widget/core files (calendar, skin, budget, grocery, diet, notes, pledge, ticklog ...) | about 190 | about 62 |

Today ships the laptop CSS and JS to the phone and the phone files to the laptop: both layouts load everything.

## Reads with real data (estimates from the code paths)

Collection reads go through `assets/fscache.js` (`FsCache.get`). Behaviour: the first read of a collection (or any read after 7 days) fetches every document; other opens fetch only documents whose id is on or after (last sync - 14 days) and drop cached ones in that window that no longer exist. A 20 s in-page memo answers repeated asks. Cache lives in `localStorage` per browser, per profile, per collection.

Assumptions for one year of use by one person (label these as assumptions): dailyLogs about 300 documents, workoutLogs about 150, cardioLogs about 80; inside any 14-day window about 10 daily, 5 workout and 4 cardio documents.

| Page | Single-document reads | Collection reads | Warm open (cache, within 7 days) | Cold open / weekly full refresh |
|---|--:|--|--:|--:|
| Hub / Today | 64 operations (43 distinct documents), about 65 with today's workout/cardio docs | none of the history collections; Insights (when opened) adds 3 `FsCache` collections + 6 documents | about 65 (Insights open: about 65 + 25) | about 65 (Insights open: about 65 + 540) |
| Diet | 6 (state, 2 theme docs, appearance, AI key, profile doc) | dailyLogs, workoutLogs, cardioLogs (own profile) | about 6 + 19 = **25** | about 6 + 530 = **536** |
| Training | 17 (settings, exercise meta, today's log docs, theme, diet state, water) | own dailyLogs, workoutLogs, cardioLogs **plus the other person's dailyLogs and workoutLogs** (compare card) | about 17 + 19 + 15 = **51** | about 17 + 2 x 450 + 80 = **~1,000** |

Findings from the paths:
1. A warm open is not free: the 14-day overlap re-reads about 10-25 documents every time even when nothing changed, which alone is over S-4 for Diet and Training. Own writes already patch the cache (`FsCache.patch`), so an overlap of 1-2 days would cover writes from another device.
2. Training reads the other profile's two history collections on open for a card that may not be on screen.
3. Every app page reads `hub/theme`, `hub/theme-accents` and the profile's `appearance` document (3 reads) separately.
4. Today makes 64 read operations (several of them real-time listeners) and about 21 are repeats of a document another widget already read (for example `nourish-diet-v2/state` is read by Today, Training and Schedule; `focusSessions`, `chores`, `todo-shared/tasks` appear in several widgets).
5. Persistence is enabled on most pages (`enablePersistence`), but a `get()` still goes to the server first, so it does not reduce billed reads.

## Top 10 biggest costs

| # | Cost | Size / effect | Where |
|--:|---|---|---|
| 1 | Custom banner HTML with base64 PNGs inside | 1.7-5.4 MB each, 26.3 MB total, and the iframe URL gets `?t=Date.now()` so the browser can never reuse it | `assets/banners/custom/*.html`, `assets/banners.js` line 361 |
| 2 | PNG banner art | 15 files, 21.1 MB total, up to 2.8 MB each for a 200 px tall stage. Test conversions: 2,759 KB -> 317 KB, 1,383 KB -> 120 KB, 317 KB -> 30 KB as WebP quality 80 (about 88-90% smaller) | `assets/banners/*.png` |
| 3 | The Hub script | 465 KB raw / 142 KB gz, 5,778 lines, 364 functions parsed on every open; biggest functions `renderAgendaInto` (298 lines), `nwWire`, `linkSyncTasks`, `renderPhotoWidgetInto` | `assets/app.js` |
| 4 | Outside scripts on every page | Firebase SDK about 163 KB gz (3 blocking head scripts), Lucide about 75 KB gz (Today, Clock, Budget), Chart.js about 71 KB gz (Training, Diet); all estimates | page heads |
| 5 | Hub CSS | 215 KB raw / 44 KB gz in `app.css`, also loaded by Clock (231 KB CSS there); plus `phone-home.css` 76 KB and `laptop-look.css` 31 KB, all shipped to both layouts | `assets/*.css` |
| 6 | Phone home script | 207 KB raw / 65 KB gz; in the profile, `geom` (99 ms at 4x CPU) and `scrollTo` forced layout (136 ms) are the top script costs on Today | `assets/phone-home.js` |
| 7 | Training single document | 367 KB HTML with 280 KB inline JS and 48 KB inline CSS: 97 KB gz must be re-downloaded on every visit because inline code cannot be cached apart from the page; LCP 2.7 s | `gym/index.html` |
| 8 | Today reads | 64 operations on open, about 21 of them duplicates | `assets/app.js`, `*-widget.js` |
| 9 | History re-reads | 14-day overlap on every open, weekly full read of 500-1,000 documents, and the cross-profile read in Training | `assets/fscache.js`, `gym/index.html` line 2396 |
| 10 | Inline app pages | To-do 197 KB, Schedule 204 KB, Diet 236 KB, Budget 177 KB, Clock 155 KB of HTML, mostly inline JS (100-160 KB) and CSS (20-45 KB); every app waits for it all before its picker appears | `apps/*.html` |

Also worth fixing (smaller): `voice.js` (52 KB) and the seven widget/core files load on Today before first paint although they are not part of the first screen; `motion.js` `shown` took 90 ms on Training at 4x CPU; the service worker uses network-first with `cache: 'no-cache'` for every same-origin file, so a repeat visit still pays a round trip (150 ms on 4G) for each of Today's 38 requests and gets no speed-up from the cache; the precache holds 3.7 MB (every app and widget at install) instead of a small shell.

## Recommendations for the new structure

**1. What Today must load (target <= 150 KB raw, about 45 KB gz).**
- Shell HTML plus critical CSS inline or one file: design tokens, nav, Today layout, about 25 KB.
- One small bootstrap module (about 15 KB): auth, one Firestore wrapper with the `core` cache (D-6), router.
- The Today view and only the widgets that are on the first screen (about 60 KB), each reading from **one shared store** so a document is read once, not once per widget. For the cards below the fold, load the widget module when it scrolls into view or on idle.
- Not in Today's first load: voice, Insights, settings and the banner gallery, widget settings, laptop-only CSS/JS on a phone (and the reverse), Lucide, Chart.js, all `*-core.js` files that belong to other apps.

**2. Code-splitting points.** Split at the app boundary (one module per app: Training, Diet, To-do, ...), then inside Today per widget, Insights, Settings and the banner engine. Use native `import()` (no build step needed) and prefetch the next likely module on idle or on pointer-down. Keep a `shared/` layer for tokens, Firestore wrapper, the plan data now in `bhargav-plan.js` (31 KB, loaded by Today, Training, Diet and Pledge) and `theme.js`. Move inline `<script>` and `<style>` out of every `apps/*.html` into cacheable files; this alone makes repeat visits of Training, To-do, Schedule and Diet re-download 100-280 KB less.

**3. Firebase.** Keep one SDK load per page (S-5 holds today). Load it `defer`/async after the first paint and paint from a last-known snapshot kept in `localStorage` (stale-while-revalidate for the UI), so the first screen does not wait for 3 SDK files plus sign-in. Move to the modular v10 SDK (tree-shaken `app`, `auth`, `firestore`; saves an estimated 30-40% of the compat bundle) and self-host or pin it so the service worker can cache it. Do not load the SDK on pages that need no data (Migrate).

**4. Reads (S-4).** One `today` summary document per profile, written by the app that changes the data, or at minimum a shared store that de-duplicates listeners (Today: 64 -> about 25). Cache the three theme/appearance documents in `localStorage` and refresh once a day (-3 reads per app open). Reduce the `FsCache` overlap from 14 days to 2 days and skip the weekly full read when a `lastModified` marker is unchanged. Load the other profile's history in Training only when the compare card is opened.

**5. Icons and charts.** Replace the Lucide bundle (about 390 KB raw) with an inline SVG sprite of the icons actually used (a few dozen, about 10-15 KB). Load Chart.js only when a chart is shown, or draw trend lines as small SVG.

**6. Images.** Use WebP (AVIF where all targets support it) at the size they are shown: about 800 px wide for a 200 px tall banner stage at 2x, target <= 60 KB each (the default banner is already 62 KB WebP). Pull the base64 PNGs out of `banners/custom/*.html` into their own image files, drop the `?t=Date.now()` cache-buster so a banner is downloaded once, set `loading="lazy"` and `decoding="async"` on anything below the first screen, and never fetch gallery thumbnails until the gallery opens. Declare width and height so nothing shifts. Moving 47 MB of banner art to roughly 5 MB also shrinks the repo and every clone.

**7. Caching strategy.** Replace manual `?v=` strings with content-hashed file names. Service worker: cache-first for hashed JS/CSS/images, stale-while-revalidate for HTML, network-only for Firebase. Precache only the shell and Today (target <= 300 KB gz, not 3.7 MB); cache each app on first use; keep banners in a size-capped runtime cache. Fix the 10 listed precache files that do not exist. This turns a repeat open of Today from 38 round trips into 0-1.

**8. Keep honest budgets.** Add the measure script to the rules checker so S-1..S-5 run on every change. Re-baseline once the stub is replaced by a signed-in test account with realistic data; CPU and read numbers above are the lower bound.

## Raw data

`node tools/perf/measure.js --json out.json` writes every number above (including per-file sizes, read paths, and after-profile-pick figures) for each page and viewport.

## First-paint budget (2026-12-17, round 4 baseline; target 8 KB gz per app)

| App | Total KB | View | Engine | Heaviest |
|---|--:|--:|--:|---|
| calendar | 132.9 | 128.5 | 0.5 | sheets.js 19.8, sheets3.js 15.5, strings-ui.js 18.4, engine-links.js 14.9 |
| todo | 109.1 | 104.8 | 0.7 | sheets.js 12.2, sheets2.js 10.0, engine.js 9.9, widget.js 9.4, parse.js 17.4 |
| training | 100.8 | 93.8 | 2.6 | model.js 21.6, widget.js 17.5, sheets-a 11.7, sheets-b 11.1, sample.js (dev) |
| schedule | 87.4 | 83.0 | 0.4 | widget.js 28.3, sheets2 21.7, sheets 14.6, engine-more 15.2 |
| grocery | 85.4 | 79.8 | 1.0 | sheets-b 18.4, widget 14.1, sheets-a 11.1 |
| skin | 79.6 | 74.9 | 0.4 | engine-more 12.7, pages 10.8, sheets-b 10.3 |
| water | 62.8 | 60.3 | 0.5 | engine 9.3, widget 9.4, views 8.1 |
| diet | 49.1 | 42.8 | 1.6 | widget 18.0, model 10.4, widget-views 9.6 |
| chores | 47.1 | 10.6 | 33.6 | engine in first paint |
| notes | 42.8 | 9.6 | 30.3 | engine in first paint |
| pledge | 34.8 | 14.7 | 17.3 | engine in first paint |
| budget | 34.6 | 31.7 | 0.2 | widget 11.2, sheets 9.8, views 8.8, engine 8.6 |

Shared: view code imports engines/insights/defs/home.js (10.8) and training.js (7.6); move to tap.
