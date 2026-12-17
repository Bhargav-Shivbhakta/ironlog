# Rating: Skin

Rated 2026-12-17 against `docs/ratings/METRICS.md`. **Old** = `apps/skin.html` (original look, no v2 layer) plus the live Hub Skin widget (SKN-001…142). **New** = core-jobs-2.md §8, home-map-skin-chores.md, automations AUT-015, 035, 037, 038, 041, 043. New is designed, not built; core-jobs proposals await review, so New credits them as "designed, unproven".

## 1. Summary scores

| # | Metric | Weight | Old | New | Evidence |
|---|---|---|---|---|---|
| M1 | Feature completeness | 25% | 5.9 | 6.1 | 15.5 / 26 (Old), 16 / 26 (New), list in §2 |
| M2 | Automation | 20% | 6.5 | 7.5 | 12 of 16 core jobs need no typing; ticking a step uses up product stock (SKN-035); Schedule ticks sync (SKN-052). Typed: reaction, observation, weekly check-in, review notes. New adds AUT-037 low stock → Grocery proposal, AUT-035 refill from purchases |
| M3 | Ease of use | 15% | 6.5 | 8.0 | Old: tick a step from the Hub widget 1 to 2 taps; in the app 4 tabs, step ticks 2 taps. 8 of 16 core jobs are not in the widget (core-jobs-2.md). New: tick all, streak, day switcher, Sunday prompt |
| M4 | Cross-app links | 10% | 7.0 | 8.5 | Schedule (shared step log), Pledge, Training weight read and Grocery refill sync are automatic; "send to Grocery" is a button. New: AUT-037, 041, 043 |
| M5 | Reliability and data safety | 10% | 6.0 | 7.0 | JSON backup and import (SKN-120…122), untick restores stock; `usageLedger` never trimmed; no trash or undo for reviews (DATA-MODEL §Skin) |
| M6 | Speed | 5% | 7.0 | 7.0 | 160 KB raw / 46 gz, FCP 0.76 s, LCP 0.79 s, 16 reads (under 20); only the size budget fails (x2.0) |
| M7 | Accessibility and readability | 5% | 4.5 | 7.0 | Skin is not one of the 5 pages in the contrast, touch and sweep checks, so unmeasured; emoji labels (🌙 🔗) |
| M8 | Sharing and household | 5% | 6.0 | 7.0 | Two private plans, no shared view (fits private skin data); New adds sharing levels |
| M9 | Design quality | 5% | 4.5 | 7.5 | "Original look; no v2 layer" vs new mockups |
| | **Weighted total** | 100% | **6.1** | **7.2** | Old 6.15, New 7.2 |

## 2. Category feature list (whole market)

**C** = common, **R** = rare but great. Have 1, Partial 0.5, Missing 0. Market scanned: TroveSkin, Skin Bliss, FeelinMySkin, Vela, Skin Diary and other indie trackers (about 15 apps surfaced in App Store search; I opened four).

| # | Feature | C/R | Seen in | Old | New |
|---|---|---|---|---|---|
| 1 | Morning / night routine with ticks | C | all | Have (SKN-031) | Have |
| 2 | Step instructions and timing | C | Skin Bliss Routine Player | Have (SKN-032, 034) | Have |
| 3 | Reminders | C | FeelinMySkin | Have (AUT-015 parity) | Have |
| 4 | Product shelf with remaining amount | C | Skin Bliss, FeelinMySkin | Have (SKN-060) | Have (stock tab designed) |
| 5 | Expiry date and reminders | C | TroveSkin, Skin Bliss, FeelinMySkin | Missing | Missing |
| 6 | Barcode / ingredient scanner | C | Skin Bliss, FeelinMySkin (150,000 products) | Missing | Missing |
| 7 | Ingredient conflict check | R | Skin Bliss, Vela | Missing | Missing |
| 8 | Skin diary: feel, symptoms, reaction | C | all | Have (SKN-038, 039, 084) | Have |
| 9 | Triggers (sleep, diet, stress vs skin) | C | TroveSkin, FeelinMySkin | Partial (insights, SKN-103) | Partial |
| 10 | Progress photos with comparison | C | TroveSkin, Skin Bliss, FeelinMySkin, Skin Diary | Missing (only "photos taken" tick, SKN-082) | Missing |
| 11 | AI face / skin analysis | R | TroveSkin, Skin Bliss | Missing | Missing |
| 12 | Weekly and monthly reviews | R | none seen | Have (SKN-081, 085) | Have |
| 13 | Streaks, adherence stats | C | most | Have (SKN-100) | Have |
| 14 | Symptom trend chart | C | FeelinMySkin Pro | Have (SKN-102) | Have |
| 15 | Product recommendations | C | TroveSkin | Missing | Missing |
| 16 | Buy list, send to shopping | R | none seen | Have (SKN-062, 063) | Have |
| 17 | Routine adapts to weather, UV, cycle, workout | R | Vela (vendor-written source) | Missing | Partial (follows workout day and wake time, AUT-041, 043) |
| 18 | Alternate-day and weekly steps with "due" note | R | none seen | Have (SKN-033) | Have |
| 19 | Programme phases and milestones | R | Skin Bliss programmes | Have (SKN-080) | Have |
| 20 | Calendar link (Schedule blocks) | R | none seen | Have (SKN-050) | Have |
| 21 | Community forum | C | TroveSkin, FeelinMySkin | Missing | Missing |
| 22 | Home-screen widget | C | FeelinMySkin | Have (Hub widget) | Have |
| 23 | Courses and tips | C | Skin Bliss, FeelinMySkin | Missing | Missing |
| 24 | Backup / export | C | local-only apps | Have (SKN-121) | Have |
| 25 | Two separate plans in one account | R | none seen | Have (SKN-001) | Have |
| 26 | Cycle or period sync | R | Vela | Missing | Missing |
| | **Total** | | | **15.5 / 26 = 59.6 %** | **16 / 26 = 61.5 %** |

