# Checks baseline

Today's results of the automatic checks (`tools/check/`, task T-005), recorded **2026-12-13** on commit `c274369`
(the live app, cache `fit-hub-v120`), **before the rebuild**. Full mode: sweep 320 → 2560 px in 40 px steps,
JS errors at 390 and 1440 px, profile Bhargav. Run again with:

```
NODE_PATH=$(npm root -g) node tools/check/all.js --md=docs/CHECKS-BASELINE.md --json=tools/check/baseline.json
```

Most checks fail today: that is expected, the rules are targets for the new structure. Until the rebuild reaches
them, `node tools/check/all.js --baseline=tools/check/baseline.json` passes a check when its number is no worse
than this baseline; O-1, R-1, K-2 and Q-3 stay strict. Run it in the same mode: `--quick` finds fewer sweep
problems (9 instead of 28).

## Headlines

- **Code size:** 21 files over 400 lines (43,664 lines in them); the biggest is `gym/index.html` at 6,011.
- **Duplication:** 502 function names defined in 2+ files, 130 of them helpers (for example `addDays` in 13 files, `esc`, `pad2` and `toast` in 11).
- **Design:** 6,670 hand-written colours and font sizes in 43 files; 173 likely stepper arrows (number inputs with visible spinners on 11 pages; no page hides them).
- **Data:** 721 Firestore path calls in 25 files (target: only `data/`). Opening the Hub costs 62 reads and Training 28 with an empty database (budget 20).
- **Security:** no secrets found (the public Firebase key is also written in `apps/app.js`, `budget.html` and `migrate.html`). 273 HTML writes look unescaped out of 791 (heuristic). The Firebase, Lucide and Chart.js scripts are version-pinned but have no `integrity` hash, and no page has a content security policy.
- **Size:** Today loads 1,471 KB of own code (budget 150); 11 of 12 app pages are over 80 KB (only Checklists, 62 KB, is under).
- **Layout:** Clock scrolls sideways from 720 to 1080 px (up to 364 px too wide) and clips text up to 1320 px; Training clips text at 10 widths; To-Do scrolls sideways at 320 px.
- **Readability:** 53 low-contrast texts (worst: Hub at 1440, 15); 145 controls under 44 px on the first screens at 390 px.
- **Passing:** K-2 secret scan, R-1 cache bump, Q-3 (no JS errors on any of 13 pages at 390 and 1440).
- **O-1 failed during this run:** commit `dbc98cc` (SEC-001) changed `assets/app.js` and `index.html` without regenerating the system map (`hub.md`, `README.md` are out of date). The run before that commit passed.

## Not tested, and known limits

- Offline harness only: empty database, stand-ins for Firebase, Chart.js and Lucide. Errors, clipping and reads that need real data are not seen; real read counts grow with the number of documents.
- Browser checks look at the first screen after picking Bhargav: no pop-ups, other tabs, Anusha's profile or themes. Sweep, contrast, touch and reads cover the 5 configured pages only (Hub, Training, Diet, To-Do, Clock); JS errors and sizes cover all 13 pages.
- C-1, U-2, U-6, D-2 and K-5 are text heuristics. K-5 over-counts concatenation of numbers; U-6 does not judge chevron icons (listed for review). U-2 does not count radius or shadow yet.
- Contrast rows showing "1.00 0px" are zero-size text picked up by `tools/test/contrast.js`, probably not visible.
- `sw.js` lists 10 files that don't exist (for example `apps/diet-habits.js`, `assets/ink.js`, 8 `*-v2.css`); the service worker skips them (noted by R-1).

## Results

