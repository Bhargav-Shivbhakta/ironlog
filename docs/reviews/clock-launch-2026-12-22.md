# Clock: launch check of the lines not checked before (A3, A6, A9, A11, A15), 2026-12-22

Fresh verifier (P-5), Opus 5.5. Brief: `docs/briefs/app-verifier-brief.txt`; goals: `docs/LAUNCH.md`.
Code: a clean worktree of HEAD `d5f0fcd` (`/home/claude/work/wt-launch3`), because the shared tree holds other people's uncommitted work.
Only A3, A6, A9, A11 and A15 were checked. The other lines passed before (`docs/reviews/clock-verify4-2026-12-21.md`).
I did not change app code and did not commit anything.

Evidence is in `/home/claude/work/review/launch3/`: screenshots `*.png`, local logs `*.txt`, scripts `scripts/`, and the GitHub runs `l3-*/`.
The local browser lock was busy with other builders, so most browser runs went to GitHub (`tools/ci/submit.js`). Every one used real Playwright clicks or real key presses.

## Verdict: FAIL (A6, A9, A11, A15)

| Line | Result | Short reason |
|---|---|---|
| A3 Phone and laptop | **PASS** | At 1440 Clock opens as a full-width page with the whole app |
| A6 Accessible | **FAIL** | Keyboard focus drops to the page body after Enter on the Timers, Focus and Stopwatch tabs |
| A9 Sharing | **FAIL** | A view-only partner is offered "+ Reminder", Remove city, a map tap that adds a city, and Stopwatch. Saving writes. The rules emulator passes. |
| A11 Offline | **FAIL** | The page opens offline, but the sheets and the alarm tones do not load unless they were used online first. Sync was not proven. |
| A15 Best in class | **FAIL** | Competitors still win in several places (list below) |

## A3: PASS
- At 1440, the Clock route (`app/index.html#clock`) fills the content area: 1168 px beside the 272 px sidebar, `scrollWidth` 1440, no phone frame. It draws the Wide widget (1104 px wide) with the hero time, World, Focus today, and the 4 tabs. Evidence: `door.txt`, `door-clock-1440.png`.
- The whole app can be reached from the page:
  - World time and World map
  - "+ Reminder" and All reminders (the Clock sheet, with More, Settings, Sleep and wake, History and Insights)
  - Timers, Focus and Stopwatch
- At 390 the phone layout is used (L widget). 0 JS errors.
- Note: at 1440 about 40% of the page under the widget is empty. It is not a fail.

## A6: FAIL
| Check | Result | Evidence |
|---|---|---|
| Screen-reader labels (Chrome accessibility tree, CDP `getFullAXTree`) | 390: 14 controls, **0 without a name**. 1440: 30 controls, 0 without a name. Landmarks: main, navigation, banner, and region "Clock widget, size W". | `l3-probes-*/2.log` |
| Reading and Tab order | Clock > World time > Reminders > Timers > Focus > Stopwatch > Reminder > All reminders > Back to Today, top to bottom | same |
| Focus ring | Visible, a blue 2 px ring | `focus-grid.png` |
| Enter / Escape on sheets | World time and All reminders: Enter opens, focus moves inside, Tab stays inside (30 presses), Escape closes, and focus returns to the opener. 390 and 1440. | `l3-keys-*/1.log` |
| Core job by keyboard only | Tab to "+ Reminder", Enter (focus lands on "New reminder"), Tab ×37 to Save, Enter. Toast "Reminder set 07:00 · Undo", and the reminder is listed. | `l3-keys-*/2.log` |
| **Focus lost** | Enter on the **Timers**, **Focus** or **Stopwatch** tab moves focus to `<body>`. The next Tab goes back to "World time" at the top. Seen at 390 and 1440. | `l3-focus-*/1.log` |
| Reduced motion | With `reduce` on: no animation runs on any sheet that opens. On the ringing screen the bell's `ringing` animation is `none`. Control run with reduce off: `ringing 1200ms ×Infinity`. | `l3-ring2-*/1.log` |

**Fix:** after a tab switch redraws the widget, move focus back onto the selected tab (or keep the tab element and do not replace it). That is the ARIA tabs pattern.

## A9: FAIL (screens), PASS (rules)
How I tested: Today at 1440 and 390 with `?widgets=clock:L&partneredit=0`, Switch person on, viewing Sam. The bar says "Showing Sam's day. You can only view it." Every write to the store was counted.
- The Clock widget shows **no view-only note** and still offers "+ Reminder". Clicking it opens "New reminder". **Save writes `create alarms` to `users/sam/alarms/…`** (the dev store accepted it). The same happens at 390 (`vo4.txt`, `vo5.txt`, `vo-clock-1440-newrem.png`).
- Other controls offered to the view-only partner (`vo2-clock-pledge.txt`):
  - Stopwatch Start writes `create settings`.
  - "Remove Shanghai" in World time writes `create settings`.
  - The world map tap writes, and throws an uncaught **"That is private to them."**