Rows 11, 15, 21 and 23 are low value for a private two-person household; I counted them anyway because the rule is share of the list. A weighting by "matters to our users" would put Old near 7.

## 3. Top 5 missing features (by importance)

1. **Progress photos with side-by-side comparison** (row 10): four of four skin apps opened have it, and the plan already asks for "face photos taken" (SKN-082) but stores no image.
2. **Ingredient conflict check and product scan** (rows 6, 7): the plans alternate actives by night; a clash warning when adding a product protects the skin.
3. **Expiry / period-after-opening tracking** (row 5): stock is by use, not by date; old products go unnoticed.
4. **Fuller trigger finder** (row 9): correlate nights with sleep, water, diet and workouts we already hold; TroveSkin and FeelinMySkin sell this.
5. **Routine adapts to weather / UV / cycle** (row 17): Vela's idea; weather is already used for water (AUT-042).

## 4. Manual-entry jobs that could be automated

| Job | Today | Could be |
|---|---|---|
| Tonight's tracking: feel, pimples, reaction (SKN-038, 084) | typed or chosen | reaction chips with last night's value as default |
| Weekly check-in weight (SKN-083) | read from Training | already automatic |
| Mark product refilled (SKN-061) | tap | AUT-035: bought in Grocery marks it full |
| Send low product to Grocery (SKN-063) | button | AUT-037 proposal, confirm |
| Face photos taken (SKN-082) | tap | attach photo from camera, taken date automatic |
| Weekly review notes (SKN-085) | typed | prefilled summary from the week's data, edit |
| Product amounts per step | set in plan | learned from usage ledger |

## 5. Standout features from the wider market

| App | Feature | Why it's great | Fit for Home Hub |
|---|---|---|---|
| Skin Bliss | Routine Player with timing and tips; Routine Evaluator and results timeline; Ingredient Compatibility Checker; Shelf Analysis from a photo ([App Store](https://apps.apple.com/app/1385561364)) | Guides each step and warns of clashes | Player: partly there (wait timer); checker: yes |
| FeelinMySkin | Skin Match Score, tracks how long a product lasts, price, adverse reactions, expiry; photo diary with sleep, mood, exercise ([App Store](https://apps.apple.com/us/app/id1526044677)) | Cost and reactions per product | Yes: our usage ledger already knows how long a product lasts |
| TroveSkin | Logs stress, sleep, diet; finds skin triggers; selfie comparisons ([App Store](https://apps.apple.com/US/app/id1435184918?mt=8)) | Answers "why did I break out" | Yes: we hold sleep, diet, workouts |
| Vela | Adapts routine to weather and UV, flags conflicts, cycle sync (the source is Vela's own site, so rankings favour it: [comparison](https://derma-site.pages.dev/blog/best-skincare-tracker-apps-2026)) | Context-aware routine | Maybe later |
| Skin Diary | Free, local-only photo journal, side-by-side comparison (same source) | Private by design | Yes, as a private photo store |

## 6. Honest limits

- Competitor facts come from App Store listings and one vendor-written comparison. No app was installed.
- Accessibility and contrast for Skin were never measured (not in CHECKS-BASELINE scope).
- New scores credit unapproved proposals.

## Sources

- Skin Bliss: https://apps.apple.com/app/1385561364
- FeelinMySkin: https://apps.apple.com/us/app/id1526044677
- TroveSkin: https://apps.apple.com/US/app/id1435184918?mt=8
- Skin tracker comparison (vendor-written): https://derma-site.pages.dev/blog/best-skincare-tracker-apps-2026
- Other apps surfaced in search (not opened): https://apps.apple.com/us/app/-/id6752616599 , https://apps.apple.com/app/id6812076159
- Internal: features/skin.md, design-system/core-jobs-2.md §8, features/home-map-skin-chores.md, architecture/17-automations-2.md, DATA-MODEL.md, PERFORMANCE.md, CHECKS-BASELINE.md
