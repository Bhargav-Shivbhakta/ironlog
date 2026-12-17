# Market check: Pledge

Written 2026-12-17 against `docs/ratings/METRICS.md` (same M1-M9 weights and rules). Our Pledge scores: Old 6.3, New 7.1 (New is designed, not built). I cannot install apps, so every score rests on official pages, App Store listings and reviews, and each competitor has a confidence. Totals are cut down, never rounded up. M6 and M7 are not measured for any competitor.

## Streaks (total 7.6, confidence high)

| Metric | Weight | Score | Reason |
|---|---|---|---|
| M1 Features | 25% | 7.0 | Schedules, numeric and timed habits, quit habits, notes, CSV export and import, 24-habit cap, no stakes or referee (App Store). |
| M2 Automation | 20% | 8.0 | Completes habits from 80+ Health types and Screen Time; reminders only if not done. |
| M3 Ease of use | 15% | 9.0 | Interactive widgets, Lock Screen and Watch app; one tap. |
| M4 Cross-app links | 10% | 5.0 | Health, Screen Time and iCloud; no household apps. |
| M5 Reliability | 10% | 8.0 | iCloud sync on your own account, CSV export, 27K ratings. |
| M6 Speed | 5% | 9.0 | Native, light; not measured. |
| M7 Accessibility | 5% | 8.0 | Apple Design Award; not measured by us. |
| M8 Household | 5% | 6.5 | Share a habit with a friend; Family Sharing up to 6. |
| M9 Design | 5% | 9.5 | Apple Design Award winner. |
| **Total** | 100% | **7.6** | Old 6.3, New 7.1 |

**Better than Home Hub because:**
- Smart reminders only when not done, and Watch and widgets; we have no reminders.
- Quit and timed habits, notes and CSV export; we have none.
- Shares a habit with a friend and has more polish.

**Worse than Home Hub because:**
- Apple only; ours runs in any browser.
- No prize, claim or fixed-length commitment; ours has a ticket and claim.
- Only Health and Screen Time sources; ours reads Training, Diet, Skin, Chores and Water.

**Verdict:** Better daily habit app than ours, but Apple-only and with no commitment or in-house sources.

**Price:** $5.99 one-time, no subscription (per a reviewer on the App Store page, Dec 2026)

## Beeminder (total 6.1, confidence high)

| Metric | Weight | Score | Reason |
|---|---|---|---|
| M1 Features | 25% | 6.5 | Bright red line, eep day, escalating pledge, dozens of autodata integrations, API, IFTTT, Zapier (wiki, premium page). No streak model. |
| M2 Automation | 20% | 8.0 | Autodata feeds the line; many goals need no tick. |
| M3 Ease of use | 15% | 4.5 | Powerful but unusual; a new user must learn the road concept. |
| M4 Cross-app links | 10% | 6.0 | Dozens of outside services; no household apps. |
| M5 Reliability | 10% | 7.0 | Mature web service with API; export not confirmed. |
| M6 Speed | 5% | 6.5 | Web and mobile; not measured. |
| M7 Accessibility | 5% | 5.0 | Not measured; plain look. |
| M8 Household | 5% | 3.0 | Single user; no partner or referee. |
| M9 Design | 5% | 4.0 | Utilitarian, dated look. |
| **Total** | 100% | **6.1** | Old 6.3, New 7.1 |

**Better than Home Hub because:**
- Early warning line and eep day; we show status only after misses pile up.
- Real money stakes and an escalating pledge; our prize is soft.
- Dozens of outside data sources; ours has 22 in-house ones.

**Worse than Home Hub because:**
- Needs a card on file and charges $5 or more; ours is free and private.
- No streaks, partner view or household features.
- Harder to learn, with a dated design.

**Verdict:** The strongest at holding you to numeric goals; it demands money and patience, and ours is friendlier.

**Price:** Free core: 3 goals, card required, $5 minimum derail charge. Infinibee $8/mo, Bee Plus $16/mo (beeminder.com/premium, help.beeminder.com)

## Habitify (total 7.2, confidence medium)

