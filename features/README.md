# App shell and Today (Body slice, stage B1)

Built beside the live app: nothing in `index.html`, `apps/`, `gym/`, `assets/`, `sw.js`, `design/kit/` or `core/ui/` was touched.
Where it lives (06-structure.md): door pages in `app/` (the site root `index.html` is still the live app; at cut-over `app/index.html`
becomes `/index.html` and `app/<door>/` becomes `/<door>/`), boot in `doors/`, screens in `features/`, the router in `core/router/`, the device
store in `core/kv/`. Pages use relative paths, so they run from any folder.

## Run

```
node --test "core/**/*.test.js" "data/**/*.test.js" "engines/**/*.test.js" "features/**/*.test.js" "doors/**/*.test.js"   # 275 tests, 1 skipped (emulator)
export NODE_PATH=$(npm root -g)
node tools/test/ui-check.js app/index.html --widths 390,820,1440 --larger --no-toast                       # 3 looks x 3 widths x Larger text
node tools/test/ui-check.js app/index.html --widths 390,820,1440 --jobs tools/test/jobs/today-new.json    # 8 click jobs at 3 widths
node tools/test/today-new-pages.js        # pages, dots, swipe, edit, presets, tablet, laptop (LOOK=almanac to run one look)
node tools/test/today-new-persist.js      # IndexedDB: layout per size class survives a reload; kv contract in a real browser
node tools/test/today-new-toast.js        # toast standard and placement on phone and laptop
WIDTHS=390,1440 node tools/test/buttons.js app/index.html   # button colours from pixels; scenes: rest, quick, banner, edit, wset, gallery, paywall
```

## What exists

