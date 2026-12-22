# Today confirm re-check (2026-12-22)

Fresh verifier (P-5), Opus 5.5. Brief: `docs/briefs/app-verifier-brief.txt`, cost rule: confirm only. I checked the 20 fails of `today-verify-2026-12-21.md`, the CEO decisions, the later additions, and the automated checks. Areas that already passed were not sampled again.

**Build tested:** a clean git worktree of `main` at **f2ad80b** (`/tmp/wt-today-confirm`), without the shared tree's uncommitted work. Phone checks used real taps (touch) at 390, laptop checks used real mouse clicks and keys at 1440. Everything ran on the dev backend (Alex and Sam, made-up people).

**Evidence** is in `/home/claude/work/review/today-confirm/`:
- probes: `probe.js` / `probe.log` (both widths), `probe-1440.log`, `probe390.js` / `probe390.log`, `doors-paint.js` / `doors-paint.log`, `groc.js`;
- build logs: `build-stub.log`, `build-with-wire.log`;
- screenshots: `shots/`.

GitHub runs: `ci/tc-*` are clean HEAD; `ci/tcs-*` are HEAD plus 3 stub files (see below). Logs are in `/tmp/ci/<name>/`.

## Verdict: FAIL

Today's own fixes nearly all hold: 17 of the 20 items pass by real clicks, and so do the CEO decisions and the later additions.

The fail has three causes.

1. **`main` is broken at HEAD.** Commit 75d50f2 ("Today B … doors open the full app, lazy app-entry") imports two files that were never committed:
   - `features/integration/lazy.js:24` imports `./grocery-wire.js`. That file is untracked in the shared tree, and it imports `features/grocery/family-config.js`, which is untracked too.
   - `tools/release/build.js:72` reads `doors/sdk-pins.js`, which is also untracked.
   - `features/integration/lazy.js:9` loads Training's `pages.css`, also untracked. This is Training's, not Today's.

   The effects at HEAD:
   - The release build fails (`ci/tc-build-rules`: "Could not resolve ./grocery-wire.js"), so nothing can ship.
   - Every Today load throws "Failed to fetch dynamically imported module … grocery-wire.js".
   - The Grocery widget on Today is an empty card, and the Grocery app does not draw (`shots/grocery-head-1440.png`).
   - All four Today browser tests, ui-check `js` and today-shell are red for that error alone.

   With three stub files in place (`ci/tcs-*`: a no-op `grocery-wire.js`, a one-line `sdk-pins.js`, an empty `pages.css`), they all go green.
2. **The quick-add toast covers "Only me" and "Shared" at 390.** Add a task, then open Add again within the toast's 7 seconds. The toast (y 656–708) sits on the "Who sees it" row (y 669) for the whole 3 s I measured. A real tap on Only me is intercepted by `.toast-layer` (`shots/toast-quick-390.png`, `probe390.log`). Cancel stays clear, and an error toast raised inside the sheet goes to the top correctly. At 1440 it is clear.
3. **buttons.js fails on every look and theme for the auto-dark opt-out**, which 7173d5c removed (F5).
4. **Two earlier items are still open:**
   - #16: widget items owned by Training and Diet;
   - #19: the warm long task is 60 ms, against a 50 ms budget.

## The 20 items

