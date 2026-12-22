# Pledge (features/pledge + engines/pledge)

Widget (S one/all, M, L, laptop Wide and Tall), the sheets and a four-tab app screen, on the Pledge engine. Made-up sample data only (Alex, Sam, Kim).
Nothing here is committed by the builder. Door wiring (`registerPledge(...)` from the Hub/Today door) is the lead's.

## Files
- `register.js` the one entry: `registerPledge({registry, bus, today, nowMin, engine?, people?, me?, kv?, automations?, store?, ready?})`. Without `engine` it builds a dev one (`dev.js`, loaded lazily).
- `widget.js` registers two widget types: `pledge` (S all, M, L, W, T) and `pledge-one` (S, one pledge). Routes every `data-act="p.<name>|<arg>"`.
- `widget-views.js` the five bodies; `fit.js` drops lowest-priority rows when they do not fit; `model.js` the board and plain words.
- Sheets, loaded on first open: `sheets.js` (ticket, all), `sheets-edit.js` (new/change), `sheets-more.js` (reminders and rest, partner, If I miss, how it is going, recap, automations, pause all, people, recently deleted, save/restore, settings), `actions-more.js`, `prep.js`, `insights.js` (Insights engine, loaded only for the two sheets with cards).
- `app.js` + `app.html` the app screen: Today, Pledges, Recap, Partner (phone: tile header, one column, tab bar; 701 px and up: side list and two columns, as design/pledge-10.html). Not imported by the widget, so the door does not load it. `engines/pledge/index.js` is the door entry; templates, stats, reminders, backup and the AI/photo adapters are in `more.js` and load with the sheets or on first use. `dev.html` the widget page (`?widgets=pledge:L`, `pledge-one:S`, `?look=`, `?text=large`, `?long=1`, `?many=40`, `?empty=1`, `?day=`, `?time=`).
- Engine: `engines/pledge/` (README-less; see top comments). Tests: `engines/pledge/test/`, `features/pledge/model.test.js`. Jobs: `tools/test/jobs/pledge-{s,m,l,wide,tall,setup,app}.json`.

## Wording fixes from the critic
Accept uses `btn btn--primary`. "Forfeit" is "If I miss". "Sam confirms my claim" is "Gives me the OK" / "<name> gives me the OK before I claim" (name from the people list). Daylight pills: white fill with a 1.5 px ring in the text-safe colour.

## Fix round 4 (third review)
- The New pledge form never redraws when a suggestion arrives: it fills a slot that is always there with its height kept (`slotHtml`, `data-sug-slot`). `tools/test/pledge-form-tap.js` proves real taps land 50/150/300 ms after the last key at 390 and 1440 and that "Times a week" does not move.
- Recap: "Remind me at 8 pm" sets a real reminder through the port `ports.notify` (the Notifications engine, `engines/pledge` `remindRecap`, with Undo; offered only before 8 pm). Laptop Recap has the New pledge ideas in the second column. Last week's recap skips a weekly pledge that had not started and caps a part week.

## Server contract (nothing outside services runs without a key)
- AI door `aiRun`: tasks `pledge.suggestSource` ({title} -> {src}), `pledge.rewrite` ({text} -> {proposal:{title, src?, target?, mode?}}), `pledge.recap` (counts -> {text <= 160 chars}). Each answer is checked; a bad one is ignored. Rules answer first and always; every error has a plain message (off, no-key, offline, timeout, rate-limit, upstream, bad-response, unauthenticated, unavailable, too-big, unknown). The Settings option is not shown until the host passes `ready.ai`.
- Storage: `storage.put(path, dataUrl) -> https url`, `remove(path)`; photos up to 60 KB stay inline without it. Option not shown until `ready.photo`; the Health option not shown until `ready.health` (native host only; off by default).
- Ports the door gives the engine (all optional, each has a plain "not available here"): `blocksOn`, `waterGoalMl`, `dietGoal`, `weightGoal`, `forfeit.create/remove`, `budget.reserve/release/cancel`, `schedule.findGap/addBlock/removeBlock/travelOn`, `training.recoveryOn`, `goals()`, `send(uid, msg)`.

