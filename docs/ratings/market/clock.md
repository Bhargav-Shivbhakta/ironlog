# Market rating: Clock

Date 2026-12-17. Method: [METRICS.md](../METRICS.md). Our scores: Clock: Old 5.5, New (drawn) 5.2, New (planned) 7.7.

I cannot install apps. Every score is from public pages and reviews (listed at the end). Confidence is high / medium / low.

## Apple Clock: 7.4

Confidence: **high**. Price: Free with iPhone (App Store).

| Metric | Score | Why |
|---|---|---|
| M1 Features | 7.0 | World clock, alarms with songs, Sleep and Health, several labelled timers, stopwatch; no focus, no map. |
| M2 Automation | 6.0 | Sleep schedule and Sleep Focus; otherwise manual. |
| M3 Ease of use | 9.0 | Open and set in a tap; nothing to learn. |
| M4 Cross-app links | 7.0 | Health, Sleep Focus, Siri and Shortcuts. |
| M5 Reliability | 9.5 | Native alarms ring with the app closed; ours depends on an open page. |
| M6 Speed | 10.0 | Instant. |
| M7 Accessibility | 9.0 | Native VoiceOver and text size. |
| M8 Sharing | 3.0 | Personal only. |
| M9 Design | 8.0 | Plain native look. |
| **Total** | **7.4** | weighted, rounded down |

**Better than Home Hub because:**
- Alarms ring with the phone locked or app closed; Old Clock cannot do that.
- Several labelled timers, and snooze and songs; some are not yet in our design.
- Sleep schedule linked to Health and Sleep Focus.
- Beats Old (5.5) and drawn New (5.2) on reliability, speed and ease.

**Worse than Home Hub because:**
- No focus timer, session history or goal; ours has all.
- No day and night world map; ours has one.
- No link to Schedule, chores or tasks.
- Listing shows 2.7 stars from 983 AU ratings.

**Verdict:** Better alarm and timer by a distance; ours has focus and a world map it lacks.

## Alarmy: 6.7

Confidence: **medium**. Price: Free; premium about $7/mo or $59/yr per one reviewer (App Store).

| Metric | Score | Why |
|---|---|---|
| M1 Features | 7.5 | Wake-up missions (math, memory, shake, squats, photo), anti-snooze, wake-up check, sleep tracking, sleep sounds, bedtime reminders. |
| M2 Automation | 7.0 | Missions and wake-up check force you awake; no schedule-driven setup. |
| M3 Ease of use | 7.5 | Setting an alarm is simple; missions need setup. |
| M4 Cross-app links | 4.5 | None to other life apps. |
| M5 Reliability | 7.0 | Reviewer says alarm sounds only if app stays open; developer blames iOS limits. |
| M6 Speed | 7.0 | Native. |
| M7 Accessibility | 7.0 | Not verified. |
| M8 Sharing | 2.5 | Personal only. |
| M9 Design | 7.5 | Colourful, functional; 4.8 stars from 254K ratings. |
| **Total** | **6.7** | weighted, rounded down |

**Better than Home Hub because:**
- Wake-up missions and anti-snooze: nothing like this in ours, Old or New.
- Sleep tracking, sleep sounds and bedtime reminders; ours has no sleep features.
- Own music or Apple Music as alarm tone; we have 4 tones.
- Beats Old (5.5) on alarm features; level with drawn New (5.2).

**Worse than Home Hub because:**
- Alarm when closed has the same iOS weakness; no edge on reliability.
- No focus timer, world map or stopwatch history; ours has all.
- Premium needed for wake-up check and missions.
- No cross-app link to Schedule or skin; ours feeds both.

**Verdict:** The strongest alarm app, but only an alarm; ours is broader and weaker.

## Flow: 6.6

Confidence: **medium**. Price: Free; Pro $2.99/mo, $17.99/yr or $39.99 lifetime (App Store).

