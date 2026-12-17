# Rating: Diet (with Water and Cook together)

Rated 2026-12-17 against `docs/ratings/METRICS.md`. **Old** = live Diet app (`apps/diet.html`, `diet-v2.*`, DIET-001…203) plus the Hub Water and Cook together widgets. **New** = core-jobs.md §2, §14, §15, home-map-diet.md, automations (AUT-030…035, 040, 042). New is designed, not built; core-jobs.md marks its proposals as awaiting review, so New credits them as "designed, unproven". AI features are designed through one server door (10-ai.md); none exists today except the user's own Gemini key.

## 1. Summary scores

| # | Metric | Weight | Old | New | Evidence |
|---|---|---|---|---|---|
| M1 | Feature completeness | 25% | 6.0 | 6.4 | 21 / 35 (Old), 22.5 / 35 (New), list in §2 |
| M2 | Automation | 20% | 6.0 | 7.0 | Plan seeds the day, one-tap "Ate as planned", pantry use-up and low-stock prompt are automatic; unplanned food, label values, amounts, cooked weight, custom water are typed. About 31 of 40 core jobs (Diet 21, Cook 9, Water 10) need no typing |
| M3 | Ease of use | 15% | 5.0 | 7.0 | Old: Ate-as-planned 1 tap in-app, unplanned food needs Add meal, tab, search, amount, Log (5 to 6 steps); 7 tabs; a missing Habits tab file returns 404 every load. New: widget Ate it 1 tap; 14 Diet jobs are still "Missing" in the mockup (core-jobs.md) |
| M4 | Cross-app links | 10% | 7.0 | 8.5 | Reads Training, ticks Schedule meal blocks, Pledge reads Diet, pantry is shared with Grocery, water takes stock; New adds AUT-033 plan → Grocery list, AUT-040 |
| M5 | Reliability and data safety | 10% | 5.0 | 7.0 | One whole-state document written by Diet, Hub, Training and Schedule; Training and Schedule write back a copy loaded at page open: "High" risk of overwriting (DATA-MODEL cross-app table). Local copy and JSON export exist. "Restore original plans" erases history after one confirm |
| M6 | Speed | 5% | 3.5 | 5.0 | 342 KB raw / 101 gz, FCP and LCP 1.22 s (S-3 miss), 2 requests 404 on every load, about 25 reads warm and about 536 weekly cold (PERFORMANCE.md). New is a plan |
| M7 | Accessibility and readability | 5% | 4.5 | 7.0 | Diet is one of the 5 pages in the contrast and touch checks (fail across pages); emoji icons (📷 ✨ ★ ✎ ×) |
| M8 | Sharing and household | 5% | 7.0 | 8.0 | Cook together serves both people from one pot, shared Grocery pantry, per-person plans; New adds sharing levels |
| M9 | Design quality | 5% | 5.0 | 7.5 | Phone bottom bar exists; laptop is a 7-tab bar; New is the design-system mockups |
| | **Weighted total** | 100% | **5.6** | **6.9** | Old 5.65, New 6.975, both cut down, never rounded up |

## 2. Category feature list (whole market)

**C** = common, **R** = rare but great. Have 1, Partial 0.5, Missing 0. Market scanned: MyFitnessPal, Cronometer, MacroFactor, Lose It!, Fitia, Noom, Cal AI, Yazio and Lifesum (the last two seen only as roundup names), WaterMinder for Water.

