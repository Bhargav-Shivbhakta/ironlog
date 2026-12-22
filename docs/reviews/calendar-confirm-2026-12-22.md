# Calendar: confirm and full launch check (A1–A15), 2026-12-22

Verifier (P-5): Opus 5.5. Brief: `docs/briefs/app-verifier-brief.txt`, with the launch definition (`docs/LAUNCH.md`, every line A1–A15 in one pass).
I tested HEAD `d5f0fcd` in a clean worktree (`/tmp/calc`). It includes the fix round `3311c5e` and the later changes: the events indexes, the router `onOpen`, partner writes through `permit`/`levelOf`, and the faster in-memory store. The shared tree's uncommitted work was not part of the test.
I changed no app code and committed nothing. My three deliberate breaks were made in the worktree only and restored with `git checkout`.

All browser checks used real pointer clicks (`locator.click`) and ran on GitHub (`tools/ci/submit.js`), apart from one local probe of the Hub.
Evidence is in `/home/claude/work/review/calendar/c4/`. The scripts are `confirm.js`, `hub2.js`, `offline.js`, `clip.js`, `mig.mjs` and `samems.mjs`. The GitHub logs and shots are in `ci/calc-*/`: `calc-ui-mxy7ww3k`, `calc-misc-mxy7wyoo`, `calc-probe-mxy7x0p1`, `calc-hub2-mxy94oez`, `calc-clip-mxy9bcmv`, `calc-taps-{s,m,l,wide,tall}-*`, `calc-rules-mxy7xlk1`, `calc-perf-mxy7xns0` and `calc-perf-dist-mxy8bn23`.

## Verdict: FAIL

9 of the 11 earlier fails are fixed. The other two, #5 (clipping) and #8 (words), are only partly fixed.
Against the launch definition, Calendar passes A1, A2, A4, A6, A9, A11, A12 and A14. It fails A3, A5, A7, A8, A10, A13 and A15.
The new findings that matter most:
- Old meetings copied from the old app never show in the new Calendar (A13).
- Every tap on the real Hub's Calendar page blocks for 220–320 ms at 4× CPU (A10).
- The laptop page is a week-only widget with no Add and no Day, Month or List (A3).
- A double tap on Add saves the event twice (A8).

## The 11 earlier fails (calendar-verify-2026-12-21.md)