| Rule | Check | Result | Headline |
|---|---|---|---|
| A-2 | Line cap | **FAIL** | 21 of 91 files over 400 lines (43664 lines in them) |
| C-1 | Duplicate helpers | **FAIL** | 502 function names defined in 2+ files outside core/ (130 look like shared helpers) |
| U-2 | Design tokens | **FAIL** | 6670 hand-written values in 43 files (hex 3610, rgb/hsl 601, px font sizes 2459) |
| U-6 | No stepper arrows | **FAIL** | 173 likely stepper arrows across 13 pages (heuristic) |
| D-2 | Firestore access outside data/ | **FAIL** | 721 Firestore path calls in 25 files outside data/ |
| K-2 | Secret scan | PASS | 0 possible secrets in 149 text files |
| K-5 | Unsafe patterns | **FAIL** | 273 flagged (eval/new Function 0, unescaped HTML writes 273); 791 innerHTML-style writes in all |
| K-6 | Outside scripts pinned | **FAIL** | 5 of 11 outside URLs have problems; 23 of 23 pages have no content security policy |
| S-1 | Size budgets (S-1, S-2) | **FAIL** | 12 of 13 pages over budget (Today 150 KB, app landing 80 KB) |
| O-1 | Docs regenerated | **FAIL** | 2 of 16 system-map pages out of date; run python3 tools/docs/build_system_map.py |
| R-1 | Cache bump | PASS | 41 files changed since HEAD~1; 0 missing bumps |
| Q-3 | JS errors on load | PASS | 0 distinct JS errors across 13 pages at 390 and 1440px |
| L-3 | Resize sweep (L-3, L-6, X-5) | **FAIL** | 28 page/width combinations with a problem (57 widths 320–2560px, step 40, 5 pages) |
| X-1 | Contrast | **FAIL** | 53 low-contrast texts over 10 page/width runs (profile Bhargav) |
| X-3 | Touch targets | **FAIL** | 145 visible controls smaller than 44px on 5 page/width runs |
| S-4 | Firestore reads on open | **FAIL** | 2 of 5 pages over 20 reads on open (empty test database) |

### A-2 Line cap: FAIL

21 of 91 files over 400 lines (43664 lines in them)

| file | lines |
|---|---|
| gym/index.html | 6011 |
| assets/app.js | 5778 |
| apps/schedule.html | 3490 |
| apps/todo.html | 3394 |
| apps/budget.html | 2734 |
| apps/app.js | 2531 |
| budget.html | 2419 |
| apps/calendar.html | 2167 |
| assets/app.css | 2029 |
| apps/chores.html | 2016 |
| apps/skin.html | 2000 |
| apps/diet.html | 1699 |
| apps/clock.html | 1648 |
| assets/phone-home.js | 1203 |
| assets/voice.js | 932 |
| assets/phone-home.css | 906 |
| apps/pledge.html | 676 |
| assets/banners.js | 671 |
| index.html | 528 |
| gym/gym-v2.js | 426 |
| apps/checklist.html | 406 |

### C-1 Duplicate helpers: FAIL

502 function names defined in 2+ files outside core/ (130 look like shared helpers)

