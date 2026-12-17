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
3. **A chart only where words cannot explain.** The default visual is one number, a trend word with its size, a progress line toward a goal, or a short two-number comparison. When a chart is needed it follows the dataviz method (trend among noise = line with raw dots; two things = scatter). Never dual axis, never a radar, never a bar wall.
4. **One action.** Each card ends in one button that changes something (move a day, raise a target, open the log). "View more" is not an action.
5. **Honest uncertainty.** Every card states its basis ("from 6 sessions in 4 weeks"). Under the minimum data it says what is missing and shows no verdict. Trends show a band or the word "early", never a decimal place the data cannot carry. Round: kg to 0.5, kcal to 10, money to the unit, percentages to whole numbers.
6. **No fake precision, no false cause.** Cross-app cards say "may be linked", show both series, and need minimum days (section 4). They never say "causes" or "because".
7. **Never alarm.** Nothing red for a missed day. A broken streak shows the longer view ("21 of the last 28 days").
8. **Readable.** Text 13 px and up (Larger text must not clip), contrast 3:1 for marks and 4.5:1 for text, status always icon plus word, a table view for every chart (a "Show as table" control), values in a text ink not the series colour, real icons only.
9. **Each app keeps its own colour** (`--app-*-graphic`). One series wears its app colour; the comparison is neutral grey. Cross-app cards show small multiples, each in its own app colour, never one chart with two axes.
10. **Privacy by sharing level** (`sharing-model.md`). Insights are computed on the device or by the person's own account. A card never shows a partner's data unless a circle grant exists for that kind and level; a cross-app card needs grants for **every** input, else it shows only what is yours. Skin and Budget insights are never shared at all (sharing-model rows). Partner comparison shows streaks and counts only, never weights, money or photos. Copying a card out (share image) strips numbers until the person adds them.
11. **Works offline, no library.** Own SVG, drawn from the engine's rows; the same rows feed the table view.

## 3. Per app: the few insights that matter (rewritten after CEO feedback, 2026-12-17)

**Wording rules (CEO round 3, 2026-12-17, rule U-10): an insight is a way of talking to the person, not a report.** Write for someone with zero background.