| # | Fail | Now | Evidence |
|---|---|---|---|
| 1 | More menu had no styling | **PASS** | It is a white panel with an 18 px radius and a shadow, inside the screen, at 390, 390 Larger and Wide 1440. Escape closes it, and the last item can be reached (`probe 1.log`, `2.log`, `shots/menu-*.png`, `W-menu-1440.png`) |
| 2 | L Month and Week cut off the footer; tapping a day showed nothing | **PASS** | In List, Day, Week and Month at 390 and 390 Larger, nothing sits below the widget body. A real tap on 18 December in Month opens that day (`L-month-tapped-*.png`) |
| 3 | L Week dropped items without saying so | **PASS** | All 7 days say "+n" for what they hide (for example `+4`), and the "+n" opens the list (`1.log`) |
| 4 | "Week as an hour grid" did nothing on L | **PASS** | More, then Week as an hour grid: 7 columns. Again: back to rows (`L-week-grid-*.png`) |
| 5 | Text cut on Wide; Tall month grid 12 px too wide; view tabs 4 px | **FAIL (partly fixed)** | Fixed: Wide 820 Larger has no cut text, and the tabs themselves fit. Still there: (a) the week strip is 4 px wider than the widget body on each side (`weekstrip L-4 R+4`), so the first and last day pills lose their rounded edge (`ci/calc-clip-*/shots/clip-L-390.png`). ui-check warns `332>328` in every look on S, M, L, W and T at 390, and `324>320` on the Hub. (b) The Tall month header row is 12 px wider than its box (`mhead R+12`, ui-check `370>358` at 820 and `443>431` at 1440). (c) With Larger text, an L Week row is cut with an ellipsis ("12:00 Send the weekly r…", `L-week-390-larger.png`), and hour-grid blocks at 390 keep 69 px of their titles |
| 6a | No list of all yearly days | **PASS** | More, then Birthdays and yearly days: every day, by month. Kim (14 March) is added and listed |
| 6b | Add or delete a kind | **PASS** | "Memorial" added, then deleted after the confirm |
| 6c | Colour swatches | **PASS** | Red chosen: saved as `#E0574E`, and the card shows it |
| 6d | Owner toggle | **PASS** | "Whose calendar: Sam" saves the event on the partner's calendar only |
| 6e | Repeat until | **PASS** | An "Ends" field under Repeat. "1 February" saves `2027-02-01`. An existing event's end changed to 8 February. Plain words "…until 1 February" are read |
| 6f | 5 and 15 minute alerts | **PASS** | Both offered. 15 is saved as `alerts:[15]` |
| 6g | Clear all / Show all | **PASS** | Clear all turns the sources off, then Show all brings them all back |
| 6h | Today button on L and Wide | **PASS** | It shows after Next week or another day, and it brings the view back to today: L 390, 390 Larger, W 820 Larger, W 1440, W 1440 Larger |
| 6i | Task link to To-Do | **PASS** | The task sheet has "Open in To-Do", `cal.app|todo|tk3` (with the id). On the Hub, `onOpen` calls `router.go` (`lazy.js:36`) |
| 7 | Sample chores never showed | **PASS** | 2 chore rows on the dev page. On the Hub, "Chores · Dust the shelves" sits in the week (`hub-1440-add.png`) |
| 8 | Raw ISO dates; internal wording; hint lines | **FAIL (partly fixed)** | Fixed: the toasts read "Added Swim lesson · Mon 14 Dec, 10:00", "Moved Swim lesson to Mon 14 Dec, 11:00" and "Added Kim's birthday · 14 Mar". The preview and insights have no ISO dates. The holiday line is "Public holidays for your country". Still there: Settings has 15 lines under its options, 7 of them "This needs a key on the server first." 31 strings are longer than 12 words. See A7 |
| 9 | Size: app code over 80 KB | **Not fixed (recorded)** | The shipped Calendar code is still 416 KB raw and 123 KB gzip (`wc -c`, `gzip -9`, without dev, sample and tests). The fix round recorded it and cut the code before the first draw to 58 KB gzip. First paint passes: 4.8 KB of 8 (`calc-misc 1.log`). This is DONE §3 and ten-plan M6, not a LAUNCH line, so it counts under A15 M6 |
| 10 | Adding one event took 3.3 s with 5 years of data | **PASS** | `perf.js` on GitHub: add 1 ms, 7 ms with listeners on. Open 61 ms, month 18 ms, search 45 ms (phone ms, 12,030 events) |
| 11 | Breaking `freeFrom` failed no test | **PASS** | Rounding 15 → 30 fails "freeFrom: the same free start as the approved mockup" |

## Launch definition, line by line

