# Features

The master list of every feature, control and cross-app link, each with an ID (rule F-1). Nothing may be removed
from the app unless it is removed from here by the owner's decision (F-3, with an entry in DECISIONS.md).
This is the checklist the rebuild is verified against. Built under BOARD.md T-004.

## The files

| File | Prefix | Rows | Covers |
|---|---|---|---|
| [features/hub.md](features/hub.md) | HUB | 103 | Sign-in, nav, Today, category pages, Insights, Settings, Links rules, voice, alarms, phone home screen |
| [features/widgets.md](features/widgets.md) | WID | 308 | Every laptop widget (controls and settings) and every phone widget by size xs/s/m/l |
| [features/integrations.md](features/integrations.md) | INT | 66 | Every cross-app link and Hub-wide mechanism |
| [features/training.md](features/training.md) | TRN | 127 | Training |
| [features/diet.md](features/diet.md) | DIET | 112 | Diet |
| [features/todo.md](features/todo.md) | TODO | 60 | To-Do |
| [features/clock.md](features/clock.md) | CLK | 46 | Clock |
| [features/schedule.md](features/schedule.md) | SCH | 64 | Schedule |
| [features/calendar.md](features/calendar.md) | CAL | 44 | Calendar |
| [features/pledge.md](features/pledge.md) | PLG | 54 | Pledge |
| [features/skin.md](features/skin.md) | SKN | 44 | Skin |
| [features/chores.md](features/chores.md) | CHR | 45 | Chores |
| [features/grocery.md](features/grocery.md) | GRO | 59 | Grocery |
| [features/budget.md](features/budget.md) | BUD | 59 | Budget |
| [features/checklist.md](features/checklist.md) | CHK | 35 | Checklists (hidden app) |
| **Total** | | **1,226** | |

Counts are rows (lines starting with the prefix). Recount with `grep -c '^| PREFIX-' file`.

## How IDs work

- An ID is `PREFIX-nnn`. IDs are permanent: never renumber, never reuse. In the app files the numbers leave gaps
  inside sections on purpose, so new rows can be added next to related ones; the gaps are not missing features.
- Rows are grouped under screen headings. Columns: ID, Feature (what the user can do, in plain words),
  Screen / tab, Controls (labels), Code (main functions), Data (store), Links to other apps, Phone/laptop notes.
- No personal data is recorded: features are described generically.

## How to use the list

1. **Rebuild:** every row must work in the rebuilt app, or have an owner-approved removal (F-3).
2. **Verify:** a verifier who did not build it checks the rows control by control, at least a 10% spot check per app
   plus every row touched by the change (F-2). Report rows not tested.
3. **New feature:** add a row in the same change. **Changed feature:** edit its row.
4. **Removal:** only by the owner's decision, logged in DECISIONS.md, then the row is marked removed (not deleted).
5. The generated [system-map/](system-map/README.md) lists static controls from the code; this list adds dynamic
   controls, behaviour and links. Where they disagree, check the code and fix the list.

## Known gaps and cautions

- `apps/diet.html` loads `diet-habits.js` (Habits tab) and `../assets/ink.js`, and `apps/clock.html` loads `ink.js`.
  Neither file is in the repo, so those features could not be listed from code (see DIET-190, Clock notes).
- A second root-level `budget.html` (near-copy of the app) exists; it is not listed separately.
- Skin, Budget, Chores and parts of Grocery rows were written partly from function names and label fragments rather
  than line-by-line reads. Verify them first.
- hub.md: the voice command set, Insights modules and individual Links rules are summarised, not enumerated.
- widgets.md: phone widget sizes describe the intended content per size; confirm exact content against `phone-home.js`.
- Calendar festival and tithi tables and Budget tax tables are dated and need a yearly refresh.
- Nothing here was run in a browser; all rows come from reading code.
