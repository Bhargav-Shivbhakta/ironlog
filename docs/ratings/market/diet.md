# Market check: Diet

Written 2026-12-17 against `docs/ratings/METRICS.md` (same M1-M9 weights and rules). Our Diet scores: Old 5.6, New 6.9 (New is designed, not built). I cannot install apps, so every score rests on official pages, App Store listings and reviews, and each competitor has a confidence. Totals are cut down, never rounded up. M6 and M7 are not measured for any competitor.

## MacroFactor (total 7.2, confidence medium)

| Metric | Weight | Score | Reason |
|---|---|---|---|
| M1 Features | 25% | 7.5 | Barcode, 900K+ verified entries, 38 nutrients, weight trend. One review says no AI photo; our own earlier note says it has photo and text logging. Unresolved. |
| M2 Automation | 20% | 8.5 | Targets and expenditure adapt weekly from intake and weight, no input beyond logging. |
| M3 Ease of use | 15% | 7.5 | About 35 s per meal in a test; clean flow. Needs two weeks of data to work. |
| M4 Cross-app links | 10% | 4.5 | Wearable and weight sync only. No grocery, training or schedule links. |
| M5 Reliability | 10% | 7.5 | Mature paid product; offline, export and backup not confirmed. |
| M6 Speed | 5% | 7.5 | Native; not measured. |
| M7 Accessibility | 5% | 7.0 | Not measured. |
| M8 Household | 5% | 3.0 | Single user; no household or sharing found. |
| M9 Design | 5% | 8.5 | Praised for clean design in reviews. |
| **Total** | 100% | **7.2** | Old 5.6, New 6.9 |

**Better than Home Hub because:**
- Adaptive calorie targets from weight trend; we have only typed goals, new design included.
- Larger verified food database and tested logging speed.
- Clean, focused design with no empty tabs; Old Diet has 7 tabs and a 404.

**Worse than Home Hub because:**
- No meal plan, grocery list, pantry link, Cook together or water.
- Costs $83.99 a year with no free tier; ours is free.
- No partner features; our household sharing is stronger.

**Verdict:** The smartest tracker on targets, and a clear win over our Old app; our New app wins only on links and household.

**Price:** No free tier; 14-day trial. $11.99/mo or $83.99/yr (calorie-trackers.com review, Dec 2026)

## Cronometer (total 6.5, confidence high)

| Metric | Weight | Score | Reason |
|---|---|---|---|
| M1 Features | 25% | 8.0 | Calories, macros, micronutrients, biometrics, hydration, exercise; Gold adds fasting timer, food suggestions, Oracle search. Verified lab sources (company claim). |
| M2 Automation | 20% | 5.5 | Mostly manual logging; barcode and device imports help. Suggestions only on Gold. |
| M3 Ease of use | 15% | 6.5 | Fortune scored the UI 4 of 5; setup simple; many fields to learn. |
| M4 Cross-app links | 10% | 6.0 | Apple Watch, Apple Health, Oura and other devices connect. |
| M5 Reliability | 10% | 7.5 | Mature product; offline and export on Gold not verified. |
| M6 Speed | 5% | 6.5 | Not measured. |
| M7 Accessibility | 5% | 6.5 | Not measured. |
| M8 Household | 5% | 3.0 | Single user; no household features seen. |
| M9 Design | 5% | 6.5 | Functional, data-dense; not premium. |
| **Total** | 100% | **6.5** | Old 5.6, New 6.9 |

**Better than Home Hub because:**
- Micronutrient depth and a verified database; we have 5 micros.
- Fasting timer and Health, Watch, Oura sync; we have none.
- Strong free tier with barcode.

**Worse than Home Hub because:**
- No meal plan from your pantry, no grocery sync, no Cook together or water-to-weather.
- Reviewer found no accountability or coaching.
- Dense data screens; our New design is easier.

**Verdict:** Better data than our Diet app, worse automation; ours wins on links and household.

**Price:** Free (includes barcode). Gold $10.99/mo or $59.99/yr (Fortune review)

## Fitia (total 7.1, confidence medium)