| name | files | kind | where |
|---|---|---|---|
| addDays | 13 | helper | apps/app.js, apps/calendar.html, apps/chores.html, apps/grocery.html, +9 |
| esc | 11 | helper | apps/app.js, apps/checklist.html, apps/diet.html, apps/grocery.html, +7 |
| pad2 | 11 | helper | apps/budget.html, apps/calendar.html, apps/chores.html, apps/clock.html, +7 |
| toast | 11 | helper | apps/app.js, apps/budget.html, apps/checklist.html, apps/diet.html, +7 |
| todayStr | 10 | helper | apps/budget.html, apps/calendar.html, apps/chores.html, apps/schedule.html, +6 |
| daysBetween | 8 | helper | apps/app.js, apps/calendar.html, apps/chores.html, apps/skin.html, +4 |
| escapeHtml | 8 | helper | apps/budget.html, apps/calendar.html, apps/chores.html, apps/clock.html, +4 |
| save | 8 | helper | apps/calendar.html, apps/checklist.html, apps/grocery.html, apps/pledge.html, +4 |
| stored | 8 | helper | assets/banners/custom/01-don-vito.html, assets/banners/custom/02-michael-corleone.html, assets/banners/custom/03-thomas-shelby.html, assets/banners/custom/04-harvey-specter.html, +4 |
| enterProfile | 7 | helper | apps/budget.html, apps/clock.html, apps/schedule.html, apps/skin.html, +3 |
| load | 7 | helper | apps/grocery.html, apps/pledge.html, assets/budget-widget.js, assets/fscache.js, +3 |
| showProfilePicker | 7 | helper | apps/budget.html, apps/clock.html, apps/schedule.html, apps/skin.html, +3 |
| profileDoc | 6 | helper | apps/budget.html, apps/clock.html, apps/schedule.html, apps/todo.html, +2 |
| weekdayOf | 6 | helper | apps/calendar.html, apps/chores.html, apps/schedule.html, apps/skin.html, +2 |
| today | 5 | helper | apps/app.js, apps/checklist.html, apps/pledge.html, assets/app.js, +1 |
| fmtShort | 4 | helper | apps/budget.html, apps/calendar.html, apps/chores.html, gym/index.html |
| otherProfile | 4 | helper | apps/budget.html, apps/schedule.html, apps/todo.html, budget.html |
| rowHtml | 4 | helper | apps/budget.html, assets/grocery-widget.js, assets/todo-widget.js, budget.html |
| setProfile | 4 | helper | apps/app.js, apps/checklist.html, apps/pledge.html, assets/app.js |
| weekParity | 4 | helper | apps/app.js, apps/chores.html, apps/schedule.html, assets/app.js |
| byId | 3 | helper | apps/checklist.html, assets/ticklog.js, assets/todo-core.js |
| clamp | 3 | helper | apps/app.js, assets/app.js, assets/theme.js |
| esc2 | 3 | helper | assets/budget-widget.js, assets/grocery-widget.js, assets/pledge-widget.js |
| fmtDate | 3 | helper | apps/schedule.html, apps/todo.html, gym/index.html |
| formatDate | 3 | helper | apps/app.js, apps/diet.html, assets/app.js |
| monthKey | 3 | helper | apps/budget.html, assets/budget-widget.js, budget.html |
| pad | 3 | helper | assets/bhargav-plan.js, assets/budget-widget.js, assets/todo-core.js |
| recurDate | 3 | helper | apps/budget.html, assets/budget-widget.js, budget.html |
| renderToday | 3 | helper | apps/chores.html, apps/schedule.html, apps/skin.html |
| saveEdit | 3 | helper | assets/budget-widget.js, assets/grocery-widget.js, assets/pledge-widget.js |
| sharedDoc | 3 | helper | apps/budget.html, apps/todo.html, budget.html |
| addDaysStr | 2 | helper | apps/budget.html, gym/index.html |
| ageFromBirthdate | 2 | helper | apps/diet.html, gym/index.html |
| appIconHtml | 2 | helper | apps/app.js, assets/app.js |
| applyProfileColorLive | 2 | helper | apps/app.js, assets/app.js |
| billDueDayNow | 2 | helper | apps/budget.html, budget.html |
| buildSkinDatePlan | 2 | helper | apps/skin.html, assets/skin-core.js |
| categorySpendThisMonth | 2 | helper | apps/budget.html, budget.html |
| chooseProfile | 2 | helper | apps/app.js, assets/app.js |
| choreRowHtml | 2 | helper | apps/chores.html, apps/schedule.html |

_462 more rows: `node tools/check/c1-duplicates.js --verbose`._

- most duplicates per file: assets/app.js 185; apps/budget.html 161; apps/app.js 158; budget.html 157; apps/schedule.html 52

### U-2 Design tokens: FAIL

6670 hand-written values in 43 files (hex 3610, rgb/hsl 601, px font sizes 2459)

