# Chores: the plan for a 10

Written 2026-12-17. Follows `ten-brief.txt`. Inputs: `ratings/chores.md`, `ratings/market/chores.md`, `product/chores-next.md`, `ceo-requests-2026-12-17.md`, `sharing-model.md`. Today: 6.5 old, 7.9 on paper. **est.** = my planning figure, not a quote. **[N]** = needs the native app. Effort: S under 3 days, M 1–2 weeks, L more.

## 1. What a 10 feels like

- 07:00. A notification: "Today: 4 chores, 45 min. Fits after lunch. Split fairly: you 3, partner 1." One tap says Yes. The partner sees the same list.
- First setup, once: the person ticks rooms and "has a dog, has a balcony". Fifty chores appear with times and how-to steps. One tap confirms all. No typing.
- After a hard leg day, vacuuming moves to the partner as an offer. Accept in one tap.
- At 14:10 the person ticks "Bins" on the lock screen. Schedule's block ticks too.
- "Can't do it": three ready choices, best first (next free slot, pass to partner, skip). One tap.
- The dish soap runs low. It lands on the Grocery list as a proposal.
- Sunday: "This month you did 52%, partner 48%." Either person can hide this view.

## 2. Per metric: what 10 means, the gap, the work

| M | A 10 means (testable) | Gap vs the plan | Work to close |
|---|---|---|---|
| **M1 Features (25%)** | ≥ 30 of 31 market rows Have (today 20.5; plan about 26). Out only by CEO sign-off (leaderboard, kids' allowance). Watch and voice done natively. | Plan lacks: seasonal pause as a full feature (row 15), streaks in-app (row 20), photo proof, voice and Watch (row 25), reminders at the right level. | Plan items 1–13. Add: vacation hold with a date range [S]; in-app streak per person [S]; Siri and Watch complication [N, L]. |
| **M2 Automation (20%)** | ≥ 95% of jobs need no typing, including **setup** (today typed, 13 fields) and "find a chore". Each morning list is built with no input. Every chore reminder is automatic and quiet if done. | Setup is typed. Morning list and fairness are designed, not built. | Room-and-household setup with templates [M]; AI fills how-to and supplies [S]; auto-fit to free time (AUT-052) [M]; fair split (AUT-054) [S]; search by voice [S]. |
| **M3 Ease (15%)** | Every daily job ≤ 2 taps from Today (can't-do and plan-my-time included; today 3). First success for a new user: ≤ 60 s and ≤ 5 taps to a ticked chore, no typed field. 5 of 5 test users name every label correctly. | Can't-do 3 taps; no first-run design. | Make can't-do a 2-tap sheet with the best choice pre-selected; design the first run; time every job on a phone. |
| **M4 Links (10%)** | All 9 links fire alone, undoable: Schedule block, Calendar, Pledge, Hub widget, Schedule list merged, free-time fit, can't-do reschedule, supplies to Grocery, effort to Insights. Plus: Training heavy-day shift; cleaner cost to Budget (proposal). 100% tested. | Supplies to Grocery is "not designed". Merge of the two chore lists is not done. | Merge lists first (DUP-3); build supplies link and Training shift; link tests. |
| **M5 Reliability (10%)** | One record per chore and per completion with ids. Merge-safe saving. Zero lost ticks in a 1,000-run chaos test, two phones ticking the same chore at once. Offline 7 days. Undo ≥ 30 days. Restore tested (exists). | Plain `set` of whole arrays; chore done lives twice; Schedule history lacks ids. | Data migration with reversible test; change log; toast Undo everywhere. |
| **M6 Speed (5%)** | ≤ 80 KB raw first load (today 171 KB), ≤ 8 reads (13 today), largest paint ≤ 1.2 s. Tick ≤ 100 ms. | Fails size ×2.1. | Split by tab; lazy-load history, stats and how-to; read only open chores. |
| **M7 Accessibility (5%)** | Contrast ≥ 4.5:1 (7:1 main text), text ≥ 16 px, 200% size with no clipping at 10 widths, targets ≥ 44 px, all controls named, urgency never by colour alone. No glyph icons (✎ ✕). | Unmeasured; glyph buttons. | CI sweep, real icons, screen-reader pass. |
| **M8 Sharing (5%)** | Both people see and tick live (≤ 2 s). Helper link (cleaner or child) sees only their chores; flat group of up to 5; rotation starts only when both accept. Rules tests 100% pass; helper link revocable and expiring. | Helper and group are plan items, not built. | Helper link (signed token function), `circles`, rules tests. |
| **M9 Design (5%)** | Critic ≥ 9. Room meter feels alive. Both owners ≥ 9/10 on "feels native". | Original look with glyph icons. | Design-system build; room meter art; tick micro-motion. |

## 3. Complete feature list for a 10

| # | Feature | Home | Automation | Data source | Effort |
|---|---|---|---|---|---|
| 1 | Chore reminders, quiet if done | W, push | At slot time or 09:00 | Own | S |
| 2 | Morning list, fitted and split fairly | W, S | 07:00 proposal, one tap | Schedule, Own | M |
| 3 | Fair-share view, 4-week trend | A, W | Effort-weighted | Own | S |
| 4 | Ready-made chore library and room setup | A, S | Tick rooms; confirm all | Own text | M |
| 5 | Room cleanliness meter | W, A | From last done and frequency | Own | M |
| 6 | Supplies to Grocery | S | Low stock proposal | Grocery | S |
| 7 | Helper link (no account) | S, A | Helper tick counts | Own | M |
| 8 | Points and rewards (off by default) | A | Awarded on tick | Own | M |
| 9 | Cleaner visit cost to Budget | S | Proposal | Budget | S |
| 10 | Seasonal projects spread over weeks | A | Auto-spread to free slots | Schedule | M |
| 11 | Leaderboard (off by default) | W | none | Own | S |
| 12 | Watch complication and native widgets [N] | Native | Tick from wrist | WidgetKit | L |
| 13 | Photo proof (optional) | S | none | Camera | S |
| 14 | **new** Vacation hold with dates (all chores pause, then return) | S | Set from Calendar trips | Calendar | S |
| 15 | **new** Heavy-day shift (after hard training or sickness) | W | Offered, one tap | Training | S |
| 16 | **new** Weather-aware chores (laundry outside, windows) | W | Suggests by forecast | Weather API | S |
| 17 | **new** Voice add and tick ("bins done") | W | Hands-free | Device speech | M |
| 18 | **new** Chore from a photo of the mess (AI suggests the chore and steps) | S | Suggest-then-confirm | AI vision | M |
| 19 | **new** Streak per person, in-app | W | Computed | Own | S |
| 20 | **new** Swap with partner (offer, accept, one tap each) | S | Inbox | Own | S |
| 21 | **new** Time estimate learns from real completions | W | Auto | Own | S |
| 22 | **new** Siri and Shortcut "done" action [N] | Native | Voice | App Intents | M |
| 23 | **new** Smart-home triggers (robot vacuum finished ticks "vacuum") | Hub | Auto tick | Home Assistant or vendor API (unverified) | L, Later |

## 4. Best-in-world choices

| Hard part | Best choice | Why | Cost at 3 / 1,000 / 100,000 users | Licence |
|---|---|---|---|---|
| Chore templates and how-to text | Our own text, drafted by AI, reviewed by a person; 60 chores × 3 cleaning levels | No copying of Tody or Sweepy | one-time est. $500–2,000 for editing; $0 run | We own it |
| Reminders | FCM web push; APNs native | Free; native is reliable | $0 / $0 / $0 | – |
| Fair split maths | Own pure functions in `assets/chores-core.js`, golden-tested | One answer in widget and app | $0 | – |
| Free-time fitting | Reads Schedule blocks; greedy fit; AI only explains | Deterministic, cheap | $0 | – |
| Helper links | Signed, expiring token via a Cloud Function; no account | No accounts for kids | est. $0 / $1 / $50 | – |
| Weather | Open-Meteo (free for non-commercial; **commercial use needs a paid plan**, unverified) | Simple, no key | $0 / est. $0–30 / est. $200–1,000 | Check terms |
| AI (setup, steps, photo suggestions) | Small Claude model; vision for photos | Rules decide who does what | est. $0.05 / $10–50 / $1k–5k | API terms |
| Voice | Device speech first; Siri Intents in native | Free | $0 | – |
| Backend | Firebase Blaze | In use | est. $0–1 / $10–40 / $2k–6k | – |

## 5. Quality bar and tests

- **Golden tests:** rotation and fair split (50 fixed 4-week histories), frequency maths (daily, weekdays, every N days, as needed), snooze, can't-do ranking, free-time fit, vacation hold.
- **Merge test:** old Schedule chore list and Chores list merged with no double count in the morning list; reversible.
- **Concurrency test:** two phones tick, snooze and pass the same chore 500 times; end state identical on both.
- **Link tests:** each of 11 links has a fixture and an undo test.
- **Rules tests:** helper link sees only its chores; expired link refused; revoke at once.
- **Gates:** size ≤ 80 KB, reads ≤ 8, contrast, 44 px, clipping at 10 widths, no JS errors at 390 and 1440 px.
- **Real devices:** reminders on 3 iPhones and 2 Android phones, 20 runs each.
- **User test with both owners:** 14 days. Pass: first-run setup under 3 minutes with no typing; ≥ 95% of ticks 1 tap; both accept the fair split; both rate every area ≥ 9.

## 6. Risks that could stop a 10, and the fix

| Risk | Fix |
|---|---|
| Fairness numbers cause arguments | Show effort, not blame; either person can hide Balance; start only when both accept (decided) |
| Duplicate chore lists double-count | Merge before building AUT-052/054 |
| Reminders on iPhone web are unreliable | Native app; honest copy until then |
| Children and privacy law (COPPA and similar) | Helper links hold no personal data; parent controls; Legal review before rewards for children |
| Templates copied from rivals | Own text only; log source for every template |
| Photo-to-chore AI mistakes | Always suggest-then-confirm; never auto-assign |
| Smart-home APIs vary | Keep Later; do not promise |

## 7. Questions for the CEO

1. **Helpers.** Build the link-only helper for a cleaner or child, or keep Chores to two people plus the existing third member?
2. **Points and rewards.** Build them off by default, or leave Chores adult-only?
3. **Flat groups.** Is a share-house group of up to 5 in scope?
