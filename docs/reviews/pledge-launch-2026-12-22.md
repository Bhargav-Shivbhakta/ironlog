# Pledge: launch check of the lines not checked before (A3, A6, A9, A11, A15), 2026-12-22

Fresh verifier (P-5), Opus 5.5. Brief: `docs/briefs/app-verifier-brief.txt`; goals: `docs/LAUNCH.md`.
Code: a clean worktree of HEAD `d5f0fcd` (`/home/claude/work/wt-launch3`).
Only A3, A6, A9, A11 and A15 were checked. The rest passed before (`docs/reviews/pledge-verify6-2026-12-21.md`).
I did not change app code and did not commit anything.

Evidence is in `/home/claude/work/review/launch3/`: screenshots, logs, `scripts/`, and the GitHub runs `l3-*/`. Every browser step used real clicks or real key presses.

## Verdict: FAIL (A6, A9, A11, A15)

| Line | Result | Short reason |
|---|---|---|
| A3 Phone and laptop | **PASS** | The door at 1440 is a full-width desktop page with the section nav |
| A6 Accessible | **FAIL** | Focus drops to the page body after Enter on Pledges, Recap, Partner, "Remind me at 8 pm" and "Why?" |
| A9 Sharing | **FAIL** | A view-only partner is offered "New pledge" and a form they can fill in. Saving gives "Something went wrong". The rules emulator passes. |
| A11 Offline | **FAIL** | The door opens offline, but New pledge, Settings, Recap and Remind me do not load. Sync was not proven. |
| A15 Best in class | **FAIL** | Competitors still win in several places (list below) |

## A3: PASS
- `app/pledge/index.html` at 1440:
  - The content area is 1168 px beside the sidebar, `scrollWidth` 1440, no phone frame.
  - It has its own section nav (Today, Pledges, Recap, Partner), the Today ring and streak, New pledge, a Last-week card, and Settings.
  - Evidence: `door-pledge-1440.png`, `door.txt`.
- At 390 it uses the phone layout. 0 JS errors.

## A6: FAIL
| Check | Result | Evidence |
|---|---|---|
| Screen-reader labels (CDP accessibility tree) | 390: 14 controls, **0 without a name**. 1440: 30 controls, 0 without a name. Headings Pledge > Today. Landmarks: main, "Pledge sections" navigation. | `l3-probes-*/2.log` |
| Tab order | 390: Pledge settings > New pledge > Remind me at 8 pm > Open this week's recap > Why? > Today/Pledges/Recap/Partner. At 1440 the section nav comes first, then Settings at the top right. That jumps back up, but it is acceptable. | same |
| Focus ring | Visible, blue | `focus-grid.png` |
| Sheets by Enter / Escape | Pledge settings, New pledge and Weekly recap: focus moves inside, Tab stays inside, Escape closes, focus returns. 390 and 1440. | `l3-keys-*/1.log` |
| Core job by keyboard only | New pledge, then the idea "Walk 8,000 steps", then Tab ×61 to Start pledge, Enter. Toast "Walk 8,000 steps started · Undo", and the pledge is listed. | `l3-keys-*/2.log` |
| **Focus lost** | Enter on **Pledges**, **Recap**, **Partner**, **Remind me at 8 pm** or **Why?** moves focus to `<body>`. The next Tab starts at the top again (390: "Pledge settings"; 1440: the sidebar). | `l3-focus-*/1.log` |
| Reduced motion | No animation runs on any opened sheet with `reduce` on | `l3-probes-*/2.log` |

**Fix:**
- After a section change, move focus to the new section's heading (`tabindex=-1`).
- After "Remind me" or "Why?", keep focus on the control, or move it to what replaces it.

## A9: FAIL (screens), PASS (rules)
How I tested: Today with `?widgets=pledge:L&partneredit=0`, viewing Sam, at 1440 and 390.
- The widget shows no view-only note and offers **"New pledge"**. It opens the full form, and the fields can be typed into.
- "Start pledge" calls `create pledges`. The store refuses it ("That is private to them."). The user sees **"Something went wrong. Try again."** and the sheet stays open. Evidence: `vo5.txt`, `vo-pledge-390-end.png`.
- No other control wrote (`vo2-clock-pledge.txt`). Pledge is not in `features/view-only.js` `NEEDS`.
- **Rules emulator (GitHub `l3-rules-*`): 202/202 pass.** These cover the kinds Pledge uses:
  - `pledges` is owner only, even with an old share doc at edit (124).
  - `pledgeShares`: the partner reads at view and answers only at edit, and a stranger gets nothing (125).
  - A coach or viewer never reads `pledges` (133).
  - The partner writes only `reply` and `claimReply` (134).
  - `checkins` is in the kinds test (3).
  - Pledge migration (82).