| file | hex | rgb/hsl | font px | total |
|---|---|---|---|---|
| assets/app.css | 530 | 192 | 576 | 1298 |
| assets/phone-home.css | 551 | 2 | 179 | 732 |
| assets/laptop-look.css | 149 | 175 | 29 | 353 |
| gym/index.html | 119 | 39 | 183 | 341 |
| apps/todo.html | 91 | 26 | 145 | 262 |
| apps/diet.html | 145 | 7 | 93 | 245 |
| apps/schedule.html | 53 | 30 | 140 | 223 |
| assets/banners.js | 206 | 0 | 0 | 206 |
| assets/phone-home.js | 132 | 1 | 55 | 188 |
| apps/skin.html | 65 | 15 | 94 | 174 |
| gym/gym-v2.css | 85 | 10 | 75 | 170 |
| apps/budget.html | 75 | 4 | 87 | 166 |
| apps/calendar.html | 71 | 10 | 83 | 164 |
| apps/chores.html | 49 | 5 | 110 | 164 |
| apps/diet-v2.css | 67 | 3 | 89 | 159 |
| apps/todo-v2.css | 46 | 20 | 88 | 154 |
| budget.html | 75 | 4 | 69 | 148 |
| assets/banners.css | 98 | 13 | 15 | 126 |
| apps/grocery.html | 56 | 13 | 37 | 106 |
| assets/app.js | 88 | 3 | 5 | 96 |
| apps/clock.html | 32 | 2 | 58 | 92 |
| assets/banners/custom/07-john-wick.html | 75 | 0 | 15 | 90 |
| assets/banners/custom/05-jon-snow.html | 66 | 0 | 15 | 81 |
| assets/banners/custom/04-harvey-specter.html | 63 | 0 | 14 | 77 |
| assets/banners/custom/06-james-bond.html | 62 | 0 | 15 | 77 |
| apps/app.js | 68 | 4 | 4 | 76 |
| assets/banners/custom/03-thomas-shelby.html | 60 | 0 | 15 | 75 |
| apps/clock-v2.css | 32 | 5 | 35 | 72 |
| assets/banners/custom/02-michael-corleone.html | 57 | 0 | 15 | 72 |
| assets/banners/custom/01-don-vito.html | 56 | 0 | 15 | 71 |
| assets/banners/custom/08-rocky-balboa.html | 53 | 0 | 15 | 68 |
| apps/pledge.html | 16 | 4 | 44 | 64 |
| apps/checklist.html | 37 | 1 | 24 | 62 |
| assets/theme.js | 55 | 6 | 0 | 61 |
| assets/schedcats.js | 35 | 3 | 8 | 46 |
| assets/laptop-look.js | 26 | 0 | 0 | 26 |
| migrate.html | 17 | 0 | 7 | 24 |
| assets/budget-widget.js | 16 | 0 | 0 | 16 |
| apps/clock-v2.js | 7 | 3 | 4 | 14 |
| assets/motion.css | 10 | 0 | 0 | 10 |

_3 more rows: `node tools/check/u2-tokens.js --verbose`._

- radius and shadow values are not counted yet (U-2 also covers them); add patterns when design/ exists

### U-6 No stepper arrows: FAIL

173 likely stepper arrows across 13 pages (heuristic)

| page | number inputs | spinner hidden | stepUp/Down | arrow glyphs | chevron up/down (review) | flagged |
|---|---|---|---|---|---|---|
| apps/diet.html | 44 | no | 0 | 0 | 0 | 44 |
| gym/index.html | 38 | no | 0 | 1 | 0 | 39 |
| apps/budget.html | 31 | no | 0 | 0 | 0 | 31 |
| index.html | 10 | no | 0 | 3 | 26 | 13 |
| apps/grocery.html | 12 | no | 0 | 0 | 0 | 12 |
| apps/calendar.html | 7 | no | 0 | 0 | 0 | 7 |
| apps/pledge.html | 6 | no | 0 | 0 | 0 | 6 |
| apps/todo.html | 2 | no | 0 | 4 | 0 | 6 |
| apps/chores.html | 4 | no | 0 | 0 | 0 | 4 |
| apps/schedule.html | 0 | no | 0 | 4 | 0 | 4 |
| apps/clock.html | 3 | no | 0 | 0 | 1 | 3 |
| apps/checklist.html | 0 | no | 0 | 2 | 0 | 2 |
| apps/skin.html | 2 | no | 0 | 0 | 0 | 2 |