| Metric | Weight | Score | Reason |
|---|---|---|---|
| M1 Features | 25% | 7.5 | Photo, voice, barcode and text logging; meal plans, grocery list, recipes, fasting timer, AI coach, micronutrient tab (App Store, Fortune). |
| M2 Automation | 20% | 7.5 | Photo and voice logging and plan-to-shopping list cut typing; plans adapt to progress. |
| M3 Ease of use | 15% | 7.5 | Fortune scored UI 5 of 5, very friendly. |
| M4 Cross-app links | 10% | 6.5 | Syncs Apple Health, Oura, Whoop, Strava, Fitbit; plan makes the shopping list. |
| M5 Reliability | 10% | 6.0 | Family sync can overwrite plans (a reviewer); offline not mentioned. |
| M6 Speed | 5% | 7.0 | Not measured. |
| M7 Accessibility | 5% | 6.5 | Not measured. |
| M8 Household | 5% | 6.0 | Family plan up to 6 people; sync can overwrite. |
| M9 Design | 5% | 7.5 | Rated 4.9 from 25K ratings. |
| **Total** | 100% | **7.1** | Old 5.6, New 6.9 |

**Better than Home Hub because:**
- Photo and voice logging and an AI coach; we have none.
- Plan becomes a grocery list today; ours is designed only (AUT-033).
- Health, Oura, Whoop and Strava sync; we have none.
- Fasting timer and micronutrient tab.

**Worse than Home Hub because:**
- Restaurant and branded foods often missing (a reviewer); our Open Food Facts search is open.
- No pantry use-up, Cook together or water tracking.
- Family sync can overwrite plans; Premium costs $59.99 or more a year.

**Verdict:** The closest to what our New Diet wants to be, and it already ships; it lacks our pantry and cooking tools.

**Price:** Free version; Premium $19.99/mo, $59.99/12 mo, Family $89.99/yr for up to 6 (App Store, Dec 2026)

## What I could not verify

I could not install any app. MacroFactor sources disagree on AI photo logging. Nothing was measured for speed or accessibility. Per-app household sharing was not found for MacroFactor or Cronometer; scored low, not zero. MyFitnessPal (large database, Meal Scan, Voice Log, $19.99/mo) and Lose It were the near misses; Fortune lists MyFitnessPal's barcode scan as paid-only.

```json
{
 "app": "diet",
 "competitors": [
  {
   "name": "MacroFactor",
   "price": "No free tier; 14-day trial. $11.99/mo or $83.99/yr (calorie-trackers.com review, Dec 2026)",
   "confidence": "medium",
   "m": [
    7.5,
    8.5,
    7.5,
    4.5,
    7.5,
    7.5,
    7.0,
    3.0,
    8.5
   ],
   "total": 7.2,
   "better": [
    "Adaptive calorie targets from weight trend; we have only typed goals, new design included.",
    "Larger verified food database and tested logging speed.",
    "Clean, focused design with no empty tabs; Old Diet has 7 tabs and a 404."
   ],
   "worse": [
    "No meal plan, grocery list, pantry link, Cook together or water.",
    "Costs $83.99 a year with no free tier; ours is free.",
    "No partner features; our household sharing is stronger."
   ],
   "verdict": "The smartest tracker on targets, and a clear win over our Old app; our New app wins only on links and household."
  },
  {
   "name": "Cronometer",
   "price": "Free (includes barcode). Gold $10.99/mo or $59.99/yr (Fortune review)",
   "confidence": "high",
   "m": [
    8.0,
    5.5,
    6.5,
    6.0,
    7.5,
    6.5,
    6.5,
    3.0,
    6.5
   ],
   "total": 6.5,
   "better": [
    "Micronutrient depth and a verified database; we have 5 micros.",
    "Fasting timer and Health, Watch, Oura sync; we have none.",
    "Strong free tier with barcode."
   ],
   "worse": [
    "No meal plan from your pantry, no grocery sync, no Cook together or water-to-weather.",
    "Reviewer found no accountability or coaching.",
    "Dense data screens; our New design is easier."
   ],
   "verdict": "Better data than our Diet app, worse automation; ours wins on links and household."
  },
  {
   "name": "Fitia",
   "price": "Free version; Premium $19.99/mo, $59.99/12 mo, Family $89.99/yr for up to 6 (App Store, Dec 2026)",
   "confidence": "medium",
   "m": [
    7.5,
    7.5,
    7.5,
    6.5,
    6.0,
    7.0,
    6.5,
    6.0,
    7.5
   ],
   "total": 7.1,
   "better": [
    "Photo and voice logging and an AI coach; we have none.",
    "Plan becomes a grocery list today; ours is designed only (AUT-033).",
    "Health, Oura, Whoop and Strava sync; we have none.",
    "Fasting timer and micronutrient tab."
   ],
   "worse": [
    "Restaurant and branded foods often missing (a reviewer); our Open Food Facts search is open.",
    "No pantry use-up, Cook together or water tracking.",
    "Family sync can overwrite plans; Premium costs $59.99 or more a year."
   ],
   "verdict": "The closest to what our New Diet wants to be, and it already ships; it lacks our pantry and cooking tools."
  }
 ]
}
```