| Metric | Score | Why |
|---|---|---|
| M1 Features | 6.5 | Pomodoro, break reminders, commitment mode, app and web blocking, session titles, stats, widgets, Live Activities. |
| M2 Automation | 5.0 | Timer is manual; Calendar and Health sync log sessions for you. |
| M3 Ease of use | 8.5 | One screen, one tap to start. |
| M4 Cross-app links | 6.5 | Apple Calendar and Apple Health sync. |
| M5 Reliability | 7.5 | iCloud sync of stats; 4.8 stars from 1.8K ratings. |
| M6 Speed | 8.0 | Native. |
| M7 Accessibility | 7.5 | Not verified. |
| M8 Sharing | 2.5 | Personal only. |
| M9 Design | 8.5 | Clean and calm. |
| **Total** | **6.6** | weighted, rounded down |

**Better than Home Hub because:**
- Live Activities and Dynamic Island for the running timer; a PWA cannot.
- App and web blocking and commitment mode: both missing in ours.
- Syncs focus to Apple Calendar and Health automatically.
- Beats Old (5.5) on focus; level with drawn New (5.2).

**Worse than Home Hub because:**
- No alarms, world clock or stopwatch; ours has all.
- No Schedule block or task link for focus minutes; ours plans AUT-006.
- Pro for the extras, $2.99 a month.
- Personal only; no household alarms.

**Verdict:** Better focus timer, but nothing else; ours does more and is less reliable.

## Sources
- https://apps.apple.com/au/app/clock/id1584215688
- https://apps.apple.com/app/1163786766
- https://apps.apple.com/app/id1423210932
- https://apps.apple.com/au/app/forest-focus-for-productivity/id866450515

## Limits
Not installed or run. Apple Clock's listing is old and shows 2.7 stars (983 ratings, AU store); Alarmy's alarm-when-closed reliability rests on one reviewer and the developer reply. Snooze on Apple Clock is not on its page. Forest was read but not scored (a close fourth).

```json
{"app": "clock", "competitors": [{"name": "Apple Clock", "price": "Free with iPhone (App Store)", "confidence": "high", "m": [7.0, 6.0, 9.0, 7.0, 9.5, 10.0, 9.0, 3.0, 8.0], "total": 7.4, "better": ["Alarms ring with the phone locked or app closed; Old Clock cannot do that.", "Several labelled timers, and snooze and songs; some are not yet in our design.", "Sleep schedule linked to Health and Sleep Focus.", "Beats Old (5.5) and drawn New (5.2) on reliability, speed and ease."], "worse": ["No focus timer, session history or goal; ours has all.", "No day and night world map; ours has one.", "No link to Schedule, chores or tasks.", "Listing shows 2.7 stars from 983 AU ratings."], "verdict": "Better alarm and timer by a distance; ours has focus and a world map it lacks."}, {"name": "Alarmy", "price": "Free; premium about $7/mo or $59/yr per one reviewer (App Store)", "confidence": "medium", "m": [7.5, 7.0, 7.5, 4.5, 7.0, 7.0, 7.0, 2.5, 7.5], "total": 6.7, "better": ["Wake-up missions and anti-snooze: nothing like this in ours, Old or New.", "Sleep tracking, sleep sounds and bedtime reminders; ours has no sleep features.", "Own music or Apple Music as alarm tone; we have 4 tones.", "Beats Old (5.5) on alarm features; level with drawn New (5.2)."], "worse": ["Alarm when closed has the same iOS weakness; no edge on reliability.", "No focus timer, world map or stopwatch history; ours has all.", "Premium needed for wake-up check and missions.", "No cross-app link to Schedule or skin; ours feeds both."], "verdict": "The strongest alarm app, but only an alarm; ours is broader and weaker."}, {"name": "Flow", "price": "Free; Pro $2.99/mo, $17.99/yr or $39.99 lifetime (App Store)", "confidence": "medium", "m": [6.5, 5.0, 8.5, 6.5, 7.5, 8.0, 7.5, 2.5, 8.5], "total": 6.6, "better": ["Live Activities and Dynamic Island for the running timer; a PWA cannot.", "App and web blocking and commitment mode: both missing in ours.", "Syncs focus to Apple Calendar and Health automatically.", "Beats Old (5.5) on focus; level with drawn New (5.2)."], "worse": ["No alarms, world clock or stopwatch; ours has all.", "No Schedule block or task link for focus minutes; ours plans AUT-006.", "Pro for the extras, $2.99 a month.", "Personal only; no household alarms."], "verdict": "Better focus timer, but nothing else; ours does more and is less reliable."}]}
```