1. **Headline = the advice or the plain verdict.** One idea, everyday words, at most about 8 words, no percentages, no units, no jargon, no words like trend, volume, deficit, estimated max. Examples: "Sleep 6+ hours before gym days." "Strong week." "Good day. You ate less than you burned." "Your diet is working."
2. **One short supporting line** (one sentence, about 12 words) in plain words: "You lift more when you do."
3. **Numbers, charts and the table only behind "Why?".** The card shows: topic label, headline, supporting line, at most one small visual, and the action row. Tapping "Why?" opens the panel with the numbers, the chart, the data note and "Show as table". A small visual stays on the card only where it reads instantly with no label: one progress line (goal, this week's sessions) or a plain word chip ("Weight: going down"). Otherwise none. No arrows.
4. **The action is one button with a verb**: "Plan an early night", "Add a protein snack", "Add a back day". A second button is only "Why?".
5. **Honesty in plain words**: a weak finding wears the badge "Just a hint" and says "may be linked" behind Why?; the data note says what is missing ("Only 3 short nights so far"). Never "causes".
6. **The question is a small topic label** ("Strength", "Today", "Sleep and training"), not a headline. In the custom builder the headline is the question itself in plain words ("Does protein change your squat?").
7. **Tone**: like a friend. Present tense, "you". Positive first when the news is good; never alarming; a miss is a prompt, not a score.
8. **Comparisons use one pattern, the kit component `.cmpt`** (candidate for `design/kit`): a small table with a header row and two aligned rows. Header cells carry the source app's icon and colour (for example "Protein a day" in Diet orange, "Squat gain" in Training green); row labels sit left, values sit right-aligned in tabular numbers, signed when they are changes (+1.5 kg); the better row is bold; **no sentence punctuation in the rows**; units are plain (9,400 kg, not 9.4k kg; "100 g" always sits under a "a day" header or is written "100 g a day"). Never an inline sentence with chips and icons in the middle.

The five-part order below (question, answer, reason, visual, action) is the **data model** of a card; on screen it is shown as: headline (answer as advice), support line (reason in one phrase), the small visual, the action; the rest is behind Why?. The tables in 3.1 to 3.7 give the data model; the "Answer" column examples show the numbers that live behind Why?, and each card's on-screen headline is rewritten by rule 1 (for example Training T1 reads "You are getting stronger.", Diet D3 reads "You should reach your goal around March.").

CEO: "the insights I did not like; they should make sense, not just a bunch of bars." So every insight is built in this order, and a card that cannot fill all five is not built:

1. **Question** in plain words. 2. **Answer** as one sentence with the number. 3. **Reason** ("because you trained legs twice and slept 7 h or more"), taken from the person's own data, worded "may be linked" unless it is a plain count. 4. **Visual**, chosen by what words cannot say: a single number, a trend word (Up, Steady, Down) with its size, a progress line toward a goal, or a short two-number comparison. A chart is used only for shape that a sentence loses (a trend among noisy weigh-ins; a scatter of two things). **No bar walls, no radar, no doughnut.** 5. **One action.**

Cross-app numbers follow the CEO colour-by-source rule (DECISIONS, 2026-12-17): a number from another app wears that app's colour and icon, and the label is always written, so colour is never the only cue. Energy card decisions (same file) apply wherever energy appears: deficit first in plain words, no BMR or TDEE on screen, estimates labelled.

Update rule for all cards: recomputed when the source record saves (event bus), and once at app open; each shows its basis ("from 22 weigh-ins in 4 weeks") and an "Early" tag until it passes its minimum.

### 3.1 Training (green): 4 insights

| # | Question | Answer (example) | Reason (example) | Visual | Action | Min data |
|---|---|---|---|---|---|---|
| T1 | Am I getting stronger? | "Yes. Your squat estimated max is up 7 kg in 8 weeks." | "You trained it twice a week and added weight in 5 of 7 weeks." | Big number (+7 kg), word "Up", 8-point line only for shape | "Add 2.5 kg next time" | 4 sessions of the lift over 3 weeks |
| T2 | Am I training the right things? | "Back is behind: 40% of your usual this week. Legs are ahead." | "Two leg days, no pull day yet." | Two rows (this week vs your usual) for the muscles that are off; nothing for muscles that are fine. The CEO's merged tonnage, split and muscles chart (three views) stays one tap away under "Details" | "Add a back day" (plan swap) | 2 weeks |
| T3 | Should I push or ease off today? | "Ease off today: legs worked yesterday and you slept 5.4 h." | Sleep (from Clock or Health, in Clock cyan) and last 48 h of volume (Training green) | One word (Go, Moderate, Ease off) with its two reasons as icon + number rows | "Swap to upper body" or "Start as planned" | 14 nights of sleep or check-ins; else the card says what it needs |
| T4 | Am I on plan? | "17 of the 19 sessions planned so far; one missed this week." | "The missed one was Thursday, your usual weak day." | Progress line of pips (done, missed, to come: shape plus word) | "Reschedule the missed one" | 2 weeks |

Dropped from the main screen (kept under Details and in the table view, nothing lost): ten old charts, the session-length chart, the adherence chart, two cardio charts. Cardio minutes become a sentence inside T4 ("95 of 150 cardio minutes").

### 3.2 Diet and Water (orange): 5 insights

| # | Question | Answer | Reason | Visual | Action | Min data |
|---|---|---|---|---|---|---|
| D1 | Am I on track today? (Energy card) | "On track: 711 kcal under today." Goal line: "Your goal is 500 to 750 under." | The sum in words: "1,650 at rest + 420 moving + 380 workouts = 2,450 used; 1,739 eaten." | The Energy card as decided: two bars on one scale, Energy used in three shades of Training green, Food eaten in Diet orange, the deficit as a dashed gap labelled with its number. Shown in Training and Diet | "Log dinner" | 1 logged meal; says "estimate" |
| D2 | Is my diet working? | "Yes. Your weight trend is down about 0.2 kg a week." | "You ate 2,060 kcal a day on average and hit your range on 5 of 7 days." | Trend line over the noisy weigh-ins (the one chart that earns its place: it separates signal from noise), trend word "Down" | "Keep 2,100 kcal a day" | 10 weigh-ins over 3 weeks |
| D3 | Will I reach my goal by June? | "Yes, likely: 68 kg around March." Range shown, never a single date ("between February and April") | "At the pace of the last 4 weeks." | Progress line: start, now, goal, with a lighter range segment | "Raise calories 100" or "Keep going" | 3 weeks of trend; "Early" until 6 weeks |
| D4 | Am I eating enough protein? | "Short: 96 g a day against 120 g." | "Short on 5 of 7 days, mostly at lunch." | One number and a two-number comparison (you vs target) | "Add a protein snack" | 4 logged days |
| D5 | Did I drink enough? | "Water was on target 4 of 6 days." | "The missed days were Wednesday and Saturday." | Seven pips (shape plus word) | "Add 250 ml" | 3 days |

Removed: macro doughnut, calorie and protein daily lines, water-by-time chart, the three-line weight chart (its three lines become D2 and D3), the 14-day net chart (replaced by D1). One engine feeds both the Diet app and Training's Diet tab.

### 3.3 Budget (yellow): 4 insights

| # | Question | Answer | Reason | Visual | Action | Min data |
|---|---|---|---|---|---|---|
| B1 | Am I on plan this month? | "You are 90 under plan, with 12 days left." | "Eating out is 55 over its limit; Groceries is 145 under." | Pace line (spend so far against plan so far); it is the one chart that answers "ahead or behind" | "Move 40 from Groceries to Eating out" | 7 days into the month |
| B2 | Will I make rent and bills before payday? | "Yes. 310 of bills are due before payday; 540 is free." | Dated list | A short list, not a chart | "Mark paid" | 1 recurring item |
| B3 | Is this month normal? | "6% above your 3-month usual; mostly eating out." | Category with the biggest change | One number and the word "Up" | "Review subscriptions" | 3 full months |
| B4 | Am I saving what I planned? | "2 months ahead of the savings goal; around June." | Monthly amount | Progress line | "Add 50 this month" | 2 months |

### 3.4 Chores (purple): 3 insights

| # | Question | Answer | Reason | Visual | Action | Min data |
|---|---|---|---|---|---|---|
| C1 | Is the load fair? | "This month: 54% you, 46% your partner, by effort." | Counts effort, not number of chores | One split line | "Swap two chores" (partner confirms) | 2 weeks |
| C2 | What keeps slipping? | "Bathroom is late 3 weeks running." | "It falls on your leg day." (cross-app, if on) | One row | "Move it to Saturday" | 3 weeks |
| C3 | Is the home on top of things? | "9 of 11 chores done this week." | Which two are open | Progress line | "Do the next one" | 2 weeks |

### 3.5 Pledge (teal): 3 insights

| # | Question | Answer | Reason | Visual | Action | Min data |
|---|---|---|---|---|---|---|
| P1 | How am I really doing? | "You kept it 21 of the last 28 days (75%)." | Longer view, never just a broken streak | Progress line of 28 pips | "Check in today" | 7 days |
| P2 | Which day fails? | "Thursday: 1 of 6 kept." | "Thursdays are also your heaviest task day." (cross-app, if on) | One row | "Add a Thursday reminder" | 4 weeks |
| P3 | Is it getting easier? | "75% now, 62% two months ago." | Two numbers | Two-number comparison | "Raise the goal" (only above 85%) | 8 weeks |

### 3.6 Skin (pink): 3 insights (private, never shared)

| # | Question | Answer | Reason | Visual | Action | Min data |
|---|---|---|---|---|---|---|
| S1 | Is my skin improving? | "Better in 5 of the last 6 weeks." | Weekly, not daily | Trend word and a weekly line with product starts marked | "Compare photos" | 3 weeks |
| S2 | Is the new product working? | "Slightly calmer since the new serum, 4 weeks ago." | Before and after as two numbers; never claims a cure | Two-number comparison | "Keep it" or "Pause it" | 4 weeks after a change |
| S3 | Do I keep to the routine? | "Evening routine done 9 of 14 nights." | Which nights were missed | Progress line | "Set a reminder" | 7 days |

### 3.7 Others (one insight each)

To-Do: "You finish most tasks on Tuesdays; plan heavy ones then." Schedule: "Tomorrow is 70% full; move one." Clock: "6 h of focus this week, 1 h more than last." Grocery: "Dairy is where most of the money goes." Calendar: none.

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
| `custom.js` | Custom insights (section 9): pairs any two tracked series by day or week, median split, minimum 6 periods and 3 per side, "Early" under 8 weeks, "no clear link" inside normal ups and downs, wording "may be linked" only |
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

## 8. Market research: what the best apps show, and why it works

Sources were read on 2026-12-17 (links in the last column). Where a page could not be read, the row says "not verified" and is from general knowledge: treat those as leads, not facts.

| App | Insight | Question it answers | Why it works | What we take, and how cross-app data makes it better | Source |
|---|---|---|---|---|---|
| Whoop | Recovery zones (green 67-99, yellow 34-66, red 1-33) from HRV, resting heart rate, sleep vs sleep needed, plus a daily strain target | "How hard should I go today?" | One word and one number turn into a decision; strain is judged against recovery | T3 "push or ease off" as one word with its reasons. We add what Whoop cannot see: yesterday's real lifting volume and chores load | [Whoop](https://www.whoop.com/us/fr/thelocker/how-does-whoop-recovery-work-101/) |
| Oura | Tags (habits and context you log) with Trends showing a tag's effect on sleep, HRV or readiness; Smart tags suggest a tag when the score is unusually high or low | "What do my habits do to my sleep and readiness?" | The person picks the thing and sees its effect over time; suggestions appear only when something unusual happened | The **custom insight builder** (section 9) and "Why was this off?" prompts. Ours can pair any two things across apps (protein and squat, spending and eating out), not only habits against sleep | [Oura](https://ouraring.com/blog/custom-smart-tags/) |
| Garmin | Training status words (Productive, Maintaining, Strained, Unproductive, Overreaching, Recovery, Detraining) from VO2 max change, recent load and HRV, each with advice | "Is my training working?" | A single word plus what to do about it; Unproductive points to sleep, nutrition and stress | T1 and T3 use a status word with a reason. We can name the likely cause from other apps (short sleep, low protein) rather than a generic tip | [Garmin](https://www.garmin.com/en-CA/blog/fitness/garmin-training-status-and-how-to-use-it/) |
| Strava | Fitness, Fatigue and Form (fitness minus fatigue) from daily effort; the page says trends matter more than single numbers and shows the 7-day change | "Am I fit and fresh enough to perform?" | One line of accumulated work, a shorter line for tiredness, and the gap between them | Not copied (needs heart rate or power). We take "the 7-day change beside the number" for T1 | [Strava](https://support.strava.com/hc/en-us/articles/216918477-Fitness-Freshness-Summit-) |
| Hevy | Muscle distribution (volume by muscle, week by week), personal records per exercise (heaviest, projected 1RM, best set), monthly report vs prior months, strength level vs similar lifters | "Am I progressing, and am I balanced?" | Makes progress visible, tells you when to add weight, easy to share | T1 (1RM and records), T2 (balance told as a finding, not a polygon), a monthly recap. We add why: sleep and protein | [Hevy](https://www.hevyapp.com/features/gym-progress/) |
| MacroFactor | Weight trend that smooths daily noise and drives the calorie target; expenditure estimated from intake and weight change, needing steady logging (about 3 weigh-ins a week, 6 of 7 food days) and 2 to 3 weeks to settle | "Is my diet working, and what should I eat?" | Shows the signal, not the noise; says plainly how much data it needs | D2 and D3 (trend and goal date with a range). We borrow its minimum-data honesty. We add steps and workouts from Training as the "burned" side of the Energy card | [Weight trend](https://help.macrofactorapp.com/dashboard/weight_trend/), [Expenditure](https://help.macrofactorapp.com/en/articles/26-how-should-i-interpret-changes-to-my-energy-expenditure) |
| Copilot | Recurring bills and subscriptions with what is due next, cash flow over time, flags for unusual charges and spikes (beta) | "What is coming, and what changed?" | The app finds recurring items and unusual ones so the person does not have to | B2 (before payday) and B3 (is this normal). We can tie a spike to an event in Calendar or Diet ("three dinners out") | [Copilot](https://www.copilot.money/compare/ynab) |
| Monarch | Weekly recap, goals marked On track, Ahead or At risk, flags on unusual spending (per our own rating file) | "Am I on track, and what happened this week?" | Guidance, not records | B1, B4 and the Home recap. See `docs/ratings/budget.md` row 24 | [ratings/budget.md](../ratings/budget.md) |
| YNAB | Age of money, spending reports | "How far ahead of my bills am I?" | Not verified in this research (page not read) | Candidate for B2; not yet specified | not verified |
| Apple Health | Trends against a long-term baseline, Highlights | "Is this unusual for me?" | Not verified (page could not be fetched) | Idea only: compare with your own usual, not a population norm | not verified |
| Todoist | Karma points and streaks for completed tasks | "Am I keeping up?" | Not verified (page could not be fetched) | We avoid points; to-do shows "which day I finish most" | not verified |
| Sunsama | Weekly review ritual (plan and review); the public page did not show planned-vs-done numbers | "Did my week go as planned?" | Partly verified: the ritual exists, the numbers were not described | Day recap: planned vs done as one sentence | [Sunsama](https://www.sunsama.com/features/guided-planning-and-reviews) |
| Cronometer | Nutrition trends | "Which nutrients am I missing?" | Not researched | Not used | not verified |

What the leaders share, and what we copy: (1) one word or one number first, then the evidence; (2) a recommendation tied to the reading; (3) the person's own baseline, not a population norm; (4) saying how much data a reading needs (MacroFactor); (5) the person choosing what to compare (Oura tags). What we add that none of them can: pairing apps that never see each other (sleep, food, lifting, money, chores) with an honest "may be linked".

## 9. Custom insights: people make their own

**Idea.** Anyone can pick two things they already track, and the app says whether they move together, in plain words. Oura does this for tags against sleep; we let any two tracked things be compared, across apps.

**Builder, 3 taps** (opens as a sheet on phone, a side sheet on laptop; reached from "New insight" on any Insights tab, so 2 taps from Today):

1. **Pick the first thing.** A list of everything tracked, grouped by app with its colour and icon (Diet: protein, calories, water; Training: squat max, weekly volume, sessions; Clock: sleep, focus; Budget: eating out, total spend; Skin: routine kept). Search box at the top.
2. **Pick the second thing.** Same list; things that cannot be paired (no overlap in days) are greyed with the reason ("no sleep records in the last 8 weeks").
3. **Show me.** The period is already set (default last 8 weeks; 4, 8 or 12 weeks in one tap if the person wants). The sheet shows the data check ("You have 7 weeks of both: enough to look, not to be sure"), then the result card. The insight is saved on the Insights tab as soon as it is shown; remove or pin it from the card menu. No separate save step.

**How it is worked out.** Both things are put on the same days (or weeks, for slow ones). The first thing is split into "higher than usual" and "lower than usual" periods at the person's own median. The second thing is averaged on each side, and the gap is compared with its normal ups and downs. No fitted model.

**Honest limits (all tested in the engine):**
- Minimum **6 periods** with both values, and **at least 3 on each side**; under that it says "Not enough yet: 4 more weeks of protein records" and shows no result.
- **Early** label under 8 weeks; "no clear link" when the gap is within normal ups and downs (under 10% of the usual range); never "causes", "because", "proves". Wording is always "may be linked".
- Shows every period as a dot so the person can see small numbers (a scatter or strip, not a bar).
- Timing: the second thing may be compared with the same period or the next one (sleep and next-day lifting); the card says which.
- Partner or Skin data is never used without a grant (section 2, principle 10). Skin pairs stay private.
- A custom insight is the person's own: nothing is sent to a circle.

**Saved card.** Title in the person's words ("Protein and squat"), one sentence with both numbers, the strip of dots, the data note, and one action chosen by rule from the first thing ("Add a protein snack", "Plan heavy lifts after good sleep"). Numbers wear their source app's colour and icon. Card menu: Edit, Change period, Pin to Today, Remove.

## 10. Build order

1. Engine skeleton and `card.js` plus T1, D1, B1 (the three most-asked questions) with tests.
2. Insights tab and the shared chart parts (line with band, bars with target, dot strip, split bar, table view) in the kit.
3. Replace Training's ten charts (T1 to T6), then Diet, Budget, Chores, Pledge, Skin, one app at a time with the CEO's OK after each (CLAUDE.md rule).
4. Cross-app X1 to X10 once Health bridge sleep exists; start with X2 and X3 which need only Diet and Training.
5. Weekly recap.

Mockup: `design/analytics-mockup.html` (Training and Diet insight screens, one cross-app card, one custom insight and its builder). Needs the CEO's OK before any build.