| # | Item | Result | Evidence |
|---|---|---|---|
| 1 | Add saves | **PASS** | 390 and 1440: "Call the dentist 4pm" with High and Shared saved a real To-Do task (due 2026-12-22, 16:00 read from the words, priority 3), toast "… added to To-Do" with Undo, Undo removes it. "buy oat milk" goes to Grocery as "Oat milk". |
| 2 | Sign out and create account | **PASS** | Settings > Account > Sign out > Yes leads to "Sign in to Home Hub … Create account". All `hub.*` look keys are gone from localStorage. signin.js PASS. |
| 3 | Light / Dark / Auto | **PASS** | Dark sets `data-theme=dark`. Auto follows the system (dark body `rgb(14,15,16)`). After a reload, theme, color-scheme `dark` and the look stylesheet are on `<html>` before `<body>` exists. Note L1 below. |
| 4 | Settings rows | **PASS** | All 14 rows open a sheet or edit mode at both widths, with no "later" toasts. today-settings.js PASS. |
| 5 | Banner against the board | **PASS** | Banner "2,161 kcal left · Protein 0 / 112 g", rings "Eat 0 / 2161 kcal · Move 0 / 16 sets · Water 1.3 / 2.5 L". These match the Diet and Schedule widgets, and there is no "Nothing planned" or "— kcal". |
| 6 | The four Today browser tests | **FAIL at HEAD** / PASS with stubs | HEAD (`ci/tc-browser`): pages, persist and toast fail only on the grocery-wire JS error; persist also fails "a corrupt saved record falls back". The jobs file passes 13/13. With stubs (`ci/tcs-browser`): pages, persist, toast and today-shell all PASS, and jobs 13/13 + 6/6. |
| 7 | Gallery preview | **PASS** | Photos preview is 334×211 at 390 and 380×211 at 1440, clear of "Add widget", which takes a real click. |
| 8 | Laptop shell | **PASS** | Brand collapses the sidebar 264 → 88 → 264. Ctrl K goes to Search with the cursor in the box. Ctrl Shift N opens Add. Full screen enters full screen. Close shows "The browser keeps this tab open…". The clock ticked 3:44:33 → 3:45:00 and opens #clock. |
| 9 | Weather | **PASS** | With a stand-in server: switch, Change location, city search, pick, then 64° Sampletown, a 5-day forecast, default, refresh, second city and units (`shots/weather-390.png`). Note L3. |
| 10 | Content search | **PASS** | Typed with real keys: "oat milk" kept, and finds the shopping line. "quokka" typed with no delay is kept and finds the Budget item ("Quokka lamp · Expense · $42.00"). The "milk" suggestion gives 5 results. |
| 11 | Developer words | **PASS** | No "later build / arrives / comes with" on any screen, sheet or toast seen. |
| 12 | Banner replay, sets, rotation | **PASS** | Every look has Replay. Daylight adds "Sky lights in the mix" (4 scenes, Keep only one), "Change the sky" (time of day / every open / once a day / every few minutes) and Shuffle now. Other looks get one line pointing to Daylight. |
| 13 | Switch person | **PASS** | Off by default, and the person menu is hidden. Turned on: the person menu leads to Sam, Today becomes "Showing Sam's day" with Sam's blocks and tasks, and "Back to me" returns (`shots/switch-sam-390.png`). |
| 14 | Swipe on Skin and the Smart Stack | **PASS** | CDP touch at 390. On Skin: page 5 → 6 → 5. On the Smart Stack: page 1 → 2 → 1. |
| 15 | Smart Stack clip at 390 | **PASS** | Stack cards skin, todo and clock are 211 px with no button cut off. ui-check 390 has no Diet clip warning; the remaining "clipped Diet widget M 330>330" warnings are at 820 in the grid. |
| 16 | Widget items on Today | **FAIL** (owners: Training, Diet) | ui-check, clean and stub runs, 1440 Daylight: Training "Set N options" 52×23 target, "Set 1" 4.39:1 (light), "Set 1" 4.00:1 and "Set 2" 2.76:1 (dark). Diet "Ate it" 1.18:1 (dark, Precision 1440) and 1.00:1 in the light jobs runs. |
| 17 | Add a widget in ≤ 3 taps | **PASS** | Edit, Add a widget, + gives "Photos widget added" with Undo, 3 taps at both widths. Picking a size through the preview is 4 taps (an optional route). |
| 18 | Saved first screen | **PASS** | snapshot-privacy.js PASS at HEAD, including "an ordinary widget is kept". |
| 19 | Speed | **FAIL** (L) | profile.js now reads ready: phone cold 1.92 s, warm 0.29 s; laptop 1.90 / 0.24. Warm long tasks: phone 4, worst 61 ms; laptop 3, worst 60 ms. Budget 50 ms. taps.js crashed on the page CSP (`unsafe-eval` in its waitForFunction), which is a tool fault. |
| 20 | Calendar colour | **PASS** | DECISIONS:219: Calendar keeps Schedule's colour. Both are #5B50E8. |

