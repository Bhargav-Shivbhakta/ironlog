# Pledge: what comes next

Written 2026-12-17. Inputs: `ratings/pledge.md`, `ratings/market/pledge.md`, `design-system/core-jobs-2.md` §10, `architecture/17-automations-2.md` (AUT-044, R-17). Rival facts come from App Store text, Beeminder's wiki and stickK's glossary. Effort: S under 3 days, M 1–2 weeks, L more.

## 1. Verdict

- Today 6.3 (7.1 on paper). Streaks scores 7.6 and Habitify 7.2: both remind you, chart you, and take notes, quit and timed habits. We have none of that, and the design adds no market feature (M1 stays at 5.0).
- What we have that they lack: a ticket with a prize, a fixed-length commitment that ends in a claim, and 22 sources that tick themselves from our own apps. That is real, and it is the app's identity.
- Brutal: a promise app with no reminder and no one holding you to it is a diary. The partner as supporter and "you are about to break it" warnings are the missing half.

## 2. Missing, ranked

| # | Feature | Why it matters | Where | Automation | Effort | Priority |
|---|---|---|---|---|---|---|
| 1 | **Smart reminders, only if not yet done**, at your usual tick time | Streaks' core. Self-ticked pledges depend on remembering. Today there are none | W, push | Time learned from the last 7 ticks; silent if already ticked or if a linked source will tick it. Uses the Blaze push already decided | S | Must |
| 2 | **Early warning** ("you can still keep it today") and a goal line for numeric pledges | Beeminder's strength. Today status shows only after misses pile up | W line, S | Evening push when today is the last chance; the line is computed | S | Must |
| 3 | **Partner as supporter or referee**: sees progress, gets a nudge when you miss, can confirm a claim, can cheer | stickK's referee; Streaks' shared habit. Two people live together | W (cheer), S (invite), A | Claim waits for the supporter's tap if you chose that. Nudge goes to the supporter after a second miss | M | Must |
| 4 | **Health-sourced pledges**: steps, sleep, workouts, weight from the Training Health bridge become pledge sources | Streaks (80+ Health types), Habitify. Needs the bridge from the Training doc | S (source picker), A | Ticks itself from synced data. Falls back to "I tick it" if no sync | S once the bridge exists | Must |
| 5 | **Quit habits and numeric or timed habits** ("no phone in bed", "20 minutes") | Common promises; Streaks and Loop | S (create), W | Quit habit ticks itself at night unless you mark a slip. Numeric one fills from a source | M | Should |
| 6 | **Note with each check-in** | Way of Life, Habitify. Context for later | S | Optional one line; voice later | S | Should |
| 7 | **Stats and best days**: completion rate, which weekdays fail, longest runs | Streaks charts; our "counts only" | A | Computed. One sentence per pledge ("You miss most on Sundays") | S | Should |
| 8 | **Pledge squad** (up to 5, same pledge or different ones): see who ticked today, no details | Habitica parties; Streaks sharing. Reuses `circles` from Training | W row of avatars, S | Invite by link; ticks show without any number or note | M | Should |
| 9 | **Prize photos out of the document**; export and restore | Today photos sit inside the one document and are refused near 900 KB; no backup (rating M5) | A | none | S | Should |
| 10 | **Forfeit instead of money**: if broken, you owe a chore, a treat, or a Grocery item chosen by the supporter | stickK and Beeminder use money. Real stakes raise commitment | S | A broken pledge creates the agreed forfeit task in To-Do or Chores for you | M | Should |
| 11 | **Money stakes with anti-charity** | stickK. Needs payments, card storage, regulation and App Store rules | – | – | L | Later (check law first) |
| 12 | **Habit stacking and groups** ("after coffee: vitamins, stretch") | Habitify | A | Order from the morning Schedule | M | Later |
| 13 | **Two-person quest** (both keep 20 of 30 days, shared prize) | Habitica quests; fits a household | W | Counts both people's ticks | M | Later |
| 14 | **Pledge from a goal**: suggest a pledge when a goal is set in Training, Diet or Skin | We hold the goals | S | Proposal, one tap | S | Should |
| 15 | Gamified avatars, pets, XP | Habitica and Finch. Not our tone | – | – | – | Won't |

