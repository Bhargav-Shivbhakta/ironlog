# Market rating: Schedule

Date 2026-12-17. Method: [METRICS.md](../METRICS.md). Our scores: Schedule: Old 6.1, New (drawn) 5.9, New (planned) 8.3.

I cannot install apps. Every score is from public pages and reviews (listed at the end). Confidence is high / medium / low.

## Structured: 7.6

Confidence: **high**. Price: Free core; Pro monthly, yearly or $99.99 lifetime (App Store).

| Metric | Score | Why |
|---|---|---|
| M1 Features | 8.5 | Drag-and-drop timeline, subtasks, notes, Pomodoro, Replan, Live Activities, widgets, calendar sync. |
| M2 Automation | 7.0 | Replan and Siri task creation; routines repeat; otherwise you place blocks. |
| M3 Ease of use | 8.5 | The day is one view you drag; faster than our form-based editor. |
| M4 Cross-app links | 5.5 | Calendars and Reminders; none of our chores, meals, skin or gym blocks. |
| M5 Reliability | 8.0 | Native sync; 4.8 stars from 170K ratings. |
| M6 Speed | 8.0 | Native and fast. |
| M7 Accessibility | 7.5 | Native text scaling; not tested here. |
| M8 Sharing | 6.0 | Timeline sharing in 5.0, rolling out. |
| M9 Design | 9.0 | Clear, colourful, award class. |
| **Total** | **7.6** | weighted, rounded down |

**Better than Home Hub because:**
- Drag blocks on a real timeline: our #1 missing feature, absent in Old and drawn New.
- Replan (Pro) moves missed items; our AUT-050 is only designed.
- Live Activity and widgets for the current block; a PWA cannot.
- Beats Old (6.1) and drawn New (5.9) on features, design and reliability.

**Worse than Home Hub because:**
- Blocks do not tick chores, meals, skin or gym; ours does (SCH-044 to 048).
- Free-time finder and chore fitting are missing; ours has both.
- Sharing is brand new; ours is per-person with a partner view today.
- Replan and calendar sync need Pro; ours is free.

**Verdict:** Better planner for one person; our Schedule only wins where blocks drive the rest of the house.

## Tiimo: 7.8

Confidence: **high**. Price: Free with in-app purchases; Pro yearly with 7-day trial (App Store).

| Metric | Score | Why |
|---|---|---|
| M1 Features | 8.5 | Colour timeline, timed subtasks with timers, travel time, AI co-planner, snap a paper list into tasks, Watch. |
| M2 Automation | 7.5 | AI Co-Planner builds and prioritises; photo-to-tasks cuts typing. |
| M3 Ease of use | 8.5 | Visual and gentle; made for people who lose track of time. |
| M4 Cross-app links | 5.5 | Apple Calendar, Reminders and Google Calendar only. |
| M5 Reliability | 7.5 | Sync and Watch; 4.6 stars from about 23K ratings. |
| M6 Speed | 7.5 | Native. |
| M7 Accessibility | 8.5 | Neurodiversity-first; best readability intent here. |
| M8 Sharing | 6.5 | Up to 5 shared profiles. |
| M9 Design | 9.5 | iPhone App of the Year 2025. |
| **Total** | **7.8** | weighted, rounded down |