| Metric | Weight | Score | Reason |
|---|---|---|---|
| M1 Features | 25% | 7.5 | Smart reminders, notes, mood, timer, challenges, week view, Habit Gate, widgets, Watch, AI assistant (App Store). Sharing and export not found. |
| M2 Automation | 20% | 7.5 | Auto-tracks from Apple Health, Google Fit, Fitbit, Strava, Screen Time and RescueTime. |
| M3 Ease of use | 15% | 8.0 | Widgets and lock-screen reminders; 4.6 from 7.2K ratings. |
| M4 Cross-app links | 10% | 6.0 | Health and fitness services; no household apps. |
| M5 Reliability | 10% | 7.0 | Cross-device sync; offline and export not confirmed. |
| M6 Speed | 5% | 7.5 | Not measured. |
| M7 Accessibility | 5% | 7.0 | Not measured. |
| M8 Household | 5% | 4.0 | Challenges and cheering, no partner view found. |
| M9 Design | 5% | 8.0 | Clean modern native design. |
| **Total** | 100% | **7.2** | Old 6.3, New 7.1 |

**Better than Home Hub because:**
- Reminders, notes, timer and widgets; we have no reminders or notes.
- Auto-tracks from Health, Fitbit, Strava and Screen Time.
- Habit Gate locks apps until you do the habit.

**Worse than Home Hub because:**
- Pro costs $49.99 a year; Health two-way sync is Pro only.
- No prize or claim, no fixed-length commitment.
- In-house sources from other apps (Diet, Chores, Skin) are missing.

**Verdict:** A better everyday habit tracker than ours; our commitment and in-house sources are the differences.

**Price:** Free; Pro $8.99/mo, $49.99/yr, $119.99 lifetime; Family $89.99/yr (App Store, Dec 2026)

## What I could not verify

I could not install any app. stickK (referee, stakes, but 2.6 from 27 ratings and notification complaints) and Habitica were not scored. Beeminder's mobile and export details were not found. M6 and M7 are not measured for any competitor.

```json
{
 "app": "pledge",
 "competitors": [
  {
   "name": "Streaks",
   "price": "$5.99 one-time, no subscription (per a reviewer on the App Store page, Dec 2026)",
   "confidence": "high",
   "m": [
    7.0,
    8.0,
    9.0,
    5.0,
    8.0,
    9.0,
    8.0,
    6.5,
    9.5
   ],
   "total": 7.6,
   "better": [
    "Smart reminders only when not done, and Watch and widgets; we have no reminders.",
    "Quit and timed habits, notes and CSV export; we have none.",
    "Shares a habit with a friend and has more polish."
   ],
   "worse": [
    "Apple only; ours runs in any browser.",
    "No prize, claim or fixed-length commitment; ours has a ticket and claim.",
    "Only Health and Screen Time sources; ours reads Training, Diet, Skin, Chores and Water."
   ],
   "verdict": "Better daily habit app than ours, but Apple-only and with no commitment or in-house sources."
  },
  {
   "name": "Beeminder",
   "price": "Free core: 3 goals, card required, $5 minimum derail charge. Infinibee $8/mo, Bee Plus $16/mo (beeminder.com/premium, help.beeminder.com)",
   "confidence": "high",
   "m": [
    6.5,
    8.0,
    4.5,
    6.0,
    7.0,
    6.5,
    5.0,
    3.0,
    4.0
   ],
   "total": 6.1,
   "better": [
    "Early warning line and eep day; we show status only after misses pile up.",
    "Real money stakes and an escalating pledge; our prize is soft.",
    "Dozens of outside data sources; ours has 22 in-house ones."
   ],
   "worse": [
    "Needs a card on file and charges $5 or more; ours is free and private.",
    "No streaks, partner view or household features.",
    "Harder to learn, with a dated design."
   ],
   "verdict": "The strongest at holding you to numeric goals; it demands money and patience, and ours is friendlier."
  },
  {
   "name": "Habitify",
   "price": "Free; Pro $8.99/mo, $49.99/yr, $119.99 lifetime; Family $89.99/yr (App Store, Dec 2026)",
   "confidence": "medium",
   "m": [
    7.5,
    7.5,
    8.0,
    6.0,
    7.0,
    7.5,
    7.0,
    4.0,
    8.0
   ],
   "total": 7.2,
   "better": [
    "Reminders, notes, timer and widgets; we have no reminders or notes.",
    "Auto-tracks from Health, Fitbit, Strava and Screen Time.",
    "Habit Gate locks apps until you do the habit."
   ],
   "worse": [
    "Pro costs $49.99 a year; Health two-way sync is Pro only.",
    "No prize or claim, no fixed-length commitment.",
    "In-house sources from other apps (Diet, Chores, Skin) are missing."
   ],
   "verdict": "A better everyday habit tracker than ours; our commitment and in-house sources are the differences."
  }
 ]
}
```
