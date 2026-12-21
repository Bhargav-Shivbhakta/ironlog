# Today verify, first full pass (2026-12-21)

Fresh verifier (P-5), Opus 5.5. Brief: `docs/briefs/app-verifier-brief.txt` with `<app>` = today. The cost rule applies: this is the first check, so every control is compared, not a sample.
Scope: `features/today/`, `features/app.js`, `chrome.js`, `views.js`, `doors/` and `core/ui/`, door `app/index.html`, at commit f5138b3.
Original: `index.html` (home and Today), `assets/app.js`, `assets/phone-home.js` and `assets/laptop-widgets.js`. Mockup: `design/today-mockup.html`.

Evidence is in `/home/claude/work/review/today/`: the probe scripts (`probe.js`, `probe2.js`, `probe3.js`, `offline.js`, `dark-preload.js`), their logs, `rules-check.txt` and the screenshots in `shots/`.
GitHub runs: `ci/tv-a-mxxsojqo`, `tv-b-mxxsomgr`, `tv-c-mxxt3ehn`, `tv-d-mxxtm84t` and `tv-e-mxxtp8cg`. Each snapshot also held other people's uncommitted work from the shared tree (see "Not tested").

## Verdict: FAIL

The engineering under the screen is solid. Pages, dots, swipe, edit mode, the four layouts, the toast with Undo, offline start, nav colours and the privacy of the saved first screen all work.
The screen still fails as a replacement for the old Hub:
- the Add button saves nothing;
- sign out, theme, weather, the laptop shortcuts and most of Settings are gone;
- the banner, the Now thread and the day rings show empty placeholders while the widgets below them have data;
- three of the four Today browser tests are red.

## Fails (what, evidence, smallest fix)

