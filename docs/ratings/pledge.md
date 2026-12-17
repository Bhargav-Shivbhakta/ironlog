# Rating: Pledge

Rated 2026-12-17 against `docs/ratings/METRICS.md`. **Old** = `apps/pledge.html` (original look) plus the live Hub Pledge widget (PLG-001…101). **New** = core-jobs-2.md §10, home-map-pledge-clock-checklist.md, AUT-044 and request R-17 (per-pledge auto or manual proof). New is designed, not built; core-jobs proposals await review, so New credits them as "designed, unproven".

## 1. Summary scores

| # | Metric | Weight | Old | New | Evidence |
|---|---|---|---|---|---|
| M1 | Feature completeness | 25% | 5.0 | 5.0 | 13.5 / 27 for both; the design adds no market feature |
| M2 | Automation | 20% | 7.5 | 8.0 | All 8 core jobs need no typing; 22 source types tick themselves (PLG-040…061); self-ticked pledges need one tap a day. New: per-pledge auto / manual proof |
| M3 | Ease of use | 15% | 6.5 | 8.0 | Old: check in is 1 tap in the Hub widget, 2 in the app; 4 of 8 core jobs (all pledges, past day, claim, start over) are missing from the widget; creating a pledge is a long form with quick-start chips. New: All pledges, claim, start over in L |
| M4 | Cross-app links | 10% | 8.5 | 9.0 | Reads Schedule, Training, Diet, Skin, Chores, To-Do, Water and the overall score on its own |
| M5 | Reliability and data safety | 10% | 5.5 | 7.0 | Whole-state document, transaction with merge by `u`; prize photos live inside it as data URLs, new photos refused near 900 KB; no backup or export; deletes are a flag (DATA-MODEL §Pledge) |
| M6 | Speed | 5% | 8.0 | 8.0 | 99 KB raw / 32 gz, FCP 0.75 s, LCP 0.77 s, 1 read; only the size budget fails (x1.2) |
| M7 | Accessibility and readability | 5% | 5.0 | 7.0 | Not in the contrast, touch and sweep checks, so unmeasured |
| M8 | Sharing and household | 5% | 4.5 | 6.5 | Both people's pledges sit in one document, switched by a picker; no partner view of progress, no referee |
| M9 | Design quality | 5% | 6.0 | 7.5 | Ticket look is distinctive; New uses the shared design system |
| | **Weighted total** | 100% | **6.3** | **7.1** | Old 6.3, New 7.1 |

## 2. Category feature list (whole market)

**C** = common, **R** = rare but great. Have 1, Partial 0.5, Missing 0. Market scanned: Streaks, Habitica, stickK, Beeminder, plus Habitify, Way of Life, Loop, Finch (seen in roundups only).

| # | Feature | C/R | Seen in | Old | New |
|---|---|---|---|---|---|
| 1 | Habit with schedule (daily, chosen days, times a week) | C | all | Have (PLG-026) | Have |
| 2 | Streak and best streak | C | Streaks, Habitica | Have (PLG-083, 007) | Have |
| 3 | Smart reminders (only if not done) | C | Streaks | Missing | Missing |
| 4 | Ticks itself from other data | R | Streaks (80+ Health types), Beeminder, Habitify | Have (22 in-house sources) | Have |
| 5 | Edit past days | C | most | Have (PLG-081) | Have |
| 6 | Stats and charts | C | Streaks | Partial (counts only) | Partial |
| 7 | Money stakes | R | stickK, Beeminder | Missing | Missing |
| 8 | Reward / prize | R | Habitica (gold) | Have (PLG-029, 088) | Have |
| 9 | Referee or accountability partner | R | stickK | Missing | Missing |
| 10 | Share a habit with another person | R | Streaks | Missing | Missing |
| 11 | Gamification (XP, avatar, pets) | R | Habitica, Finch | Missing | Missing |
| 12 | Parties and challenges | R | Habitica | Missing | Missing |
| 13 | Home-screen widget | C | Streaks, Habitify | Have (Hub widget) | Have |
| 14 | Watch app | C | Streaks | Missing | Missing |
| 15 | Quit / negative habits | C | Streaks | Missing | Missing |
| 16 | Numeric or timed habits | C | Streaks, Loop | Partial (litres, steps, tasks as sources) | Partial |
| 17 | Rest days that don't break the streak | R | Way of Life, Streaks | Have (misses allowed, PLG-028) | Have |
| 18 | Start over / pause | C | most | Have (PLG-085) | Have |
| 19 | Templates | C | most | Have (PLG-021) | Have |
| 20 | Goal line with early warning | R | Beeminder (road, "eep days") | Partial (weight pace source, PLG-047) | Partial |
| 21 | Offline | C | Streaks | Have | Have |
| 22 | Export data | C | Habitify, Loop | Missing | Missing |
| 23 | Note with each check-in | C | Way of Life | Missing | Missing |
| 24 | Fixed-length commitment that ends with a claim | R | stickK, Beeminder | Have (PLG-027, 084) | Have |
| 25 | Cross-device sync | C | all | Have | Have |
| 26 | Habit stacking / grouping | C | Habitify | Missing | Missing |
| 27 | Best-days pattern insight | R | none seen | Missing | Missing |
| | **Total** | | | **13.5 / 27 = 50.0 %** | **13.5 / 27 = 50.0 %** |

