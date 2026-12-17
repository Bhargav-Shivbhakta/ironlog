# Rating: Training

Rated 2026-12-17 against `docs/ratings/METRICS.md`. **Old** = live app (`gym/index.html` + `gym/gym-v2.*`, docs/features/training.md, TRN-001…225). **New** = approved/proposed design (core-jobs.md §1, home-map-training.md, automations 17-automations-2.md). The New design is mockups and plans, not built code. core-jobs.md says its "how" column is a proposal awaiting review, so New scores credit it but are marked "designed, unproven". Every feature that stays in the app (History, Progress, Programme) is counted as kept.

## 1. Summary scores

| # | Metric | Weight | Old | New | Evidence |
|---|---|---|---|---|---|
| M1 | Feature completeness | 25% | 6.0 | 6.4 | 19.5 / 32 (Old), 20.5 / 32 (New) on the market list in §2 |
| M2 | Automation | 20% | 5.5 | 6.0 | 16 of 22 core jobs need no typing, but weight, sleep, steps, cardio are all typed (no Health or watch sync) |
| M3 | Ease of use | 15% | 4.5 | 7.5 | Old: set logging is Hub, app, Train tab, open card, type (about 5 taps + typing); New: Check in and Start are 1 tap [taps 1] |
| M4 | Cross-app links | 10% | 6.5 | 8.0 | Water, Pledge, Skin, Diet reads and Gym block tick all automatic; New adds AUT-040, AUT-043 |
| M5 | Reliability and data safety | 10% | 7.0 | 7.5 | Offline cache, trash with undo (TRN-198…202), backup (TRN-210/211); risk: stale write of the Diet state (DATA-MODEL §cross-app, "High") and unsaved session only in localStorage |
| M6 | Speed | 5% | 3.0 | 5.0 | 495 KB raw / 139 KB gz, LCP 2.7 s, 28 reads on an empty database (budget 20), size and reads FAIL (PERFORMANCE.md). New is a plan only |
| M7 | Accessibility and readability | 5% | 4.5 | 7.0 | CHECKS-BASELINE: Training clips text at 10 widths, 145 controls under 44 px (all pages), emoji used as icons (⋯ ✎ ✕ ⏱) |
| M8 | Sharing and household | 5% | 6.0 | 7.5 | Partner streak and compare card (TRN-027, 222), shared water total; New adds sharing levels |
| M9 | Design quality | 5% | 5.5 | 7.5 | Dense 6,011-line page with a phone layer on top vs the new design system mockups |
| | **Weighted total** | 100% | **5.5** | **6.8** | Old 5.575, New 6.825, both cut down, never rounded up |

## 2. Category feature list (whole market)

**C** = common (most leaders have it). **R** = rare but great (one or two apps). Score: Have 1, Partial 0.5, Missing 0. Market scanned: Strong, Hevy, Fitbod, Boostcamp, JEFIT (and roundups, see Sources). Liftosaur and Alpha Progression turned up in searches but I did not open their pages, so none of their features are listed.

| # | Feature | C/R | Seen in | Old | New |
|---|---|---|---|---|---|
| 1 | Log sets: weight, reps | C | all | Have (TRN-065) | Have |
| 2 | Previous performance shown ("last time") | C | Hevy, Strong | Have (TRN-066) | Have |
| 3 | Custom routines / plan | C | Strong, Hevy, Fitbod | Have (plan + start date, TRN-220/221) | Have (stays in app) |
| 4 | Custom exercises | C | all | Have (TRN-079) | Have |
| 5 | Rest timer, auto-start, alert | C | Strong, Hevy | Have (TRN-072…074) | Have (rest pill) |
| 6 | Plate calculator | C | Strong, Hevy | Have (TRN-075) | Have |
| 7 | PR detection | C | Strong, Hevy, Boostcamp | Have (TRN-071) | Have |
| 8 | Warm-up calculator or checklist | C | Strong, Hevy Pro | Partial (checklist only, TRN-082) | Partial |
| 9 | Set types: warm-up, drop, failure | C | Strong, Hevy | Missing | Missing |
| 10 | RPE / RIR per set | C | Boostcamp, Hevy, Strong (RPE) | Partial (Easy / Good / Hard effort) | Partial |
| 11 | Supersets | C | Strong, Hevy | Missing | Missing |
| 12 | Exercise library with demos / video | C | Fitbod 1,000+, JEFIT, Strong | Missing | Missing |
| 13 | Equipment-aware swaps | R | Fitbod | Missing | Missing |
| 14 | Estimated 1RM, strength score | C | Strong, Boostcamp | Missing | Missing |
| 15 | Per-exercise strength and volume charts | C | Strong, Hevy | Have (TRN-167, 173) | Have |
| 16 | Muscle recovery / balance view | R | Fitbod, Hevy | Have (TRN-165) | Have |
| 17 | Consistency heatmap and streaks | C | Hevy | Have (TRN-164) | Have |
| 18 | Cardio logging with detail | C | Strong, JEFIT | Have (TRN-100…105) | Have |
| 19 | Body weight and measurements | C | Strong | Have (TRN-041, 046) | Have |
| 20 | Progress photos | C | Strong | Missing | Missing |
| 21 | Apple Watch / Wear OS app | C | Strong, Hevy, Fitbod | Missing (PWA) | Missing |
| 22 | Apple Health / Strava sync | C | Strong, Hevy, Fitbod | Missing | Missing |
| 23 | Auto-generated session or progressive-overload tips | R | Fitbod, Hevy Trainer (Pro) | Partial ("Next time" tips, TRN-087) | Partial |
| 24 | Guided session / big-button floor mode | R | (Boostcamp-style) | Have (TRN-120…127) | Have |
| 25 | Offline logging | C | all | Have (TRN-009) | Have |
| 26 | Export (CSV, backup) | C | Strong | Have (TRN-203, 210) | Have |
| 27 | Social feed / sharing | R | Hevy feed, leaderboards | Partial (partner streak only) | Partial |
| 28 | Achievements / medals | R | various | Have (TRN-163) | Have |
| 29 | Readiness guidance | R | Fitbod (recovery) | Have (TRN-025) | Have |
| 30 | Programme library from coaches | R | Boostcamp | Missing | Missing |
| 31 | Lock-screen live timer | R | iOS apps | Partial (notification only, TRN-074) | Partial |
| 32 | Training day changes diet targets | R | (MacroFactor-style) | Missing | Have (AUT-040, designed) |
| | **Total** | | | **19.5 / 32 = 60.9 %** | **20.5 / 32 = 64.0 %** |