| # | Sev | What | Evidence | Smallest fix |
|---|---|---|---|---|
| 1 | H | **Add saves nothing.** The old Hub's quick add made a real task with a due date, time, priority and Only me / Shared (HUB-011, HUB-076). The new Add sheet has one field and four destination chips. Pressing Add shows "Not saved yet: To-Do arrives in a later build". | `features/app.js:75`; probe 390 and 1440: 2 taps, then that toast | Send Add to the To-Do, Grocery, Schedule and Notes engines, which now exist. Add date, time, priority and Only me / Shared for a task. |
| 2 | H | **No sign out and no create account** (HUB-005, HUB-002). The Account row in Settings toasts "Comes with Settings in a later build". `doors/signin.js` offers sign-in only. DECISIONS:74 makes real sign-up mandatory. | probe SETTINGS lines; `doors/signin.js:2`; signin.js PASS (sign-in itself works) | Make Settings > Account open a sheet with Sign out (Identity `signOut`, which already clears the snapshots). Sign-up or invite as decided. |
| 3 | H | **No theme control (Light / Dark / Auto).** The old Hub had a theme mode (HUB-052). The kit's dark mode is in, but `app/index.html` hard-codes `data-theme="light"` and `color-scheme only light`, and no setting writes it. MEMORY's queue lists this as not done. | `app/index.html:2,6`; grep finds no `data-theme` writer in features/ or doors/ | A "Display and text" sheet with Light / Dark / Auto that writes `data-theme`, saved per device. Drop the `only light` meta. |
| 4 | H | **Most of Settings is dead.** 7 of 8 rows (Account, Sharing, Weather, Notifications, Display and text, About) only toast "later". The old Hub's Settings had working Banner sets and rotation, Links / Automations (master switch, Check now, Recent activity: HUB-062…066), Install app, Voice toggles, the Schedule auto-scroll toggle and app icons (HUB-044). None of these has a reachable control in the new shell. | probe SETTINGS lines (390 and 1440); `features/views.js:30-34` | Port each row to a sheet. The engines exist (Automations runs through `features/integration/hub-rules.js`), so this is UI work. |
| 5 | H | **The banner contradicts the board.** The banner says "Nothing planned yet", "0 blocks" and "Nothing scheduled". On the same screen the Schedule widget shows "0 of 11 done · Wind down Now · 6 min left". The day rings read "0 / — kcal" beside a Diet widget with a 2,161 kcal target. The old stat strip (HUB-035) showed real progress. | `shots/today-1440.png`, `shots/today-390.png`; README parity rows 9, 16, 21, 23, 25 still "Part" | Feed the banner sentence, Now / Then and the day rings from the Schedule, Diet, Water and To-Do read models. |
| 6 | H | **Three of the four Today browser tests are red** (the toast test passes, apart from the outside JS errors in "Not tested"): <br>• today-new-pages: "tap the third dot" FAILs, then the script crashes at the press-and-hold step, so the drag, touch and preset checks never run. <br>• today-new-persist: times out because the gallery preview covers the size buttons (see #7). <br>• today-new.json: 6 of 8 jobs fail at every look and width (stale paths and selectors, and a To-Do page sheet intercepting clicks). | tv-a 3.log and 4.log; tv-b 1.log | Fix #7. Bring the pages test's `spot()` up to date with pages that fill lazily, and rewrite `today-new.json` for today's shell with real tap counts. |
| 7 | M | **The Add-a-widget preview is broken.** After you pick Photos, the preview is a 29 px sliver standing over the Add widget button. | `shots/gallery-photos-390.png`; persist test click intercepted by `.gal-prev .widget` | Give `.gal-prev` the preview's real cell width, and keep it out of the footer and button area. |
| 8 | M | **Laptop shell lost its tools** (HUB-008, 009, 010, 011, 012, 013, 014): no sidebar collapse or double-click refresh (width stays 264), no Ctrl K to Search, no Ctrl Shift N to Add, no full screen or close, no live clock linking to Clock. The home map promises all of them. | probe 1440 lines; `features/app.js:117` (the only key handler is Ctrl Z) | Add the key handlers, brand collapse, the clock and the window buttons to `chrome.js` and `app.js`. |
| 9 | M | **Weather is missing** (HUB-017…024). The Weather row says "Off" and does nothing. The banner shows a mood line ("Rain on the windows") with no weather behind it. The mockup draws a weather line and a weather sheet. | probe; README parity row 10 | Weather engine and sheet, or an owner decision to drop it (P-1). |
| 10 | M | **Search finds only app and widget names.** The placeholder promises "Tasks, meals, notes, events". The suggested "milk" gives "No results for milk", so a suggestion leads nowhere. | probe: "milk" gives no results, "train" gives 2 (app and widget) | Search the engines' indexes, or drop the suggestions until it does. |
| 11 | M | **Developer words on screen (U-10).** Users see "Not saved yet: To-Do arrives in a later build", "Comes with Settings in a later build", "Switching person comes with Sharing" and "Stacks arrive…". The Banner sheet has a hint paragraph under its options: "Pages turn one screen at a time… Banner style, the lights, rotation and replay come…". | probe toasts and banner sheet text | Build the feature or hide the row. Remove the hint paragraph. |
| 12 | M | **Banner sheet is missing replay, sets and rotation** (HUB-034, 059, 060). Only Pages / Long scroll is there. | probe "banner options" | Port the replay, sets and rotation controls (the mockup has scenes, sets, rotation and lights). |
| 13 | M | **Switch person does nothing** (HUB-004): it shows a toast only. | probe "person menu" | Me / partner switch through Sharing. |
| 14 | M | **Some widgets swallow a page swipe.** A horizontal swipe that starts on the Skin widget or the Smart Stack does not turn the page. It does on empty space and on the To-Do widget. | probe3.log: y=450 on skin stays on page 2; probe-c: 3 swipes on the stack stay on page 2 | Let horizontal moves pass through unless the widget really scrolls sideways. |
| 15 | M | **Smart Stack clips its card at 390.** The Diet card's Ate it and Skip buttons are cut off at the bottom. ui-check warns "clipped Diet widget, size M 330>330". | `shots/swipe-390.png`; uicheck-light.log | Stack height should fit the M card, or show the S body in the stack. |
| 16 | M | **Widgets on Today fail ui-check** (the widgets' owners must fix them, but they show on Today): <br>• Daylight 1440, light and dark: Training "Set N options" target 52×23, and "Set 1" / "Set 2" contrast 4.0 and 2.76:1. <br>• Precision 1440, dark: "Ate it" (Diet) at 1.18:1 in one of the two runs; it may be caught mid-animation. | uicheck-light.log, uicheck-dark.log | Training: make the chip 44 px with an ink token. Diet: check the dark "Ate it" fill. |
| 17 | M | **Tap counts over the limit:** add a widget = Edit, Add, pick, Add widget = 4 taps, plus Done (weekly limit 3). Resize, reorder and layouts are each 3, plus Done to leave edit mode. | probe-c JOB lines | Open the gallery straight from a long press or the Add sheet, or mark add a widget as `once` (owner call). |
| 18 | L | **Saved first screen:** the "an ordinary widget is kept" check FAILs. The private widgets are safe (all privacy checks pass), but the Water body was not in the snapshot. | tv-a 5.log | Check that the snapshot waits for the widget bodies. |
| 19 | L | **Speed:** profile.js cannot read "ready" on Today (cold and warm both show "-"). Warm load has 2 long tasks, the worst 99 ms (budget 50). The tab "Today" tap's longest task is 51 ms. | tv-c 3.log | Give Today the `data-ready` signal profile.js reads, and split the warm task. |
| 20 | L | **Calendar shares Schedule's colour** (#5B50E8). The rule is one colour per app. | probe NAVCOLOUR | Owner call: give Calendar its own accent, or confirm it is part of Schedule. |

## What passed (with evidence)

- **Unit tests:** features/today, doors, core/ui and app: 108 pass, 1 skipped. My own breaks all bit:
  - remove keeps the widget: 2 fail;
  - resize ignores the size: 1 fail;
  - a preset drops the leftovers: 1 fail;
  - quickDest Grocery rule changed: 1 fail.

  All restored; `git diff features/today` is empty.
- **Pages and swipe (phone, real CDP touch, probe3):**
  - one page per swipe, both directions;
  - each dot is 16×44 and goes to its page (4, 6, 1);
  - 6 pages at normal text, matching the mockup (F4);
  - press and hold enters edit mode, with the toast "Edit mode: drag, resize or remove".
- **Edit mode at 390 and 1440 (real clicks):**
  - remove: 2 taps, toast "Widget removed" with Undo, Undo restores it (18→17→18);
  - resize S→L through the sheet;
  - Move later reorders;
  - add a widget works;
  - 4 layouts (Balanced, Big picture, Compact, Focus): Compact gives 6 pages with a toast;
  - the phone edit bar is at the bottom with Undo, Redo, Add, Add a page, Layouts and Done, as in the mockup.

  The toast test: 7 s with Undo, pauses on hover, clear of the bars, both Undos work.
- **Navigation takes the app's colour:** for all 12 routes, the Add button and the current nav pill use the app's accent (1440 values in probe-c; the phone + is orange on Diet, `shots/nav-diet-390.png`). Fail #20 is the one exception.
- **Opening apps:** the widget header opens the app in 1 tap.
- **Sign-in screen (signin.js):** the wrong password and no-network messages work.
- **Saved first screen privacy:** no private widget body is in the snapshot, and another account gets neither the painted screen nor the old snapshots.
- **Offline (offline.js on the release build over real HTTP):**
  - the service worker activates;
  - an offline reload and a new offline tab both open Today with all 18 widgets, with no errors.
- **Layout (ui-check, 3 looks × 390/820/1440 × normal and Larger, light and dark):**
  - text13, scroll and tabbar PASS everywhere;
  - overlap shows only warnings (the clipped pages strip, which is intended, and the Diet clip in #15);
  - targets and contrast fail only on the widget items in #16;
  - contrast.js: 0 low at 390 and 1440 (light);
  - js: 0 errors in the ui-check runs.
- **Tap latency (taps.js, dist):** the pressed state shows in 12–23 ms.
- **Size:** the shell is 86 KB gzip (Today budget 150).
- **Privacy and security:** no personal data in the Today files. rules-check's only hit is the fake test password in `doors/doors.test.js:41` (`a@example.test`), a false positive. The made-up names are Alex and Sam.
- **rules-check (`--no-tests`):**
  - P-1 WARN: 5 HUB rows are UNHOMED and wait for the CEO (052 theme mode, 054–056 glass, 058 wallpaper);
  - R-1 and S-1 FAILs are about the old root `sw.js` and `index.html`, not this app;
  - the other FAILs (A-2, C-1, U-2, D-2, K-5, K-6) are repo-wide baselines.

## Control-by-control: the old Hub against the new Today

Key: OK = works in the new shell. MISSING = no control. TOAST = the control exists but only says "later". RETIRED = dropped by a decision in DECISIONS.md.

| Old control (id or label) | New | Status |
|---|---|---|
| Sign in: email, password, Sign in | `doors/signin.js` | OK (firebase build) |
| Create account | none | MISSING (#2) |
| Who's here: B / A buttons | Identity, by sign-in | OK (replaced) |
| `profile-switch` | person menu | TOAST (#13) |
| `signout` | none | MISSING (#2) |
| `mobile-profile` | Settings profile row | TOAST |
| `lap-logo` and `sidebar-toggle` (collapse) | brand | MISSING (#8) |
| Brand double-click to refresh | none | MISSING (#8) |
| `lap-search` and Ctrl K | Search tab and button | Tab OK; Ctrl K MISSING |
| Add task (title bar) and Ctrl Shift N | Add button | Opens, saves nothing (#1); shortcut MISSING |
| Full screen, Close | none | MISSING (#8) |
| `hub-clock` link to Clock | Clock in the sidebar list (no live time) | Part (#8) |
| Weather: toggle, Default location, second city, Change location, GPS, city search, Remove, Cancel | Weather row | TOAST (#9) |
| Nav: Today, Planner, Health, Home, Insights, Settings, Clock | Today, Apps, Search, Settings and Your apps | OK (re-grouped as decided; Insights is a widget) |
| `app-frame-back`, `app-frame-refresh`, `app-frame-profile` | router routes, "Back to Today", Today tab | OK (no frames, as decided) |
| Home Hub link to #today | Today tab | OK |
| `today-banner-replay` | none | MISSING (#12) |
| `widget-edit-done`, `hist-undo`, `hist-redo`, `widget-add-open` | Done, Undo, Redo, Add a widget (bar), Ctrl Z | OK |
| Widget remove badge | `.wbadge.rm` | OK |
| Widget drag handle | drag in edit mode (README #35) | Not proven by me (the pages test crashed first) |
| Widget resize handle | Size S / M / L (W / T on laptop) in the widget sheet | OK (replaced) |
| Widget gear (settings) | the widget sheet's "Show" toggles | OK |
| Header quick-add (+) on the task widget | the To-Do widget's own add | OK (widget's) |
| Widget title opens its app | header link | OK |
| Planner: Add task, Rearrange; Health and Home: Rearrange | Apps page | No rearrange, categories or hide (HUB-040…043): MISSING |
| Insights: `ws-refresh` | Insights widget | Widget's (not checked here) |
| Window look: New look, Classic | none | RETIRED |
| Theme glass: colours, opacity, blur, Reset | none | UNHOMED (CEO) |
| Theme mode, theme gallery | none | MISSING (#3); the gallery is replaced by the 3 looks, with no control to pick a look |
| Banner: All, Originals, Characters, Select all, rotate mode, minutes, Shuffle now | Banner sheet: Pages / Long scroll only | MISSING (#12) |
| `links-master`, `links-run` (Check now) | none | MISSING (#4) |
| `install-btn` | none | MISSING (#4) |
| `timeline-autoscroll-toggle` | Schedule widget sheet | Widget's (not checked here) |
| `voice-toggle`, `voice-ai-toggle`, `jarvis-btn` | none | MISSING (#4) |
| Wallpaper file, Reset to defaults | none | UNHOMED (CEO) |
| Quick add: title, date, time, priority, Only me / Shared, Cancel, Add task | Add: field, 4 chips, Cancel, Add | Part (#1) |
| `widget-add-close`, `theme-gallery-close` | sheet Close | OK |
| Icon picker: Upload, default, Close | none | MISSING (#4) |
| `hub-alarm-dismiss` | Clock ringing sheet (Clock's) | Not checked here |
| phone-home.js: pages, folders, dock, App Library, switcher, wallpaper and the rest (HUB-082…098) | new paged Today | RETIRED (DECISIONS 2026-12-14). Badges (HUB-095): no badge seen on the tab bar |
| laptop-widgets.js: Grocery strip, Pledge meter, activity per person, quick links, cook cards | each app's widget | Widget verifiers' scope |

## Not tested, said plainly

- **Drag to reorder with a real pointer, edge page turn, drop on an empty page:** today-new-pages crashed before these steps.
- **A change made offline surviving a reload offline:** my selector timed out. IndexedDB save itself is covered by the persist unit tests.
- **Long-content pass (30 % longer words, huge lists):** not run.
- **buttons.js on the new door:** not run.
- **Keyboard-only and screen-reader passes:** not run.
- **Visual parity with the mockup by eye:** not redone. It was checked in the 12-17 re-verify (PASS with notes), and I did not repeat it. The mockup's 390 shot shows its control panel, not a phone frame.
- **Outside JS errors (excluded):** in tv-e (later snapshot), `today-new-toast.js` and `doors-open.js` saw "W is not defined" from someone's uncommitted `engines/calendar` work in the shared tree. Earlier runs had 0 errors, so I did not count it against Today.
- **Real Firebase and the emulator:** not used. Everything ran on the dev backend, with Firebase stubbed.
