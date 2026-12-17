# Schedule: the spec for a 10

Date 2026-12-17. Brief: CEO "reach 10" (`/home/claude/work/ten-brief.txt`). Method: `ratings/METRICS.md`. Starts from `schedule-next.md`, `ratings/schedule.md`, `ratings/market/schedule.md`, `ceo-requests-2026-12-17.md`, `sharing-model.md`.

Today's scores: Old 6.1, drawn 5.9, planned 8.3. Target: 10 on every metric.

Prices are estimates from list prices the author knows. Not re-checked today. Confirm before budget sign-off.

## 1. What a 10 feels like

- 06:50. A soft notice: "Your day: Gym 07:30, work 09:00–17:00, dinner 19:30. Two chores fit at 18:00. Looks right?" Anusha taps Yes. Nothing typed.
- She opens the app and sees a timeline. A thin line shows now. The current block counts down in a ring.
- Gym is missed. At 08:15 a card says "Gym missed. Move to 18:30?" One tap. The chore that was at 18:30 moves to 19:00 on its own, with Undo.
- She says "dentist Tuesday 3pm". A preview shows Tuesday 15:00 with a travel block of 20 minutes before it. She taps Add.
- She long-presses a block and drags it 30 minutes later. It snaps to 5 minutes and warns if it overlaps.
- Planning with Bhargav: "Find a time for both" offers three slots from both calendars. One tap sends the event.
- At 21:00: "Evening: 7 of 9 done. Move 2 to tomorrow or let them go?" One tap. On Sunday: a short weekly review with one suggestion.
- Wake and sleep follow her first and last block. Skin, water and the alarm follow too. She set up none of it.

## 2. Per metric: what must be true for a 10