## CEO decisions and later additions

| Item | Result | Evidence |
|---|---|---|
| Switch person off by default, real when on | **PASS** | #13 |
| Glass colour, opacity, blur, wallpaper, photo | **PASS** | Glass theme: colour #3355aa, opacity 11 → `rgba(255,255,255,0.11)`, blur 22 → `blur(22px)`, all painted. Wallpaper "sunrise", then an uploaded photo becomes `custom` with a JPEG data URL (`shots/glass-*.png`, `wallpaper-photo-*.png`). |
| Colour presets | **PASS** | 50 theme presets in More themes (picked p-Crimson-light). 8 matched pairs: one tap set both colours (mine #ad7b20, Sam's #b25c78), "Colours saved". |
| Partner may change only the colour field (rules emulator) | **PASS** | `ci/tc-build-rules`: 202/202, including "your own colour always; theirs only as far as their switch: the colour field and nothing else" and "with their colour switch on, the partner still cannot change any of their Today records". |
| Look syncs per account, device copy only the cache, sign-out clears it | **PASS** | After the changes, the account's `settings/look` holds theme dark and wallpaper custom, `settings/look-photo` holds the photo, and `lookOwner` is dev-me. Sign-out removes every `hub.*` look key (#2). |
| Free-form voice through aiRun, AI-off state | **PASS** | With no server: the switch is disabled and the sheet says "AI is off: there is no AI key yet. Use the phrases below." With a server, free-form on: "could you put ring the plumber…" sends `aiRun {task:"command.interpret"}` and adds "ring the plumber tomorrow" to To-Do. When the server refuses: "AI is off: there is no working AI key." |
| Theme before paint on every door, with color-scheme | **PASS** | Built doors (stub build): all 10 (Today, Budget, Chores, Diet, Grocery, Pledge, Schedule, Skin, To-Do, Training) have `data-theme=dark`, the saved look, color-scheme `dark` and theme-color `#000000` before `<body>`. |
| Household invite, join, remove, leave | **PASS** | Remove Sam gives "Removed". Invite shows code DEMO1234 with Copy. Leave gives "You left the household". Joining with the code gives "Joined" with Sam back. Note L2. |
| Automations controls | **PASS** | Master switch true → false, Pause for today false → true, Check now "Everything is up to date", 134 mode buttons, a mode change sticks. |
| Weather | **PASS** | #9 |
| Laptop shell | **PASS** | #8 |
| Content search incl. Budget, no dropped letters | **PASS** | #10 |
| Swipe on Skin and the Smart Stack | **PASS** | #14 |
| Add a widget in ≤ 3 taps | **PASS** | #17 |
| Quick-add toast never covers Cancel or Only me | **FAIL** | 390: covers Only me and Shared (see Verdict 2). 1440: clear. |
| Shell within the release budget | **FAIL at HEAD** / 87 KB with stubs | HEAD: the build does not run (Verdict 1). With stubs: "shell … 316 KB raw / **87 KB gzip**, 34 files + the page" (Today S-1 budget 150 KB). Widget budget: 4 of 13 apps over 8 KB, 0 over their recorded debt (Training 16.1 KB is known). |

## Automated checks

| Check | Clean HEAD (`ci/tc-*`) | HEAD + 3 stubs (`ci/tcs-*`) |
|---|---|---|
| Unit (features/today, doors, core/ui, features/*, local) | 374/375. The 1 fail is Training's `features/integration/training-weight.test.js` ("380 380") | — |
| ui-check, 3 looks × 390/820/1440 × Larger, light | FAIL: js (grocery-wire) + #16 | FAIL: #16 only (Training Set chip) |
| ui-check, same, dark | FAIL: #16 | FAIL: #16 (Training Set chip, Diet "Ate it" 1.18:1) |
| buttons.js app/index.html | light+dark in one run: TIMEOUT at 40 min | see below |
| snapshot-privacy.js | PASS | PASS |
| signin.js | PASS | PASS |
| today-new-pages / persist / toast | FAIL (JS error; persist also "corrupt saved record") | PASS / PASS / PASS |
| Tap counter (ui-check --jobs today-new.json, today-settings.json, 3 looks × 390/1440) | jobs 13/13 and 6/6 in every look; page FAILs as above | jobs 13/13 and 6/6; max daily 2 (limit 2) |
| today-shell.js / today-settings.js | FAIL (JS error) / PASS | PASS / — |
| Release build + budgets | FAIL (cannot resolve) | PASS, shell 87 KB gzip |
| Rules emulator | 202/202 PASS | — |

**buttons.js** (stub snapshot, split runs `ci/tcs-btn-{light,dark}-{390,1440}`, 3 looks each): **FAIL**.
- Targets: 0 below target, except at 1440 Daylight light: Training's disabled "Set 1 done" tick, white on #B7BBC1, 1.93 (#16).
- All 4 runs fail "auto-dark opt-out: MISSING": the door's `meta[name=color-scheme]` is now `light`, no longer `only light`. Commit 7173d5c (`doors/look-boot.js:19`, `app/index.html`) writes `light` or `dark`, so in Light the browser's forced dark (Chrome on Android) may re-colour the page. That is F5.

## Fails to fix (smallest fix, owner)

| # | Sev | What | Smallest fix | Owner |
|---|---|---|---|---|
| F1 | H | HEAD imports uncommitted files, so the build fails and Grocery is broken on Today | Commit `features/integration/grocery-wire.js` (+ its test), `features/grocery/family-config.js` and `doors/sdk-pins.js`, or take the imports back out of 75d50f2. Training: commit `features/training/pages.css` (and the pages it styles), or drop `'pages'` from `lazy.js:9`. | Lead / Grocery B / doors builder / Training |
| F2 | M | Quick-add toast covers "Only me" and "Shared" at 390 when Add opens while a toast is up | Re-place the toast when a sheet opens (not only when a toast is raised), so it moves above the sheet's controls; or close the earlier toast when Add opens. | Today |
| F3 | M | #16 widget items on Today | Training: "Set N" chip at 44 px with ink tokens. Diet: the "Ate it" fill and label in dark (and the 1.00:1 light reading in the jobs runs). | Training, Diet |
| F5 | M | buttons.js: no auto-dark opt-out in Light (`color-scheme: light`, not `only light`), from 7173d5c | Write `only light` when the look is light (look-boot.js and settings-prefs `apply()`), `dark` when dark. That keeps form controls right and stops forced dark. | Today / doors |
| F4 | L | #19 warm long task 60–61 ms | Split the warm-start task. Fix taps.js for the CSP (no string `waitForFunction`). | Today / tools |

**New, Low (not in the 20):**
- **L1:** switching the theme live leaves `meta[name=color-scheme]` at `light` until the next reload. `features/today/settings-prefs.js` `apply()` sets only `theme-color`, so date and time inputs stay light in a dark sheet.
- **L2:** with a full household, "Invite someone" is still offered. It answers "That cannot be done right now." (real `household.full` comes back as failed-precondition) or "Too many tries. Wait a while." (dev backend). It should say the household is full, or the button should be hidden.
- **L3:** in the weather sheet at 390, "Rain 40 %" wraps with "%" alone on the next line.
- **L4 (not Today's):** `app/tmp-trn-dark.html` is tracked and copied into dist.

## Not tested, said plainly

- Real Firebase, real devices and Safari. Everything ran on the dev backend with Firebase stubbed; household, AI and weather used stand-in answers.
- The Diet card inside the Smart Stack at 390: at the hour of the test the stack showed skin, todo and clock, not Diet.
- Install app (no install prompt in headless Chromium), Notifications beyond opening the sheet, and App icons upload.
- "Another account's look is never carried over" in a browser. It is covered by `look-sync.test.js` (passes), and I did not repeat it.
- Keyboard-only and screen-reader passes.
