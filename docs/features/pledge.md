# Pledge: feature list

App: `apps/pledge.html` (original look; no v2 layer) and Hub widget `assets/pledge-widget.js`. IDs `PLG-001` and up.
Index: [../FEATURES.md](../FEATURES.md). Generated control list: [../system-map/pledge.md](../system-map/pledge.md).

Notes:
- Data: `apps/pledge-v3/data/state` (all pledges for both people, each with an owner). Browser key `pledge-profile`. The app reads other apps' data to tick linked pledges: Training, Diet, Skin, Chores, To-Do, Schedule day progress, Water and the Hub tick log / overall score.
- A pledge is drawn like a ticket: title, why it matters, source or "I tick it", days and length, misses allowed, a prize, and a status (active, kept, failed, earned).
- Phone/laptop: single responsive layout, ticket becomes stacked on narrow screens.


## Profile, header and list

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| PLG-001 | Switch between the two people's pledges (remembered) | Top | Bhargav, Anusha | `setProfile`, `paintWho` | browser `pledge-profile` | Hub profile | Phone and laptop |
| PLG-002 | Back to the Hub | Top | "← Home hub" | link | none | Hub | Phone and laptop |
| PLG-003 | Active pledges list drawn as tickets, with a "Kept today" summary and "Every pledge kept today." message | Active pledges | tickets, summary | `render` | state | Hub Pledge widget | Phone and laptop |
| PLG-004 | Empty state "No active pledges. Start a new one." and "Make a promise worth keeping." intro | Active pledges | text | `render` | none | none | Phone and laptop |
| PLG-005 | "Nothing due today" / "rest day" states for pledges on chosen days | Active pledges | text | `dueToday`, `isDue` | state | none | Phone and laptop |
| PLG-006 | Earned (finished) pledges folded under "Earned (n)" | Pledges | summary | `render`, `ticket` | state | none | Phone and laptop |
| PLG-007 | Best current streak across pledges | Header of list | streak text | `calc` | state | none | Phone and laptop |
| PLG-008 | Theme follows the Hub | Whole app | none | `assets/theme.js` | Hub theme | Hub | Phone and laptop |

## Creating and editing a pledge

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| PLG-020 | New pledge form; Edit an existing pledge | Form | + New pledge, Edit, Make the pledge / Save, Cancel | `openForm`, `drawForm`, `submitForm`, `closeForm` | state | none | Phone and laptop |
| PLG-021 | Quick-start templates (e.g. water, wake-up time, reach a goal weight, a no-habit pledge) | Form | Quick start chips | `quick`, `QS` | state | none | Phone and laptop |
| PLG-022 | Title ("I pledge to…") and reason ("Why does this matter?", shown back on the card) | Form | text fields | `drawForm` | state | none | Phone and laptop |
| PLG-023 | Choose how it is tracked: "I tick it" (own promise) or "Track an app" (ticks itself) | Form | How do you tick it? | `setKind` | state | the source apps | Phone and laptop |
| PLG-024 | Pick a source from groups Schedule, Gym, Diet, Skin, Home, Overall (22 source types, see next table) | Form | What does it track? | `pickSrc`, `SRC`, `SRC_GROUPS` | state | Schedule, Training, Diet, Skin, Chores, To-Do, Hub | Phone and laptop |
| PLG-025 | Source options: which block, which chore, steps to reach, tasks to finish, litres each day, overall score, cut-off time for morning blocks, share of day's blocks, target weight and direction (get down to / get up to) | Form | Which block?, Which chore?, Steps…, Tasks…, Litres…, Overall score…, Every block that starts before, Share of the day's blocks, Target (kg), Direction | `pickBlock`, `pickChore`, `weekBlocks`, `loadChoices` | state; Schedule day templates; Chores list | Schedule, Chores | Phone and laptop |
| PLG-026 | Schedule: every day, chosen days (S to S buttons), or "Times a week" with a number | Form | How often, day buttons, Times each week | `toggleDay` | state | none | Phone and laptop |
| PLG-027 | Length: 7, 14, 21, 30, 60, 90 days or custom ("For how many days"); start date | Form | For how many days, Start date | `drawForm` | state | none | Phone and laptop |
| PLG-028 | More options: misses allowed | Form | More options, Misses allowed | `drawForm` | state | none | Phone and laptop |
| PLG-029 | Prize: name, link, photo (add, shrink, clear) | Form | Prize when kept, "Paste a link to it", Add photo, remove photo, "See your prize" | `pickPhoto`, `clearPhoto`, `shrink` | state | none | Phone and laptop |
| PLG-030 | Delete a pledge | Ticket | Delete / Remove | `remove` | state | none | Phone and laptop |

## Source types (what a linked pledge can track)