- **Fix:** when looking at a partner, hide New pledge and every change control, and show "You can only view …" (or show only their shared `pledgeShares` cards).

## A11: FAIL
- Release build (`--no-budget`; the real build fails its budget on Training, not Pledge). Served over HTTP with the service worker, visited twice online, then the network was cut.
- **Opens offline.** The reload shows Today, the 0-day streak, New pledge and Last week. 390 and 1440 (`l3-keys-*/3.log`, `offline-pledge-*.png`).
- **These do not work offline:**
  - New pledge, Pledge settings, "Open this week's recap" and "Remind me at 8 pm" open nothing.
  - The console shows `Failed to fetch dynamically imported module …chunk-ZIMDROTD.js` and `…chunk-N6A3K6NO.js` (`l3-off2-*/1.log`).
  - Online control: New pledge opens the sheet (`l3-off4-*/1.log`).
  - So offline you cannot add a pledge, see the recap or change settings.
- **Sync when back online: not proven.** The dev memory store does not follow the network. Only unit tests cover the queue (`data/sync/sync.test.js`).
- **Fix:**
  - Precache the door's app chunks, or warm them when the browser is idle.
  - Add an emulator test: tick offline, reconnect, and check that the server has it.

## A15: FAIL (competitor wins still open)
Sources: `docs/ratings/market/pledge.md`, `docs/product/pledge-ten.md`, the public listings, and a 2026 web search (Clockify, ClickUp, Toggl, TimeCamp and Tability habit and accountability round-ups). I installed none of these apps.
Pledge leads on fixed-length promises with a prize and claim, a supporter or referee, partner sharing, about 22 in-house sources that tick themselves (Training, Diet, Skin, Chores, Water, Clock focus, Schedule), quit pledges, reminders, recaps and backup/CSV. Each of these wins is still open:

| Competitor | Where it still wins |
|---|---|
| Beeminder | Real money at stake that rises after each miss. The yellow brick road graph for any number (do more, do less, weight). Hundreds of outside sources (Fitbit, Strava, Duolingo, Todoist, RescueTime, IFTTT/Zapier, API). Ours has in-house sources only, plus a Health toggle when the bridge is ready. |
| stickK | Money stakes to a charity or anti-charity. Public commitment contracts and community groups. Ours has a soft prize and a single supporter. |
| Forfeit and other money-stake apps | Pay on a miss, with photo or app-data proof checked by a person |
| Habitica | Game layer (avatar, XP, gear, quests), parties and guilds with shared bosses. Ours has no game. |
| Streaks | Apple Watch, Home and Lock Screen widgets, Siri, Health auto-complete, timed habits (count minutes) (`pledge-ten` #22, #23: native) |
| Loop Habit Tracker | Rich charts (habit strength score, frequency calendar heat map, history by week, month and year). Android widgets. Free and open source. Ours has a weekly recap and a simple chart. |
| Fabulous | Guided journeys, coaching audio and science-based routines |
| Habitify, HabitNow, TickTick habits | A timer per habit, apps on every platform (Mac, Watch, Android), Habit Gate that locks apps |
| HabitShare and other social trackers | Share with many friends. Ours is the partner plus coach and viewer grants. |
| Finch, Atoms | Self-care pet. Lessons on habits based on identity. |
| All native apps | Work fully offline. Ours fails offline for the sheets (A11). |

**Fix list:**
- The native items (widgets, Watch, Siri) need the phone app or a CEO drop.
- Real money stakes need a CEO decision. They need payments and a legal check.
- Web items that can be built now: better charts (heat map, strength score), timed pledges, more outside sources (Fitbit, Strava, Zapier or an API), and the offline fix.

## Not tested
- A real device and VoiceOver.
- A real partner on Firebase. The view-only screens were checked on the dev store; the rules on the emulator.
- Sync after reconnecting (see A11).
- Every nested screen by keyboard. I covered the openers on the page plus one level inside.
