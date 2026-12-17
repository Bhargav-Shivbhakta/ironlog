# How we rate each app (decided 2026-12-17)

Each app is rated twice: **Old app** (what is live today, from the code and docs/features/) and **New design**
(the approved mockups, core-jobs.md, the automation map and the home map). Scores are 0–10 per metric; the total
is the weighted average out of 10. Every score cites its evidence (feature IDs, files, competitor sources).

| # | Metric | Weight | What 10 means | How it's measured |
|---|---|---|---|---|
| M1 | **Feature completeness vs the category** | 25% | Has every feature the category leaders have, that matters to our users | List the key features of 3–4 leading apps in the category (current versions, cited). Score = share of that list we have, with the missing ones named and ranked by importance |
| M2 | **Automation** | 20% | The app does the work; the person only confirms | Share of the app's core jobs (core-jobs.md) that need no typing: automatic, suggested-then-confirm, or one tap. Count manual-entry jobs |
| M3 | **Ease of use** | 15% | Every daily job in ≤2 taps from Today, nothing to learn | Tap counts per core job, steps to first success for a new user, clarity of labels |
| M4 | **Cross-app links** | 10% | Every natural link to other apps works on its own | Links used (automation map, INT rows): how many fire automatically vs by hand |
| M5 | **Reliability and data safety** | 10% | Never loses data; works offline; every change undoable | Offline, sync, undo, backup, error messages, data-model risks (DATA-MODEL.md audit) |
| M6 | **Speed** | 5% | Opens instantly | Page size, database reads on open (PERFORMANCE.md) |
| M7 | **Accessibility and readability** | 5% | Readable by everyone | Contrast, text size, targets, screen-reader labels (checks baseline) |
| M8 | **Sharing and household** | 5% | Sharing is comfortable and private where it should be | Partner features, sharing levels, live sync |
| M9 | **Design quality** | 5% | Feels like a premium native app | Design critic standard (U-9) |

**Rules:** be honest and specific; never round up; a feature only counts if it works today (old) or is in an
approved, reviewed design (new). Competitor features come from their own sites or current reviews (2025–2026),
cited with links. The category is the **whole market**, not just the current top apps (CEO, 2026-12-17): established leaders, fast-growing newcomers, niche and indie apps; each rating lists "standout features from the wider market". Leaders are named per app as a starting point (e.g. Training: Strong, Hevy, Fitbod; Diet: MyFitnessPal,
Cronometer, MacroFactor; To-Do: Things 3, Todoist, Apple Reminders).