## 3. Top 5 missing features (by importance)

1. **Apple Health / Watch / scale sync** (rows 21, 22): every leader has it; today weight, sleep, steps and cardio watch details are typed by hand (TRN-041…047, 103).
2. **Auto progression (prefill next session's weights)** (row 23): Fitbod and Hevy Trainer do the thinking; we show "Next time" only after finishing and never prefill.
3. **Supersets, set types and true RPE** (rows 9, 10, 11): basic vocabulary of lifters; missing from every leader comparison.
4. **Exercise library with demos and swaps** (rows 12, 13): needed to learn new moves or change when a machine is busy.
5. **Estimated 1RM / strength score** (row 14): easy to calculate from existing logs and the number lifters track.

## 4. Manual-entry jobs that could be automated

| Job | Today | Could be |
|---|---|---|
| Weight, sleep, steps in check-in (TRN-041…047) | typed | Health or smart-scale sync, confirm only |
| Cardio details from the watch (TRN-103) | typed | import of the workout |
| Weights and reps for each set (TRN-065) | typed | prefilled from last time plus progression, one tap to confirm |
| Start rest after a set | one tap | starts when the set is ticked |
| Warm-up sets | checklist | generated from the first working weight |
| Waist (weekly, TRN-046) | typed | weekly reminder at the right time |
| Readiness inputs (sleep, energy) | typed | from wearable sleep |

## 5. Standout features from the wider market

| App | Feature | Why it's great | Fit for Home Hub |
|---|---|---|---|
| Hevy | Hevy Trainer (Pro): personalised programs, suggested weights and reps ([Hevy help](https://help.hevyapp.com/hc/en-us/articles/33106320824727-Everything-You-Need-to-Know-About-the-Hevy-App-2025-Features-Guide)) | The app tells you the next weight | Yes, as a rules-first "Next time" prefill (AI door only as an extra) |
| Hevy | Social feed, comments, leaderboards | Motivation from friends | Partly: a two-person household feed (partner streak exists) |
| Fitbod | Builds each session from logged effort and recovery ([App Store](https://apps.apple.com/gb/app/id1041517543)) | Zero planning | Partly: we already have readiness and muscle recovery, so a "suggest today's swap" is a small step |
| Boostcamp | RPE and RPE ranges free, Strength Score ([Boostcamp](https://www.boostcamp.app/best/workout-logging)) | Real effort data | Yes |
| Strong | Log from Apple Watch and Siri Shortcuts, 1RM estimates ([App Store](https://apps.apple.com/app/strong/id464254577)) | Phone stays in the pocket | Watch no (PWA), 1RM yes |
| JEFIT | Animated exercise demos ([Boostcamp roundup](https://www.boostcamp.app/best/workout-logging)) | Learn form in-app | Needs a licensed or own video set, later |

## 6. Honest limits

- Competitor features come from App Store listings, the Hevy help page and one comparison page (Boostcamp's, which is a competitor's own page). I did not install any app.
- New scores credit core-jobs.md proposals that are not yet approved by the CEO. M6 and M7 New are targets from PERFORMANCE.md and accessibility.md, not measured.
- CHECKS-BASELINE measured Bhargav's profile only, first screen only.

## Sources

- Hevy features guide: https://help.hevyapp.com/hc/en-us/articles/33106320824727-Everything-You-Need-to-Know-About-the-Hevy-App-2025-Features-Guide
- Strong, App Store: https://apps.apple.com/app/strong/id464254577
- Fitbod, App Store: https://apps.apple.com/gb/app/id1041517543
- Boostcamp comparison: https://www.boostcamp.app/best/workout-logging
- Roundups scanned (titles only): https://www.jefit.com/wp/guide/best-workout-apps-for-2026-top-7-options-tested-and-reviewed/ , https://fortune.com/article/best-workout-apps/ , https://alphaprogression.com/en/blog/best-gym-apps
- Internal: docs/features/training.md, design-system/core-jobs.md §1, features/home-map-training.md, architecture/17-automations-2.md, DATA-MODEL.md, PERFORMANCE.md, CHECKS-BASELINE.md