**Better than Home Hub because:**
- Timed subtasks with their own timers; we have no timers inside blocks (#13).
- Travel time and a visual timeline: both listed as missing in our planner.
- AI helps plan; ours is paid-only and not built.
- Beats Old (6.1) and drawn New (5.9) on design, ease and accessibility.

**Worse than Home Hub because:**
- No link to chores, meals, skin or workouts; ours ticks them from the block.
- Pro subscription for the best features; ours is free.
- Five profiles but no two-person hand-over of chores or tasks.
- Less detail on weekly routines and time-by-category stats.

**Verdict:** Gentler, prettier and smarter than ours; ours does more with the house.

## Sunsama: 7.0

Confidence: **low**. Price: No free plan; $17/mo billed yearly, $22 monthly (Morgen roundup, 2026).

| Metric | Score | Why |
|---|---|---|
| M1 Features | 8.0 | Timeboxing, estimates, calendar sync, morning plan, weekly objectives, evening shutdown, focus mode. |
| M2 Automation | 6.5 | Guided rituals and pulled-in tasks, but you still schedule yourself (July 2026 review). |
| M3 Ease of use | 7.0 | Rituals teach a habit; more steps than a glance planner. |
| M4 Cross-app links | 6.5 | Pulls from Asana, Trello, Jira and calendars; no personal-life apps. |
| M5 Reliability | 8.0 | Cloud app on all platforms; no detail on offline. |
| M6 Speed | 7.0 | Web and apps; not measured. |
| M7 Accessibility | 6.5 | Not verified. |
| M8 Sharing | 3.5 | Built for one person; no household sharing named. |
| M9 Design | 8.5 | Calm, deliberate design. |
| **Total** | **7.0** | weighted, rounded down |

**Better than Home Hub because:**
- Morning plan and evening shutdown: our #5 gap, absent in Old and drawn New.
- Estimates set block length and sync with Google, Outlook, Apple and CalDAV.
- Weekly objectives and review; ours has no review.
- Beats Old (6.1) on features; roughly level with drawn New (5.9) overall.

**Worse than Home Hub because:**
- $17 a month, no free tier; ours is free.
- No household blocks, chores, meals or skin; ours links them.
- Single-user focus: no partner timeline or shared events.
- Not an instant glance app: planning is hands-on.

**Verdict:** A great ritual for one worker; a poor fit for a two-person home.

## Sources
- https://apps.apple.com/app/id1499198946
- https://apps.apple.com/app/tiimo/id1480220328
- https://morgen.so/blog-posts/time-blocking-app

## Limits
Not installed or run. Structured and Tiimo from App Store listings. Sunsama was read only through a Morgen blog (a competitor) because its own pricing page could not be opened; treat its scores as low-medium evidence. Household blocks linked to chores, meals and skin have no equal in these apps, so M4 is scored on what each app links to.

```json
{"app": "schedule", "competitors": [{"name": "Structured", "price": "Free core; Pro monthly, yearly or $99.99 lifetime (App Store)", "confidence": "high", "m": [8.5, 7.0, 8.5, 5.5, 8.0, 8.0, 7.5, 6.0, 9.0], "total": 7.6, "better": ["Drag blocks on a real timeline: our #1 missing feature, absent in Old and drawn New.", "Replan (Pro) moves missed items; our AUT-050 is only designed.", "Live Activity and widgets for the current block; a PWA cannot.", "Beats Old (6.1) and drawn New (5.9) on features, design and reliability."], "worse": ["Blocks do not tick chores, meals, skin or gym; ours does (SCH-044 to 048).", "Free-time finder and chore fitting are missing; ours has both.", "Sharing is brand new; ours is per-person with a partner view today.", "Replan and calendar sync need Pro; ours is free."], "verdict": "Better planner for one person; our Schedule only wins where blocks drive the rest of the house."}, {"name": "Tiimo", "price": "Free with in-app purchases; Pro yearly with 7-day trial (App Store)", "confidence": "high", "m": [8.5, 7.5, 8.5, 5.5, 7.5, 7.5, 8.5, 6.5, 9.5], "total": 7.8, "better": ["Timed subtasks with their own timers; we have no timers inside blocks (#13).", "Travel time and a visual timeline: both listed as missing in our planner.", "AI helps plan; ours is paid-only and not built.", "Beats Old (6.1) and drawn New (5.9) on design, ease and accessibility."], "worse": ["No link to chores, meals, skin or workouts; ours ticks them from the block.", "Pro subscription for the best features; ours is free.", "Five profiles but no two-person hand-over of chores or tasks.", "Less detail on weekly routines and time-by-category stats."], "verdict": "Gentler, prettier and smarter than ours; ours does more with the house."}, {"name": "Sunsama", "price": "No free plan; $17/mo billed yearly, $22 monthly (Morgen roundup, 2026)", "confidence": "low", "m": [8.0, 6.5, 7.0, 6.5, 8.0, 7.0, 6.5, 3.5, 8.5], "total": 7.0, "better": ["Morning plan and evening shutdown: our #5 gap, absent in Old and drawn New.", "Estimates set block length and sync with Google, Outlook, Apple and CalDAV.", "Weekly objectives and review; ours has no review.", "Beats Old (6.1) on features; roughly level with drawn New (5.9) overall."], "worse": ["$17 a month, no free tier; ours is free.", "No household blocks, chores, meals or skin; ours links them.", "Single-user focus: no partner timeline or shared events.", "Not an instant glance app: planning is hands-on."], "verdict": "A great ritual for one worker; a poor fit for a two-person home."}]}
```