## 3. Top 5 missing features (by importance)

1. **Smart reminders, only when not yet done** (row 3): self-ticked pledges depend on remembering; Streaks reminds around your usual time.
2. **Partner as referee / shared progress** (rows 9, 10): two people live together; stickK's referee and Streaks' shared habit are what make promises stick.
3. **Early warning on the goal line** (row 20, with stakes in row 7): Beeminder warns on the day you would derail; our status shows only after misses pile up.
4. **Stats and best-days insight** (rows 6, 27): completion rate and which weekdays fail.
5. **Quit habits and numeric / timed habits** (rows 15, 16): "no phone in bed" and "20 minutes" are common promises.

## 4. Manual-entry jobs that could be automated

| Job | Today | Could be |
|---|---|---|
| Daily tick on "I tick it" pledges (PLG-080) | one tap | link to a source (the form already offers 22) or prompt with a reminder |
| Choose the source when creating (PLG-024…025) | form | suggest the source from the pledge title ("drink 2.5 L" → Water) |
| Creating a pledge from a goal | form | template from Training, Diet or Skin goals |
| Tick past days (PLG-081) | tap | none needed for linked pledges |
| Claim the prize (PLG-084) | button | prompt when kept |
| Start over after a miss (PLG-085) | button | offer automatically |

## 5. Standout features from the wider market

| App | Feature | Why it's great | Fit for Home Hub |
|---|---|---|---|
| Streaks | Auto-complete from 80+ Health types; reminders only if not done; interactive widgets; share a habit; Watch app ([App Store](https://apps.apple.com/app/id963034692)) | Little effort | Reminders and sharing: yes. Health: not in a PWA. We already beat it on in-house sources |
| Beeminder | A bright red line, "eep days" when you are about to cross it, pledge rises after each derail, changes take about a week to apply ([wiki](https://wiki.beeminder.com/what-is-beeminder.html)) | Strong pull for numeric goals | Line and warning yes; money stakes no (a prize is our version) |
| stickK | Contract with stakes, referee, supporters, anti-charity ([glossary](https://stickk.zendesk.com/hc/en-us/articles/206829887-Glossary-of-Terms)) | Another person checks you | Referee = partner confirms: yes; stakes: optional "forfeit" like a chore |
| Habitica | Parties, challenges, gold and items for real tasks ([App Store](https://apps.apple.com/app/994882113)) | Fun | A two-person party quest could fit; avatars and pets do not |
| Way of Life | "Skipped" days that do not break chains ([Zapier](https://zapier.com/blog/best-habit-tracker-app/)) | Fair on sick days | Already similar (misses allowed) |
| Habitify | Auto-tracking through Health, Google Fit and Zapier (same source) | Wide integrations | Not needed; in-house sources cover it |

## 6. Honest limits

- Competitor facts come from App Store listings, Beeminder's wiki, stickK's glossary and one roundup. stickK's glossary does not say how often reports are due; Finch and Loop were not opened.
- Accessibility for Pledge was never measured.
- New scores credit unapproved proposals. M1 New equals Old because no approved design adds a market feature.

## Sources

- Streaks: https://apps.apple.com/app/id963034692
- Habitica: https://apps.apple.com/app/994882113
- stickK glossary: https://stickk.zendesk.com/hc/en-us/articles/206829887-Glossary-of-Terms
- Beeminder wiki: https://wiki.beeminder.com/what-is-beeminder.html
- Habit tracker roundup: https://zapier.com/blog/best-habit-tracker-app/
- Other roundups scanned (titles only): https://toggl.com/blog/best-habit-tracker-apps , https://clickup.com/blog/best-habit-tracker-app/
- Internal: features/pledge.md, design-system/core-jobs-2.md §10, features/home-map-pledge-clock-checklist.md, architecture/17-automations-2.md, DATA-MODEL.md, PERFORMANCE.md, CHECKS-BASELINE.md
