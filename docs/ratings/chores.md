# Rating: Chores

Rated 2026-12-17 by the product analyst, method in [METRICS.md](METRICS.md). **Old** = the live app today; **New** = the approved design as specified (core-jobs, automation map, home map, Today mockup rev 4). Scores are 0-10, floored to one decimal, never rounded up. No code was run: Old scores come from the feature docs, the data-model audit, PERFORMANCE.md and CHECKS-BASELINE.md; New scores come from the design documents, so they are promises, not measurements.

## Summary

| Metric | Weight | Old | New |
|---|---|---|---|
| M1 Features | 25% | 6.6 | 7.5 |
| M2 Automation | 20% | 7.2 | 8.4 |
| M3 Ease of use | 15% | 8.0 | 9.1 |
| M4 Cross-app links | 10% | 5.5 | 7.7 |
| M5 Reliability / data safety | 10% | 5.5 | 7.5 |
| M6 Speed | 5% | 6.0 | 6.0 |
| M7 Accessibility | 5% | 4.5 | 8.0 |
| M8 Sharing / household | 5% | 7.0 | 8.0 |
| M9 Design quality | 5% | 5.0 | 7.5 |
| **Weighted total** | 100% | **6.5** | **7.9** |

**Reading the result.** Chores is the strongest of the three: rooms, flexible frequencies, snooze, 'plan my time', can't-do and pass, how-to steps, history and Schedule link are rare in this market. Gaps are the things Tody and Sweepy sell: ready-made chore templates, a fairness view, reminders and rewards. New adds fairness and free-time fitting on paper.

## Evidence per metric