- The cause: `features/view-only.js` guards only To-Do, Up next and Notes (`NEEDS`, line 9). Clock is not covered.
- **Rules emulator (GitHub, `l3-rules-*`): 202/202 pass.**
  - `alarms` and `focusSessions`: the partner reads at view and is denied writes at view (`kinds` test, entries 42 and 44).
  - `clockLog` is never shared (test 121).
  - `reminders` and `settings`: owner only (61, 55).
  - In production, the rules would refuse the writes above. The screens should not offer them.
- **Fix:** add Clock to the view-only guard (strip `ck.al.*`, `ck.tm.*`, `ck.fo.*`, `ck.sw.*`, `ck.city.*` and `ck.map.tap` when the partner has view only), and show the "You can only view…" note.

## A11: FAIL
How I tested:
- Release build: `node tools/release/build.js --no-budget`. The build itself fails its budget on **Training** (16.8 KB), which is not Clock; with `--no-budget` the files are still written.
- I served `dist/` over HTTP with the service worker, visited twice online, then cut the network: Playwright offline, and the server destroys every request.

Results:
- **Opens offline.** The reload shows `clock:ready` with the time, the tabs and "No reminders yet". The service worker controls the page.
- The widget works offline. Stopwatch Start gives the toast "Started · Undo". The quick 5-minute timer gives "5 min timer started · Undo". 390 and 1440 (`l3-keys-*/3.log`).
- **These do not work offline** after an ordinary online visit (`l3-off2-*/1.log`):
  - "+ Reminder", World time and All reminders open nothing.
  - The console shows `Failed to fetch dynamically imported module …chunk-4GOLCK77.js` (the sheets) and `…chunk-FZYLJQ2Y.js` (the **alarm tones**).
  - So offline you cannot add or change a reminder, and a reminder may ring with no sound.
  - The service worker caches lazy chunks only "the first time they are used" (`tools/release/README.md`).
- **Sync when back online: not proven.**
  - Unreleased doors run the dev memory store, which does not follow the browser's network state.
  - The Firestore path uses `persistentLocalCache` (`data/store/firestore-backend.js:11`), and the queue logic has unit tests (`data/store/memory-backend.test.js:28`, `data/sync/sync.test.js`). Nothing tests offline-then-online end to end.
- **Fix:**
  - Precache each door's app chunks (sheets, actions, audio), or warm the cache when the browser is idle after first paint.
  - Add an emulator test: write offline, reconnect, and check that the server has the write.

## A15: FAIL (competitor wins still open)
Sources: `docs/ratings/market/clock.md`, `docs/product/clock-ten.md`, the public store listings, and a 2026 web search (alar.my "Best Alarm App in 2026", rankred "15 Best Alarm Clock Apps 2026", the "Awake: Smart Alarm Clock" listing). I installed none of these apps.
Clock beats them on breadth: alarms, timers, focus, stopwatch, world clock with a day/night map, "good time to call", sleep and wake from Schedule, history and export, and links to other apps. But each of these wins is still open:

| Competitor | Where it still wins |
|---|---|
| Apple Clock | Alarms ring with the app closed or the phone locked, on Silent or Focus (a web page cannot promise this; `clock-ten` #1 needs native). Lock-screen countdown, Live Activity and Dynamic Island. StandBy nightstand view. Siri ("set a 10-minute timer"). Apple Watch. Sleep schedule in Health. |
| Google Clock | Bedtime mode with sleep sounds and screen-time wind-down. Sunrise alarm that slowly brightens the screen. Spotify and YouTube Music songs as alarms. Assistant routine after the alarm (weather and news read out). Wear OS. Home-screen widgets. |
| Timeanddate (site and apps) | Time-zone converter and meeting planner: slide one time across cities. Ours has no converter (no code found). Sunrise, sunset and moon times per city. Countdown to a date or event. Holiday lists per country. DST change notices. |
| World Clock apps (Timebuddy, World Clock widgets, Clocks) | Drag-to-compare slider across zones. Home-screen widgets with several cities. Ours has "good time to call" but no slider and no native widget. |
| Alarm apps (Alarmy, Sleep Cycle, Rise, Awake, Challenges Alarm) | Wake-up missions (maths, photo, barcode, shake) and anti-turn-off (`clock-ten` #16). Smart wake window from sleep tracking (#18). Sleep and snore tracking. Your own song as the tone (#11: we have built-in tones only). |
| Focus timers (Flow, Forest) | App and website blocking (#15). Live Activity. Focus sessions written to Apple Calendar and Health. Forest's grow-a-tree reward and real trees. |
| All native apps | Rock-solid offline. Ours fails offline for sheets and tones (A11). |

**Fix list:** the native items (#1, 13, 14, 15, 16, 18, 21, 22) need the phone app or a CEO decision to drop them. Web items that can be built now: a time-zone converter slider, countdown to a date, own sound (#11), sunrise and sunset per city, and the offline fix.

## Not tested
- A real iPhone or Android device, VoiceOver and TalkBack. Only Chrome's accessibility tree was checked.
- A real partner account on real Firebase. The view-only screens were checked on the dev store; the rules on the emulator.
- Sync after reconnecting (see A11).
- Every nested screen by keyboard. I covered the openers on the page plus one level inside, and Settings, Sleep and History only as far as the Clock sheet.
