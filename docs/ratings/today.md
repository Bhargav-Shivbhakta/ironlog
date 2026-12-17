# Rating: Today (the hub itself)

Rated 2026-12-17 by the product analyst, method in [METRICS.md](METRICS.md). **Old** = the live app today; **New** = the approved design as specified (core-jobs, automation map, home map, Today mockup rev 4). Scores are 0-10, floored to one decimal, never rounded up. No code was run: Old scores come from the feature docs, the data-model audit, PERFORMANCE.md and CHECKS-BASELINE.md; New scores come from the design documents, so they are promises, not measurements.

## Summary

| Metric | Weight | Old | New |
|---|---|---|---|
| M1 Features | 25% | 4.8 | 7.2 |
| M2 Automation | 20% | 5.6 | 8.1 |
| M3 Ease of use | 15% | 5.8 | 8.8 |
| M4 Cross-app links | 10% | 6.2 | 9.3 |
| M5 Reliability / data safety | 10% | 5.5 | 7.5 |
| M6 Speed | 5% | 2.0 | 2.0 |
| M7 Accessibility | 5% | 4.5 | 8.0 |
| M8 Sharing / household | 5% | 5.0 | 7.5 |
| M9 Design quality | 5% | 5.0 | 8.0 |
| **Weighted total** | 100% | **5.1** | **7.6** |

**Reading the result.** Today already beats Notion-style dashboards on live data and in-place actions, and the New design adds the 'what matters now' and review rituals that Any.do and Sunsama sell. What both lack are the planning engines (time-blocking, capacity warning, auto-reschedule beyond proposals) and OS-level widgets and lock-screen presence, because it is a PWA.

## Evidence per metric

**M1 Features.** Market list below has 29 features from Apple Today view / Reminders Today list, Notion home dashboards, Any.do and Microsoft To Do 'My Day', Sunsama, plus Motion, Morgen, Structured, Ellie, Habitica and others (Jotform and Morgen roundups). Have = 1, Partial = 0.5, Missing = 0. Old 14/29, New 21/29. 'Old' is the live Hub Today page and phone home; 'New' is Today mockup rev 4 and the automation map. Apple's Today View and Smart Stack are known from general knowledge: Apple's own page was not fetched.

**M2 Automation.** Core jobs weighted by how often they happen (weight in the table). A job scores 1 if it needs no typing (automatic, suggest-then-confirm or one tap), 0.5 if typing is only sometimes needed, 0 if always typed. Old 5.6, New 8.1. Today's job is to surface and confirm. The Old hub shows data but asks you to build your own day; New adds Now, Smart Stack, Needs you, evening review and proposals.

| Job | Weight | Old | New | Note |
|---|---|---|---|---|
| See the day and what is next | 2 | 1 | 1 |  |
| Do the next item in place (tick, log, pay) | 3 | 1 | 1 | one tap |
| Quick capture | 2 | 0.5 | 0.5 | typed, routed by rules; AI on paid is still typed |
| Decide what matters today | 2 | 0 | 0.5 | New: Smart Stack picks; no explicit pick |
| Reschedule what slipped | 1 | 0 | 0.75 | AUT-050 / 053 proposals |
| Review the evening | 1 | 0 | 1 | Evening review card |
| Know what still needs me | 1 | 0.5 | 1 | Needs you |
| See the partner's share | 1 | 0.5 | 1 |  |
| Open any app | 1 | 1 | 1 |  |
| Change the layout | 1 | 0.5 | 0.5 | drag or sheet |
| Get nudged at the right time | 1 | 0.5 | 0.75 | AUT-017, AUT-062 |

**M3 Ease of use.** Taps from Today to finish each core job (estimated from the tab structure and the widget design; **not clocked on a device**). Score = 7 x share of jobs at 2 taps or fewer (3 taps = half) + up to 3 for label clarity and first-use steps. Old 55% of jobs within 2 taps, New 90%. Clarity: Old 2.0/3, New 2.5/3. Old: widgets sit on the Today page, so ticking is 1 tap. New: every widget acts in place, Add is one field. Neither has a morning 'choose what matters' step.

| Job | Old taps | New taps |
|---|---|---|
| See the day | 0 | 0 |
| Tick or log in place | 1 | 1 |
| Quick add | 2 | 2 |
| Pick what matters | 5 | 3 |
| Reschedule slipped item | 4 | 2 |
| Evening review | 5 | 1 |
| Needs you | 3 | 1 |
| Partner's share | 3 | 1 |
| Open an app | 1 | 1 |
| Change layout | 3 | 3 |

**M4 Cross-app links.** Each natural link: automatic = 1, one-tap confirm = 0.5 (Old) or 0.75 (New, suggested-then-confirm), none = 0. Old 6.2, New 9.3.