| # | Feature | C/R | Seen in | Old | New |
|---|---|---|---|---|---|
| 1 | Large searchable verified food database | C | MFP 20M+, Lose It 56M, MacroFactor 1.36M, Cronometer 1M+ | Partial (own library + Open Food Facts, DIET-100…103) | Partial |
| 2 | Barcode scan | C | all | Have (DIET-104) | Have |
| 3 | Nutrition label photo | C | MacroFactor | Have (DIET-105, user's own key) | Have |
| 4 | AI plate photo logging | C (2026) | MFP Meal Scan / Photo Upload, MacroFactor, Lose It, Cal AI | Missing | Missing |
| 5 | Voice or text meal description | C | MFP Voice Log, MacroFactor, Cronometer Gold | Partial (Hub voice exists) | Partial |
| 6 | Quick add calories and macros | C | all | Have (DIET-125) | Have |
| 7 | Recipe builder with nutrition | C | all | Have (DIET-081) | Have |
| 8 | Recipe import from a web page | R | Cronometer Gold | Missing | Missing |
| 9 | Saved meals, recents, repeat | C | all | Have (DIET-121…123) | Have |
| 10 | Copy previous day | C | MFP, Lose It | Have (DIET-043) | Have |
| 11 | Micronutrients | C | Cronometer 95 nutrients, MacroFactor | Partial (5 micros, sugar, sat fat, DIET-027) | Partial |
| 12 | Different targets per weekday or training day | R | Cronometer Macro Scheduler, MacroFactor | Partial (phase menu) | Have (AUT-040) |
| 13 | Adaptive calorie target from weight and intake | R | MacroFactor | Missing | Missing |
| 14 | Smoothed weight trend and goal date | C | MacroFactor Weight Trend | Have (DIET-162, 164) | Have |
| 15 | Meal plan | C | MFP Premium+, Lose It, Fitia | Have (plan slots, DIET-050) | Have |
| 16 | Grocery list from plan, pantry link | R | MFP (Instacart offer) | Have (DIET-140…142) | Have |
| 17 | Intermittent fasting timer | C | Cronometer Gold, Lose It | Missing | Missing |
| 18 | Exercise and energy balance | C | all | Have (DIET-161) | Have |
| 19 | Health / wearable sync | C | MFP 35+ partners, MacroFactor, Lose It | Missing | Missing |
| 20 | Protein shortfall suggestion | R | none seen | Have (DIET-028) | Have |
| 21 | Meal reminders | C | most | Have (AUT-014 parity) | Have |
| 22 | Habit or streak tracking | R | MacroFactor habit tracker | Missing (DIET-190 code not in repo) | Missing |
| 23 | Household sharing (shared pantry, both plans) | R | Nutrola (vendor claim), Lose It challenges | Have | Have |
| 24 | AI coaching | R | MFP, Crono Coach, Fitia, Noom | Missing | Missing |
| 25 | Reports / export | C | Cronometer PDF | Partial (JSON only, DIET-183) | Partial |
| 26 | Offline | C | most | Have (local copy) | Have |
| 27 | Per-meal nutrient breakdown | C | MacroFactor | Partial | Partial |
| 28 | Water: log, plan, reminders, pace | C | WaterMinder | Have (WID-147…171) | Have |
| 29 | Water adapts to weather or workout | R | (none seen) | Missing | Have (AUT-042) |
| 30 | Water: drink types (coffee, tea) | C | WaterMinder | Missing | Missing |
| 31 | Cook together: per-person amounts from one recipe | R | (couples apps only partly) | Have (DIET-061) | Have |
| 32 | Big-pot yield calculator | R | none seen | Have (DIET-084…086) | Have |
| 33 | Medication / GLP-1 or supplement log | R | Lose It GLP-1 (new) | Missing | Missing |
| 34 | Diary history edit / delete | C | all | Have (DIET-170…173) | Have |
| 35 | Community | C | MFP, Lose It | Missing | Missing |
| | **Total** | | | **21 / 35 = 60.0 %** | **22.5 / 35 = 64.2 %** |

## 3. Top 5 missing features (by importance)

1. **AI plate photo and voice logging** (rows 4, 5): the fastest way to log unplanned food; MFP, MacroFactor and Lose It all lead with it in 2026. Designed only as label reading and "Ask AI" (10-ai.md).
2. **Bigger verified food database with full micronutrients** (rows 1, 11): our library is hand-built; correctness of unplanned foods depends on it.
3. **Health / wearable sync and adaptive targets** (rows 13, 19): weight, steps and burn come from Training check-in by typing; MacroFactor adjusts targets weekly.
4. **Recipe import from a URL** (row 8): removes the slowest typing job in Recipes.
5. **Fasting timer** (row 17): in Cronometer Gold and Lose It; wanted by anyone doing time-restricted eating.

## 4. Manual-entry jobs that could be automated

| Job | Today | Could be |
|---|---|---|
| Unplanned food (DIET-120…125) | search, amount, Log | photo or voice, confirm |
| New food by label (DIET-105) | photo, own Gemini key | server-side read, confirm |
| Amounts eaten (DIET-023) | edit each | default to plan, only edit differences |
| Cooked weight of a big pot (DIET-067) | typed | smart scale |
| Custom water amount | typed | last-used amount, bottle presets |
| Weight, steps, burn | typed in Training | Health sync |
| Calorie and protein goals (DIET-180) | typed | adaptive from weight trend |
| Meals eaten when Schedule meal block ticked | AUT-002 ticks the block from meals (one way) | block tick marks meals eaten (AUT-007, designed) |
| Grocery list from the plan | by hand | AUT-033 (designed) |

## 5. Standout features from the wider market

| App | Feature | Why it's great | Fit for Home Hub |
|---|---|---|---|
| MacroFactor | Weekly adaptive targets and TDEE from food and weight ([App Store](https://apps.apple.com/app/id1553503471)) | Targets stay right without guessing | Yes: we hold weight and diary in one place; start with a rules version |
| MacroFactor | Photo plus text description logging | Fixes AI misses | Yes, with the AI door |
| Cronometer | 95 nutrients, Macro Scheduler, Fasting Timer, Recipe Importer, Repeat Items, diary groups ([Cronometer Gold](https://cronometer.com/gold)) | Most complete free tier | Macro Scheduler fits (AUT-040); importer and fasting timer are small adds |
| MyFitnessPal | Photo Upload (log a plate later), Meal Scan, Voice Log; Recipes tab and dietitian-reviewed Blue Check collection ([2026 Winter Release](https://lite.aol.com/sports/other/story/0022/20260224/9659625.htm)) | Logging in seconds; trusted recipes | Photo-now-log-later fits a phone-first user |
| Lose It! | GLP-1 medication log; Premium voice and photo; health metrics ([App Store](https://apps.apple.com/ca/app/lose-it/id297368629)) | Meets a 2026 need | Optional, only if either person needs it |
| Fitia | AI meal planner adjusting for conditions such as diabetes (paid article, [TNW](https://thenextweb.com/news/nnovative-calorie-tracking-apps-2026)) | Plans fit health needs | Maybe; fits AUT-034 but needs medical caution |
| Nutrola | Share a recipe with partner, each logs own serving (vendor claim, [Nutrola](https://nutrola.app/en/blog/best-app-for-couples-to-track-food)) | Couples cook one pot | We already do this better (Cook together) |
| WaterMinder | On-pace indicator, drink types, Friends widget with pokes, Watch app ([App Store](https://apps.apple.com/ca/app/id653031147)) | Light, motivating | Pace is done; partner poke fits two people |

## 6. Honest limits

- Competitor facts come from App Store listings, Cronometer's Gold page, a press release and vendor-written roundups (flagged). No app was installed.
- DIET-190 (Habits) cannot be rated: its code file is missing from the repo; scored 0 as "not working today".
- New scores credit unapproved proposals; speed, accessibility and reliability New scores are design targets, not measurements.

## Sources

- MacroFactor: https://apps.apple.com/app/id1553503471
- Cronometer Gold: https://cronometer.com/gold
- MyFitnessPal 2026 Winter Release: https://lite.aol.com/sports/other/story/0022/20260224/9659625.htm
- Lose It!: https://apps.apple.com/ca/app/lose-it/id297368629
- Innovative calorie trackers 2026 (Fitia, Noom, Cal AI): https://thenextweb.com/news/nnovative-calorie-tracking-apps-2026
- Couples tracking (vendor-written): https://nutrola.app/en/blog/best-app-for-couples-to-track-food
- WaterMinder: https://apps.apple.com/ca/app/id653031147
- Roundups scanned: https://fortune.com/article/best-calorie-counter-apps/ , https://www.calorie-trackers.com/best-calorie-trackers/
- Internal: features/diet.md, design-system/core-jobs.md §2, core-jobs-2.md §14, §15, features/home-map-diet.md, architecture/17-automations-2.md, architecture/10-ai.md, DATA-MODEL.md, PERFORMANCE.md, CHECKS-BASELINE.md
