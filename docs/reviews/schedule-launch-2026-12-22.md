# Schedule: launch check, lines A3, A6, A9, A11, A15 (2026-12-22)

Verifier P-5, Opus 5.5, a fresh agent. I did not build this. I tested a clean worktree of HEAD `d5f0fcd` and its release build (`dist/`), served over real HTTP so the service worker runs. All clicks and key presses were real, at 390 (touch) and 1440. The probes are the same as for Budget (`tools/test/launch1222/`, untracked in `/home/claude/work/wt-launch-1222`). They ran on GitHub runners. Logs and screenshots are in `/home/claude/work/review/launch/` (`*.log`, `schedule/`). The other launch lines passed earlier (docs/reviews/schedule-confirm-2026-12-21.md) and were not re-checked here.

## Verdict: FAIL (A3, A9, A11, A15). A6 passes.

| Line | Result | One line |
|---|---|---|
| A3 Phone and laptop | **FAIL** | At 1440 the door is the Wide week card, full width, but the day view is missing: no Today list, no ticks, no done count, at most 4 of 13 items a day, and no page links. |
| A6 Accessible | **PASS** | 0 unnamed controls, a focus ring on every Tab stop, and 26 of 26 sheets checked by keyboard (Enter in, Tab trapped, Escape out, focus back). Reduced motion stops all animation. |
| A9 Sharing | **FAIL** | The rules pass for all 4 Schedule kinds, but a view-only partner is offered Add, Tick, Mark done, Skip, ±minutes, Edit routine and "Yes" on the review card. The "Yes" really ran. |
| A11 Offline | **FAIL (not proven)** | It opens offline, and both ticking and all 12 menu screens work. Sync back to the server with real Firestore is not proven. |
| A15 Best in class | **FAIL** | Competitors still win on Google and Outlook calendar sync, auto-scheduling, Live Activities and widgets, push, integrations and booking links. |

## A3: FAIL

Evidence: `schedule/schedule-a3-1440.png`, `schedule-a3-390.png`, log `l1222b-schedule-*.log`.

- 1440: one widget, size W, 1104 px beside the nav. It is a real 7-day grid, so it is not a phone cut-out. But it is not the whole app.
  1. **No Today view on the laptop.** The phone's L view (Today / Tomorrow / Week, "0 of 11 done", "Next 06:30", a Tick button on every block, and the tasks, chores, free-time and focus summary) has no place on the laptop page. The W openers have no `s.v|*` and no `s.b.tick|*`. My A11 job "tick a block" found **no tick** at 1440. Ticking there means opening the block and pressing "Mark block done".
  2. **Items are cut.** Each day shows at most 4 items (`widget-views.js:98`, `.slice(0, 4)`), even though the day says "13 items" and the column below is empty. The rest are only in the week sheet.
  3. **No timeline on the page.** The timeline is a sheet only ("Timeline", from the … menu).
  4. **No page links.** `doors/app-entry.js` `PAGE_LINKS` has no `schedule` entry, so Routine, Insights, Categories, Sharing and Settings are only … menu sheets.
- 390: the L widget fills the phone. Fine.
- Smallest fix, after a mockup OK: a laptop page that puts the Today list (with ticks and the summary) beside the week, shows every item when the space is there, and links the menu screens as pages.

## A6: PASS

| Check | 390 | 1440 |
|---|---|---|
| Controls without a name (DOM and aria tree) | 0 of 29 | 0 of 75 |
| Click-only `data-act` (not reachable by keyboard) | 0 | 0 |
| Tab walk of 90 presses: ring on every stop, 0 hidden or inert focus | yes | yes (2 small jumps up, which are a column change in the week grid) |
| Reading order (`schedule-a6-390-aria.txt`) | search, add, more, Day radios, then for each block "Tick X" followed by "X 06:30 . Open", then the summary | the same, by day |
| Sheets opened by keyboard from the widget (search, day, 7 block sheets, each week day) | all: focus goes in, Tab trapped, Escape closes, focus back on the opener | the same (24 sheets) |
| The … menu by keyboard (Enter opens, Escape closes, focus back on "More") | yes | yes |
| All 12 menu screens by keyboard (Tab to the item, Enter, trapped, Escape, focus back): week, timeline, free time, your day, find a time for both, go to a day, routine, categories, automations, sharing, insights, settings | 12 of 12 | 12 of 12 |
| Reduced motion | 0 running animations (normal: scrim 220 ms) | the same |

Not tested: a real screen reader. Small things that are not fails:
- The row name "Morning run 06:30 . Open" reads a stray " . ".
- When viewing the partner, the blocks read "Tick undefined" and the review card says "undefined 06:30". That is a dev seed bug: `doors/dev-backends.js:36` gives partner blocks `name` and `title`, but the engine reads `activity`. Real data has `activity`. The seed should be fixed so the partner view can be judged.

## A9: FAIL

**Rules emulator (GitHub `l1222-a9rules`, 16 of 16; whole suite 202 of 202).** The kinds are routines, blockDone, scheduleCategories and events. With no share or `none`, the partner gets no read and no list. With `view`, the partner can read, but cannot create, update, soft-delete, delete or overwrite without history. With `edit`, the partner writes with history, never hard-deletes, and cannot write without history. A stranger is refused.

