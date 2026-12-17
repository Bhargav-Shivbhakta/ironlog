# Analytics: the spec for a 10

Date 2026-12-17. Brief: CEO, "the analytics inside every app are the worst part right now". Method: `docs/ratings/METRICS.md` (M1 to M3 of each `*-ten.md`), `design/kit/README.md`, the dataviz skill (form first, colour last, validate, table view, hover). All sample numbers in this file and in `design/analytics-mockup.html` are made up. Nothing here names a real person's data.

**10 means:** each app answers the 3 to 6 questions people really ask, in a plain sentence, with one chart, one honest "how sure are we", and one button that does something. Nothing is a chart because a chart was easy to draw.

## 1. Audit: what exists today and why it is weak

Blunt, from the code. Line numbers are today's.

| App | What exists | Why it is weak |
|---|---|---|
| **Training** (`gym/index.html`) | 10 charts: weight trend, weekly adherence (1134-5), weekly cardio minutes and kcal (1138-9), muscle-group volume bars (1090), muscle radar (1096), guided session length (1104), weekly tonnage (1108), training split doughnut (1142-6), strength progression (1152-64). | Ten charts, **zero sentences**: nothing says "you are getting stronger" or "chest is behind". Tonnage, split and radar are the same volume data drawn three ways. The radar needs people to read an 8-spoke polygon. Strength chart needs two dropdowns (Day, then Exercise) before it shows anything. Charts come from **Chart.js on a CDN** (line 19); offline it silently draws nothing (line 21), so the screen is empty with no message. No "so what", no action, no link to sleep or food. Canvas charts have no table version and no screen-reader text. |
| **Diet** (`apps/diet.html`, plus a Diet tab inside Training, `gym/index.html` 972-1006) | Weight logged vs trend vs goal (diet.html 252), 14-day calorie balance (253), macro split, calorie, protein and water trend lines, water by time of day, a 7-day `renderInsights` (line 672), CSS bar `.trend` (line 47). | The same Diet charts exist **twice** (Diet app and Training's Diet tab), each with its own maths. Weight chart shows three lines (logged, trend, goal) with no headline: nobody asked "what are the three lines". Calorie and protein are drawn as raw daily lines, so one bad day looks like a crisis. Water by time of day (`chart-water-time`) answers no question anyone asks. Insights are a list of numbers, not a finding. Chart.js CDN again. |
| **Budget** (`apps/budget.html`) | Hand-built bar divs: spend by category and a 6-month trend (187-191, 1262-1295). | Bars have **no axis, no target line and no plan**: "spending vs plan", the one question that matters, is not drawn. Labels are 9 to 9.5 px (line 189-191), below the 13 px floor. Category bars use each category's own colour, so colour means nothing and cannot be checked for contrast. The current month is compared with full past months, so it always looks low early in the month (no pace line). No sentence, no action ("move 40 from Eating out"). |
| **Chores** (`apps/chores.html`) | Status counts (overdue, today) at 1066; the ratings file lists a stats view (CHR-090, 095), but the page has no `canvas` or `svg`. | Counts only. "Is the load fair between us" and "which chore keeps slipping" are unanswered. No trend. Effort is not weighted. |
| **Pledge** (`apps/pledge.html`) | Big-number stats row (72-74): streak, count. `docs/ratings/pledge.md` rows 6 and 27: "counts only", best-days insight missing. | A streak number punishes the person the day it breaks. No weekday pattern, no rate over time, nothing that says "Thursdays fail". |
| **Skin** (`apps/skin.html`) | Progress tab (`renderProgress` 1822), one symptom line chart `.skin-chart` (1876, 180 px high) with a select, a heatmap (1892), "insights" (SKN-103). | The chart is a raw score line with no event marks (new product, a bad night). A heatmap with no legend sentence. "Triggers" is the main reason people keep a skin diary and is only partial. |
| **Water** | No own app. Lives in Diet and Training's Diet tab. | Water chart is a line plus a time-of-day chart; the question is "did I drink enough, most days". |
| **To-Do, Schedule, Clock, Grocery, Calendar** | No analytics. | Fine to start; each gets one card in section 3.7 where an obvious question exists. |

Common faults, in order of harm: (1) no sentence, so the person must interpret; (2) no action; (3) each app counts alone, so the best insights (sleep vs training) are impossible; (4) two chart libraries' worth of weight and a CDN dependency in an offline-first PWA (the build rule is plain JS, own SVG: `training-ten.md` line 84); (5) text under 13 px and colour-only encoding; (6) nothing says how little data a trend rests on.

## 2. Principles

1. **Question first.** Every card starts from a question a person would say out loud ("Am I getting stronger?"). No question, no card.
2. **One finding is the headline.** One plain sentence, written by rules, with the number inside it. The chart is the proof, not the message.
3. **One chart per card.** Chosen by the dataviz method (form follows the job): change over time = line; compare amounts = bars; single number = a number with a delta; a share = a bar, not a pie. Never dual axis (two measures = two small charts). Never a radar.
4. **One action.** Each card ends in one button that changes something (move a day, raise a target, open the log). "View more" is not an action.
5. **Honest uncertainty.** Every card states its basis ("from 6 sessions in 4 weeks"). Under the minimum data it says what is missing and shows no verdict. Trends show a band or the word "early", never a decimal place the data cannot carry. Round: kg to 0.5, kcal to 10, money to the unit, percentages to whole numbers.
6. **No fake precision, no false cause.** Cross-app cards say "may be linked", show both series, and need minimum days (section 4). They never say "causes" or "because".
7. **Never alarm.** Nothing red for a missed day. A broken streak shows the longer view ("21 of the last 28 days").
8. **Readable.** Text 13 px and up (Larger text must not clip), contrast 3:1 for marks and 4.5:1 for text, status always icon plus word, a table view for every chart (a "Show as table" control), values in a text ink not the series colour, real icons only.
9. **Each app keeps its own colour** (`--app-*-graphic`). One series wears its app colour; the comparison is neutral grey. Cross-app cards show small multiples, each in its own app colour, never one chart with two axes.
10. **Privacy by sharing level** (`sharing-model.md`). Insights are computed on the device or by the person's own account. A card never shows a partner's data unless a circle grant exists for that kind and level; a cross-app card needs grants for **every** input, else it shows only what is yours. Skin and Budget insights are never shared at all (sharing-model rows). Partner comparison shows streaks and counts only, never weights, money or photos. Copying a card out (share image) strips numbers until the person adds them.
11. **Works offline, no library.** Own SVG, drawn from the engine's rows; the same rows feed the table view.

## 3. Per app: the questions, the cards, what they replace

Card format: **Question**, headline sentence (example, made up), chart form, data source, update, the one action. "Min data" is the least needed before a verdict. All cards update when the source record is saved (on the event bus) unless stated.

### 3.1 Training (green)

CEO decision applied: **Weekly tonnage, Training split and the muscle radar merge into one chart with three views** (card T2). The 7-day muscle recovery bars stay as the "Recovery" view because they drive a decision.

| # | Question | Headline (example) | Chart | Data | Min data | Action |
|---|---|---|---|---|---|---|
| T1 | Am I getting stronger? | "Squat estimated max is up 7 kg in 8 weeks." | Line of estimated 1RM per week for the top exercise, with a faint line for the others in grey; the biggest mover is picked automatically (no Day and Exercise dropdowns; a chip row lets you switch) | `workouts` sets, `sets.js` e1RM, warm-ups excluded | 4 sessions of the lift across 3 weeks | "Add 2.5 kg next time" (accepts the progression engine's suggestion) |
| T2 | Am I doing enough, and where? | "Volume is 12% above your 8-week average; legs are 20% of sets." | **One chart, three views** in a segmented control: **Week** (bars of weekly tonnage, last 8 weeks, current week as pace dashed), **Split** (horizontal bars of share of sets by muscle, last 30 days), **Muscles** (horizontal bars of 7-day volume per muscle with a target band; replaces the radar and the old recovery list). Same colour, same data, one table. | `muscles.js` weekly tonnage, split, 7-day volume | 2 weeks (Week), 8 sessions (Split), 1 week (Muscles) | "Add a back day" (offers the plan swap) or "Skip heavy legs today" |
| T3 | Am I consistent? | "4 of 5 planned sessions this week; 17 of the last 20 weeks." | Dot strip: one dot per planned session, filled if done (replaces the adherence chart and the heatmap's role in the app) | `plan.js`, `workouts`, `streak.js` | 2 weeks | "Reschedule Thursday" (Schedule link) |
| T4 | Am I recovering? | "Sleep was under 6 h before two of your last three heavy days." | See cross-app X1 | check-in readiness, sleep | see X1 | "Make today lighter" |
| T5 | Is my body changing? | "Weight trend: 70.5 kg, down 0.3 kg a week." (sample) | 7-day trend line with the raw points as faint dots and a band; goal date as text, not a precision claim ("around March") | Diet engine weight, check-ins | 10 weigh-ins over 3 weeks | "Review calories" (opens Diet card D1) |
| T6 | Is cardio enough? | "Cardio: 95 of 150 minutes this week." | Bar toward the weekly target (replaces two cardio charts) | `cardio.js` | 1 week | "Add a 20-minute walk" (Schedule block) |

Replaced and removed: weekly tonnage, split, radar, muscle recovery list (all into T2); strength chart with two dropdowns (T1); adherence chart (T3); weight trend (T5); two cardio charts (T6). **Session length chart is dropped from the main screen** and lives behind "Show all" (nobody asked the question). Nothing is lost: every old series is a view or a table row (control-by-control proof is required at build, per the CEO rule).

### 3.2 Diet and Water (orange)

One Diet insight set, used by the Diet app **and** Training's Diet tab (one engine, one render; kills the duplicate).

| # | Question | Headline | Chart | Data | Min data | Action |
|---|---|---|---|---|---|---|
| D1 | Is my weight going the way I want? | "Weight is trending down 0.3 kg a week; goal in about 10 weeks." | Trend line plus raw dots, goal as a thin line; **one** line is bold (the trend), dots grey | weigh-ins, goal | 10 weigh-ins over 3 weeks, else "Keep logging: 4 more weigh-ins" | "Keep calories at 2,100" or "Raise to 2,200" (applies the adaptive target) |
| D2 | Am I eating about right? | "You hit your calorie range on 5 of 7 days." | Seven day-bars against a shaded target range; smoothed 7-day average as a line. Week, not raw daily alarm | diary | 4 logged days | "Log yesterday" if a gap exists |
| D3 | Am I getting enough protein? | "Protein averaged 96 g against 120 g; short on 5 of 7 days." | One bar of the 7-day average against target, plus the 7 days as a mini strip | diary | 4 logged days | "Add a protein snack" (opens Grocery or recipe suggestions) |
| D4 | Where do my calories go? | "Most calories come at dinner (42%)." | Single horizontal stacked bar by meal (not a pie, not three-line macros); macros as a table | diary meals | 5 days | "Move 100 kcal to lunch" (plan edit) |
| D5 | Did I drink enough? | "Water on target 4 of 7 days." | Seven dots (filled = target hit) | water log | 3 days | "+250 ml" (logs it) |
| D6 | What does my food do to my week? | See cross-app X2, X5 | | | | |

Removed: macro split doughnut, calorie, protein, water daily line charts (D2, D3, D5), water-by-time chart (moved to "Show all"), three-line weight chart (D1), 14-day net chart (inside D2 as the target band). Table view carries every number.

### 3.3 Budget (yellow)

| # | Question | Headline | Chart | Data | Min data | Action |
|---|---|---|---|---|---|---|
| B1 | Am I on plan this month? | "You are 90 under your plan, with 12 days left." | **Pace chart**: cumulative spend line against the plan line across the month; the gap is labelled. Replaces the month bars | transactions, budget plan | 7 days into the month | "Move 40 from Eating out to Groceries" |
| B2 | Where is the money going? | "Eating out is 31% of spend, 55 over its limit." | Horizontal bars per category with a limit tick; sorted by overspend; one accent colour, over-limit rows get the "Over" status chip (icon plus word) | transactions | 10 transactions | "Raise the limit" or "Set a weekly cap" |
| B3 | Is this month normal? | "Spending is 6% above your 3-month average." | Last 6 full months as bars, this month as pace-adjusted, with the average line | transactions | 3 full months | None needed: ends with "Review subscriptions" if the cause is recurring |
| B4 | What is coming up? | "Rent and two subscriptions (310) are due before payday." | A short dated list, not a chart | recurring, bills | 1 recurring item | "Mark paid" |
| B5 | Are we saving what we planned? | "Savings are 2 months ahead of the goal." | Progress bar and date estimate in words ("around June") | goals | 2 months | "Add 50 this month" |

Money is never rounded to hide: amounts show exactly; only estimates (dates) are rounded. Budget cards are private to the person; household totals only inside a household space.

### 3.4 Chores (purple)

| # | Question | Headline | Chart | Data | Min data | Action |
|---|---|---|---|---|---|---|
| C1 | Is the load fair? | "This month: you did 54% of the effort, your partner 46%." | One split bar, weighted by effort minutes | chore log | 2 weeks | "Swap two chores" (proposes a swap, partner confirms) |
| C2 | What keeps slipping? | "Bathroom is late 3 weeks in a row." | Short ranked list of chores by days late, with a dot per week | chore log | 3 weeks | "Move it to Saturday" or "Do it now" |
| C3 | Is the home on top of things? | "9 of 11 chores done this week." | Number and a 4-week small bar strip | chore log | 2 weeks | "Do the next one" |
| C4 | Are chores crowding my week? | See cross-app X8 | | | | |

### 3.5 Pledge (teal)

| # | Question | Headline | Chart | Data | Min data | Action |
|---|---|---|---|---|---|---|
| P1 | How am I really doing? | "You kept this 21 of the last 28 days (75%)." | 28-day dot grid (a day = one dot) plus the rate as a number; streak shown small, never as the headline | check-ins | 7 days | "Check in today" |
| P2 | Which days fail? | "Thursdays are your weak day: 1 of 6 kept." | Seven bars by weekday, weakest one labelled | check-ins | 4 weeks | "Add a reminder for Thursday" |
| P3 | Is it getting easier? | "Your rate is 62% then 75% over two months." | Two-point comparison, not a line | check-ins | 8 weeks | "Raise the goal" (only if above 85%) |

### 3.6 Skin (pink)

Private. No card is ever shared; the clinician link (skin-ten) is a separate, chosen export.

| # | Question | Headline | Chart | Data | Min data | Action |
|---|---|---|---|---|---|---|
| S1 | Is my skin improving? | "Your score is better in 5 of the last 6 weeks." | Weekly line (not daily), with product starts as labelled marks on the line | check-ins | 3 weeks | "Compare photos" |
| S2 | Is the routine working? | "Since starting the new serum 4 weeks ago: slightly calmer." | Before and after as two numbers with a note, never a claim of cure | check-ins, product dates | 4 weeks after a change | "Keep it" or "Pause it" |
| S3 | Do I keep to it? | "Evening routine done 9 of 14 nights." | 14-dot strip | routine log | 7 days | "Set a reminder" |
| S4 | What sets it off? | See cross-app X4 | | | | |

### 3.7 Others (one card each)

To-Do: "You finish most tasks on Tuesdays; plan heavy ones then" (weekday bars; min 4 weeks; action: move a task). Schedule: "Your day is 70% full tomorrow" (a day fullness bar; action: move one). Clock: "Focus time was 6 h this week, 1 h more than last" (weekly bars; action: set a block). Grocery: "Dairy is where most of the budget goes" (feeds B2; action: swap to a cheaper pick). Calendar: none.

## 4. Cross-app insights (the moat)

Rules for every cross-app card: (a) **small multiples**, one chart per measure in its own app colour, aligned on the same days, never one dual-axis chart; (b) wording "may be linked", never "causes"; (c) minimum **days of data** and minimum **number of paired events**; (d) computed as a simple comparison (a median split or a rank correlation, not a fitted model), and shown only if the gap clears a threshold; (e) one counter-prompt: "Not enough yet" with the exact missing count; (f) the person can turn any cross-app card off; (g) a circle grant is needed for any partner input, and Skin inputs are never shared.

| # | Insight | Apps and data needed | Rule and guard | Action |
|---|---|---|---|---|
| X1 | **Sleep and training** "On days after under 6 h of sleep your sessions are about 12% lighter. May be linked." | Training (set volume), sleep from the Health bridge or Clock's bedtime log | 21 nights with sleep, 8 sessions each side of 6 h; gap at least 10% | "Move heavy lifts to after a good night" (Schedule) |
| X2 | **Food and weight** "Weeks with more than 2,300 kcal on average are weeks your weight rose." | Diet (kcal), weigh-ins | 6 weeks, at least 4 logged days per week, 8 weigh-ins | "Set 2,100 as the target" |
| X3 | **Protein and strength** "Your squat rose faster in weeks you ate 100 g protein or more. May be linked." | Diet protein, Training e1RM | 8 weeks of both, 3 weeks each side | "Add a protein snack" |
| X4 | **Skin triggers** "Flare days often follow nights with under 6 h sleep or high sugar." | Skin, sleep, Diet | 4 weeks, at least 5 flare days; show the top one trigger only | "Set an earlier bedtime" |
| X5 | **Water and energy / skin** "On days you drank 2 L, you rated your energy higher." | Diet water, Training check-in energy | 21 days, 6 days each side | "+250 ml reminder" |
| X6 | **Spending and plan by day** "Weekend meals out are most of your overspend." | Budget, Calendar (events), Diet (eating out) | 6 weeks, at least 8 matching transactions | "Plan Saturday's dinner" (meal plan) |
| X7 | **Food shopping and eating** "You bought 3 snacks and ate 4 days over target." | Grocery, Diet, Budget | 4 weeks | "Swap snacks on the list" |
| X8 | **Chores and training** "Heavy chore days follow leg days; effort is 20% higher." | Chores, Training | 6 weeks, 6 pairs | "Move deep clean off leg day" |
| X9 | **Focus and tasks** "Mornings are when you finish most focus time." | Clock, To-Do | 3 weeks, 15 sessions | "Block 9:00 for focus" |
| X10 | **Consistency and mood of the week** "Weeks you slept well kept more of your pledges." | Pledge, sleep | 8 weeks | "Keep the bedtime pledge" |

Show order on Today: only the strongest one card at a time, never more than one per day, "Why am I seeing this?" shows the n and the days.

## 5. Weekly recap per bundle

Written Sunday evening (D-18 in `today-ten.md`), one card per bundle, 3 sentences at most, one chart each, one action. Rules produce the words; an optional small model may only rephrase, never add a number.

- **Body** (Training, Diet, Skin): "You trained 4 of 5 sessions and ate on target 5 of 7 days. Weight trend is flat at 70.5 kg. Sleep was short on two heavy days." Chart: a week strip of 7 columns, train dot and diet dot. Action: "Plan next week's heavy days after a good night." Weigh-ins, skin and sleep only if the person turned them on.
- **Home** (Chores, Budget, Grocery): "11 of 12 chores done; spending is 90 under plan." Chart: a split bar for chores, a pace line for money. Action: "Move 40 to Groceries" or "Swap one chore."
- **Day** (To-Do, Schedule, Clock, Pledge): "You finished 18 of 22 tasks, 6 h of focus, kept 75% of pledges." Chart: seven day-bars of tasks done. Action: "Plan the week" (opens Schedule).

Each recap shows the basis ("from 5 of 7 days") and skips a bundle with under 3 days of data.

## 6. Where each lives (2-tap rule)

| Place | What | Taps |
|---|---|---|
| Today widget **L** (Today's Smart Stack) | The one best cross-app insight (strongest X card) or the weekly recap on Sunday | 0 to see, 1 to act |
| App screen "Insights" tab (every app's first tab after Today) | The app's 3 to 6 cards, stacked on phone, grid of 2 on laptop | 1 from the app, 2 from Today |
| Widget M (per app) | Headline sentence and a sparkline for the top card (T1, D1, B1, C1, P1, S1) | 1 to open the card |
| Sheet (bottom sheet on phone, side sheet on laptop) | Card detail: bigger chart, **Show as table**, "Why am I seeing this?", turn off | 1 from the card |
| Weekly recap | Today card on Sunday; open the Recap sheet | 1 |

Every insight is reachable in two taps from Today (widget, then card). Today's widget never shows a number it cannot also open and explain.

## 7. Engine plan: one Insights engine

`engines/insights/` (pure modules, same pattern as `engines/training/`), reading each engine's rows through `data/store` and emitting events on `core/bus`.

| File | Job |
|---|---|
| `card.js` | The card record: `{id, app, question, headline, basis{n, days, from, to}, confidence('early'\|'ok'), chart{form, series[], target?}, table[], action{id, label, params}, updated}` and the wording rules |
| `rules/<app>.js` | One function per card (T1 to S4): inputs are rows, output is a card or `{needs:'4 more weigh-ins'}` |
| `cross.js` | X1 to X10: pairs two series by date, median split, effect size, minimum days and pairs, grants check |
| `wording.js` | Sentence templates. Rounding rules (kg to 0.5, kcal to 10, money exact, % whole). Banned words: "causes", "because", "proves". Required phrase "may be linked" on every cross card |
| `recap.js` | The three weekly bundles, skips thin bundles |
| `rank.js` | Which one card goes to the Today widget: strongest effect, not shown in the last 7 days, not turned off |
| `privacy.js` | Checks the `permit` of every input; drops partner inputs without a grant; never reads Skin or Budget for a circle |

**Tests** (`node --test engines/insights/test/*.test.js`, made-up fixtures only):
1. **Thresholds**: for each card, data just under the minimum returns `needs`, just over returns a card; the headline never shows a verdict under the minimum.
2. **Minimums** per section 3 and 4 (weigh-ins, days, pairs), including a gap week and a week with duplicates.
3. **Wording**: golden sentences per card; rounding; no banned words; "may be linked" present on every cross card; no number appears in the headline that is not in `basis` or `table`.
4. **False cause**: random noise fixtures (200 seeded series) must produce no cross card more often than 1 in 20; a built-in true link fixture must produce it.
5. **Direction and ties**: flat data says "steady", not "up 0%".
6. **Privacy**: a partner row without a grant never reaches `card.chart`; Skin inputs never appear in a shared card.
7. **Table parity**: `table` has exactly the points in `chart.series`.
8. **Offline and speed**: runs on 2 years of data in under 100 ms with no network.
9. **Chart render tests** (UI): each chart passes `tools/test/ui-check.js` at 390 and 1440 and Larger text, with no clipped text, contrast pass, and a table view.

Open for the CEO: (1) Is a small AI model allowed to reword headlines (rules decide numbers)? Advice: no at launch. (2) Sleep source: Health bridge only, or also Clock's bedtime log? Advice: both, bridge wins. (3) Turn X-cards on by default? Advice: on, one a day, always switchable.

## 8. Build order

1. Engine skeleton and `card.js` plus T1, D1, B1 (the three most-asked questions) with tests.
2. Insights tab and the shared chart parts (line with band, bars with target, dot strip, split bar, table view) in the kit.
3. Replace Training's ten charts (T1 to T6), then Diet, Budget, Chores, Pledge, Skin, one app at a time with the CEO's OK after each (CLAUDE.md rule).
4. Cross-app X1 to X10 once Health bridge sleep exists; start with X2 and X3 which need only Diet and Training.
5. Weekly recap.

Mockup: `design/analytics-mockup.html` (Training and Diet insight screens, one cross-app card). Needs the CEO's OK before any build.