CEO requests that touch Pledge: sharing limited to one app (§4). Health data sources (item 4) depend on the Training bridge.

## 3. What we do differently

1. **A promise that ticks itself from real life.** "Walk 8,000 steps" ticks from the watch; "Water 2.5 L" from Water; "Train 4 times a week" from Training; "Cook at home 5 nights" from Cook together. 22 sources today, Health ones next.
2. **Prize that the household pays for in the plan.** The prize can be a Budget line ("£40 treat") that is reserved when the pledge starts and released on claim, so the prize never overruns the month.
3. **The partner is a real referee**, because they already see your chores, workouts and meals. They can only confirm what the apps cannot prove.
4. **Smart pauses.** When Schedule shows you travelling or Training says "recovery", the pledge offers a rest day without breaking the run, within the misses allowed.
5. **Forfeits that become real tasks** in To-Do or Chores with no one nagging.

## 4. Sharing inside Pledge

| Who | Can see | Can do | Notes |
|---|---|---|---|
| **Partner** (household level) | Pledges and progress if "Can view" | Tick for you if "Can view and edit" | Today both people's pledges sit in one document; split to one record per pledge (DATA-MODEL) |
| **Supporter / referee** (any one person, mutual consent) | Title, streak, days left, misses, prize name. Not source data (no steps, weight or meals) | Cheer, nudge, confirm or reject a claim | Needs the supporter's own account. Can be the partner |
| **Squad** (2–5, circle) | Who ticked today and each streak | Cheer | Never the underlying data. Health-sourced ticks show only as ticked |
| **Coach** | Only pledges you attach to a Training coach circle | Suggest a pledge | Optional; Later |

Rules shared with Training: every share starts from the person who owns the pledge, shows exactly what is visible, can be stopped at once, and cannot include data from Strava (its terms bar that).

## 5. AI

Included in the paid app.

- Suggests the source from the title ("drink 2.5 L" suggests Water) and the schedule, and drafts a pledge from a goal.
- Writes the weekly "what worked" line and the best-days insight.
- Rewrites a vague promise into a measurable one ("exercise more" becomes "3 workouts a week").
- **No AI**: the source picker has a keyword table for the 22 sources; templates stay; best-days is plain counting; reminders need no AI.
- Limits: AI never decides if a pledge was kept. Ticks come from sources or the person.

## 6. Risks and limits

- **Notifications** are the whole value of reminders. A PWA on iPhone gets web push only when added to the Home Screen (iOS 16.4 or later), and delivery is not guaranteed. Set the expectation in the product copy; the later native app fixes it.
- **Money stakes** are regulated (payments, possible gambling rules, App Store rules for in-app payments). Do not build before Legal says yes. Forfeits are the safe version.
- **Health-sourced pledges** inherit Training's limits: Apple Health is not readable from a web app, so they depend on the Shortcuts bridge; Strava data cannot be shown to another person, so a supporter must never see Strava-derived detail.
- **Privacy**: a pledge title can reveal health (weight, drinking, medication). Squad and supporter views show the title only if the person allows it; otherwise "A pledge".
- **Data**: prize photos inside the whole-state document are a corruption and size risk; one pledge per record is the fix (DATA-MODEL).
- **Claims**: "Pledge" must not promise results. It is a tracker. Streak loss must not be shaming for health goals (eating, weight); keep wording neutral.

## 7. Open questions for the CEO

1. **Referee**: must the partner confirm a claim by default, or only if you turn it on? (I recommend off by default; on is stricter and creates arguments.)
2. **Stakes**: forfeits only (a chore or treat), or do you want real money later, accepting the legal and store work?
3. **Squads**: do we want them in Pledge at all, or only in Training?