| Line | Result | Evidence | Smallest fix |
|---|---|---|---|
| **A1** Nothing lost | **PASS** | The README's control-by-control table has a home for every control of `apps/calendar.html`. The 9 controls that had no home on 12-21 all work by real click (6a–6i above). rules-check P-1: 1,226 ids, 0 lost, no CAL id unhomed. Panchang was retired by the CEO | — |
| **A2** Taps | **PASS** | GitHub tap counter, one request per job file. S 4/4 and M 8/8 at 390 and 1440. L 108/108 at 390 and 1440 (21 daily at most 2 taps, 33 weekly at most 3). Wide 11/11 and Tall 5/5 at 1440 (a phone draws them as L). No job is marked "once" | — |
| **A3** Phone and laptop | **FAIL** | Phone: the Calendar page is the full L widget, with Add, view tabs and Both/Me/Sam. Laptop: `#calendar` is the Wide widget in a 1104 × 620 card, and the bottom third of the screen is empty. It has only the week columns, the week arrows, Search, Show and More. There is **no Add** on the page (only the Hub's own Add), and **no Day, Month or List** (`hub2` controls list; `hub-1440-add.png`). The widget's "Calendar ›" link points at the page it is on. Busy days show "3 more" to "8 more" while the space below is unused. There is no approved laptop mockup | Mockup first (standing rule), then a desktop Calendar page: views, Add, whose calendar, and a month or mini-month, using the full height |
| **A4** Navigation | **PASS** (current nav) | The rail and the bottom bar take Calendar's colour, Schedule's `#5B50E8` (DECISIONS 2026-12-21). The deep link `#calendar` works, and so does a reload of it. Browser Back leaves Calendar. "Back to Today" goes to `#today`. `design/nav-mockup.html` has no CEO approval yet, so this line needs a re-check once it does | — |
| **A5** Readable | **FAIL** | ui-check: 12/12 PASS (S, M, L, W and T light; L, W and T dark; L, W and T long; Hub `#calendar`), 3 looks × 390/820/1440 × Larger. Contrast 0 low in 14 runs, including the Hub. Fails "no clipping": the strip is cut by 4 px, the Tall header is 12 px over, and Larger-text Week rows and hour-grid blocks end in an ellipsis (#5). Hub 1440: the rail is clipped at 900 px high ("Clock" is half shown; that is the shell's, not Calendar's) | Strip: drop the negative margin or pad the body by 4 px. Tall `.mhead`: `min-width:0`. Wrap Week row titles on two lines with Larger text |
| **A6** Accessible | **PASS** | buttons.js on L, W and T, light and dark, 390 and 1440: 0 below target. Every visible control in the widget and the Add sheet has a name. Tab never lands on a hidden control, in reading order. Enter opens Add, Escape closes it, and focus goes back to Add. With reduced motion: no transition or animation over 50 ms. Not run: axe (it is not installed here), VoiceOver and TalkBack | — |
| **A7** Words | **FAIL** | U-10 says no hint line under every option, and at most one short line per screen. Settings has 15 lines under its options: "Phone opens on" (it repeats the label), 7 × "This needs a key on the server first." (developer wording), "Cities you often plan for. Their time is shown…", "For A and B weeks. Name it, then choose it…" and more. The Add sheet has "Words fill in the form below. You can change anything before you add." 31 UI strings are over 12 words, for example "Choose a calendar file (.ics) or a backup (.json)…" and "Alerts show while the app is open. Closed-app alerts need notifications on and a key on the server." Friendly dates: PASS (#8) | Remove the line under each option. Instead of the key line, show one line per screen ("Needs setup"). Move the longer help behind an info tap |
| **A8** Undo | **FAIL** | Undo works: delete and Undo, move and Undo, add and Undo. Two changes in the same millisecond are both kept, for two adds and for two edits of one event (`samems.txt`). But **a double tap on Add saves the event twice**: a real `dblclick` on Save gave 2 "Double tap" events (`probe 1.log`, both rows in the tab order) | Ignore `cal.f.save` while a save is in progress, or close the form before the save |
| **A9** Sharing | **PASS** | Rules emulator on GitHub: 202/202 (`calc-rules`). That includes every kind's view → no write → edit → write → none → no read for `events`, and "a stranger without a grant opens nothing". The Hub passes `mayEditPartner = levelOf(…) === 'edit'` (default view). With view-only answers, the partner's event cannot be dragged, its sheet has no Edit, Delete, Move or Invite (only Map), and Add has no "Whose calendar". The engine and store refuse the write too (`fixes.test.js`). Note: the release copier writes every share doc at **edit** (`src/migration/convert.js:27`), so migrated households start with edit, not view-only. That is the migration owner's choice; it needs the CEO's OK | — |
| **A10** Speed | **FAIL** | First paint 4.8 KB of 8: PASS. 5 years of data in the engine: PASS (above). The Calendar opens inside the Today door: cold ready 1.9 s from `dist` (budget 1.5), warm 0.22–0.25 s, with long tasks of 58–66 ms on open (`calc-perf-dist`). Every Calendar tap on the real Hub page at 4× CPU blocks (`hub2`). At 390: view tabs 235–244 ms, Add 220, opening an item 227, input to paint up to 264 ms. At 1440: next and previous week 309–317, a day 319, an item 208, input to paint 328 ms. The More menu and scrolling have no long task. `tools/perf/taps.js` itself fails on the page's content policy (`unsafe-eval` in `waitForFunction`) | Profile the Hub redraw on a Calendar tap. Redraw only the Calendar widget, not the page; the Hub sample has 137 items on one day, so check the day lists too |
| **A11** Offline | **PASS** (390) | Over real HTTP with the service worker on, the browser went offline and the page was reloaded. Calendar drew, Add opened, and "Offline lunch" was saved with Undo (`offline.js`, `offline-390.png`). Not proven: 1440 (the laptop page has no Add, so the script stopped there), and syncing after reconnecting (the dev store is in memory) | — |
| **A12** Safe | **PASS** | No safe or medical claims in Calendar's strings. No keys in `features/calendar` or `engines/calendar`, and every outside service goes through `call()`. The emails in the tests are made-up (`a@example.com`). rules-check finds no Calendar file in P-9 or K-2 | — |
| **A13** Old data | **FAIL** | Birthdays and kinds: copied and checked (`release-migrate.test.js` calendar plus 5 bite tests, 95/95). **Old meetings do not show.** I ran 3 made-up meetings in the old shape (`date`/`startDate`/`recurring`/`repeat.type`/`reminderMinutes`/`color`) through the real converter. The old tree is untouched, and the meetings are written to `users/alex/events/*` and `households/h1/events/*`. Then I loaded them in the real Calendar engine: **0 of 3 shown** (`mig.txt`). The store holds them, but `load()` only asks for `start.date >= …` and `repeat.freq >= ''` (`engine.js:32`), which the old shape does not have, and Firestore leaves out documents that lack the field. The engine's `normalize` can read the old shape; it is never given it | Have the copier write `start.date`/`repeat.freq` (or the new shape) for events, or add the old-shape queries (`date`, `recurring == true`) to `load()`/`watch()` with their indexes. Add a test: old meeting → copier → Calendar shows it |
| **A14** Automated | **PASS** | 58/58 tests on GitHub (Calendar, peek and view-only). 3 of 3 breaks bite: `freeFrom` rounding fails 1 test, a block clash `<` → `<=` fails 2, and Repeat until `>` → `>=` fails 1. The builder's `check/clicks.js`: ALL PASS. No JS errors in any run | — |
| **A15** 10/10, best in class | **FAIL** | See below | — |

## A15: Calendar against every competing app

The apps compared:
- From the market research: Google Calendar, Fantastical and TimeTree.
- Added in this pass: Apple Calendar (iOS 26/27), Microsoft Outlook, Notion Calendar, Morgen, Proton Calendar, Calendar.com, Cozi, Any.do, Howbout, FamilyWall, Skylight, Conmigo, Work Life Panda, Maple, Famino, FamCal, Pocket Informant and Amazon Echo Show.

Sources:
- [Zapier, Dec 2026](https://zapier.com/blog/best-calendar-apps/)
- [Mailfence family calendars, Nov 2026](https://blog.mailfence.com/best-family-calendar-app/)
- [Morgen family calendars](https://www.morgen.so/blog-posts/digital-family-calendar)
- [Notion Calendar](https://www.notion.com/product/calendar)
- [Fantastical App Store](https://apps.apple.com/au/app/fantastical-calendar/id718043190)
- [9to5Mac iOS 27 Calendar](https://9to5mac.com/2026/06/24/heres-everything-new-for-apple-calendar-in-ios-27/)
- [Howbout vs Cozi](https://howbout.app/blog/apps-you-need/howbout-vs-cozi-which-shared-calendar-app-should-you-be-us/)
- [Any.do on Google Play](https://play.google.com/store/apps/details?id=com.anydo)
- [Google Workspace, Gemini meeting times, Jan 2026](https://workspaceupdates.googleblog.com/2026/01/improved-meeting-suggestions-gemini-calendar.html)

None of these apps was installed or run. Each feature comes from the app's own page or a 2026 review.

**Where Home Hub wins:**
- Tasks, chores, routine blocks and bills sit on the calendar and link back to their apps.
- Plan tray, steps, progress, focus from a block, and a Deadlines view.
- Both / Me / partner.
- Undo on every change.
- A private note.
- A local plain-words parser that needs no AI.
- No ads.

**Where a competitor still wins (each is a FAIL until fixed):**

| # | Competitor wins on | Who | Home Hub now |
|---|---|---|---|
| 1 | Live two-way sync with Google, Outlook and iCloud | Google, Apple, Outlook, Fantastical, Notion Calendar, Morgen, Howbout, Conmigo, Work Life Panda, Pocket Informant, TimeTree (Google) | Built, but off until the server has its keys ("This needs a key on the server first"). Never tried with a real account |
| 2 | Alerts with the app closed | every native app | "Alerts show while the app is open" until push is set up. Not tried on a phone |
| 3 | Home and lock screen widgets, watch, menu bar | Apple (XL widgets in iOS 27), Google, Fantastical (Watch), Notion Calendar (menu bar), Any.do, Howbout | None (web app; C-27 is native) |
| 4 | Event from a flyer, poster or screenshot | Apple (iOS 26/27), Famino, Skylight | Built behind the AI key; off ("Reading pictures is off") |
| 5 | Events found in email | Google (Gmail), Outlook, Apple Mail, Work Life Panda, Maple, Skylight Plus (forward) | None (C-13 email-in not built) |
| 6 | AI that finds times and plans the day | Google Gemini, Outlook Copilot, Morgen AI time-blocking | Rule-based Suggested times and Find a time. The AI week summary is behind the key |
| 7 | Weather on the day | Outlook, Fantastical (3-day free) | Behind the weather key; off |
| 8 | Travel time and "time to leave" | Fantastical, Apple | Behind the maps key; off |
| 9 | A real desktop calendar page | Google web, Outlook, Fantastical Mac, Notion Calendar | Week-only widget, no Add, no Day/Month/List (A3) |
| 10 | Year and quarter views | Fantastical | None |
| 11 | Polls and proposals for a time | Fantastical Proposals, Howbout polls | Find a time for the two of us, and invitations with Going, Maybe and Can't. No poll |
| 12 | Chat or comments on an event | TimeTree, Howbout, Conmigo, FamilyWall, Work Life Panda | None |
| 13 | Attachments and photos on events | Fantastical, TimeTree, Google (Drive), Work Life Panda | None |
| 14 | Event templates | Fantastical | None |
| 15 | Location reminders (arrive or leave) | Fantastical, Any.do, Pocket Informant | None |
| 16 | Several time zones side by side | Notion Calendar, Fantastical (favourite zones) | A zone per event, and cities in Settings. No side-by-side display |
| 17 | Languages | Notion Calendar (12), Fantastical (7) | English only (the strings are in one place) |
| 18 | A directory of calendars to subscribe to (sports, TV) | Fantastical (SchedJoules), Google | Paste a link, or public holidays |
| 19 | Families of more than two, with a colour each and group calendars | Cozi, TimeTree, Google family group (6), FamilyWall | Two people, plus circles (shared milestones only). C-18 "group calendar up to 5 with roles" is not built |
| 20 | Voice: Siri, Gemini, Alexa | Apple, Google, Echo Show | Not tested for Calendar (B6 is product-level) |
| 21 | Instant taps | every native app | 220–320 ms per tap at 4× CPU (A10) |
| 22 | Wall display and kiosk | Skylight, Echo Show | None |
| 23 | Tested with screen readers | Apple, Google | VoiceOver and TalkBack not tested |

Ten-plan items not built or not working today: C-05 (push), C-12 (sync), C-13 (email-in and picture), C-14 (travel), C-18 (group calendar), C-19 (coach adds sessions: only Bookable times), C-22 (weather), C-27 (native).
Scored on METRICS.md, a fresh rater could not give 10 on M1 (rows 1–23), M3 (the laptop page, A3), M6 (A10, and the 80 KB code rule), M7 (no screen reader test), M8 (only two people) or M9 (no approved laptop or desktop design).
The README lists six layouts as "For the CEO … No mockup was approved for these": L Month, L Week, the Today button, the birthdays sheet, the hour grid, and personal and household days. They still need the CEO's OK (standing rule).

## Notes (outside LAUNCH.md)

- rules-check R-1: `apps/calendar-v2.css` and 7 other old `-v2.css` files are missing from the old `sw.js` precache. That is the integration owner's job.
- `tools/perf/taps.js` fails on every door because of the content policy: it needs a tools fix.
- The Hub laptop rail is clipped at 900 px high (ui-check warns `1812>1440`; "Clock" is half shown). That is the shell's.
- What the More menu calls "Show: whose calendar and what it shows" is long for a menu item.

## What I could not test

- Real Google, Microsoft or iCloud accounts; push alerts on phones; the AI picture path; email invites; weather and maps. All need the server and its keys.
- VoiceOver, TalkBack and axe.
- A real throttled phone. The numbers above are Chromium at 4× CPU.
- Offline at 1440, and syncing after reconnecting.
- Choices being remembered across a reload, on real Firestore (the dev store is in memory).
- The owner test, the 40-screenshot picture test, and the CEO's own calendar app.