**Screens (dist, viewing Sam, `?partneredit=0`, bar "You can only view it.").** Log `l1222b-schedule-*.log`, `l1222c-pages-*.log`. Screenshots `schedule-a9-390-view.png`, `schedule-a9-390-view-s_b_open_*.png`, `sched-view-*.png`.
- On the card at 390: **Add to Schedule (+)**, a **tick circle** on every block (`s.b.tick|…~sam-b1…b3`), and **"Yes"** on the "Looks right?" review card.
- At 1440: **Add** plus seven **"Add to <day>"** buttons, and in each week-day sheet seven more "Add to …" buttons.
- Block sheet: **Mark block done**, **Skip today**, **−30 / −15 / +15 / +30 min**, **Edit routine** and Focus.
- The Add sheet opens fully: event, task or chore, title, days and Save (24 change controls).
- **"Yes" on the review card really runs.** A real click gave the toast "Have a good day" while viewing as a view-only partner.
- These controls appear about 2 to 4 s after load and stay after a reload, so this is not a race.

Smallest fix: gate add, tick, skip, shift, edit and review-accept on the share level (`features/view-only.js`, as To-Do does), and add Schedule to `features/integration/partner-view.test.js`.

## A11: FAIL (sync not proven)

- After one online visit with no taps, the service worker controls the page (205/206 cache entries). I went offline, opened the page fresh, and the door opened with the widget ready, 0 JS errors and 0 failed requests, at 390 and 1440.
- Tick at 390 offline: "Morning run done" with Undo. 1440 has no tick on the page (see A3).
- Offline I opened 16 widget sheets at 390 and 28 at 1440, plus all 12 … menu screens at both widths. Every one had content and no error text, including screens never opened online.
- **Sync not proven**, as for Budget: the doors run the dev memory store. Only the unit tests cover it (`data/store` 35 of 35, the memory backend and a fake Firestore SDK). No emulator journey from a door.

## A15: FAIL

Compared: Structured, Tiimo, Sunsama (the market file), plus Motion, Reclaim, Akiflow, Routine, Notion Calendar, Amie, Morgen, TickTick (calendar and time blocks), Any.do (My Day) and Tweek. Sources: the App Store pages for Structured and Tiimo, akiflow.com's 2027 list and routine.co's "apps like Structured".

| # | Where they win | Who | Ours today |
|---|---|---|---|
| 1 | **Two-way Google, Outlook and iCloud calendar sync** shown in the day | Sunsama, Akiflow, Reclaim, Motion, Tiimo (Apple, Google), Structured Pro (Calendar, Reminders), Notion Calendar, Amie, Morgen | Not built (S-18; README: "Google/Outlook calendars, .ics feed URL" need server) |
| 2 | AI auto-scheduling that re-plans all day around meetings and deadlines | Motion, Reclaim (habits, focus defence), Structured Pro (AI planning, auto replan), Tiimo AI co-planner, Akiflow Aki | Replan is a tap with Undo. AI week plan and replan sit behind a key that is off. |
| 3 | Live Activities, interactive home and lock-screen widgets, Apple Watch | Structured, Tiimo | PWA (S-22, native) |
| 4 | Block reminders with the app closed | all of them | Push needs the server and native (S-05) |
| 5 | Pull tasks from Gmail, Slack, Notion, Asana, Jira, Linear, Todoist | Akiflow, Sunsama, Reclaim, Routine (192 integrations) | Only Home Hub's own apps |
| 6 | Booking and scheduling links, smart meetings, buffers, no-meeting hours | Reclaim, Motion, Amie | none |
| 7 | Visual countdown timer on the lock screen | Tiimo | Countdown inside the app only |
| 8 | Family or partner profiles in a native app (up to 5) | Tiimo | Busy-only and partner view, web only |
| 9 | A full desktop app with day and week side by side | Sunsama, Akiflow, Motion, Structured Mac | Week card only (A3) |
| 10 | Accessibility extras: dyslexia font, Voice Control, neuro-inclusive design, awards | Structured, Tiimo (iPhone App of the Year 2025) | Not measured against them |

Where we match or beat them: links that tick tasks, chores, meals and skin steps from a block; find a time for both; busy-only sharing; travel blocks; morning review; Undo everywhere; free.

A fresh rater scoring every METRICS.md measure at 10 was not part of this pass.

## SIGNOFF

`| 2026-12-22 | Launch check A3/A6/A9/A11/A15: Schedule (d5f0fcd, clean worktree, dist) | Verifier (P-5) | Opus 5.5 | FAIL (4 of 5; A6 PASS) | docs/reviews/schedule-launch-2026-12-22.md. A3 laptop = Wide week card: no Today list/ticks, max 4 of 13 items a day, no page links; A6 0 unnamed, 26 sheets + 12 menu screens by keyboard all pass, reduced motion 0 anims; A9 rules 4/4 kinds pass but view-only partner offered Add/Tick/Done/Skip/±min/Edit routine and review "Yes" ran; A11 offline open + tick + all screens work, sync not proven end to end; A15 calendar sync, auto-scheduling, Live Activity/widgets, push, integrations still win |`
