# Pledge: the plan for a 10

Written 2026-12-17. Follows `ten-brief.txt`. Inputs: `ratings/pledge.md`, `ratings/market/pledge.md`, `product/pledge-next.md`, `ceo-requests-2026-12-17.md`, `sharing-model.md`. Today: 6.3 old, 7.1 on paper. **est.** = my planning figure, not a quote. **[N]** = needs the native app. Effort: S under 3 days, M 1–2 weeks, L more.

## 1. What a 10 feels like

- Morning: three pledges show on the Today screen. "Walk 8,000 steps" and "Water 2.5 L" tick themselves from the watch and the Water app. The person does nothing.
- "Read 20 minutes" is the only one that needs a tap. A quiet nudge arrives at 21:00, because the person usually ticks around then. It does not arrive on days already ticked.
- 18:30: "You can still keep Train 4×/week today. 40 minutes fits before dinner." One tap adds the block to Schedule.
- A miss happens. The pledge offers one rest day (misses allowed: 2 left). No shame wording.
- Day 30. The pledge is kept. The partner, who agreed to be the supporter, gets one tap to confirm. The prize ("£40 treat") was reserved in Budget at the start and is released with one tap.
- The person typed nothing all week. A new pledge was created by tapping "Suggested from your goal".

## 2. Per metric: what 10 means, the gap, the work

| M | A 10 means (testable) | Gap vs the plan | Work to close |
|---|---|---|---|
| **M1 Features (25%)** | 27/27 on the market list, minus rows the CEO signs off as "won't" (avatars and pets; real-money stakes if Legal says no). Currently 13.5/27. | Plan reaches about 21/27. Not in the plan: Watch app (row 14), widgets on the phone lock screen, habit groups (row 12 "Later"), parties (row 12). | Do plan items 1–14. Bring forward: stacking [M]; two-person quest [M]; Watch complication and native widgets [N, L]; export [S]. |
| **M2 Automation (20%)** | ≥ 95% of jobs need no typing. ≥ 90% of active pledges tick themselves (a source, not "I tick it"). Pledge creation: suggested from a goal or title, 1 tap to accept, ≤ 1 typed field. | Today: 22 sources tick; the rest are 1 tap a day. Creation is a long form. Health sources wait for the bridge. | Source suggestion from title (keyword table plus AI); pledge from goal; Health sources via the Training bridge; "quit" pledges tick at night unless a slip is marked. |
| **M3 Ease (15%)** | Tick: 1 tap from Today. All pledges, past day, claim and start over all reachable from the widget (≤ 2 taps). New pledge: ≤ 3 taps with a template. First success for a new user ≤ 60 s. | 4 of 8 core jobs missing from the widget today. | Build those 4 into the widget and sheets; first-run with 3 template cards. |
| **M4 Links (10%)** | All 22 sources plus Health sources fire on their own. Links out: Budget prize reserve, Schedule "last chance" block, To-Do or Chores forfeit task, Training goal to pledge. 100% tested; each undoable. | Reads exist. Budget reserve, forfeit task, Schedule last-chance and goal to pledge are only in the plan. | Build and test each; add undo. |
| **M5 Reliability (10%)** | One record per pledge (not one whole-state document). Prize photos in Storage, not inside the document. Zero lost ticks in a 1,000-run chaos test. Offline 7 days. Export and restore round-trip. Every change undoable 30 days. Streak maths proven by golden tests. | Whole-state document; photos refused near 900 KB; no backup; deletes are a flag. | Migrate to per-pledge records (with a tested, reversible migration); move photos; add export/restore; undo log. |
| **M6 Speed (5%)** | ≤ 80 KB raw first load (today 99 KB), ≤ 5 reads on open, largest paint ≤ 1.0 s, tick responds ≤ 100 ms. | Fast already, size fails ×1.2. | Trim and lazy-load the stats and the ticket art. |
| **M7 Accessibility (5%)** | Contrast ≥ 4.5:1 (7:1 main text), text ≥ 16 px, 200% text without clipping at 10 widths, targets ≥ 44 px, all controls named for screen readers. Streak and status never shown by colour alone. | Never measured. | Add Pledge to the CI sweep; fix what it finds; screen-reader pass. |
| **M8 Sharing (5%)** | Partner sees progress; supporter can cheer, nudge and confirm a claim; squad of up to 5 sees "who ticked today" only. Titles hidden if the person chooses. Rules tests 100% pass. Updates ≤ 2 s. | Not built. | `circles` (shared with Training), supporter flow, squad row. |
| **M9 Design (5%)** | Critic score ≥ 9. Ticket look kept and polished. Both owners ≥ 9/10 on "feels native". Tick animation at 60 fps. | New design not built. | Design-system build; tick, claim and prize micro-moments. |

## 3. Complete feature list for a 10