Each row is one source in `SRC`; ticked automatically by `sourceDone`.

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| PLG-040 | Schedule, one block: ticks when that block is ticked in Schedule | Form | source "One block" | `sourceDone` | Schedule `templateLog` (via state read) | Schedule | Phone and laptop |
| PLG-041 | Schedule, whole day: ticks when a set share of the day's blocks is done | Form | "Whole day" + share | `sourceDone` | same | Schedule | Phone and laptop |
| PLG-042 | Schedule, morning blocks: ticks when every block before a cut-off time is done | Form | "Morning blocks" + time | `sourceDone`, `weekBlocks` | same | Schedule | Phone and laptop |
| PLG-043 | Gym, session: ticks when a workout is logged | Form | "Session" | `sourceDone`, `gymData` | Training logs | Training | Phone and laptop |
| PLG-044 | Gym, cardio: ticks when a cardio session is logged | Form | "Cardio" | `sourceDone` | Training | Training | Phone and laptop |
| PLG-045 | Gym, lift more than last time: total lifted beats the last session of the same day | Form | "Lift more than last time" | `sourceDone` | Training | Training | Phone and laptop |
| PLG-046 | Gym, weigh-in: ticks when weight is logged | Form | "Weigh-in" | `sourceDone` | Training | Training | Phone and laptop |
| PLG-047 | Gym, on weight pace: seven-day average weight on or under the plan line | Form | "On weight pace" | `sourceDone`, `planPath`, `planExpected` | Training, plan | Training | Phone and laptop |
| PLG-048 | Gym, reach a weight: one milestone | Form | "Reach a weight" | `sourceDone` | Training | Training | Phone and laptop |
| PLG-049 | Gym, steps: reaches a step count | Form | "Steps" | `sourceDone` | Training | Training | Phone and laptop |
| PLG-050 | Diet, all meals eaten | Form | "All meals" | `sourceDone` | Diet state | Diet | Phone and laptop |
| PLG-051 | Diet, protein target (90 percent or more) | Form | "Protein target" | `sourceDone` | Diet state | Diet | Phone and laptop |
| PLG-052 | Diet, calorie range on a finished day | Form | "Calorie range" | `sourceDone` | Diet state | Diet | Phone and laptop |
| PLG-053 | Skin, any routine step | Form | "Any step" | `sourceDone` | Skin store | Skin | Phone and laptop |
| PLG-054 | Skin, full routine | Form | "Full routine" | `sourceDone` | Skin store | Skin | Phone and laptop |
| PLG-055 | Home, one chore | Form | "One chore" | `sourceDone` | Chores | Chores | Phone and laptop |
| PLG-056 | Home, all chores due that day | Form | "All chores due" | `sourceDone` | Chores | Chores | Phone and laptop |
| PLG-057 | Home, to-do all done for the day | Form | "To-do all done" | `sourceDone` | To-Do | To-Do | Phone and laptop |
| PLG-058 | Home, finish N tasks | Form | "Finish N tasks" | `sourceDone` | To-Do | To-Do | Phone and laptop |
| PLG-059 | Home, water goal | Form | "Water goal" | `sourceDone` | Water store | Hub Water | Phone and laptop |
| PLG-060 | Home, water amount in litres | Form | "Water amount" | `sourceDone` | Water store | Hub Water | Phone and laptop |
| PLG-061 | Overall score high enough (updates when Insights is opened) | Form | "Overall score" | `sourceDone` | Hub tick log / overall log | Hub Insights | Phone and laptop |

## Ticking, progress and results

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| PLG-080 | Mark today kept on a self-ticked pledge, and undo ("✓ Kept today · undo") | Ticket | Mark today kept, undo | `tick` | state `log` | none | Phone and laptop |
| PLG-081 | Tap a day on the ticket strip to tick or untick it (self-ticked pledges, today and past days only) | Ticket | day chips | `tick`, `inWindow` | state `log` | none | Phone and laptop |
| PLG-082 | Linked pledges tick themselves from the source app (day chips are read-only for them) | Ticket | day chips | `syncLinked`, `sourceDone` | state | source apps | Phone and laptop |
| PLG-083 | Progress per pledge: done, missed, left, misses allowed, streak, days left, ticks needed ("n more tick to unlock") | Ticket | stats on stub | `calc`, `pretty` | state | none | Phone and laptop |
| PLG-084 | Status: active, kept (earned), failed (too many misses); on a kept pledge, "Mark complete" claims the prize (toast "Claimed. You earned it.") | Ticket | Mark complete | `calc`, `claim` | state `claimed` | none | Phone and laptop |
| PLG-085 | Start over today after a failure or finish | Ticket | Start over today | `restart` | state | none | Phone and laptop |
| PLG-086 | Per-week pledges count ticks per week with weekly target | Ticket | week counts | `calc`, `weekTicks` | state | none | Phone and laptop |
| PLG-087 | Milestone pledges (reach a weight) show current value against the target | Ticket | current vs target | `calc`, `meta.now` | state | Training | Phone and laptop |
| PLG-088 | Prize reveal on the ticket (name, image, link) once close or earned | Ticket | prize area | `ticket` | state | none | Phone and laptop |
| PLG-089 | Sync and save of the pledge state with local flush on leave | Background | none | `load`, `flush`, `readJson`, `stateRef` | `apps/pledge-v3/data/state` | none | Phone and laptop |
| PLG-090 | File import (prize photo) | Form | photo picker | `pickPhoto` | state | none | Phone and laptop |

## Cross-app

| ID | Feature | Screen / tab | Controls | Code | Data | Links | Phone/laptop |
|---|---|---|---|---|---|---|---|
| PLG-100 | Hub Pledge widget shows active pledges and ticks them | (Hub) | none | `pledge-widget.js`, `plKick`, `mutate` | pledge state | Hub | See widgets.md |
| PLG-101 | Hub Insights page reads pledge state | (Hub) | none | `ensureInsightsLoaded` | pledge state | Hub | See integrations.md |