| Piece | Where |
|---|---|
| Device store on IndexedDB (same interface as `data/sync/kv.js`; falls back to memory and says so in `degraded`) + one contract run on both | `core/kv/` |
| Hash router: plain `#name?key=value`, one route table, guards, `back()` = top sheet, then screen, then landing | `core/router/` |
| Ten doors: Today and the nine apps, each an entry page of 22 lines + `doors/boot.js` (reads `data-door`) | `app/`, `doors/doors.config.js`, `doors/door.js` |
| Shell chrome: the approved navigation (design/nav-mockup-v2.html): laptop sidebar / icon rail, phone tab bar, top bar, edit bar, page dots; markup first paint, behaviour after it | `features/chrome.js` (markup), `design/kit/shell.css` (first-paint layout), `features/shell.js` (rail, folding, highlight, tooltips, keys, clock, weather), `features/nav.css` (motion, Search, menus; lazy), `features/chrome-tools.js` (Today's top-bar tools), `features/app.js` |
| Search (Spotlight overlay on the laptop, full screen on the phone; tokens, Top Hit add, answer card) and the profile menu / account sheet / Help | `features/search-view.js` over `features/search.js`; `features/nav-menu.js`; the product name in `core/brand.js` |
| Today: layout model (pure), saved per size class, pages, swipe, edit drag, sheets, units, 19 placeholder widgets | `features/today/` |
| Today CSS: the mockup rules the kit does not hold (pages, dots, layouts sheet, banner, Now, rings, board) | `features/today/today.css` |

Wiring on the core: `core/bus` (route.changed, profile and household events re-draw), `engines/time` (banner greeting, date, weekday, day change),
`core/identity` (real engine on `doors/dev-backends.js`; names Alex and Sam are made up), kit `core/widgets` (registry, frame, states), `core/ui` (sheet, toast, icon, size).

## Stubbed (marked PLACEHOLDER in the code)

- Widgets: the 19 kinds register a placeholder body in the kit registry (`features/today/catalog.js`); real ones come with B3, B5, B6.
- Banner sentence, Now, day rings, Smart Stack, evening review, shared strip, This week show empty states (no invented data).
- Sign-in and household: `doors/dev-backends.js` (Alex, Sam). Purchases: `devOwned` (every released app is open; `?own=none` locks Budget and Pledge to show the locked "Get" state).
- Quick add chooses the destination by the old rules but saves nothing yet ("Not saved yet" toast).

## Not done (see the parity list)

Banner art (day thread, sun arc, sky), weather and its sheet, Ask or add with AI, real Search, Settings rows, paywall sheet content, manifests,
service worker, Firebase, dark theme for Training (kit has none), the laptop panel opening over the board under 1360 px (a recommendation, not approved).

## Parity: approved Today mockup (`design/today-mockup.html`) vs the new shell

Legend: **Done** = works and is tested; **Part** = shown, behaviour partly missing (what is said); **No** = not ported yet (why).

| # | Mockup control or behaviour | New | Test |
|---|---|---|---|
| 1 | Look switch (Quiet precision, Almanac, Daylight) | Done: `data-look` on `<html>` or `?look` is followed live | ui-check 3 looks |
| 2 | Text size (Larger text) re-deals pages | Done | pages test, ui-check `--larger` |
| 3 | Device switch phone / tablet / laptop | Done by real width: compact < 600, medium < 1024, expanded, large ≥ 1440 | ui-check 390/820/1440 |
| 4 | Time switch (7:40, 17:50, 19:10, 22:15) | Done by the real clock through the Time engine (greeting band, Suggested now, evening review) | units tests |
| 5 | Plan switch Free / Paid (AI in Ask or add) | No: AI is paid and later | |
| 6 | Today: Pages / Long scroll | Done as a device preference in Banner options (default Pages) | pages test |
| 7 | Reset sample data | n/a (mockup tool; no sample data here) | |
| 8 | Banner: date, greeting by time band, name | Done (Quiet precision, Daylight as text; Almanac masthead) | units tests |
| 9 | Banner: one-sentence summary | Part: fixed "Nothing planned yet" until engines feed it | |
| 10 | Banner: weather and mood line, weather sheet (HUB-017…024) | Part: mood line yes; weather and its sheet No (no weather engine yet) | |
| 11 | Banner art: day thread, sun arc, sky canvas, Daylight hero rings | No: art and the thread need the schedule and a canvas port | |
| 12 | Switch person (avatar) | Part: button and menu role, toast "comes with Sharing" (it does nothing in the mockup either) | |
| 13 | Edit button (banner and top bar) | Done | jobs, pages test |
| 14 | Banner options sheet: style, lights, rotation, shuffle, replay | Part: sheet opens with the Pages / Long scroll choice; the art choices need the art | jobs |
| 15 | Panel toggle (laptop) | Done, remembered per device; the open-over-board under 1360 px is not built | |
| 16 | Now card (progress line, button, Then rows) | Part: card and frame; text is a placeholder, no button, no Then rows | |
| 17 | Widget grid: S / M / L, W / T on tablet and laptop, 4 / 8 / 12 columns | Done (4 / 8 at 640, 12 at 1100 as in the mockup; the kit itself now steps at 640) | ui-check |
| 18 | Widget header opens the app (44 px link) | Done: in the Today door it opens the app's landing in place; in an app door it goes to that door | jobs |
| 19 | Widget states: loading, empty, error + Retry, locked + Get | Done (kit frame); Get opens a simple sheet | persist, jobs |
| 20 | One-tap actions inside widgets, widget bodies, their Undo toasts | No: placeholders; real widgets are B3, B5, B6 | |
| 21 | Day rings card | Part: concentric rings drawn, values empty | |
| 22 | Smart Stack: three kinds by time of day, dots, vertical swipe | Done on placeholder bodies | units tests |
| 23 | Evening review (evening, night) | Part: card; no counts, no "Move to tomorrow" | |
| 24 | Shared with partner strip (4 cards) | Part: four empty cards, partner name from Identity | |
| 25 | This week card | Part: empty bars | |
| 26 | Pages: one page per swipe, spring back under half, flick, rubber band, trackpad, Reduce motion | Done | pages test |
| 27 | Page dots as one 44 px slider: tap, scrub, arrows, Home / End, Page Up / Down, aria | Done | pages test |
| 28 | Pages fit one screen at any text size; later pages show no top tools | Done | pages test |
| 29 | Tablet pages; laptop one board with no pages | Done | pages test |
| 30 | Press and hold (0.55 s) enters edit mode, toast | Done | pages test |
| 31 | Edit: quiet outline, remove badge outside the corner, tap widget opens its sheet | Done | jobs, persist |
| 32 | Edit bar: Undo, Redo, Add, Add a page, Layouts, Done; on the phone in the tab bar place | Done; Ctrl / Cmd + Z also | pages, toast tests |
| 33 | Widget sheet: Size, Move earlier / later, Page (1…n, New), every "Show" setting (toggles, choices, values), Make it a stack, Remove | Done; settings stored per widget on the device; "Make it a stack" Part (toast only); "Change" values Part (toast) | pages, jobs |
| 34 | Add a widget: search, Suggested now, Widgets by app, S / M / L preview, Add (Photos several times) | Done | persist, jobs |
| 35 | Drag to reorder; to the edge to turn the page; drop on an empty page | Done | pages test |
| 36 | Add a page, empty page with Add a widget, Remove page | Done | pages test |
| 37 | Four layouts (Balanced, Big picture, Compact, Focus), keep every widget, one Undo step | Done | layout and Today unit tests, pages test |
| 38 | Layouts kept per size class | Done, in IndexedDB (laptop and large share one until W-OPEN-1) | persist test |
| 39 | Toast: 7 s with Undo, pauses on hover and focus, above the bars, clear of sheets | Done (kit toast + placement) | toast test, jobs |
| 40 | Add button and Add sheet (field, four destinations, rules) | Part: sheet and rules; saving not wired; no live "where it will go" result, no AI | jobs |
| 41 | Navigation v3 (CEO approved 2026-12-22): phone bar Today · Apps · Search · Profile; laptop sidebar (logo slot, clock + weather, Today, Search Ctrl K, folding groups from the Apps categories, profile menu) and 60 px icon rail; Get on apps not owned; no New button | Done | tools/test/nav-check.js, tabbar check |
| 42 | Apps view (grid of owned, More apps with Get) | Done | jobs |
| 43 | Search view | Part: searches app and widget names; tasks, meals, notes, events join with their apps | jobs |
| 44 | Settings view (profile, Household, Today, General) | Part: rows present, only Edit Today and Banner options act; the rest toast "later" | jobs |
| 45 | Paywall sheet (price, bundle) | Part: simple sheet; purchases are B7 | |
| 46 | Top bar takes title and tools when scrolled | Done for scrolling screens | |

Kit changes made in the second pass (CTO-approved, kit builder finished): the grid step is 640 in `design/kit/widgets.css`, `core/ui/size.js` (and its test) and `docs/design-system/layout.md`;
`.sheet-body` got `grid-template-columns:minmax(0,1fr)` (the settings sheet was 32 px too wide at 390 and clipped "Large" and the toggles; the same fix is in `design/today-mockup.html`).
The kit's generic `.stack` (list inside a widget) clashes with the mockup's Smart Stack, so the Smart Stack is `.sstack` here.

## Agreed changes (CTO) and second-pass fixes

| # | Item | Status |
|---|---|---|
| A1 | Router in `core/router`, doors in `app/` | Agreed |
| A2 | Smart Stack is `.sstack` | Agreed |
| A3 | Expanded layout is also used on large screens until W-OPEN-1 | Agreed |
| A4 | Pages / Long scroll is a device setting (Banner options sheet and Settings row) | Agreed |
| A5 | Remove / Add toasts keep Undo (toast standard: 7 s with Undo) | Agreed |
| F1 | Precision: day thread, no Now card, Day rings beside it on laptop; Almanac: masthead with sun arc, Week line (ISO week), Now card; Daylight: sky and hero rings, own Now card. Empty states keep the real structure (thread, bar, button) so page counts equal the mockup | Done; sunrise and sunset (7:58, 15:52) and the weather line are placeholders until the weather and place engine exists |
| F2 | Widget header names as the mockup (Calendar, Training, Notes, Shortcuts; Cooking, Ticks at S) | Done |
| F3 | Search suggestions (milk, dentist, dal, packing), "N results", mockup placeholder; Apps and Settings rows as the mockup (Weather row is a placeholder) | Done |
| F4 | Page counts as the mockup: 6 at normal text, 8 at Larger text (Daylight 6); presets 6 (Larger: Balanced 8, Big picture 9, Compact 8, Focus 8; Daylight 6) | Done, asserted in `today-new-pages.js` |
| F5 | Real touch swipe tests (CDP touch events) | Done in `today-new-pages.js` |
