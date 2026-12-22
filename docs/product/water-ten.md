# Water: the spec for a 10

Written 2026-12-22 for LAUNCH A15. Sources: the Water launch check (`docs/reviews/water-launch-2026-12-22.md`, its competitor table from App Store listings fetched 2026-12) and `design/widgets/water.html`. There is no `docs/ratings/market/water.md`, so no wider market scan exists yet: the apps compared are **WaterMinder, Waterllama, Hydro Coach and Plant Nanny**. Aqualert, SupaHydrate and Drink Water Reminder were not opened.

## What a 10 feels like
One tap logs a glass, two log a coffee. The plan follows the day, the weather and the gym. The household and a few friends nudge each other without seeing anyone's numbers. The data is yours: back it up, take it to a spreadsheet, put it back.

## Must and Should (web)

| # | Feature | Level | Who has it | Built |
|---|---|---|---|---|
| W1 | Drink types; "counts as water" per drink | Must | Waterllama, WaterMinder, Hydro Coach | yes: 25 drinks (`engines/water/drinks.js`) |
| W2 | Own drinks with their own numbers | Should | Waterllama | yes: Water settings |
| W3 | Caffeine, with an optional limit the person sets | Must | Waterllama | yes |
| W4 | Energy (kcal) from drinks | Should | Waterllama | yes (backup, spreadsheet, custom sheet) |
| W5 | One-tap favourite drinks | Should | WaterMinder | yes: the three most used |
| W6 | Friends: pokes (3 a day) | Must | WaterMinder | yes: household and groups |
| W7 | Challenges | Should | Waterllama | yes: days at goal per week, household and group boards |
| W8 | Backup, restore, spreadsheet export | Must | WaterMinder | yes |
| W9 | Year so far | Should | Waterllama | yes |
| W10 | Low-hydration run of days | Should | WaterMinder | yes: three days under half the goal |
| W11 | Offline logging that syncs | Must | all | yes; test `test/rules/offline-water-skin.test.js` |
| W12 | Insights and "When you drink" on phone and laptop | Must | Hydro Coach | yes |
| W13 | Everything already in the approved widget (plan, reminders, auto-plan, skip, snooze, streak, chart, weather and workout goal, pantry, household total, Undo) | Must | - | yes |

## Native (listed in `native/ios/README.md`, not buildable on the web)
Apple Watch app and complications; Home Screen, Lock Screen and Control Centre widgets; Live Activity; Siri and Shortcuts logging; writing drinks and caffeine to Apple Health (reading is written, not compiled); reminders while the app is closed.

## Where a competitor still wins (needs a CEO decision or native work)
- Collectible characters and plants (Waterllama, Plant Nanny). A game layer; not proposed.
- 500+ tips (Waterllama). Against U-10 (no hint lines); not proposed.
- 150+ named beverages (Waterllama). We have 25 plus own drinks.
- Everything under Native above.

## Rules
No health or "safe" claims. Caffeine and energy are typical values, shown as "about". A group sees a name, the percent of the goal per day and pokes: never amounts, drinks or weight. Groups are opt-in and 16+. Household sharing defaults are unchanged (CEO decision pending).