| Link | Old | New | Evidence |
|---|---|---|---|
| Bill due to task; task ticked pays the bill | 1 | 1 | AUT-010, 011 |
| Block ticked ticks its meals, steps, chores, tasks | 1 | 1 | AUT-007 |
| Workout logged ticks the Gym block | 1 | 1 | AUT-001 |
| Pledge ticks from linked habits | 1 | 1 | AUT-044 |
| Everything with a time or date shows through the agenda | 0.5 | 1 | AUT-018: Old copies, New reads in place |
| Low stock to Grocery | 0.5 | 0.75 | AUT-031 |
| Missed block to next free slot | 0 | 0.75 | AUT-050 |
| Skin and water follow wake and sleep | 0 | 1 | AUT-041 |

**M5 Reliability / data safety.** Old 5.5, New 7.5. Old: Hub writes into nearly every app's document, 13 apps write into other apps' documents (DATA-MODEL), ticks are stored twice (DUP-6) and water three ways (DUP-1); 14 places start with a profile picker; opening the Hub reads about 65 documents. Offline not tested. New: layouts and changes in per-person documents, deterministic ids, toast Undo; unbuilt.

**M6 Speed.** Old 2.0, New 2.0. Today loads 1,471 KB of own code (S-1 budget 150 KB: about 10x over), 38 requests, 65 reads on open (budget 20), largest paint 1.04 s, 21 duplicate reads (PERFORMANCE.md). 8 banner images are 1.7-5.4 MB each but load only when chosen. The New design is bigger in scope and has no measurement, so no gain is credited.

**M7 Accessibility.** Old 4.5, New 8.0. Old: hub has the worst contrast count on the site at 1440 px (15 of 53 low-contrast texts) and many controls under 44 px at 390 px (CHECKS-BASELINE). New: design-system accessibility rules, Larger text without clipping, reduced-motion calm edit mode, checked in the mockup harness (not on real devices).

**M8 Sharing / household.** Old 5.0, New 7.5. Old: two profiles, switch without signing out, no shared view. New: partner strip (Cook together, Chores split, Shared budget, Tasks given) and household settings.

**M9 Design quality.** Old 5.0, New 8.0. Old: many styles in one page. New: three looks, banner scenes, iOS-26-style capsule buttons; awaiting design critic (U-9).

## Category feature list (whole market)

Kind: **C** common (in most leaders), **R** rare but great (in one or two, or in none of the big names). Have / Part (partial) / Missing.

| # | Feature | Kind | Seen in | Old | New | Note |
|---|---|---|---|---|---|---|
| 1 | One glance at the whole day across areas | C | Apple Today, Notion, Sunsama | Have | Have | Hub Today page with widgets (HUB-036) |
| 2 | Customisable widgets, sizes, reorder | C | Apple widgets, Notion | Have | Have | Layout per profile; New per size class too |
| 3 | Interactive widgets (act without opening) | C | Apple widgets | Have | Have | Tick, log, pay, check in |
| 4 | 'Now' card: the one thing for this minute | R | Apple Smart Stack-like, Ellie focus | Part | Have | New Now card; Old Up next list |
| 5 | Time-of-day stack that changes by itself | R | Apple Smart Stack | Missing | Have | New Smart Stack (3 times of day) |
| 6 | Morning pick: choose what goes on today's list | C | Any.do My Day, Microsoft To Do My Day, Sunsama ritual | Missing | Missing | Not designed; nearest is the Smart Stack |
| 7 | Evening review / shutdown ritual | R | Sunsama, Jotform-style shutdown | Missing | Have | New: Evening review and This week |
| 8 | Unfinished items return or roll over | C | Microsoft To Do My Day, Todoist | Part | Part | Overdue stays on To-Do; not a daily reset |
| 9 | Time-block tasks onto the calendar | C | Sunsama, Motion, TickTick, Morgen | Part | Part | Schedule app only; chores into free time AUT-052 |
| 10 | Capacity / overload warning | R | Motion | Missing | Missing | Not designed |
| 11 | Auto-reschedule when a block is missed | R | Motion, Morgen | Missing | Have | AUT-050 (proposal) |
| 12 | Quick capture with routing to the right place | C | Any.do, Amie, Structured | Have | Have | Ask bar: 'buy milk' to Grocery; New Ask or add |
| 13 | Search everything | C | Notion, Apple | Have | Have | Ctrl K (HUB-010); New Search across tasks, meals, notes, apps |
| 14 | Weather and greeting banner | C | Apple Today | Have | Have | HUB-017, 033 |
| 15 | Reminders and lock-screen actions | C | Any.do, Apple | Part | Have | Alarms and nudges; New AUT-060 needs push |
| 16 | 'Needs you' summary of overdue items | C | Apple Reminders Today list (due and overdue) | Part | Have | AUT-017 evening nudge; New Needs you |
| 17 | Partner strip: what is shared with the other person | R | Cozi, Any.do shared lists | Part | Have | Profile switch only in Old |
| 18 | Progress rings for the day | C | Apple | Part | Have | Stat strip; New day rings |
| 19 | Weekly insights and score | R | Monarch Weekly Recap (money), Sunsama weekly | Have | Have | Insights page / widget |
| 20 | Undo for any change | C | modern apps | Part | Have | Old double-tap confirm; New toast Undo |
| 21 | OS home-screen and lock-screen widgets | C | Apple, Any.do, Todoist | Missing | Missing | PWA cannot |
| 22 | Focus mode (only the current task) | R | Ellie | Part | Part | Clock focus sessions exist; no Today mode |
| 23 | External calendar or email in the day | C | Sunsama (Asana, Trello, Notion, email), Motion | Missing | Missing | None |
| 24 | Voice and Shortcuts | C | Apple | Part | Part | Hub voice exists; Siri later (AUT-070) |
| 25 | AI day planning | R | Morgen (energy and capacity), Motion | Missing | Part | AI only for meal plan and Ask or add on paid |
| 26 | Habits and streaks next to tasks | C | Habitica, TickTick | Have | Have | Pledge, streaks |
| 27 | Free-form pages and notes | C | Notion | Part | Part | Notes and lists widget |
| 28 | Install on phone and laptop, per-device layout | C | all | Part | Have | PWA; New phone, tablet, laptop layouts |
| 29 | Task roulette / gamified pick | R | Beedone, Habitica | Missing | Missing | Not designed |