**M1 Features.** Market list below has 31 features from Tody, Sweepy, Flatastic, 'Chores, Rewards and Allowance' (the OurHome search returned this app; OurHome's own page was not reachable), plus Family Fair Play, Nipto, Wipzie, ChoreBlaster, Chorlio and others from the iTechGuides list of 23. Have = 1, Partial = 0.5, Missing = 0. Old 20.5/31, New 23.5/31. Gamification and kids' rewards are counted because leaders lead with them, even though a two-adult household may not want them (see the ranking).

**M2 Automation.** Core jobs weighted by how often they happen (weight in the table). A job scores 1 if it needs no typing (automatic, suggest-then-confirm or one tap), 0.5 if typing is only sometimes needed, 0 if always typed. Old 7.2, New 8.4. The widget design adds fair rotation (AUT-054), free-time fitting (AUT-052) and can't-do choices (AUT-053); setting up chores is still typed in both.

| Job | Weight | Old | New | Note |
|---|---|---|---|---|
| See what is next for me | 1 | 1 | 1 |  |
| Mark a chore done | 3 | 1 | 1 | one tap |
| Done with note or earlier | 1 | 1 | 1 | note optional |
| Undo | 1 | 1 | 1 |  |
| Move later | 1 | 1 | 1 |  |
| Plan my time | 1 | 1 | 1 |  |
| Can't do it, pass on | 1 | 1 | 1 | choices; New adds best-first |
| See steps and supplies | 1 | 1 | 1 |  |
| Find a chore, do one early | 1 | 0.5 | 0.5 | search typed; filters tap |
| Decide whose turn it is, fairly (weight 2) | 2 | 0.5 | 0.75 | Old manual rotation; New AUT-054 after both agree |
| Remember to do the chore | 2 | 0 | 0.75 | no reminder in Old |
| Fit chores into the day | 1 | 0.5 | 0.75 | Old: Plan my time; New AUT-052 |
| Set up chores (13 fields) | 1 | 0 | 0 | typed |
| Chore ticks the Schedule block | 1 | 1 | 1 | AUT-004 |

**M3 Ease of use.** Taps from Today to finish each core job (estimated from the tab structure and the widget design; **not clocked on a device**). Score = 7 x share of jobs at 2 taps or fewer (3 taps = half) + up to 3 for label clarity and first-use steps. Old 86% of jobs within 2 taps, New 95%. Clarity: Old 2.0/3, New 2.5/3. Old: the Hub Chores widget already ticks, snoozes and undoes (CHR-130). New: sheets for note, can't-do, steps and search are specified; 5 of 11 jobs are drawn today.

| Job | Old taps | New taps |
|---|---|---|
| See next | 1 | 1 |
| Mark done | 1 | 1 |
| Note / earlier | 3 | 2 |
| Undo | 1 | 1 |
| Move later | 1 | 2 |
| Plan my time | 3 | 2 |
| Can't do it | 3 | 3 |
| Steps and supplies | 2 | 2 |
| Partner's chores | 2 | 1 |
| Find any chore | 2 | 2 |
| Counts | 1 | 1 |

**M4 Cross-app links.** Each natural link: automatic = 1, one-tap confirm = 0.5 (Old) or 0.75 (New, suggested-then-confirm), none = 0. Old 5.5, New 7.7.

| Link | Old | New | Evidence |
|---|---|---|---|
| Chore ticks Schedule block and back | 1 | 1 | AUT-004; CHR-133 parity |
| Chores in Calendar | 1 | 1 | CHR-131 |
| Pledge reads chore completions | 1 | 1 | CHR-132 |
| Hub widget and Up next | 1 | 1 | CHR-130 |
| Schedule's older chore list stays in step | 0.5 | 1 | DUP-3 text/link matching in Old; New merges |
| Chores fit into free time | 0 | 0.75 | AUT-052 |
| Can't do reschedules or passes | 0.5 | 0.75 | CHR-054 manual pass; AUT-053 inbox |
| Supplies low go to Grocery | 0 | 0 | 'Supplies needed' is plain text; not designed |
| Chore effort feeds Insights / Schedule load | 0 | 0.5 | R-14 load(range, who) |

**M5 Reliability / data safety.** Old 5.5, New 7.5. Old: `chores` and `history` are saved with a plain `set` and both Chores and Schedule hold the arrays in memory, rated high conflict risk in DATA-MODEL. Chore done lives twice (DUP-2), chore lists twice (DUP-3); Schedule's history entries lack `id` and `choreId`. Strengths: Export backup, validated Restore, a safety copy and Undo last restore (CHR-111-113), completion undo. Offline not tested. New: ids, merge saving, changes log, toast Undo; unbuilt, 7.5.

**M6 Speed.** Old 6.0, New 6.0. `apps/chores.html` is 171 KB raw / 46 KB gzip (S-2 80 KB: FAIL x2.1), 13 reads on open (pass), first paint 0.78 s, largest 0.94-0.98 s, 2 long tasks totalling 141 ms (PERFORMANCE.md). New is unmeasured; equal to Old.

**M7 Accessibility.** Old 4.5, New 8.0. Old: not in the contrast sweep; ✎ ✕ and arrow glyph buttons; sheets are bottom sheets on phone. New: design-system rules; mockup checked, Chores sheets not drawn yet.

**M8 Sharing / household.** Old 7.0, New 8.0. Old: household data both always see; 'who am I' selector; a third member without login; pass to someone. New: who-am-I comes from the login; inbox request to pass; fair rotation needs both to agree (Q-5, CEO answered 2026-12-16).

**M9 Design quality.** Old 5.0, New 7.5. Old: original look, glyph icons. New: widget in the design system; critic sign-off pending.

## Category feature list (whole market)

Kind: **C** common (in most leaders), **R** rare but great (in one or two, or in none of the big names). Have / Part (partial) / Missing.

| # | Feature | Kind | Seen in | Old | New | Note |
|---|---|---|---|---|---|---|
| 1 | Recurring chores, flexible frequency (daily, weekdays, every N days, as needed) | C | Tody, Sweepy, Flatastic | Have | Have | CHR-072 |
| 2 | Assign to people, third person without login | C | all | Have | Have | CHR-072, 110 |
| 3 | Rooms / areas | C | Tody, Sweepy | Have | Have | room field; CHR-035 room health |
| 4 | Urgency shown per chore or room (dirtiness bars, overdue) | C | Tody, Sweepy | Have | Have | CHR-037 pills, CHR-035; no colour bar |
| 5 | Mark done, with note, back-dated | C | Flatastic, Rewards app (backdating paid) | Have | Have | CHR-050 |
| 6 | Undo a completion | C | Flatastic | Have | Have | CHR-051; toast Undo |
| 7 | Snooze / move later | C | Tody, Sweepy | Have | Have | CHR-052 |
| 8 | Rotation / turn-taking | C | Flatastic, Schedgy, Chap, Rewards app | Part | Have | rotation fields exist; not a listed control; passing exists |
| 9 | Fair-share by effort over weeks | R | Tody FairShare, Family Fair Play | Missing | Have | AUT-054, both must agree |
| 10 | Auto daily schedule that spreads workload | R | Sweepy, BeTidy | Missing | Have | Old: none; New: AUT-052 fits into free time (proposal) |
| 11 | 'I have 30 minutes' planner | R | none of the leaders | Have | Have | CHR-053 |
| 12 | Can't do it: reschedule, pass to partner | R | none; closest Flatastic | Have | Have | CHR-054, 055; AUT-053 |
| 13 | How-to steps and supplies | R | Tody guide, Wipzie AI guidance | Have | Have | CHR-056 (inferred guidance) |
| 14 | Reminders before and after due | C | Flatastic, Rewards app | Missing | Part | No chore reminder in Old; New via engine and AUT-052 |
| 15 | Seasonal pause / vacation hold | C | Tody | Part | Part | Snooze to a date only |
| 16 | Ready-made chore library or cleaning level presets | C | Tody, BeTidy | Missing | Missing | Demo data only |
| 17 | History, who did what, search, edit | C | Flatastic, Tody | Have | Have | CHR-090-094 |
| 18 | Stats and consistency chart | C | Tody Reports, Sweepy | Have | Have | CHR-090, 095 |
| 19 | Points, coins, leaderboard | C | Sweepy, ChoreBlaster, Nipto, Rewards app | Missing | Missing | none |
| 20 | Streaks | C | Sweepy, Chorish | Part | Part | Via Pledge reading chores (CHR-132) |
| 21 | Rewards, allowance, approvals | C | Rewards app, KidTask, DooCoins | Missing | Missing | none (kids' feature) |
| 22 | Calendar view of chores | C | Cozi, OurHome-type apps | Have | Have | CHR-131 |
| 23 | Link to the daily routine (tick both) | R | none | Have | Have | CHR-075, 133; AUT-004 |
| 24 | Home-screen widget | C | Sweepy (iOS), others | Have | Have | Hub Chores widget |
| 25 | Watch or voice (Alexa) | C | Sweepy Watch, Nipto Alexa | Missing | Missing | none |
| 26 | Shared grocery / expenses next to chores | C | Flatastic, OurHome-type | Have | Have | Grocery and Budget in the Hub |
| 27 | Backup and restore, safety copy | R | none | Have | Have | CHR-111-114 |
| 28 | Alternating weeks pattern | R | none | Have | Have | CHR-077 |
| 29 | Photo proof / enforcement | R | Chorlio | Missing | Missing | none; low fit for adults |
| 30 | Offline use | C | Flatastic, Chorish | Part | Part | Not tested in Old; New designed |
| 31 | Pinboard / shared notes | C | Flatastic | Part | Part | Notes and lists exist in the Hub, not tied to chores |

## Top 5 missing features, ranked

1. **Reminders before and after due**: chores slip without a nudge; Flatastic and every kid app have it. The engine exists (reminders), only the chore rule is missing.
2. **Starter chore library and cleaning-level presets**: Tody's first-run win: pick a level, get a plan. Saves typing 13 fields per chore.
3. **Fair-share view (who did how much, effort-weighted)**: the argument a couple actually has; Tody FairShare and Family Fair Play. In New as AUT-054; the visible score is not drawn.
4. **Auto-schedule the day's chores**: Sweepy's main promise; New has it as a proposal (AUT-052).
5. **Seasonal pause / vacation hold**: stops a month of 'overdue' when away; Tody has it, snooze-to-date is only a partial.

## Manual-entry jobs that could be automated

| Job done by typing today | Could become | How |
|---|---|---|
| Typing each chore (13 fields) | Pick from a starter library, edit time and room | templates by room |
| Deciding whose turn | Automatic fair rotation, shown as 'Next: Sam' | AUT-054 |
| Remembering to do it | Reminder at the chore's time, or when the Schedule block starts | AUT-052 planned time |
| Logging 'done' | Tick from lock-screen action; Schedule block ticks the chore | AUT-060, AUT-004 |
| Supplies running out | Supplies list to Grocery with one tap | supplies become products |
| Moving missed chores | Suggest next free slot | AUT-053 |

## Standout features from the wider market

Beyond the named leaders: roundups, indie and newer apps. "Fit" is my judgement for Home Hub (two people, one household, PWA, no bank access today).

| App | Feature | Why it is great | Fit for Home Hub |
|---|---|---|---|
| Tody | Dirtiness bar per task, FairShare, seasonal pause, tasks roll over, cleaning-level presets, Reports | Chores that are due 'enough' not 'exactly today' | High: presets, FairShare, dirtiness colour |
| Sweepy | Daily auto-schedule that spreads workload, coins and leaderboard (can switch off), iOS widget, Apple Watch, sharing schedules | The plan is made for you | High: auto-schedule; leaderboard off by default |
| Flatastic | Reminders before and after due, custom effort points per task, chore undo, shared bills and grocery list, offline access | Whole-flat tool | High: effort points feed fairness |
| Family Fair Play | Makes workload fairness visible | The core couple conflict | High |
| Chores, Rewards and Allowance | Points, cash, approval requests, timers, backdating | Kids' economy | Low for adults; maybe for a future family tier |
| Nipto | Alexa support, leaderboards | Voice for chores | Low-medium (needs voice path) |
| Wipzie | AI cleaning guidance, stain help | On-demand how-to | Medium: ties to CHR-056 and a future AI tier |
| Chorlio | Proof-based tracking and app blocking | Strict enforcement | None: wrong tone for a household of adults |
| Chorish | Offline chore board | Works anywhere | Medium: offline is a PWA must-have |

## What was not checked

- OurHome's own site was not reachable in this session; no OurHome claim is used in the scores. The 'Chores, Rewards and Allowance' App Store page is a different app.
- Tody's and Sweepy's pages list premium prices but not which features are paid; not used.
- No device test of Old or New; tap counts are estimates; Chores accessibility not measured.

## Sources

- Tody App Store: https://apps.apple.com/us/app/-/id595339588
- Sweepy App Store: https://apps.apple.com/us/app/id1498897320
- Flatastic App Store: https://apps.apple.com/us/app/flatastic-manage-your-home/id840810742
- Chores, Rewards, and Allowance App Store: https://apps.apple.com/us/app/-/id1178397615
- iTechGuides, best chore apps 2026 (23 apps): https://www.itechguides.com/best/chore-apps/
- Repo: docs/features/chores.md, core-jobs-2.md section 9, 17-automations-2.md (AUT-004, 052, 053, 054, 060), DATA-MODEL.md (DUP-2, DUP-3, write risk), PERFORMANCE.md, CHECKS-BASELINE.md