- number inputs count only when the page does not hide spinners for both WebKit and Firefox

### D-2 Firestore access outside data/: FAIL

721 Firestore path calls in 25 files outside data/

| file | collection( | doc( | total |
|---|---|---|---|
| assets/app.js | 93 | 90 | 183 |
| gym/index.html | 34 | 55 | 89 |
| apps/pledge.html | 43 | 41 | 84 |
| apps/app.js | 29 | 29 | 58 |
| assets/phone-home.js | 20 | 22 | 42 |
| apps/schedule.html | 20 | 20 | 40 |
| apps/diet.html | 21 | 16 | 37 |
| apps/skin.html | 12 | 11 | 23 |
| migrate.html | 11 | 6 | 17 |
| apps/todo.html | 8 | 8 | 16 |
| apps/calendar.html | 7 | 7 | 14 |
| assets/theme.js | 6 | 8 | 14 |
| apps/grocery.html | 3 | 10 | 13 |
| apps/chores.html | 6 | 6 | 12 |
| assets/ticklog.js | 6 | 6 | 12 |
| apps/budget.html | 5 | 5 | 10 |
| assets/budget-widget.js | 5 | 5 | 10 |
| budget.html | 5 | 5 | 10 |
| apps/checklist.html | 3 | 3 | 6 |
| apps/clock.html | 3 | 3 | 6 |
| assets/calendar-widget.js | 3 | 3 | 6 |
| assets/grocery-widget.js | 3 | 3 | 6 |
| assets/pledge-widget.js | 3 | 3 | 6 |
| assets/waterpantry.js | 3 | 3 | 6 |
| assets/voice.js | 0 | 1 | 1 |

### K-2 Secret scan: PASS

0 possible secrets in 149 text files

- public Firebase web key also written in apps/app.js:1 (allowed by K-2; better read from the config file)
- public Firebase web key also written in budget.html:601 (allowed by K-2; better read from the config file)
- public Firebase web key also written in migrate.html:37 (allowed by K-2; better read from the config file)

### K-5 Unsafe patterns: FAIL

273 flagged (eval/new Function 0, unescaped HTML writes 273); 791 innerHTML-style writes in all

| file | eval/Function | HTML writes | unescaped (heuristic) | flagged |
|---|---|---|---|---|
| assets/app.js | 0 | 99 | 45 | 45 |
| gym/index.html | 0 | 102 | 36 | 36 |
| apps/grocery.html | 0 | 27 | 26 | 26 |
| apps/app.js | 0 | 59 | 24 | 24 |
| apps/diet.html | 0 | 77 | 22 | 22 |
| apps/budget.html | 0 | 59 | 14 | 14 |
| apps/skin.html | 0 | 30 | 13 | 13 |
| apps/todo.html | 0 | 56 | 11 | 11 |
| budget.html | 0 | 53 | 10 | 10 |
| apps/diet-v2.js | 0 | 10 | 9 | 9 |
| apps/schedule.html | 0 | 41 | 9 | 9 |
| assets/phone-home.js | 0 | 34 | 9 | 9 |
| apps/clock.html | 0 | 36 | 8 | 8 |
| apps/chores.html | 0 | 10 | 7 | 7 |
| apps/calendar.html | 0 | 23 | 6 | 6 |
| assets/todo-widget.js | 0 | 13 | 6 | 6 |
| gym/gym-v2.js | 0 | 10 | 6 | 6 |
| apps/pledge.html | 0 | 4 | 2 | 2 |
| apps/todo-v2.js | 0 | 3 | 2 | 2 |
| assets/laptop-look.js | 0 | 3 | 2 | 2 |
| apps/clock-v2.js | 0 | 4 | 1 | 1 |
| assets/budget-widget.js | 0 | 4 | 1 | 1 |
| assets/calendar-widget.js | 0 | 3 | 1 | 1 |
| assets/firebase-config.js | 0 | 1 | 1 | 1 |
| assets/grocery-widget.js | 0 | 5 | 1 | 1 |
| assets/pledge-widget.js | 0 | 4 | 1 | 1 |
| apps/checklist.html | 0 | 3 | 0 | 0 |
| assets/banners.js | 0 | 4 | 0 | 0 |
| assets/banners/custom/01-don-vito.html | 0 | 1 | 0 | 0 |
| assets/banners/custom/02-michael-corleone.html | 0 | 1 | 0 | 0 |
| assets/banners/custom/03-thomas-shelby.html | 0 | 1 | 0 | 0 |
| assets/banners/custom/04-harvey-specter.html | 0 | 1 | 0 | 0 |
| assets/banners/custom/05-jon-snow.html | 0 | 1 | 0 | 0 |
| assets/banners/custom/06-james-bond.html | 0 | 1 | 0 | 0 |
| assets/banners/custom/07-john-wick.html | 0 | 1 | 0 | 0 |
| assets/banners/custom/08-rocky-balboa.html | 0 | 2 | 0 | 0 |
| assets/laptop-widgets.js | 0 | 1 | 0 | 0 |
| assets/notes-core.js | 0 | 2 | 0 | 0 |
| assets/schedcats.js | 0 | 2 | 0 | 0 |

- heuristic: an interpolation counts as escaped only when wrapped in a listed escape function; numbers and fixed text are allowed; .map(...) inside ${} is not judged

### K-6 Outside scripts pinned: FAIL

5 of 11 outside URLs have problems; 23 of 23 pages have no content security policy

| url | problems | files | used in |
|---|---|---|---|
| www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js | no integrity | 30 | apps/budget.html, apps/calendar.html, apps/checklist.html, … |
| www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js | no integrity | 30 | apps/budget.html, apps/calendar.html, apps/checklist.html, … |
| www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js | no integrity | 30 | apps/budget.html, apps/calendar.html, apps/checklist.html, … |
| unpkg.com/lucide@0.468.0/dist/umd/lucide.min.js | no integrity | 8 | apps/budget.html, apps/clock.html, budget.html, … |
| cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js | no integrity | 4 | apps/diet.html, gym/index.html, apps/diet.html (JS), … |
| fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&family=... | ok | 11 | apps/budget.html, apps/calendar.html, apps/checklist.html, … |
| fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=B... | ok | 3 | apps/clock.html, apps/diet.html, apps/todo.html |
| fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&famil... | ok | 1 | apps/clock.html |
| fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144... | ok | 1 | apps/pledge.html |
| fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&di... | ok | 1 | gym/index.html |
| fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap | ok | 1 | index.html |

- SRI exempt (cannot carry a fixed hash): fonts.googleapis.com/css

### S-1 Size budgets (S-1, S-2): FAIL

12 of 13 pages over budget (Today 150 KB, app landing 80 KB)

| page | kind | files | KB | budget KB | result | biggest files (KB) |
|---|---|---|---|---|---|---|
| index.html | Today | 30 | 1471 | 150 | over x9.8 | assets/app.js 466, assets/app.css 216, assets/phone-home.js 207 |
| gym/index.html | landing | 11 | 495 | 80 | over x6.2 | gym/index.html 368, assets/bhargav-plan.js 32, gym/gym-v2.js 31 |
| apps/clock.html | landing | 9 | 419 | 80 | over x5.2 | assets/app.css 216, apps/clock.html 155, assets/ticklog.js 13 |
| apps/diet.html | landing | 10 | 342 | 80 | over x4.3 | apps/diet.html 237, assets/bhargav-plan.js 32, apps/diet-v2.css 23 |
| apps/todo.html | landing | 8 | 278 | 80 | over x3.5 | apps/todo.html 197, apps/todo-v2.css 33, apps/todo-v2.js 17 |
| apps/schedule.html | landing | 7 | 257 | 80 | over x3.2 | apps/schedule.html 205, assets/schedcats.js 20, assets/ticklog.js 13 |
| apps/budget.html | landing | 6 | 209 | 80 | over x2.6 | apps/budget.html 177, assets/ticklog.js 13, assets/theme.js 12 |
| apps/calendar.html | landing | 7 | 180 | 80 | over x2.2 | apps/calendar.html 128, assets/schedcats.js 20, assets/ticklog.js 13 |
| apps/chores.html | landing | 6 | 171 | 80 | over x2.1 | apps/chores.html 140, assets/ticklog.js 13, assets/theme.js 12 |
| apps/skin.html | landing | 6 | 160 | 80 | over x2.0 | apps/skin.html 129, assets/ticklog.js 13, assets/theme.js 12 |
| apps/grocery.html | landing | 6 | 115 | 80 | over x1.4 | apps/grocery.html 84, assets/ticklog.js 13, assets/theme.js 12 |
| apps/pledge.html | landing | 4 | 99 | 80 | over x1.2 | apps/pledge.html 54, assets/bhargav-plan.js 32, assets/ticklog.js 13 |
| apps/checklist.html | landing | 4 | 62 | 80 | ok | apps/checklist.html 37, assets/ticklog.js 13, assets/theme.js 12 |

- static count of what the HTML links; S-4 also reports what the browser actually fetched (including iframes)

### O-1 Docs regenerated: FAIL

2 of 16 system-map pages out of date; run python3 tools/docs/build_system_map.py

| page | state | change |
|---|---|---|
| README.md | differs | +1 / -1 lines |
| hub.md | differs | +162 / -162 lines |

- the generator also reads tools/docs/firestore-trace.json; re-run node tools/docs/trace_firestore.js when data access changes (not checked here)

### R-1 Cache bump: PASS

41 files changed since HEAD~1; 0 missing bumps

| what | state | files |
|---|---|---|
| CACHE_NAME | unchanged (fit-hub-v120), no cached file changed | 0 cached files changed |

- 10 ASSETS entries in sw.js have no file: apps/diet-habits.js, apps/schedule-v2.css, apps/calendar-v2.css, apps/skin-v2.css, apps/chores-v2.css, apps/grocery-v2.css, apps/budget-v2.css, apps/pledge-v2.css, apps/checklist-v2.css, assets/ink.js

### Q-3 JS errors on load: PASS

0 distinct JS errors across 13 pages at 390 and 1440px

| page | width | errors | first errors |
|---|---|---|---|
| index.html | 390 | 0 |  |
| index.html | 1440 | 0 |  |
| gym/index.html | 390 | 0 |  |
| gym/index.html | 1440 | 0 |  |
| apps/budget.html | 390 | 0 |  |
| apps/budget.html | 1440 | 0 |  |
| apps/calendar.html | 390 | 0 |  |
| apps/calendar.html | 1440 | 0 |  |
| apps/checklist.html | 390 | 0 |  |
| apps/checklist.html | 1440 | 0 |  |
| apps/chores.html | 390 | 0 |  |
| apps/chores.html | 1440 | 0 |  |
| apps/clock.html | 390 | 0 |  |
| apps/clock.html | 1440 | 0 |  |
| apps/diet.html | 390 | 0 |  |
| apps/diet.html | 1440 | 0 |  |
| apps/grocery.html | 390 | 0 |  |
| apps/grocery.html | 1440 | 0 |  |
| apps/pledge.html | 390 | 0 |  |
| apps/pledge.html | 1440 | 0 |  |
| apps/schedule.html | 390 | 0 |  |
| apps/schedule.html | 1440 | 0 |  |
| apps/skin.html | 390 | 0 |  |
| apps/skin.html | 1440 | 0 |  |
| apps/todo.html | 390 | 0 |  |
| apps/todo.html | 1440 | 0 |  |

- offline harness: Firebase, Chart.js and Lucide are stand-ins and the database is empty; errors that only happen with real data are not seen

### L-3 Resize sweep (L-3, L-6, X-5): FAIL

28 page/width combinations with a problem (57 widths 320–2560px, step 40, 5 pages)

| page | widths | sideways scroll | clipped text | off-screen text | bad widths |
|---|---|---|---|---|---|
| index.html | 57 | 0 | 0 | 0 | 0 |
| gym/index.html | 57 | 0 | 10 widths, max 3 at 720px | 0 | 10 |
| apps/diet.html | 57 | 0 | 1 widths, max 2 at 320px | 1 widths, max 1 at 320px | 1 |
| apps/todo.html | 57 | 1 (320; up to 9px) | 0 | 1 widths, max 1 at 320px | 1 |
| apps/clock.html | 57 | 10 (720–1080; up to 364px) | 16 widths, max 3 at 1320px | 10 widths, max 9 at 840px | 16 |

### X-1 Contrast: FAIL

53 low-contrast texts over 10 page/width runs (profile Bhargav)

| page | width | low contrast | detail |
|---|---|---|---|
| index.html | 1440 | 15 | lowest 1.13 11.5px; 13 of the listed below 13px |
| apps/todo.html | 1440 | 11 | lowest 2.26 10.5px; 8 of the listed below 13px |
| index.html | 390 | 10 | lowest 2.77 10.5px; 10 of the listed below 13px |
| apps/clock.html | 1440 | 9 | lowest 1.01 17px; 0 of the listed below 13px |
| apps/todo.html | 390 | 5 | lowest 3.02 10.5px; 2 of the listed below 13px |
| apps/diet.html | 390 | 1 | lowest 1.00 0px; 1 of the listed below 13px |
| apps/diet.html | 1440 | 1 | lowest 1.00 0px; 1 of the listed below 13px |
| apps/clock.html | 390 | 1 | lowest 1.96 50px; 0 of the listed below 13px |
| gym/index.html | 390 | 0 |  |
| gym/index.html | 1440 | 0 |  |

### X-3 Touch targets: FAIL

145 visible controls smaller than 44px on 5 page/width runs

| page | width | controls | < 44px | share | examples |
|---|---|---|---|---|---|
| index.html | 390 | 54 | 50 | 93% | button 42x42, button 38x42, button 38x42, button 111x42, button 26x26, a 324x24 |
| apps/diet.html | 390 | 78 | 49 | 63% | button 58x38, button 71x38, button 101x38, button 94x38, button 154x25, summary 210x26 |
| gym/index.html | 390 | 35 | 24 | 69% | button 40x40, button 88x42, button 88x42, button 88x42, button 88x42, button 109x32 |
| apps/todo.html | 390 | 21 | 17 | 81% | button 38x38, button 35x38, button 35x38, button 69x27, input 239x42, button 65x42 |
| apps/clock.html | 390 | 10 | 5 | 50% | button 85x30, button 88x30, button 88x29, button 75x29, button 326x42 |

- counts the first screen after picking the profile; pop-ups and other tabs are not opened

### S-4 Firestore reads on open: FAIL

2 of 5 pages over 20 reads on open (empty test database)

| page | reads | writes on open | budget | result | top-level stores read | files fetched | KB fetched | KB budget |
|---|---|---|---|---|---|---|---|---|
| index.html | 62 | 1 | 20 | over | clock-profiles, todo-profiles, apps, schedule-profiles, todo-shared, profiles | 30 | 1471 | 150 |
| gym/index.html | 28 | 0 | 20 | over | apps, profiles, hub-profiles | 11 | 495 | 80 |
| apps/diet.html | 11 | 2 | 20 | ok | apps, profiles, hub-profiles | 10 | 342 | 80 |
| apps/todo.html | 10 | 0 | 20 | ok | apps, todo-profiles, todo-shared, schedule-profiles, hub-profiles | 8 | 278 | 80 |
| apps/clock.html | 10 | 0 | 20 | ok | apps, clock-profiles, hub-profiles | 9 | 419 | 80 |

- reads are counted per get()/listener in the stub; with real data a collection read costs one read per document