## Top 5 missing features, ranked

1. **Morning pick (My Day)**: the daily ritual of Any.do and Microsoft To Do: choose what goes on today's list from overdue and due items; it is what makes a hub feel like yours.
2. **Capacity warning**: Motion warns when commitments exceed hours; Schedule knows blocks and chores know minutes; Today could say 'too much for today'.
3. **OS widgets, lock-screen presence**: Apple widgets are the benchmark; as a PWA we only get push, so this needs the native-wrapper decision.
4. **External calendar and email in the day**: Sunsama and Motion pull the real calendar; people live in Google or Outlook calendars.
5. **Rollover of unfinished items**: Microsoft To Do My Day resets at midnight and returns unfinished tasks to their lists; Today could do the same for planned items.

## Manual-entry jobs that could be automated

| Job done by typing today | Could become | How |
|---|---|---|
| Choosing what to do today | Suggested day: due, overdue and planned items ranked, confirm once | uses AUT-050 and chores AUT-052 data |
| Typing a quick add | Voice or Siri shortcut, parsed by the Ask rules | AUT-070 |
| Moving what slipped | Evening review offers 'move all to tomorrow' | one tap |
| Reviewing the week | Weekly recap written for you | reads Insights |
| Switching between areas | Smart Stack already does it by time | tune with real use |

## Standout features from the wider market

Beyond the named leaders: roundups, indie and newer apps. "Fit" is my judgement for Home Hub (two people, one household, PWA, no bank access today).

| App | Feature | Why it is great | Fit for Home Hub |
|---|---|---|---|
| Apple Today view and Smart Stack | Rotating widget stack that shows the right widget by time (general knowledge, not fetched) | Right thing at the right time | Already in New |
| Apple Reminders | Today smart list gathers due and overdue (Jotform roundup) | Zero setup | High: Needs you |
| Any.do | My Day prompts each morning for what belongs on today's list; shared lists (Jotform, Morgen) | Daily ritual | High |
| Microsoft To Do | My Day resets at midnight and unfinished tasks return | Fresh start | Medium |
| Sunsama | Guided daily planning, drag tasks onto the calendar as time blocks, pulls from Asana, Trello, Notion, email | A calm ritual | High: ritual; low: integrations |
| Motion | Auto-scheduling that replans when meetings change, capacity warning | Planning done for you | Medium: we have the data |
| Morgen | AI schedules around energy and capacity, rounds up underestimated times, Frames | Realistic days | Medium, paid AI tier |
| Structured | Visual phone timeline with natural-language entry | Day as a timeline | High: matches Schedule |
| Ellie | Focus Mode shows only the current task, brain-dump space | Calm | Medium: Now card |
| Habitica / Beedone | RPG gamification; Task Roulette picks a task for you | Fun | Low |
| Notion | Build-your-own daily dashboard, no built-in shutdown or auto-scheduling | Flexible | Already surpassed in function |

## What was not checked

- Apple's Today View/widgets and Notion's home were not fetched; they are described through the Jotform roundup and general knowledge.
- Sunsama's own site was not fetched; its description comes from Morgen's comparison page.
- No device test. Today accessibility was measured only for the Old hub (CHECKS-BASELINE); New is the mockup.

## Sources

- Jotform, 10 best daily planning apps 2026: https://www.jotform.com/blog/daily-planning-apps/
- Morgen, Sunsama alternatives 2026: https://www.morgen.so/blog-posts/10-sunsama-alternatives-in-2025
- Any.do, what makes the best daily planner: https://www.any.do/blog/?p=8195
- Repo: docs/design-system/today.md, docs/features/hub.md, 17-automations-2.md (AUT-001, 007, 010, 011, 017, 018, 031, 041, 044, 050, 060, 062), DATA-MODEL.md, PERFORMANCE.md, CHECKS-BASELINE.md