### M1 Feature completeness (25%)
- **10 =** all 30 features in `ratings/schedule.md` are Y (OS widgets, Live Activity, watch only in the native app), every old control still works (control-by-control proof), plus everything in section 4.
- **Gap:** planned 22.5/30 (7.5). Missing from the plan: drag (#3), countdown (#13), morning/evening ritual (#18), weekly review (#19), OS widgets (#20), travel and buffer (#25), and external calendar sync (#7 is partial).
- **Work:** S-07, S-12, S-13, S-14, S-15, S-18, S-22. Honest cap before native: 9.5.

### M2 Automation (20%)
- **10 =** all 16 core jobs have a no-typing path. In a 4-week trial: at least 95% of the routine is built from suggestions or "copy last week", at least 90% of missed blocks are resolved with one tap, at least 80% of events are made by natural language, voice or a picture. Block links to other apps are guessed by name with 95% right (golden test).
- **Gap:** planned 9.0. Missing: routine proposal from history, morning/evening cards, travel blocks, photo timetable.
- **Work:** S-04, S-08, S-09, S-10, S-11, S-16, S-19.

### M3 Ease of use (15%)
- **10 =** from Today: see the day 0 taps; tick 1; open a block 1; add an event by voice 2; move a block 2 (drag) or 3 (time chip); replan 1; day switch 1; find a time for both 2. New person builds a first day in under 2 minutes using a starter routine. No up/down arrows; a time chip or drag instead.
- **Gap:** planned 8.5. Old: "+ New" is 3 taps; full-screen routine editor.
- **Work:** mockups first, then the block sheet, the day switcher and timeline.

### M4 Cross-app links (10%)
- **10 =** every link in AUT-001…007, 018–023, 040, 041, 043, 050–054 fires by itself on the server with the app closed, shows why, and has Undo. Tick in any app updates the block within 5 seconds. Block ids replace "weekday plus text" matching.
- **Gap:** planned 9.0. Old links work only while the page is open and write other apps' documents.
- **Work:** server engine; block ids (DATA-MODEL §2.5); S-03, S-17.

### M5 Reliability and data safety (10%)
- **10 =** every block has an id; one record per block and per tick; soft delete; 30-day Undo; offline 72 hours; two devices edit for 10 minutes (1,000 random edits) with zero lost blocks. Time zones and daylight saving correct (test across 3 DST changes and a trip across zones). Nightly backup, export (JSON and .ics). Missed-block replan never loses an item and never runs without a tap.
- **Gap:** planned 8.5. Old has no ids, whole-array writes, no merge for `templateLog` and `choreLog`.
- **Work:** S-20, S-21 before any replan code.

### M6 Speed (5%)
- **10 =** Schedule code at most 80 KB raw; at most 3 reads on open (one day snapshot plus a listener); first screen at most 1.0 s on 4G; repeat open at most 0.4 s; timeline draws 24 hours of blocks in under 100 ms; drag at 60 fps; no long task over 50 ms.
- **Gap:** Old 257 KB, 18 reads. Today 1,471 KB, 65 reads.
- **Work:** code split, server-built day snapshot, SVG/CSS grid timeline (no heavy library).

### M7 Accessibility and readability (5%)
- **10 =** WCAG 2.2 AA; contrast 4.5:1 text and 3:1 icons; 44 px targets; 0 serious axe issues; 200% text with no clipping at 320 px; VoiceOver and TalkBack read the timeline as an ordered list ("07:30 to 08:30 Gym, done"); drag has a non-drag option; colour categories also have a name or pattern; countdown ring has a text time. No emoji icons.
- **Gap:** planned 8.0. Schedule is not in the checks today, so Old 4.0 is a guess.
- **Work:** add Schedule to the contrast, touch and axe checks first (S-23).

### M8 Sharing and household (5%)
- **10 =** one shared event record (no copies). Both-person day view. "Find a time for both". Busy-only level for people outside the household. Buddy sees ticks. Group (up to 5) shares one category. Coach can add a block, the owner can remove it. Live sync under 2 seconds. Plain words on who sees what. Pause sharing in 1 tap.
- **Gap:** planned 8.5. Busy-only, category groups and coach are proposals.
- **Work:** S-24, S-25, S-26 and `sharing-model.md`.

### M9 Design quality (5%)
- **10 =** critic at least 9 of 10; looks like Structured or Tiimo level polish; one colour language per category; timeline motion (now-line, drag settle) smooth at 60 fps; haptics native; no screen with two primary actions. Both owners say "premium".
- **Gap:** planned 8.5; only the widget is drawn.
- **Work:** mockups for timeline, block sheet, replan card, morning and evening cards, weekly review.

## 3. The complete feature list for a 10

Effort: S under 1 week, M 1–3 weeks, L over 3. **N** = native app needed.

| # | Feature | Home | Automation | Data source | Effort |
|---|---|---|---|---|---|
| S-01 | Block sheet: tick linked items, open link, edit, delete, notes, subtasks | Sheet | Tick block ticks items (AUT-007); link guessed by name | own | M |
| S-02 | Day switcher, week list, week grid, "+" per day | Header, Wide | Opens on today; tomorrow after 18:00 | own | M |
| S-03 | Visual timeline with now-line, colour by category | Wide, Tall | Built from blocks, events, chores, meals | own | M |
| S-04 | Replan missed block to next free slot; pass a chore to partner | Today card, row | AUT-050, AUT-053; one tap | own | M |
| S-05 | Reminders before blocks with Done and Snooze | Push | Lead by category; quiet hours | Web Push / APNs | L (N for reliable alarm) |
| S-06 | Overlap warning, counts line, overload hint | Add sheet, summary | "3 overlap. Fix?" | own | S |
| S-07 | Drag to move and resize (5 min snap); phone long-press; time-chip fallback | Wide, Tall | Suggests nearest free slot | pointer events | L |
| S-08 | Wake and sleep follow first and last block | Engine | Confirm once (AUT-041) | own | S |
| S-09 | Fit task or chore into free time | Find-time sheet | Morning proposal (AUT-052) | own | M |
| S-10 | Natural-language and voice add ("dentist Tue 3pm") | "+" field | Preview, confirm | chrono-node + todo-core | S |
| S-11 | Morning plan and evening shutdown cards | Today cards | Prefilled day; move unfinished | own | S |
| S-12 | Propose the routine from last 4 weeks; copy last week | Editor, onboarding | Accept all or pick | own | M |
| S-13 | Visual countdown ring; timed subtasks with timers | Widget, Clock | Starts with the block | own | M |
| S-14 | Weekly review: planned vs done by category, one suggestion | Sunday card | Auto-written | own | S |
| S-15 | Travel and buffer time blocks | Block sheet | From event location | Maps routing | M |
| S-16 | Photo of a paper timetable to blocks | Routine editor | AI reads, you confirm | Claude vision | M |
| S-17 | Block guess for links: meals, skin, groceries, gym | Engine | By name, 95% right | own | S |
| S-18 | Show external calendars in the day (read first) | Timeline | Auto, shared with Calendar app | Google, Microsoft, CalDAV | L |
| S-19 | Auto-schedule the week (rules, then AI) with reasons | "Plan my week" | Proposal card, Undo | own + Claude | L |
| S-20 | Block ids, per-record writes, history, Undo, Bin | Engine | none | Firestore | L |
| S-21 | DST and time zone correctness | Engine | none | Luxon / Intl | M |
| S-22 | OS widgets, Live Activity (countdown), watch complication | Native | Starts before the block | WidgetKit, ActivityKit | L, N |
| S-23 | Search events, chores, routine; category chips and filters (parity) | Search tab | Recents | on-device | S |
| S-24 | Busy-only sharing | Share sheet | Derived kind | own | M |
| S-25 | Category group up to 5; buddy view | Share sheet | Invite by code | own | M |
| S-26 | Coach adds a block, shows name, owner can remove | Share sheet | none | own | S |
| S-27 | Find a time for both (three slots, with reasons) | Add sheet | Overlays both people's free time | own | M |
| S-28 | Copy a day, free-time finder, stats (parity) | Menus | none | own | S |
| S-29 | Export day as .ics and a private feed URL | Settings | none | own | S |
| S-30 | Backup nightly; export JSON | Settings | Scheduled | own | S |

## 4. Best-in-world choices

| Hard part | Best choice | Licence | 3 | 1,000 | 100,000 |
|---|---|---|---|---|---|
| Timeline and drag | Own SVG/CSS grid with pointer events (no library) | ours | $0 | $0 | $0 |
| Time zones, DST | Luxon on the IANA database (or Temporal when stable) | MIT | $0 | $0 | $0 |
| Repeats | rrule.js | BSD-3 | $0 | $0 | $0 |
| Parsing "Tue 3pm" | chrono-node plus todo-core | MIT | $0 | $0 | $0 |
| Replan and fitting | Own deterministic scheduler (greedy with constraints, tested); AI only proposes extras | ours | $0 | $0 | $0 |
| AI plan, photo timetable | Claude small model, image on request, consent each time | pay as used | <$1 | $15–40 | $1,500–4,000 |
| Reminders | Web Push through FCM; native APNs | free | $0 | $2–5 | $150–400 |
| Travel time | Google Routes API or Mapbox Directions; OpenRouteService is free but slower and limited. Start with Routes; cache per route | pay as used | $0 (free allowance) | $5–30 | $800–3,000 |
| External calendars | Direct: Google Calendar API, Microsoft Graph, iCloud CalDAV (app password). Shared with Calendar app. See `calendar-ten.md` | free APIs | $0 | $0 | $0 plus engineering; unified API quote if needed |
| Data and sync | Firestore plus daily snapshot | pay as used | $0 | $3–10 | $400–1,200 |
| Native shell | Capacitor plus WidgetKit and ActivityKit extensions | MIT | $8 (Apple $99/yr) | $8 | $8 |
| Errors | Sentry | free / Team | $0 | $26 | $80–300 |

Total, rough: $10 at 3, $60–130 at 1,000, $3,000–9,000 at 100,000.

## 5. Quality bar and tests

1. **Replan golden test.** 60 scenarios (overlaps, midnight, DST, two people, locked blocks). Output equals the expected slot in at least 95%; the rest are listed and explained. Never moves without a tap (asserted).
2. **Link guess test.** 200 block names to the right app link, at least 95%.
3. **Parser test.** 200 event phrases, at least 98%.
4. **DST and zone test.** Spring and autumn change in two zones, plus a flight across zones.
5. **Sync torture.** 3 devices, 1,000 random edits, 10 runs, zero lost blocks.
6. **Control parity.** Old page control table vs new, no row missing.
7. **Tap test.** Playwright clocks each job; none over 2 taps (drag excepted, 3 with chip).
8. **Performance.** S-1..S-5 on a throttled 4G mid phone; drag at 60 fps measured.
9. **Accessibility.** axe, contrast, touch, 200% text, VoiceOver and TalkBack on the timeline.
10. **Push.** 20 block reminders on real iPhone and Android, at least 95% within 60 s.
11. **Real thumb test.** Drag on a 390 px phone while scrolling: no accidental drags in 50 tries.
12. **Owner test.** Both owners run their real week for 14 days. Log replan taps, rejected suggestions. Both answer yes to "Would you pay $20 for this alone?"

State plainly what was not tested.

## 6. Risks that could stop a 10

| Risk | Removal |
|---|---|
| Web push is not a native alarm | Say it in onboarding; ship native; do not sell it as an alarm before |
| Block ids and whole-array writes | S-20 first; replan never ships on the old model |
| Drag fights scrolling on phone | Long-press to lift; time-chip fallback; real thumb test |
| Replan surprises the person | Always a proposal card with Undo; never silent |
| Travel time costs grow | Cache; only for events with a location and a set mode; cap per day |
| Calendar sync approvals and privacy | Read-only first; verified OAuth; see `calendar-ten.md` |
| Sleep wording read as medical | "Suggestion" wording; no claims |
| Photo to blocks sends an image to AI | Explicit consent every time (App Store 5.1.2(i)); delete after |
| Too many cards (morning, evening, replan, weekly) | Max 2 cards at once; ranked; each can be switched off |

## 7. Questions for the CEO

1. Is drag a launch must (my advice: yes, it is the planner gesture, and the real thumb test decides it)?
2. Approve Google Routes (or Mapbox) for travel time at about $0.01 per event with a location?
3. Offer busy-only sharing to people outside the household at launch?