| # | Feature | Home | Automation | Data source | Effort |
|---|---|---|---|---|---|
| 1 | Smart reminders (only if not done) | W, push | Time learned from last 7 ticks | Own | S |
| 2 | Early warning and goal line | W, S | Evening push when it is the last chance | Own | S |
| 3 | Partner supporter or referee | W, S, A | Nudge after second miss; confirm claim (optional) | Own | M |
| 4 | Health-sourced pledges | S | Ticks from synced data | Training bridge | S |
| 5 | Quit habits and numeric or timed habits | S, W | Quit ticks at night; numeric from source | Own | M |
| 6 | Note per check-in | S | Voice later | Own | S |
| 7 | Stats and best days | A | One sentence per pledge | Own | S |
| 8 | Pledge squad (up to 5) | W, S | Invite by link | Own | M |
| 9 | Prize photos in Storage; export and restore | A | none | Own | S |
| 10 | Forfeit as a real task | S | Creates To-Do or Chores task | Own | M |
| 11 | Money stakes with anti-charity | – | – | Payments partner | L (Later, Legal first) |
| 12 | Habit stacking | A | Order from morning Schedule | Schedule | M |
| 13 | Two-person quest | W | Counts both ticks | Own | M |
| 14 | Pledge from a goal | S | One-tap proposal | Training, Diet, Skin | S |
| 15 | **new** Template library (40 plain pledges with the right source preset) | S | Picked from goal | Own | S |
| 16 | **new** Smart rest day (travel in Schedule, recovery in Training) | W | Offered, one tap | Schedule, Training | S |
| 17 | **new** Budget prize reserve and release | S | At start and claim | Budget | S |
| 18 | **new** Last-chance block added to Schedule | W | One tap | Schedule | S |
| 19 | **new** Weekly "what worked" line | A | Sunday | Own + AI | S |
| 20 | **new** Rewrite a vague promise into a measurable one | S | Suggested | AI | S |
| 21 | **new** Calendar and share: export streak card as an image | S | none | Own | S |
| 22 | **new** Watch complication, lock-screen widget, interactive widget [N] | Native | Tick from lock screen | WidgetKit | L |
| 23 | **new** Siri or voice tick ("I read today") [N] | Native | Voice | App Intents | M |
| 24 | **new** Pause mode (illness, holiday) with a visible end date | S | Set from Schedule | Schedule | S |

## 4. Best-in-world choices

| Hard part | Best choice | Why | Cost at 3 / 1,000 / 100,000 users | Licence |
|---|---|---|---|---|
| Reminders and warnings | FCM web push now; APNs in native | Free; native is reliable | $0 / $0 / $0 | – |
| Data for ticking | Our own 22 sources, Health via Training bridge, aggregator for wearables | Already built; one contract for the rest | est. $0 / $0–200 / $5k–30k (shared with Training) | DPA; Strava private-only |
| Streak and status maths | Own pure functions in `assets/pledge-core.js`, golden-tested | Shared by the widget and the app, one answer | $0 | – |
| Source suggestion and wording help | Keyword table first; small Claude model for the rest | Rules decide; AI suggests | est. $0.02 / $5–20 / $500–2k | API terms |
| Storage for prize photos | Firebase Storage with a size cap and resize on device | Takes photos out of the document | est. $0 / $1–5 / $200–800 | – |
| Money stakes | None now. If approved: a licensed payments partner (Stripe) plus legal advice per country | Gambling and store rules vary (unverified) | Legal cost first, not run cost | Stripe terms |
| Native widgets, Watch, Siri | Swift (WidgetKit, App Intents) on top of Capacitor | Only route to lock-screen tick | $99/yr plus build time | Apple rules |
| Backup | Daily export to the user's own file; server copy 30 days | Trust | est. $0 / $1 / $100 | – |

## 5. Quality bar and tests

- **Golden tests:** streak, best streak, misses allowed, rest days, fixed-length run, claim eligibility, time-zone and midnight edge cases (30 fixed histories).
- **Source tests:** each of the 22 sources plus Health sources has a fixture that must tick and untick correctly, including late data.
- **Migration test:** whole-state to per-pledge on copies of real data, forward and back, zero difference in streaks.
- **Reminder test:** 20 real runs on iPhone (Home Screen app) and Android: timing and silence-when-done.
- **Rules tests:** supporter, squad and partner can see only what is allowed; title hidden when chosen.
- **Gates:** size ≤ 80 KB, reads ≤ 5, contrast and clipping sweep, no JS errors at 390 px and 1440 px.
- **User test with both owners:** 14 days of real pledges. Pass: ≥ 90% ticked themselves, no missed reminder that mattered, no lost tick, both rate each area ≥ 9.

## 6. Risks that could stop a 10, and the fix

| Risk | Fix |
|---|---|
| Web push is not guaranteed on iPhone | Say so in the app; native app is the real fix |
| Migration corrupts streaks | Reversible migration, tested on copies, kept backup for 30 days |
| Money stakes are regulated | Forfeits only until Legal says yes |
| Pledge titles reveal health facts | Hidden to others by default; "A pledge" shown |
| Shame wording harms eating or weight goals | Neutral copy; reviewed by the CEO; no red for health pledges |
| Health sources depend on the Training bridge | Ship the bridge first; fall back to "I tick it" |

## 7. Questions for the CEO

1. **Referee default.** Should the partner confirm claims only if the person turns it on? (I recommend yes, off by default.)
2. **Stakes.** Forfeits only, or pay for legal advice now to allow real money later?
3. **Squads.** Keep squads in Pledge, or only in Training?