## Not built / not done (see Questions in the report)
Native only: Watch, lock-screen and interactive widget, Siri (#22, #23), Apple Health bridge (sleep/steps read via Training; the Settings toggle does nothing on the web). Later/Won't in the plan: money stakes, habit stacking, two-person quest, avatars. Dropped from the live app on purpose: the two fixed profiles and the fixed weight phase table (any person and any target now). No `profile.js` run (the Hub does not register Pledge yet).

## Done (docs/DONE.md, with evidence; unticked = not done)
Evidence = a test or run in this folder. `[x]` done, `[ ]` not done (reason).
### DONE.md
- [x] 1 Golden tests vs live code: `engines/pledge/test/golden-calc.test.js` (1,440 pledge cases per time zone) and `golden-sources.test.js` (27 source settings x 6 worlds x 2 starts per zone), in UTC, Pacific/Auckland, America/Los_Angeles. Three deliberate breaks (streak loop, isDue weekdays, water amount) each failed them; restored.
- [ ] 1 Feature ids PLG-001..101 and verifier sign-off: all have a home below, but a fresh verifier has not ticked them. Dropped on purpose: PLG-001 (profile switch, now sign-in + people list), PLG-002 (Hub back link, shell), PLG-008 (theme, kit), PLG-089/090 are the store and photo adapter.
- [x] 1 Parity with `design/widgets/pledge.html`: every mockup control exists with the same job (pl.check, pl.day, pl.claim, pl.restart, pl.sel, sheet ticket/all become `p.check, p.day, p.claim, p.restart, p.sel, p.sheet|ticket~id, p.sheet|all`); S one/all, M, L, Wide, Tall, ticket and All pledges sheets. `model.test.js` checks the controls exist. Added beyond the mockup: new/change, settings sheets, app screen. `design/pledge-10.html` screens: Today, reminder, missed day rest offer, one pledge settings, partner off/on, If I miss, new pledge suggestions, weekly recap are all built.
- [x] 2 Core jobs with real clicks and tap counts: `tools/test/jobs/pledge-{s,m,l,wide,tall}.json` (daily 1 tap; past day 2; claim 1; start over 1 to 2; weekly <= 3), `pledge-setup.json` (17 jobs), `pledge-app.json` (8).
- [x] 2 Must/Should features: reminders only-if-not-done, early warning and goal line, partner supporter/referee, quit and numeric pledges, notes, stats and best days, squad, export/restore, photos (Storage adapter), If-I-miss task, pledge from goal, 40 templates, smart rest day, Budget reserve, last-chance block, weekly line, rewrite a vague promise, streak card image, pause mode. Not built: native items (#22 Watch/lock screen, #23 Siri) and the Health bridge (native); Later/Won't: #11 money stakes, #12 habit stacking, #13 two-person quest, #15 avatars.
- [x] 2 Automations (`engines/pledge/automations.js`, shared engine, mode + one Undo each): AUT-044, PLG-AUT-1 to -10. `test/automations.test.js` covers modes, Undo and Off for the main ones; PLG-AUT-3 to -7, -9 are only checked through the engine tests of their ports, not through the shared engine.
- [x] 2 Insight cards P1 to P3 through the Insights engine (`insights.js`); wording lint is the engine's.
- [ ] 2 Cross-app links both ways: the engine reads and writes through ports; the door's port wiring and the other apps' side are not checked here.
- [x] 2 Sharing (fixed after the 2026-12-18 review): `pledges` is owner only (`data/kinds.js` never, `firestore.rules` neverShareable). A partner reads only `pledgeShares/{pledgeId}`: status, streak, days left, "A pledge" and no prize name unless the owner turned on "Show pledge names to my partners" (and the pledge is not marked hidden). Never notes, numbers, source facts, the why, the link or the photo. The partner's yes/no and a referee's OK are written into that record (`reply`, `claimReply`) and the owner's app applies them at the next load. Pledges shared before the record existed get one at the next load (migration). Tests: `engines/pledge/test/privacy.test.js` (6); `test/rules/personal.test.js` (2, need the emulator: not run here).
- [~] 3 `ui-check` 3 looks x 390/820/1440 x Larger: S, M, L, Setup, App pass (Daylight: 1 flaky browser crash on App 1440). Wide and Tall are laptop widgets: run at 820 and 1440 (390 is not a size for them); several configs died with "browser closed" on this overloaded machine and need a rerun, no real failure seen. Warnings: `overlap` "clipped 358>358" in Daylight M/L/W, and 1 per config with long names plus 30 more pledges (not traced). Light theme only; dark not run.
- [x] 3 Text: no ellipsis, long names wrap; tested with `?long=1&many=30` and empty (`ui-check`: text13, targets 44 px, contrast PASS).
- [ ] 3 `buttons.js` not run (it measures two fixed pages).
- [~] 3 Speed: engine hot paths with 5 years (12 pledges x 1,700 days) all < 50 ms (`perf.test.js`, best of 3 tries on a loaded machine; list+calc about 10 to 45 ms). `profile.js` not run: Pledge is not registered in the Hub. First paint: before the peek 35.0 KB gz (view 14.8, engine 17.3, CSS 2.9). `peek.js` (0.6 KB gz, imports nothing, draws the last render kept in kv `plg.peek.v1`) is written and tested but `features/integration/lazy.js` must list `peeks.pledge` for it to count (not my file).
- [ ] 3 Offline: the engine is local-first with rollback and the chaos test (1,000 ops, two devices, offline gaps) loses no tick; not tested on a real device.
- [ ] 3 Design critic, `rules-check.js`: not run.
- [ ] 4 Security, compliance, privacy reviews, Firestore rules tests: not mine, not done. Repo has made-up data only (`structure.test.js` checks).
- [x] 5 Nothing fixed to the first two owners: people come from the people list; the weight phase table is replaced by a plan path from the target.
- [ ] 6 Both owners use it, re-rating: not done.
### Pledge plan (pledge-ten section 5)
- [x] Golden streak/status tests; [x] 22 live sources + 2 new have fixtures; [x] migration test (old whole state to per-pledge and back, same maths; `io-ai.test.js`); [ ] reminder test on real phones (logic tested: `engine.test.js` reminders); [x] rules tests (view hides title and source); [x] chaos 1,000 runs, zero lost ticks; [x] export/restore round trip; [~] size: feature layer 80 KB raw / 31 KB gz without engine, engine about 100 KB raw; first-paint budget needs the peek wired (above); [~] contrast and clipping sweep passes in the runs above; [x] no JS errors in any run; [ ] 14-day user test.


## Launch round (2026-12-22)
- Laptop pages (`laptop.js`) for Today, Pledges, Recap, Partner from `design/laptop-pages-b.html`.
- Level and badges, five guided programmes, charts (strength, 20 weeks, history).
- Outside sources, off until switched on: GitHub (public activity), Strava (server, needs keys; never run live). Health needs the phone app.
- Money stakes: server side, off; no money moves without the CEO's approval (`docs/legal/pledge-stakes.md`). Never run against Stripe.

## Control-by-control parity with apps/pledge.html (A1)

IDs are from docs/features/pledge.md. "in code" means the action was found in the source, not that it was clicked.

| ID | Old feature | Now | Status |
|---|---|---|---|
| PLG-001 | Switch between the two people's pledges (remembered) | household identity; partner view | changed: no in-app person switch |
| PLG-002 | Back to the Hub | Hub navigation | in code |
| PLG-003 | Active pledges list drawn as tickets, with a "Kept today" summary and "Every pledge kept t | Today and Pledges tab | in code |
| PLG-004 | Empty state "No active pledges. Start a new one." and "Make a promise worth keeping." intr | empty state | in code |
| PLG-005 | "Nothing due today" / "rest day" states for pledges on chosen days | rest / nothing due states | in code |
| PLG-006 | Earned (finished) pledges folded under "Earned (n)" | Earned group | in code |
| PLG-007 | Best current streak across pledges | streak on rows and recap; a single "best streak" line not found | not found |
| PLG-008 | Theme follows the Hub | tokens | automatic |
| PLG-020 | New pledge form; Edit an existing pledge | p.new, p.f.save; laptop: side panel and pledge page | clicked by test |
| PLG-021 | Quick-start templates (e.g. water, wake-up time, reach a goal weight, a no-habit pledge) | templates, p.use | in code |
| PLG-022 | Title ("I pledge to…") and reason ("Why does this matter?", shown back on the card) | title and why fields | in code |
| PLG-023 | Choose how it is tracked: "I tick it" (own promise) or "Track an app" (ticks itself) | p.f.mode | in code |
| PLG-024 | Pick a source from groups Schedule, Gym, Diet, Skin, Home, Overall (22 source types, see n | p.f.src (25 sources) | in code |
| PLG-025 | Source options: which block, which chore, steps to reach, tasks to finish, litres each day | source options in the form | in code |
| PLG-026 | Schedule: every day, chosen days (S to S buttons), or "Times a week" with a number | p.f.day, weekly target | in code |
| PLG-027 | Length: 7, 14, 21, 30, 60, 90 days or custom ("For how many days"); start date | p.f.len, start date | in code |
| PLG-028 | More options: misses allowed | p.f.miss | in code |
| PLG-029 | Prize: name, link, photo (add, shrink, clear) | prize name, link, photo (p.f.rmphoto) | in code |
| PLG-030 | Delete a pledge | p.del | in code |
| PLG-040 | Schedule, one block: ticks when that block is ticked in Schedule | p.f.src, "" | in code |
| PLG-041 | Schedule, whole day: ticks when a set share of the day's blocks is done | p.f.src, "" | in code |
| PLG-042 | Schedule, morning blocks: ticks when every block before a cut-off time is done | p.f.src, "" | in code |
| PLG-043 | Gym, session: ticks when a workout is logged | p.f.src, "" | in code |
| PLG-044 | Gym, cardio: ticks when a cardio session is logged | p.f.src, "" | in code |
| PLG-045 | Gym, lift more than last time: total lifted beats the last session of the same day | p.f.src, "" | in code |
| PLG-046 | Gym, weigh-in: ticks when weight is logged | p.f.src, "" | in code |
| PLG-047 | Gym, on weight pace: seven-day average weight on or under the plan line | p.f.src, "" | in code |
| PLG-048 | Gym, reach a weight: one milestone | p.f.src, "" | in code |
| PLG-049 | Gym, steps: reaches a step count | p.f.src, "" | in code |
| PLG-050 | Diet, all meals eaten | p.f.src, "" | in code |
| PLG-051 | Diet, protein target (90 percent or more) | p.f.src, "" | in code |
| PLG-052 | Diet, calorie range on a finished day | p.f.src, "" | in code |
| PLG-053 | Skin, any routine step | p.f.src, "" | in code |
| PLG-054 | Skin, full routine | p.f.src, "" | in code |
| PLG-055 | Home, one chore | p.f.src, "" | in code |
| PLG-056 | Home, all chores due that day | p.f.src, "" | in code |
| PLG-057 | Home, to-do all done for the day | p.f.src, "" | in code |
| PLG-058 | Home, finish N tasks | p.f.src, "" | in code |
| PLG-059 | Home, water goal | p.f.src, "" | in code |
| PLG-060 | Home, water amount in litres | p.f.src, "" | in code |
| PLG-061 | Overall score high enough (updates when Insights is opened) | p.f.src, "" | in code |
| PLG-080 | Mark today kept on a self-ticked pledge, and undo ("✓ Kept today · undo") | p.check | in code |
| PLG-081 | Tap a day on the ticket strip to tick or untick it (self-ticked pledges, today and past da | p.day | in code |
| PLG-082 | Linked pledges tick themselves from the source app (day chips are read-only for them) | linked pledges are read-only | in code |
| PLG-083 | Progress per pledge: done, missed, left, misses allowed, streak, days left, ticks needed ( | counts on rows and pledge page | in code |
| PLG-084 | Status: active, kept (earned), failed (too many misses); on a kept pledge, "Mark complete" | p.claim | in code |
| PLG-085 | Start over today after a failure or finish | p.restart | in code |
| PLG-086 | Per-week pledges count ticks per week with weekly target | weekly pledges | in code |
| PLG-087 | Milestone pledges (reach a weight) show current value against the target | weight milestone | not checked |
| PLG-088 | Prize reveal on the ticket (name, image, link) once close or earned | prize block | in code |
| PLG-089 | Sync and save of the pledge state with local flush on leave | saving | automatic, not checked |
| PLG-090 | File import (prize photo) | photo picker in the form | in code |
| PLG-100 | Hub Pledge widget shows active pledges and ticks them | Pledge widget | in code |
| PLG-101 | Hub Insights page reads pledge state | Insights reads pledges | not checked |
